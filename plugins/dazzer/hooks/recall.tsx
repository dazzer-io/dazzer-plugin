// The Dazzer plugin's hooks module: the check before each message and the pick-up after a
// compaction. How it behaves, and why, is in docs/how-it-works.md and docs/decisions/0003 and 0004.
//
// Written the way Anthropic's plugin directory reads a module: every function given $ or on is
// declared at the top of this file, and each hook is registered as on('event', hook) on a line of its
// own and recovers inside itself (scripts/checks/check-module-shape.mjs holds it to that).
//
// Before each message the person sends, it asks Dazzer's recall only on a server it positively knows
// is Dazzer (WHICH SERVER IS DAZZER, below) and adds the answer beside the message for the AI. Not
// listed is not absent: the AI gets a line asking it to call Dazzer itself, or to ask the person to
// sign in, and is told Dazzer is not connected only on a later message whose engine list holds no
// server that is or may be Dazzer. A chat's first message waits for Dazzer for at most the Startup
// hold option.
// After a compaction, the next message that finds Dazzer also asks its resume, once. Nothing here
// ever stops a message. What a session has seen is kept in its own state, never in this module.
//
// The four sentences below are source/words.json's; scripts/generate.mjs refuses this file when one
// differs.


import { atom, read, update } from 'claude-code'
import type { EngineInterface, McpToolResult, Register, ToolInfo, ToolMcpServer } from 'claude-code'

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


// ---------------------------------------------------------------------------------------------
// WHICH SERVER IS DAZZER. A server whose tools Claude Code describes at Dazzer's own address; with no
// address stated, the Claude account's connector named Dazzer; in the desktop app, an account
// connector described with a connectorId the host vouches for, offering recall and a tool only Dazzer
// has. Anything else that may be Dazzer (a name holding "dazzer", a connector named by its id) is sent
// nothing, and only keeps the reminders from calling Dazzer absent. Claude Code gives a server's
// address only in a tool's description (`tool.describe`), kept for the session in `described`.

/** Dazzer's address, as Claude Code states a server's: connection.url's origin in source/manifest.json. */
export const DAZZER_ORIGIN = 'https://graph.dazzer.io'
/** The Claude account's connector named Dazzer, as a tool's name spells it. */
const ACCOUNT_DAZZER = /^claude_ai_Dazzer$/i
/** Dazzer's six main tools (source/directory.json): generic names, so alone they make a server only maybe Dazzer. */
const DAZZER_TOOL_SET = ['recall', 'remember', 'track', 'checkpoint', 'resume', 'hand_over'] as const
/** Tools only Dazzer has: source/directory.json's customer tools whose names no other service is likely to use. */
const DAZZER_OWN_TOOLS = [
  'report_gap',
  'resolve_mentions',
  'fix_contact',
  'fix_call',
  'list_types',
  'verify_recordset',
  'set_home_brain',
  'set_recall_default',
  'set_learning_consent',
  'create_figure',
  'serve_figure',
  'list_ways',
  'browse_ways',
  'read_way',
  'read_way_file',
  'how_a_run_went',
  'ability_numbers',
  'take_way',
  'drop_way',
  'remember_many',
] as const
/** A server named by a connector's id, as the desktop app names each one: any 8-4-4-4-12 hex name. */
const ID_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** A name that may be Dazzer's: enough to not call Dazzer absent, never enough to send it anything. */
const MAY_BE_DAZZER = /dazzer/i
/** An MCP server's tool, as the session names it: mcp__<server>__<tool>. */
const MCP_TOOL = /^mcp__(.+)__([A-Za-z0-9_-]+)$/

/** Dazzer, maybe Dazzer (sent nothing, never called absent), or another server. */
type Kin = 'dazzer' | 'maybe' | 'other'

/** A server's name as a tool's name spells it: the /mcp name "claude.ai Dazzer" is claude_ai_Dazzer. */
const spelled = (name: string): string => name.replace(/[^A-Za-z0-9_-]/g, '_')

/** The server and the tool a session's tool name holds; none for a tool that is not a server's. */
function serverOf(name: string): { server: string; tool: string } | undefined {
  const parts = MCP_TOOL.exec(name)
  return parts === null ? undefined : { server: parts[1]!, tool: parts[2]! }
}

/** What the listed tools show one server offering of Dazzer's: its recall, its whole set, and any tool only Dazzer has. */
function dazzerOffer(server: string, tools: readonly ToolInfo[]): { recall: boolean; wholeSet: boolean; own: boolean } {
  const offered = new Set(tools.flatMap(one => (one.mcp ? [one.name] : [])))
  const has = (name: string) => offered.has(`mcp__${server}__${name}`)
  return { recall: has('recall'), wholeSet: DAZZER_TOOL_SET.every(has), own: DAZZER_OWN_TOOLS.some(has) }
}

/**
 * Which a server is (WHICH SERVER IS DAZZER, above). Only an address, the account connector's name or a
 * vouched connectorId with Dazzer's tools makes it Dazzer; `servers`, the engine's list, only ever makes
 * one named by a connector's id maybe. With no tools given, none is judged by its tools.
 */
