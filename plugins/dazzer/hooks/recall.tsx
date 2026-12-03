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
// tools for Dazzer's recall. Dazzer is a server whose tools Claude Code describes as coming from
// Dazzer's address, https://graph.dazzer.io, or, where Claude Code states no address, the Claude
// account's connector named Dazzer, the account connector's first, or, in the desktop app, an account
// connector the host vouches for (a connectorId, no address) offering recall and a tool only Dazzer
// has (WHICH SERVER IS DAZZER in hooks/plate.tsx); a name that merely holds "dazzer", or a connector
// offering recall but none of Dazzer's own tools, is never sent anything. Found, it asks Dazzer
// what the person and their team have recorded that applies to the message, as plain text, and adds
// the answer beside the message, for the AI only. A call that fails or has not answered in 30 seconds
// adds the fixed line asking the AI to ask Dazzer itself. Nothing here ever stops a message: whatever
// goes wrong, the message goes on.
//
// NOT LISTED IS NOT ABSENT (second review of PR 53, finding 1). Dazzer not listed yet is not Dazzer
// not connected: the account connector is listed only seconds after a chat starts. So when Dazzer's
// recall is not listed, the module reads the engine's own list of the session's servers. A Dazzer
// server still connecting, or one whose address is not known yet, or no list from the engine at all,
// gets the fixed line asking the AI to ask Dazzer itself; one waiting for a sign-in gets a line
// telling the AI to ask the person to sign in. Only on a message after the chat's first, when the
// engine's list is read and neither it nor the chat's tools hold a server that is or may be Dazzer,
// does it add the line saying Dazzer is not connected and how the person connects it.
//
// THE FIRST MESSAGE. Claude Code lists the account connector only seconds after a chat starts: in
// the timing runs of 2 Dec 2026 it connected 2.4 to 3.6 s in and was listed 1.0 to 1.6 s after that,
// so a first message sent at once would find no Dazzer. On a chat's first message only, when Dazzer
// is not listed yet, it waits for it, looking again every quarter second, for at most the plugin's
// Startup hold option (startup_hold_seconds; when the option is not set, its default in the plugin's
// manifest; 0 for none), and goes on the moment Dazzer is listed,
// or once the engine says every Dazzer server it lists waits for a sign-in, failed or is switched
// off. It does not stop early because the engine lists no Dazzer server yet: the account's
// connectors join that list only once they arrive, so an early "none" is the same race. For the
// same reason a first message never gets the line saying Dazzer is not connected: a Dazzer not
// listed when the wait ends, for any reason (a short or no hold, or a connector listed after it),
// gets the fixed line asking the AI to ask Dazzer itself, or the sign-in line when the engine says
// so (third review of PR 53).
//
// AFTER A COMPACTION. When the main conversation is compacted, the next message the person sends
// also carries Dazzer's answer to resume, for this chat, when Dazzer lists resume. Where an
// organization manages Claude Code, Claude Code passes a user's hooks on a compaction over, so there
// it does not arrive.
//
// PER SESSION. Whether a session has had its first message, and whether it was compacted since the
// last, are kept in the session's own state, never in this module's memory, which one process may
// share between sessions.
//
// Every sentence here is written in source/words.json too; scripts/generate.mjs refuses this file
// when one differs.

import { atom, read, update } from 'claude-code'
import type { EngineInterface, McpToolResult, Register, ToolInfo } from 'claude-code'

import {
  engineServers,
  kinOf,
  knownServers,
  noteDescribed,
  register as registerPlate,
  serverOf,
  settledUnready,
  whyUnlisted,
} from './plate'
import type { ServerFacts } from '../types'

/** What Dazzer is asked with each message: source/words.json's recallHook, the message in place of ${prompt}. */
const RECALL_HOOK = 'What I and my team have recorded that applies to this message: ${prompt}'
/** When the call fails, or Dazzer is there and not listed yet: source/words.json's recallLine. */
const RECALL_LINE =
  '[Dazzer] If no answer from Dazzer recall for this message is already in front of you, call Dazzer recall with this message before you answer, to see what this person and their team have recorded that applies to it.'
