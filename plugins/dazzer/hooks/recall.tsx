// The Dazzer plugin's hooks module: the reminder before each message, the pick-up after a
// compaction, and the plate pane (hooks/plate.tsx), registered from here because a plugin lists one
// module in hooks/hooks.json.
//
// WHY A MODULE (docs/decisions/0003). The reminders were settings hooks of type mcp_tool, each
// naming the account connector's server. A server that is not connected is a hook failure, shown as
// a hook error notice, so everyone without that exact connector saw an error on every message. A
// settings hook cannot look before it calls. A module can: it reads the tools the chat has, and
// asks Dazzer only when Dazzer is among them.
//
// BEFORE EACH MESSAGE. On a message the person sent (never a slash command, a prompt nobody sees as
// typed, or one a plugin submitted, such as the plate pane's questions), it looks among the chat's
// tools for Dazzer's recall, under whatever name the connection has: the account connector shows
// as "claude.ai Dazzer" in some places and "Dazzer" in others, a terminal-added server as "dazzer",
// so it takes any server whose name holds "dazzer", the account connector's first. Found, it asks
// Dazzer what the person and their team have recorded that applies to the message, as plain text,
// and adds the answer beside the message, for the AI only. Not found, it adds one line telling the AI
// how the person connects Dazzer, and asks nothing. A call that fails or has not answered in 30
// seconds adds the fixed line asking the AI to ask Dazzer itself. Nothing here ever stops a message:
// whatever goes wrong, the message goes on.
//
// THE FIRST MESSAGE. Claude Code lists the account connector 0.77 to 3.35 s after a chat starts
// (timing runs of 2 Dec 2026), so a first message sent at once would find no Dazzer. On a chat's
// first message only, when Dazzer is not listed yet, it waits for it, looking again every quarter
// second, for at most the plugin's Startup hold option (startup_hold_seconds, 0 for none), and goes
// on the moment Dazzer is listed. This replaces the settings hook that slept at the start of every
// chat: a module's hook may run before that sleep ended, so only a wait in here is sure to come
// first, and it ends as soon as the connector is there.
//
// AFTER A COMPACTION. When the main conversation is compacted, the next message the person sends
// also carries Dazzer's answer to resume, for this chat, when Dazzer lists resume. Where an
// organization manages Claude Code, Claude Code passes a user's hooks on a compaction over, so there
// it does not arrive.
//
// Every sentence here is written in source/words.json too; scripts/generate.mjs refuses this file
// when one differs.

import type { EngineInterface, McpToolResult, Register, ToolInfo } from 'claude-code'

import { register as registerPlate } from './plate'

/** What Dazzer is asked with each message: source/words.json's recallHook, the message in place of ${prompt}. */
const RECALL_HOOK = 'What I and my team have recorded that applies to this message: ${prompt}'
/** When the call fails: source/words.json's recallLine. */
const RECALL_LINE =
  '[Dazzer] If no answer from Dazzer recall for this message is already in front of you, call Dazzer recall with this message before you answer, to see what this person and their team have recorded that applies to it.'
/** When no Dazzer is listed: source/words.json's connectLine. */
const CONNECT_LINE =
  '[Dazzer] Dazzer is not connected in this chat, so nothing this person and their team have recorded was checked for this message. Tell them once in this chat, in your own words, how to connect it: on their Claude account, Customize > Connectors > + Add > Add custom connector, named Dazzer, at https://graph.dazzer.io/mcp, then Connect and sign in, and start a new chat. With no Claude account, they run claude mcp add --transport http dazzer --scope user https://graph.dazzer.io/mcp in a terminal, then sign in from /mcp.'

/** How long Dazzer has to answer before the message goes on with the fixed line. */
const RECALL_LIMIT_MS = 30_000
/** The most the first message waits for Dazzer to be listed, whatever the option says: its max. */
const HOLD_MOST_SECONDS = 10
/** How often the first message looks again for Dazzer while it waits. */
const HOLD_STEP_MS = 250

/** A connected server's tool, as the session names it: mcp__<server>__<tool>. */
const MCP_TOOL = /^mcp__(.+)__([A-Za-z0-9_-]+)$/
/** The account connector's servers, as a tool name spells them. */
const ACCOUNT = /^claude[._]ai[ _]/i

/** Whether this session has already had a message from the person. */
let hadMessage = false
/** Whether the main conversation was compacted since the person's last message. */
let compacted = false