function kinOf(
  server: string,
  known: Readonly<Record<string, ServerFacts>>,
  tools: readonly ToolInfo[] = [],
  servers: readonly EngineServer[] = [],
): Kin {
  const facts = Object.prototype.hasOwnProperty.call(known, server) ? known[server] : undefined
  if (facts?.origin !== undefined) return facts.origin === DAZZER_ORIGIN ? 'dazzer' : 'other'
  if (ACCOUNT_DAZZER.test(server) && (facts === undefined || facts.type === 'claudeai-proxy')) return 'dazzer'
  const offer = dazzerOffer(server, tools)
  if (offer.recall && offer.own && facts?.connectorId !== undefined) return 'dazzer'
  // The desktop app's Dazzer whenever its recall is not listed, described or not.
  if (ID_NAME.test(server) && servers.some(one => spelled(one.name) === server)) return 'maybe'
  if (offer.recall && facts?.connectorId !== undefined) return 'maybe'
  if (facts === undefined && offer.recall && (offer.wholeSet || offer.own)) return 'maybe'
  return MAY_BE_DAZZER.test(server) ? 'maybe' : 'other'
}

/** The session's MCP servers as the engine lists them; undefined when it does not say. */
type EngineServer = { name: string; state: string }

/**
 * Why no Dazzer recall is listed now. `sign-in` only when no Dazzer is connecting or connected;
 * `absent` only when the engine's list is read and neither it nor the tools hold a server that is or
 * may be Dazzer; otherwise `connecting` or `unready`.
 */
type Unlisted = 'connecting' | 'sign-in' | 'unready' | 'absent'

function whyUnlisted(
  tools: readonly ToolInfo[],
  servers: readonly EngineServer[] | undefined,
  known: Readonly<Record<string, ServerFacts>>,
): Unlisted {
  const engine = servers ?? []
  const dazzer = engine.filter(one => kinOf(spelled(one.name), known, tools, engine) === 'dazzer')
  if (dazzer.some(one => one.state === 'pending')) return 'connecting'
  // A connected Dazzer needs no sign-in, whatever another one waits for.
  if (dazzer.some(one => one.state === 'connected')) return 'unready'
  if (dazzer.some(one => one.state === 'needs-auth')) return 'sign-in'
  if (dazzer.length > 0) return 'unready'
  const listed = tools.flatMap(one => (one.mcp ? [serverOf(one.name)?.server] : [])).filter((one): one is string => one !== undefined)
  if (listed.some(one => kinOf(one, known, tools, engine) !== 'other')) return 'unready'
  if (engine.some(one => kinOf(spelled(one.name), known, tools, engine) !== 'other')) return 'unready'
  return servers === undefined ? 'unready' : 'absent'
}

/**
 * Whether every Dazzer server the engine lists has stopped short of ready (waiting for a sign-in,
 * failed or switched off), so waiting longer cannot bring it: false while none is listed, or one is
 * connecting or connected.
 */
function settledUnready(servers: readonly EngineServer[] | undefined, known: Readonly<Record<string, ServerFacts>>): boolean {
  const dazzer = (servers ?? []).filter(one => kinOf(spelled(one.name), known) === 'dazzer')
  return dazzer.length > 0 && dazzer.every(one => one.state === 'needs-auth' || one.state === 'failed' || one.state === 'disabled')
}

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


/** Whether this session has had a message from the person: only its first waits for Dazzer. */
const hadMessage = atom({ plugin: 'dazzer', key: 'hadMessage' } as const, false)
/**
 * How many compactions this session has had since its last pick-up: a count, so a pick-up clears only
 * those it read, never one that landed while its message was handled.
 */
const compacted = atom({ plugin: 'dazzer', key: 'compacted' } as const, 0)

// What each tool's description said of its server, kept for the session (WHICH SERVER IS DAZZER, above).
const described = atom({ plugin: 'dazzer', key: 'described' } as const, {} as Record<string, ServerFacts>)

/** What this session's tool descriptions said of each server; none when it cannot be read. */
async function knownServers($: EngineInterface): Promise<Record<string, ServerFacts>> {
  try {
    return await read($, described)
  } catch {
    return {}
  }
}

/** Keeps what one tool's description says of its server, when it says anything new. */
async function noteDescribed($: EngineInterface, tool: string, server: ToolMcpServer | undefined): Promise<void> {
  const name = serverOf(tool)?.server
  if (name === undefined || server === undefined) return
  const facts: ServerFacts = { type: server.type }
  if (server.origin !== undefined) facts.origin = server.origin
  if (server.connectorId !== undefined) facts.connectorId = server.connectorId
  const known = await read($, described)
  const was = Object.prototype.hasOwnProperty.call(known, name) ? known[name] : undefined
  if (was?.type === facts.type && was?.origin === facts.origin && was?.connectorId === facts.connectorId) return
  await update($, described, (current): Record<string, ServerFacts> => ({ ...current, [name]: facts }))
}