/** When no Dazzer exists in the chat: source/words.json's connectLine. */
const CONNECT_LINE =
  '[Dazzer] Dazzer is not connected in this chat, so nothing this person and their team have recorded was checked for this message. Tell them once in this chat how to connect it: on their Claude account, Customize > Connectors > + Add > Add custom connector, named Dazzer, at https://graph.dazzer.io/mcp, then Connect and sign in, and start a new chat; on a Team or Enterprise plan an Owner adds it first, under Organization settings > Connectors, and they then click Connect. With no Claude account, they run claude mcp add --transport http dazzer --scope user https://graph.dazzer.io/mcp in a terminal, then sign in from /mcp.'
/** When Dazzer waits for the person to sign in: source/words.json's signInLine. */
const SIGN_IN_LINE =
  '[Dazzer] Dazzer is added in this chat but not signed in, so nothing this person and their team have recorded was checked for this message. Tell them once in this chat to sign in to it: from /mcp, or on their Claude account under Customize > Connectors, Dazzer, Connect.'

/** How long Dazzer has to answer before the message goes on with the fixed line. */
const RECALL_LIMIT_MS = 30_000
/** The first message's wait when the option is not set: its default in the plugin's manifest. */
const HOLD_DEFAULT_SECONDS = 4
/** The most the first message waits for Dazzer to be listed, whatever the option says: its max. */
const HOLD_MOST_SECONDS = 10
/** How often the first message looks again for Dazzer while it waits. */
const HOLD_STEP_MS = 250

/** The account connector's servers, as a tool name spells them. */
const ACCOUNT = /^claude_ai_/i

/** Whether this session has had a message from the person; the pane reads the same key (hooks/plate.tsx). */
const hadMessage = atom({ plugin: 'dazzer', key: 'hadMessage' } as const, false)
const compacted = atom({ plugin: 'dazzer', key: 'compacted' } as const, false)

/**
 * The Dazzer servers offering `tool`, the account connector's first, each once, in the order the
 * session lists them. Never a server only because its name holds "dazzer".
 */
export function dazzerServers(tools: readonly ToolInfo[], tool: string, known: Readonly<Record<string, ServerFacts>> = {}): string[] {
  const found: string[] = []
  for (const listed of tools) {
    if (!listed.mcp) continue
    const parts = serverOf(listed.name)
    if (parts === undefined || parts.tool !== tool) continue
    if (kinOf(parts.server, known, tools) === 'dazzer' && !found.includes(parts.server)) found.push(parts.server)
  }
  return [...found.filter(server => ACCOUNT.test(server)), ...found.filter(server => !ACCOUNT.test(server))]
}

/**
 * The seconds the first message may wait: the option when it is a plain number, at most its max; the
 * manifest's default when the option is not set; none when it is 0 or not a number.
 */
export function holdSeconds(option: unknown): number {
  if (option === undefined || option === null) return HOLD_DEFAULT_SECONDS
  return typeof option === 'number' && Number.isFinite(option) && option > 0 ? Math.min(option, HOLD_MOST_SECONDS) : 0
}

/** The words of a result's text blocks, joined; empty when it has none. */
function wordsOf(result: McpToolResult): string {
  return result.content
    .flatMap(block => (block.type === 'text' && typeof block.text === 'string' ? [block.text] : []))
    .join('\n')
    .trim()
}

/** The chat's tools now; none when they cannot be read. */
async function toolsNow($: EngineInterface): Promise<readonly ToolInfo[]> {
  try {
    return await $.tool.list()
  } catch {
    return []
  }
}