/**
 * The servers that are Dazzer and offer `tool`: any server whose name holds "dazzer", in any case,
 * the account connector's first, each once, in the order the session lists them.
 */
export function dazzerServers(tools: readonly ToolInfo[], tool: string): string[] {
  const found: string[] = []
  for (const listed of tools) {
    if (!listed.mcp) continue
    const parts = MCP_TOOL.exec(listed.name)
    if (parts === null || parts[2] !== tool) continue
    const server = parts[1]!
    if (/dazzer/i.test(server) && !found.includes(server)) found.push(server)
  }
  return [...found.filter(server => ACCOUNT.test(server)), ...found.filter(server => !ACCOUNT.test(server))]
}

/** The seconds the first message may wait: the option when it is a plain number, at most its max; else none. */
export function holdSeconds(option: unknown): number {
  return typeof option === 'number' && Number.isFinite(option) && option > 0 ? Math.min(option, HOLD_MOST_SECONDS) : 0
}

/** The words of a result's text blocks, joined; empty when it has none. */
function wordsOf(result: McpToolResult): string {
  return result.content
    .flatMap(block => (block.type === 'text' && typeof block.text === 'string' ? [block.text] : []))
    .join('\n')
    .trim()
}

/** Dazzer's server offering `tool` now, else none. A failed read of the tools is none. */
async function dazzerNow($: EngineInterface, tool: string): Promise<string | undefined> {
  try {
    return dazzerServers(await $.tool.list(), tool)[0]
  } catch {
    return undefined
  }
}

/** Waits for Dazzer's recall to be listed, for at most `seconds`, looking again every step. */
async function waitForDazzer($: EngineInterface, seconds: number): Promise<string | undefined> {
  let server = await dazzerNow($, 'recall')
  for (let waited = 0; server === undefined && waited < seconds * 1000; waited += HOLD_STEP_MS) {
    await $.clock.sleep(HOLD_STEP_MS)
    server = await dazzerNow($, 'recall')
  }
  return server
}

/**
 * Calls one Dazzer tool and gives back its words: the answer, or undefined when the call failed,
 * answered an error or nothing, or has not answered within RECALL_LIMIT_MS.
 */
async function askDazzer($: EngineInterface, server: string, tool: string, args: Record<string, unknown>): Promise<string | undefined> {
  const late = $.clock.sleep(RECALL_LIMIT_MS).then(() => undefined)
  const call = $.mcp.call(server, tool, args).then(
    result => (result.isError ? undefined : wordsOf(result) || undefined),
    () => undefined,
  )
  return Promise.race([call, late])
}

/** What the AI reads beside the person's message: Dazzer's answers, or the line saying why there are none. */
export async function beside($: EngineInterface, text: string, seconds: number, isFirst: boolean, wasCompacted: boolean): Promise<string[]> {
  const server = isFirst ? await waitForDazzer($, seconds) : await dazzerNow($, 'recall')
  if (server === undefined) return [CONNECT_LINE]
  const added: string[] = []
  if (wasCompacted && (await dazzerNow($, 'resume')) === server) {
    const place = await askDazzer($, server, 'resume', { thread: await $.session.id(), reply_as: 'text' })
    if (place !== undefined) added.push(place)
  }
  const query = RECALL_HOOK.replace('${prompt}', () => text)
  const answer = await askDazzer($, server, 'recall', { query, view: 'answer', limit: 10, reply_as: 'text' })
  added.push(answer ?? RECALL_LINE)
  return added
}

export const register: Register = (on, options) => {
  // Before each message the person sends. A failure here lets the message through untouched.
  on('prompt.submit', async ($, e, next) => {
    if (e.command !== undefined || e.isMeta === true || e.origin?.kind === 'plugin') return next(e)
    const isFirst = !hadMessage
    hadMessage = true
    const wasCompacted = compacted
    compacted = false
    const added = await beside($, e.text, holdSeconds(options.startup_hold_seconds), isFirst, wasCompacted)
    return next({ ...e, context: [...(e.context ?? []), ...added] })
  }).catch(($, e, next) => next(e))

  // A compaction of the main conversation: the next message carries Dazzer's answer to resume.
  on('session.compact', async ($, e, next) => {
    const done = await next(e)
    if (e.agentId === undefined && !('skip' in done)) compacted = true
    return done
  }).catch(($, e, next) => next(e))

  registerPlate(on, options)
}