/** The engine's own list of the session's servers and how each connection stands; undefined when it does not say. */
async function engineServers($: EngineInterface): Promise<readonly EngineServer[] | undefined> {
  try {
    const servers = (await $.state.get({ plugin: 'engine', key: 'servers' })).value
    return Array.isArray(servers) ? servers.filter(one => typeof one?.name === 'string' && typeof one?.state === 'string') : undefined
  } catch {
    return undefined
  }
}

/**
 * The Dazzer servers offering `tool`, the account connector's first, each once, in the order the
 * session lists them. The engine's list is not read: it only ever makes a server maybe Dazzer.
 */
function dazzerServers(tools: readonly ToolInfo[], tool: string, known: Readonly<Record<string, ServerFacts>> = {}): string[] {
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
function holdSeconds(option: unknown): number {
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
 * Whether the engine lists a server named by a connector's id that may be Dazzer, and every server it
 * lists that is or may be Dazzer is such a server, connected: the desktop app's connectors are ready,
 * and waiting longer cannot make one of them known as Dazzer before a description arrives.
 */
function desktopReady(
  servers: readonly EngineServer[] | undefined,
  known: Readonly<Record<string, ServerFacts>>,
  tools: readonly ToolInfo[],
): boolean {
  const engine = servers ?? []
  const mayBe = engine.filter(one => kinOf(spelled(one.name), known, tools, engine) !== 'other')
  return mayBe.length > 0 && mayBe.every(one => ID_NAME.test(spelled(one.name)) && one.state === 'connected')
}

/**
 * Waits for Dazzer's recall to be listed, looking again every step, for at most `seconds`, or until
 * the engine says every Dazzer server it lists has stopped short of ready, or the desktop app's
 * connectors that may be Dazzer are all connected.
 */
async function waitForDazzer($: EngineInterface, seconds: number): Promise<{ server: string | undefined; tools: readonly ToolInfo[] }> {
  let now = await lookNow($)
  for (let waited = 0; now.server === undefined && waited < seconds * 1000; waited += HOLD_STEP_MS) {
    const servers = await engineServers($)
    const known = await knownServers($)
    if (settledUnready(servers, known) || desktopReady(servers, known, now.tools)) break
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

/**
 * What the AI reads beside the person's message: Dazzer's answers, or the line saying why there are
 * none; and whether Dazzer was found, which is when a compaction's pick-up has had its one try:
 * resume asked once, whatever it answers, or not at all when Dazzer offers none. Not found, the
 * compaction is kept for the next message.
 */
async function beside(
  $: EngineInterface,
  text: string,
  seconds: number,
  isFirst: boolean,
  wasCompacted: boolean,
): Promise<{ added: string[]; pickedUp: boolean }> {
  const { server, tools } = isFirst ? await waitForDazzer($, seconds) : await lookNow($)
  if (server === undefined) return { added: [await lineWithout($, tools, isFirst)], pickedUp: false }
  const added: string[] = []
  if (wasCompacted && dazzerServers(tools, 'resume', await knownServers($)).includes(server)) {
    const place = await askDazzer($, server, 'resume', { thread: await $.session.id(), reply_as: 'text' })
    if (place !== undefined) added.push(place)
  }
  const query = RECALL_HOOK.replace('${prompt}', () => text)
  const answer = await askDazzer($, server, 'recall', { query, view: 'answer', limit: 10, reply_as: 'text' })
  added.push(answer ?? RECALL_LINE)
  return { added, pickedUp: true }
}

// Each hook is registered as on('event', hook) alone, the form Anthropic's plugin directory reads, so
// each recovers inside itself: whatever fails in its own work, the event goes on once, unchanged.
export const register: Register = (on, options) => {
  // Before each message the person sends.
  on('prompt.submit', async ($, e, next) => {
    if (e.command !== undefined || e.isMeta === true || e.origin?.kind === 'plugin') return next(e)
    let passed = e
    try {
      let isFirst = false
      if (!(await read($, hadMessage))) {
        await update($, hadMessage, was => {
          isFirst = !was
          return true
        })
      }
      // Read, not taken: the compaction is forgotten only once Dazzer is found and resume has had its
      // one try, and only if no other compaction landed meanwhile.
      const seen = await read($, compacted)
      const { added, pickedUp } = await beside($, e.text, holdSeconds(options.startup_hold_seconds), isFirst, Boolean(seen))
      passed = { ...e, context: [...(e.context ?? []), ...added] }
      if (pickedUp && seen) await update($, compacted, now => (now === seen ? 0 : now))
    } catch {
      // The message goes on untouched whatever happens here.
    }
    return next(passed)
  })

  // A compaction of the main conversation: the next message with Dazzer listed carries its answer to resume.
  on('session.compact', async ($, e, next) => {
    const done = await next(e)
    try {
      if (e.agentId === undefined && !('skip' in done)) await update($, compacted, was => was + 1)
    } catch {
      // The compaction stands whatever happens here.
    }
    return done
  })

  // What each tool's description says of its server: how Dazzer is told by its address. The
  // description itself passes untouched.
  on('tool.describe', async ($, e, next) => {
    try {
      await noteDescribed($, e.tool, e.mcpServer)
    } catch {
      // The description goes on whatever happens here.
    }
    return next(e)
  })
}