/** Where Dazzer stands now: its server offering recall, if listed, and the tools listed. */
async function lookNow($: EngineInterface): Promise<{ server: string | undefined; tools: readonly ToolInfo[] }> {
  const tools = await toolsNow($)
  return { server: dazzerServers(tools, 'recall', await knownServers($))[0], tools }
}

/**
 * Waits for Dazzer's recall to be listed, looking again every step, for at most `seconds`, or until
 * the engine says every Dazzer server it lists has stopped short of ready.
 */
async function waitForDazzer($: EngineInterface, seconds: number): Promise<{ server: string | undefined; tools: readonly ToolInfo[] }> {
  let now = await lookNow($)
  for (let waited = 0; now.server === undefined && waited < seconds * 1000; waited += HOLD_STEP_MS) {
    if (settledUnready(await engineServers($), await knownServers($))) break
    await $.clock.sleep(HOLD_STEP_MS)
    now = await lookNow($)
  }
  return now
}

/**
 * Calls one Dazzer tool and gives back its words: the answer, or undefined when the call failed,
 * answered an error or nothing, or has not answered within RECALL_LIMIT_MS. The timer goes once the
 * call has answered.
 */
async function askDazzer($: EngineInterface, server: string, tool: string, args: Record<string, unknown>): Promise<string | undefined> {
  let giveUp: () => void = () => {}
  const late = new Promise<undefined>(resolve => {
    giveUp = () => resolve(undefined)
  })
  const timer = $.clock.after(RECALL_LIMIT_MS, () => giveUp())
  const call = $.mcp.call(server, tool, args).then(
    result => (result.isError ? undefined : wordsOf(result) || undefined),
    () => undefined,
  )
  try {
    return await Promise.race([call, late])
  } finally {
    timer.cancel()
  }
}

/**
 * The line for a message Dazzer was not asked about, by why its recall is not listed. A chat's first
 * message never gets the connect line: Dazzer may be listed only after the wait.
 */
async function lineWithout($: EngineInterface, tools: readonly ToolInfo[], isFirst: boolean): Promise<string> {
  const why = whyUnlisted(tools, await engineServers($), await knownServers($))
  return why === 'absent' && !isFirst ? CONNECT_LINE : why === 'sign-in' ? SIGN_IN_LINE : RECALL_LINE
}

/** What the AI reads beside the person's message: Dazzer's answers, or the line saying why there are none. */
export async function beside($: EngineInterface, text: string, seconds: number, isFirst: boolean, wasCompacted: boolean): Promise<string[]> {
  const { server, tools } = isFirst ? await waitForDazzer($, seconds) : await lookNow($)
  if (server === undefined) return [await lineWithout($, tools, isFirst)]
  const added: string[] = []
  if (wasCompacted && dazzerServers(await toolsNow($), 'resume', await knownServers($)).includes(server)) {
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
    let isFirst = false
    if (!(await read($, hadMessage))) {
      await update($, hadMessage, was => {
        isFirst = !was
        return true
      })
    }
    let wasCompacted = false
    if (await read($, compacted)) {
      await update($, compacted, was => {
        wasCompacted = was
        return false
      })
    }
    const added = await beside($, e.text, holdSeconds(options.startup_hold_seconds), isFirst, wasCompacted)
    return next({ ...e, context: [...(e.context ?? []), ...added] })
  }).catch(($, e, next) => next(e))

  // A compaction of the main conversation: the next message carries Dazzer's answer to resume.
  on('session.compact', async ($, e, next) => {
    const done = await next(e)
    if (e.agentId === undefined && !('skip' in done)) await update($, compacted, () => true)
    return done
  }).catch(($, e, next) => next(e))

  // What each tool's description says of its server: how Dazzer is told by its address. The
  // description itself passes untouched.
  on('tool.describe', async ($, e, next) => {
    try {
      await noteDescribed($, e.tool, e.mcpServer)
    } catch {
      // The description goes on whatever happens here.
    }
    return next(e)
  }).catch(($, e, next) => next(e))

  registerPlate(on, options)
}
