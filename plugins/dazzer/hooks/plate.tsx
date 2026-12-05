// The plate pane: a person's plate from their Dazzer board, drawn beside the chat when they ask.
//
// PART OF THE DAZZER PLUGIN. It was a plugin of its own, dazzer-plate, until 2 Dec 2026, when it
// folded into the one plugin (docs/decisions/0003): its state is kept under the plugin's name,
// 'dazzer', so a session's saved pane state started fresh once with that move. This file holds the
// pane's words and its pure helpers, none taking $ or on; its hooks, its reads and its state live
// in hooks/recall.tsx, the plugin's one hooks module, where Anthropic's directory can read them.
//
// WHEN IT DRAWS. Only once the person asks: /plate, or the pane's own refresh once it is open.
// Nothing here opens a pane, reads the board or sets a status line from the session's start, a
// timer other than one the person's own press started, or anything the AI does on its own; until
// the person asks, the pane's state is "unasked" and it draws nothing. It only notes which
// main-loop turn is running, so that a question it puts later is never ended by the turn it was
// queued behind.
//
// WHAT IT DRAWS (the design approved on 8 Oct). The day and one
// line of counts; four tabs, one per group, the chosen one the primary button; a bordered card per
// row, lit on hover, with a coloured tag read from the row's own fields (never from the plain
// words), its title, and one dim line of what it is part of, who it is from and when it last
// moved. A card opens in place to what it is, Done and Talk about it. Later is its groups, each
// opening to its items' titles and when each last moved. An answer from a board without those
// fields (no part, moved, about or later groups) still draws every tag, and later as a count.
//
// HOW IT READS. It holds no connection and no credentials. It finds the board among the tools the
// session has connected now: a server that is Dazzer (WHICH SERVER IS DAZZER, below) offering both
// `recall` and `track`, so the person's words, zone and conversation name never go to a server that
// is not Dazzer's board, whatever its name. It calls that server's
// `recall` for the plate view through the session's own connection (`$.mcp.call`); the first whose
// answer holds a plate is the board. Opening a later group reads that group (`part`) from the board
// the plate came from, the same way. Every read ends within 20 seconds, in what it read or in one
// failed line, never in an endless "Reading".
//
// NOT LISTED IS NOT ABSENT. When no Dazzer board is listed, the pane says Dazzer was not found and how
// to connect it only when the engine's own list of the session's servers holds none that is or may be
// Dazzer, and the person has sent the chat a message: before that, as on a chat's first message in
// the reminders, no Dazzer may only mean not listed yet. A Dazzer server still connecting, waiting for
// a sign-in, or one whose address is not known yet, shows that Dazzer is not ready here yet, with
// Refresh; and when the engine does not say which servers the session has, the pane does not take
// that as none. A Dazzer that is connected beats another waiting for a sign-in: the pane then says
// not ready yet, never to sign in. Not ready after the person's /plate or Refresh, it looks again by
// itself, every 2.5 seconds for about 12 seconds (a chat's account connector is listed 3.4 to 5.2
// seconds in, in the timing runs of 2 Dec 2026), and stops once it shows anything else, the person
// presses again, the pane is closed, or the engine has refused it here. Those reads never ask the
// AI and never post anything, and each ends within 20 seconds like any other. One the engine
// refuses says the pane may not read here, not that Dazzer is not ready: Refresh, the person's own
// read, may then ask the AI.
//
// WHERE THE ENGINE WILL NOT LET IT. In auto mode the engine's classifier refuses the pane's own
// call (seen live in the Desktop app). Only for a read the person started (/plate, Refresh, or
// opening a later group), and only when the auto mode classifier refused it, the pane puts one
// question to the person's AI, as the person's own words: "What is on my plate? My time zone is
// <the machine's zone>." for the plate, "Show my later items in plate group <part>." for a group.
// When the AI's own recall returns that plate or that group, the pane draws it. One question
// at a time, across the plate and its groups: while one is unanswered, every read the person starts
// still tries the board and sends nothing more, and the pane says it waits on the AI. The question
// ends with its own turn, or failing that the first turn to end after the session took it; if
// nothing came, the pane says so. Put while another turn is running, it waits behind that turn:
// that turn's end does not end it. The turn opening with its own words is its turn; a turn opening
// with other words may be it reworded, or a turn queued ahead of it (a message the person typed, a
// task notification), so it holds the question only tentatively, and the question ends after such
// a turn only once no turn has started for 10 seconds. A question that never runs (its queued turn
// cancelled) is lost once the session has been idle for 10 seconds since the turn it waited
// behind: the person's next press may ask again. Any other refusal of the engine's (a deny rule, don't-ask mode, a
// hook) is not cured by asking: the pane says Claude Code does not let it read here, and asks
// nothing. Every read the person starts tries the board first, so a change of mode takes effect at
// once.
//
// WHAT NEVER POSTS. Nothing but the person's own presses ever submits anything in their name:
// /plate and Refresh (the plate's question), opening a later group (its question), and a card's
// Done and Talk about it. The AI's track (a subagent's included), its own reads, a timer and the
// session's start never do. After the AI's own call to the board, the pane only reads the board
// again itself, and not at all once the engine has refused it in this session (so refusals never
// pile up), nor while a read the person started is still on its way; refused, it keeps what it
// shows and asks no one.
//
// WHO WRITES. Never this pane. A card's Done sends the person's AI one sentence carrying the item's
// number and nothing else ("Mark item 7236 done."); Talk about it sends "Tell me about item 7236.".
// The AI acts through its own connection. A title never travels with either, nor a group's name
// with its question: anyone in the workspace can write those, and these sentences speak as the
// person. A press counts as sent
// only once the session took that sentence; a sent Done stays sent until a plate arrives without
// that item.
//
// WHAT IT KEEPS. The last plate this session read, and each later group it read, in the session's
// own state (`$.state`), so a failed read can still show the plate with its time and a group opened
// again is not read again: until the next Refresh, which forgets every group's rows, or a plate
// arriving with that group's count changed. Nothing is written to disk and nothing is shared with another session,
// so a failed read never shows anyone else's plate.
//
// WHOSE WORDS. Titles, what a row is, the names of what it is part of, and the members it names
// are other people's words: each passes through the same one neutralising pass the board applies,
// and is only ever plain text, never a link or a control.

import type { McpToolResult, ToolCallResult, ToolInfo } from 'claude-code'

import type {
  PlateCounts,
  PlateLaterGroup,
  PlateLaterRow,
  PlatePart,
  PlateReply,
  PlateRow,
  PlateTab,
  PlateView,
  ServerFacts,
} from '../types'

/** What the pane asks the board, in the person's own words, and the conversation it names. */
export const WORDS = 'what is on my plate'
export const GROUP_WORDS = 'what can wait until later'
export const CONVERSATION = 'plate-pane'
/** How long one read may take before the pane says it could not reach Dazzer. */
export const READ_LIMIT_MS = 20_000
/**
 * How long with no turn starting before a question that is not running counts as not going to: one
 * held only tentatively by a turn that has ended, or one queued behind a turn that has ended.
 */
export const QUIET_MS = 10_000
/** A connected server's recall tool, as the session names it. */
const RECALL = /^mcp__(.+)__recall$/
const BACKSLASH = '\x5c'
/** Between the pieces of one line: the counts, a tag's parts. */
const DOT = ' \u{b7} '

/**
 * The engine's own words when it refuses a call (read from Claude Code 2.1.293 itself). Nothing a
 * server says matches these, so a server's "Access denied" stays a failure to reach the board.
 * The auto mode classifier's refusal is the one the person's own request cures: only it asks the
 * AI. The engine's other refusals (a deny rule, don't-ask mode, a hook) are not, and ask nothing.
 */
const CLASSIFIER_REFUSAL = /auto mode classifier/i
const ENGINE_REFUSALS = [
  /\bPermission for this (?:action|tool use) (?:was|has been) denied\b/,
  /\bPermission to use \S+ has been denied\b/,
  /\bPermission denied by (?:PermissionRequest )?hook\b/,
]

/** The tabs, in the order a person reads them, named by what they ask of the person. */
export const TABS: readonly { key: PlateTab; name: string }[] = [
  { key: 'now', name: 'Needs you' },
  { key: 'waiting', name: 'Waiting' },
  { key: 'coming', name: 'Coming up' },
  { key: 'later', name: 'Later' },
]
export const ACTIVE = ['now', 'waiting', 'coming'] as const

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** The line that says how to connect, as the connection steps in docs/install.md say it. */
export const CONNECT =
  'To connect it, add the Dazzer connector on your Claude account: Customize > Connectors > + Add > Add custom connector, named Dazzer, at https://graph.dazzer.io/mcp, then Connect and sign in. On a Team or Enterprise plan an Owner adds it first, under Organization settings > Connectors, and you then click Connect. With no Claude account, run claude mcp add --transport http dazzer --scope user https://graph.dazzer.io/mcp in a terminal and sign in from /mcp. Already connected? Try Refresh.'
/** The line while Dazzer is there, or may be, and cannot be read yet. */
export const UNREADY = 'It may still be connecting. Try Refresh in a moment, or after your next message.'
/** The line while Dazzer waits for the person to sign in. */
export const SIGN_IN = 'Sign in to it from /mcp, or on your Claude account under Customize > Connectors, then Refresh.'

// ---------------------------------------------------------------------------------------------
// WHICH SERVER IS DAZZER (second review of PR 53, findings 1 and 2), for the pane and for the
// reminders in hooks/recall.tsx alike. Dazzer is a server whose tools Claude Code describes as coming
// from Dazzer's own address, https://graph.dazzer.io; where Claude Code states no address, the Claude
// account's connector named Dazzer (claude.ai Dazzer, spelled claude_ai_Dazzer in a tool's name),
// by that name both before any description and once one calls it the account's connector
// (claudeai-proxy) with no address. A name that merely holds "dazzer" is never Dazzer: nothing is
// sent to it. It only keeps either part from saying Dazzer is absent, since it may be Dazzer whose
// address is not known yet.
//
// THE DESKTOP APP (D122). The Claude desktop app hands each of the person's account connectors to
// Claude Code as an `sdk` server named by the connector's own id, with that id as its connectorId
// (which Claude Code reports only where the host vouches for it) and no address: Drive, a notes
// service and Dazzer all look alike that way. So a server with a vouched connectorId and no address
// counts as Dazzer when the list of tools shows it offering recall and at least one tool only Dazzer
// has (DAZZER_OWN_TOOLS), whichever of the generic six (DAZZER_TOOL_SET) the person switched off or
// a rename took away. One offering recall but none of Dazzer's own tools, a lookalike offering only
// the six generic names among them, is only maybe Dazzer, like a name holding "dazzer": never sent
// the person's words, and never the reason Dazzer is called absent (round 2, review of PR 54).
//
// BEFORE ANY DESCRIPTION (D129). The desktop app never describes a deferred tool, so its Dazzer may
// go a whole chat with no description, and the engine gives a plugin no other word for which server
// is which. So a server with no description known, named by a connector's id (ID_NAME: any
// 8-4-4-4-12 hex name, the shape the desktop app gives each account connector, not only a canonical
// UUID), that the engine's own list of the session's servers holds by that name, and that offers
// recall and at least one of Dazzer's own tools, is Dazzer. The generic six alone never count: one
// offering them, or any other server offering recall and either the whole set or one of Dazzer's
// own tools, stays maybe Dazzer until a description says more. Any description decides instead,
// once it arrives: an address by itself, the account connector's name as above, a vouched
// connectorId as above, and one with none of these is never Dazzer by its id or its tools.
//
// What this cannot tell apart, before a description: any server with an ID_NAME, listed by the
// engine, offering recall and a tool named as one of Dazzer's own, is sent the person's words as
// if it were Dazzer. Such a server can come three ways: one added on this computer and given such
// a name; one in a repository's project .mcp.json, which the person only approves, never
// names; and another service's connector on the person's Claude account, which the desktop app
// names by its id and lists like Dazzer's, offering recall and a tool that shares one of Dazzer's
// own names.
//
// A description that arrives while a chat's first message waits is not seen by that message, so
// there the AI gets the fixed line asking it to call Dazzer's recall itself; from the next message
// on Dazzer is asked directly. A server with an address is judged by its address alone, whatever it
// offers.
//
// Claude Code gives a server's address only with a tool's description (`tool.describe`, its
// `mcpServer`), never in the list of tools, and describes a tool when it first puts it in front of the
// model, so a server added in a terminal is known by its address from a chat's first answer on. What
// each description said is kept for the session (`described`), by the server's name.

/** Dazzer's address, as Claude Code states a server's: connection.url's origin in source/manifest.json. */
export const DAZZER_ORIGIN = 'https://graph.dazzer.io'
/** The Claude account's connector named Dazzer, as a tool's name spells it. */
const ACCOUNT_DAZZER = /^claude_ai_Dazzer$/i
/**
 * Dazzer's six main tools, as its server lists them (source/directory.json's customer tools). Their
 * names are generic, so offering them tells nothing on its own: another service may name its tools
 * the same. Before a server's description arrives, offering all six with recall still makes it maybe
 * Dazzer.
 */
export const DAZZER_TOOL_SET = ['recall', 'remember', 'track', 'checkpoint', 'resume', 'hand_over'] as const
/**
 * Tools only Dazzer has: the customer tools in source/directory.json whose names no other service is
 * likely to give its own (its plain words, such as fetch, query, history or connect, are left out).
 * A host-vouched account connector with no address offering recall and any one of these is Dazzer,
 * and so is a server named by a connector's id that the engine lists, before any description.
 */
export const DAZZER_OWN_TOOLS = [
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

/** Dazzer, maybe Dazzer (a name holding "dazzer" with no address known), or another server. */
export type Kin = 'dazzer' | 'maybe' | 'other'

/** A server's name as a tool's name spells it: the /mcp name "claude.ai Dazzer" is claude_ai_Dazzer. */
export const spelled = (name: string): string => name.replace(/[^A-Za-z0-9_-]/g, '_')

/** The server and the tool a session's tool name holds; none for a tool that is not a server's. */
export function serverOf(name: string): { server: string; tool: string } | undefined {
  const parts = MCP_TOOL.exec(name)
  return parts === null ? undefined : { server: parts[1]!, tool: parts[2]! }
}

/** What the listed tools show one server offering of Dazzer's: its recall, its whole set, and any tool only Dazzer has. */
export function dazzerOffer(server: string, tools: readonly ToolInfo[]): { recall: boolean; wholeSet: boolean; own: boolean } {
  const offered = new Set(tools.flatMap(one => (one.mcp ? [one.name] : [])))
  const has = (name: string) => offered.has(`mcp__${server}__${name}`)
  return { recall: has('recall'), wholeSet: DAZZER_TOOL_SET.every(has), own: DAZZER_OWN_TOOLS.some(has) }
}

/**
 * Which a server is: by the address its descriptions gave; with none, by the account connector's
 * name; else, for a server the host vouches for as an account connector (a connectorId and no
 * address), by its listed tools: recall and a tool only Dazzer has is Dazzer, recall without one is
 * maybe. With no description, a server named by a connector's id that the engine lists (`servers`)
 * is Dazzer by the same tools. With no tools given, no server is judged by its tools; with no
 * servers given, none by its id.
 */
export function kinOf(
  server: string,
  known: Readonly<Record<string, ServerFacts>>,
  tools: readonly ToolInfo[] = [],
  servers: readonly EngineServer[] = [],
): Kin {
  const facts = Object.prototype.hasOwnProperty.call(known, server) ? known[server] : undefined
  if (facts?.origin !== undefined) return facts.origin === DAZZER_ORIGIN ? 'dazzer' : 'other'
  if (ACCOUNT_DAZZER.test(server) && (facts === undefined || facts.type === 'claudeai-proxy')) return 'dazzer'
  const offer = dazzerOffer(server, tools)
  if (offer.recall) {
    if (facts === undefined && offer.own && ID_NAME.test(server) && servers.some(one => one.name === server)) return 'dazzer'
    if (facts === undefined && (offer.wholeSet || offer.own)) return 'maybe'
    if (facts?.connectorId !== undefined) return offer.own ? 'dazzer' : 'maybe'
  }
  return MAY_BE_DAZZER.test(server) ? 'maybe' : 'other'
}

/** The session's MCP servers as the engine lists them; undefined when it does not say. */
export type EngineServer = { name: string; state: string }

/**
 * Why no Dazzer tool is listed now. `connecting`: a Dazzer server is still connecting. `sign-in`: one
 * waits for the person to sign in, and none is connecting or connected (connecting, then connected,
 * win over a sign-in). `unready`: one is there and not ready,
 * one may be Dazzer whose address is not known yet, or the engine does not say which servers the
 * session has. `absent`: only when the engine's list is read and neither it nor the tools listed
 * hold a server that is or may be Dazzer. Neither part calls Dazzer absent until the person has
 * sent the chat a message (`hadMessage`): the account connector may be listed only after the first
 * message's wait.
 */
export type Unlisted = 'connecting' | 'sign-in' | 'unready' | 'absent'

export function whyUnlisted(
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
export function settledUnready(servers: readonly EngineServer[] | undefined, known: Readonly<Record<string, ServerFacts>>): boolean {
  const dazzer = (servers ?? []).filter(one => kinOf(spelled(one.name), known) === 'dazzer')
  return dazzer.length > 0 && dazzer.every(one => one.state === 'needs-auth' || one.state === 'failed' || one.state === 'disabled')
}

/**
 * The board's one neutralising pass on someone else's words (its `neutralizeText`): a broken
 * character half becomes the replacement character, a line break or control character a space, a
 * direction override or hidden tag character goes, and a backtick becomes an apostrophe. A title
 * can bend its own row and nothing more.
 */
export function neutral(value: string): string {
  return value
    .replace(/[\u{d800}-\u{dfff}]/gu, '\u{fffd}')
    .replace(/[\x00-\x1f\x7f-\x9f\u{2028}\u{2029}]/gu, ' ')
    .replace(/[\u{202a}-\u{202e}\u{2066}-\u{2069}]/gu, '')
    .replace(/[\u{e0000}-\u{e007f}\u{e0100}-\u{e01ef}]/gu, '')
    .replace(/`/g, "'")
}

/** Someone else's words on one line: neutralised, every run of spaces one space, trimmed. */
export const oneLine = (value: string) => neutral(value).replace(/\s+/g, ' ').trim()

export const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
export const isDay = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
/** A string with something in it, else nothing. */
export const textOf = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() !== '' ? value : undefined

/** The machine's own time zone, so the board counts the person's own day; none when unknown. */
export function machineZone(): string | undefined {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  return typeof zone === 'string' && zone.length > 0 ? zone : undefined
}

/** The question the pane puts to the person's AI for the plate, in the person's own words. */
export function theQuestion(): string {
  const zone = machineZone()
  return zone === undefined ? 'What is on my plate?' : `What is on my plate? My time zone is ${zone}.`
}

/**
 * The Dazzer servers offering both recall and track, each once, in the order the session lists them;
 * `servers` is the engine's list, by which a server named by a connector's id is known.
 */
export function boardsAmong(
  tools: readonly ToolInfo[],
  known: Readonly<Record<string, ServerFacts>>,
  servers: readonly EngineServer[] = [],
): string[] {
  const names = new Set(tools.filter(tool => tool.mcp).map(tool => tool.name))
  const found: string[] = []
  for (const name of names) {
    const server = RECALL.exec(name)?.[1]
    if (server === undefined || !names.has(`mcp__${server}__track`) || found.includes(server)) continue
    if (kinOf(server, known, tools, servers) === 'dazzer') found.push(server)
  }
  return found
}

const isRow = (row: unknown): row is PlateRow =>
  row !== null &&
  typeof row === 'object' &&
  typeof (row as PlateRow).id === 'number' &&
  typeof (row as PlateRow).title === 'string'

const isLaterRow = (row: unknown): row is PlateLaterRow =>
  row !== null &&
  typeof row === 'object' &&
  typeof (row as PlateLaterRow).id === 'number' &&
  typeof (row as PlateLaterRow).title === 'string'

/** What a row is part of, when the reply says so in a shape the pane can read. */
function partOf(value: unknown): PlatePart | undefined {
  if (value === null || typeof value !== 'object') return undefined
  const part = value as { id?: unknown; name?: unknown; unfiled?: unknown }
  // What is not filed yet has no number and no name: known by its mark, read first.
  if (part.unfiled === true) return { id: null, name: null, unfiled: true }
  if (!isNumber(part.id)) return undefined
  const name = textOf(part.name)
  return name === undefined ? undefined : { id: part.id, name }
}

/** One later group, when the reply says it in a shape the pane can read. */
function laterGroupOf(value: unknown): PlateLaterGroup | undefined {
  if (value === null || typeof value !== 'object') return undefined
  const group = value as Partial<PlateLaterGroup>
  if (!isNumber(group.count) || group.count < 0) return undefined
  if (group.unfiled === true) return { id: null, name: null, unfiled: true, count: group.count }
  if (group.id === null) return { id: null, name: null, count: group.count }
  if (!isNumber(group.id)) return undefined
  return { id: group.id, name: textOf(group.name) ?? null, count: group.count }
}

/** A later group's key: its number, `unfiled`, or `none`; what `part` asks the board for. */
export const keyOf = (group: PlateLaterGroup) => (group.unfiled === true ? 'unfiled' : group.id === null ? 'none' : String(group.id))
export const partOfKey = (key: string): number | string => (key === 'unfiled' || key === 'none' ? key : Number(key))

/** The key of the group a call asked for by `part`, as recall reads it; none when unreadable. */
export function keyOfAsked(part: unknown): string | undefined {
  if (isNumber(part)) return String(part)
  if (typeof part !== 'string') return undefined
  const word = part.trim().toLowerCase()
  if (word === 'unfiled' || word === 'none') return word
  return /^\d{1,15}$/.test(word) ? String(Number(word)) : undefined
}

/** A later group's name as the pane shows it. Its question never carries it. */
export function groupName(group: PlateLaterGroup): string {
  if (group.unfiled === true) return 'Not filed yet'
  if (group.id === null) return 'Not part of anything'
  return group.name === null ? 'No name' : oneLine(group.name)
}

/**
 * The question for one later group, in the person's own words: its number, `unfiled` or `none`,
 * and nothing anyone else wrote. A group's name is someone else's words, as a title is.
 */
export const groupQuestion = (group: PlateLaterGroup) => `Show my later items in plate group ${keyOf(group)}.`

/** What a plate-view reply holds: a plate look, or the read of one later group. */
export type Answer =
  | { kind: 'plate'; plate: PlateReply }
  | { kind: 'group'; key: string | undefined; rows: PlateLaterRow[]; count: number }

/** What a value answers, rows that are not rows left out; undefined when it is no plate reply. */
function answerOf(body: unknown): Answer | undefined {
  if (body === null || typeof body !== 'object') return undefined
  const plate = body as Partial<PlateReply>
  const counts = plate.counts as Record<string, unknown> | undefined
  const isPlate =
    plate.view === 'plate' &&
    counts !== undefined &&
    counts !== null &&
    ['now', 'waiting', 'coming', 'later'].every(key => typeof counts[key] === 'number') &&
    Array.isArray(plate.now) &&
    Array.isArray(plate.waiting) &&
    Array.isArray(plate.coming)
  if (!isPlate) return undefined
  const whole = plate as PlateReply
  const listed = Array.isArray(whole.later_groups)
    ? whole.later_groups.map(laterGroupOf).filter((group): group is PlateLaterGroup => group !== undefined)
    : undefined
  if (Array.isArray(whole.later)) {
    const rows = whole.later.filter(isLaterRow)
    const group = listed?.[0]
    return { kind: 'group', key: group === undefined ? undefined : keyOf(group), rows, count: group?.count ?? rows.length }
  }
  const people = whole.people !== null && typeof whole.people === 'object' ? whole.people : {}
  return {
    kind: 'plate',
    plate: {
      ...whole,
      now: whole.now.filter(isRow),
      waiting: whole.waiting.filter(isRow),
      coming: whole.coming.filter(isRow),
      people,
      // Absent from today's server: later is then a count, with no groups to open.
      later_groups: listed,
    },
  }
}

/**
 * Every JSON object written at the top level of a text, in order, whatever lies between them:
 * how the AI's own reply reads once its blocks are joined.
 */
function objectsIn(text: string): unknown[] {
  const found: unknown[] = []
  let depth = 0
  let start = -1
  let isInString = false
  let isEscaped = false
  for (let at = 0; at < text.length; at++) {
    const char = text[at]
    if (isInString) {
      if (isEscaped) isEscaped = false
      else if (char === BACKSLASH) isEscaped = true
      else if (char === '"') isInString = false
      continue
    }
    if (char === '"' && depth > 0) isInString = true
    else if (char === '{') {
      if (depth === 0) start = at
      depth += 1
    } else if (char === '}' && depth > 0) {
      depth -= 1
      if (depth === 0) {
        try {
          found.push(JSON.parse(text.slice(start, at + 1)))
        } catch {
          // Not JSON after all; the next object may be.
        }
      }
    }
  }
  return found
}

/** The first plate reply among some texts, each read on its own. */
export function answerAmong(texts: readonly string[]): Answer | undefined {
  for (const text of texts) {
    for (const body of objectsIn(text)) {
      const answer = answerOf(body)
      if (answer !== undefined) return answer
    }
  }
  return undefined
}

/** A reply's text blocks, each as its own text. */
export const blocksOf = (result: McpToolResult): string[] =>
  result.content.flatMap(block => (block.type === 'text' && typeof block.text === 'string' ? [block.text] : []))

/** The plate reply in the AI's own recall: the reply as it read it, else the reply's blocks. */
export function answerInCall(ran: ToolCallResult): Answer | undefined {
  if (ran.deny !== undefined || ran.isError === true) return undefined
  const fromText = typeof ran.text === 'string' ? answerAmong([ran.text]) : undefined
  if (fromText !== undefined) return fromText
  const result = ran.result as Partial<McpToolResult> | undefined
  return Array.isArray(result?.content) ? answerAmong(blocksOf(result as McpToolResult)) : undefined
}

/**
 * Whether a refusal names the plate: the plate view refused, or the plate not switched on. The
 * plate as a word of its own, since a refused call's words carry this plugin's name too.
 */
export const namesThePlate = (words: string) => /(^|[^\w-])plate\b/i.test(words)

/**
 * How the engine refused a call that threw, in its own words: by the auto mode classifier, which
 * the person's own request cures; otherwise, which it does not; or not at all.
 */
export function refusalOf(words: string): 'classifier' | 'engine' | undefined {
  if (CLASSIFIER_REFUSAL.test(words)) return 'classifier'
  return ENGINE_REFUSALS.some(pattern => pattern.test(words)) ? 'engine' : undefined
}

/** When a plate was read, as a person reads a time: "as of Wed 7 Oct 09:12". */
export function asOf(at: string): string | undefined {
  const time = Date.parse(at)
  if (Number.isNaN(time)) return undefined
  const zone = machineZone()
  const parts = new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    ...(zone === undefined ? {} : { timeZone: zone }),
  }).formatToParts(time)
  const part = (type: string) => parts.find(p => p.type === type)?.value ?? ''
  return `as of ${part('weekday')} ${part('day')} ${part('month')} ${part('hour')}:${part('minute')}`
}

/** A calendar day (YYYY-MM-DD) as its parts; the reply's days are already the person's own. */
function dayOf(day: string): { weekday: string; date: number; month: string; year: number } | undefined {
  if (!isDay(day)) return undefined
  const [year, month, date] = day.split('-').map(Number) as [number, number, number]
  const at = new Date(Date.UTC(year, month - 1, date))
  if (at.getUTCMonth() !== month - 1) return undefined
  return { weekday: WEEKDAYS[at.getUTCDay()]!, date, month: MONTHS[month - 1]!, year }
}

/** "Thu 8 Oct". */
export function dayName(day: string): string | undefined {
  const parts = dayOf(day)
  return parts === undefined ? undefined : `${parts.weekday} ${parts.date} ${parts.month}`
}

/** "last moved 2 Sep", with the year when it is not today's. */
export function movedLabel(day: string, today: string): string | undefined {
  const parts = dayOf(day)
  if (parts === undefined) return undefined
  const isThisYear = dayOf(today)?.year === parts.year
  return `last moved ${parts.date} ${parts.month}${isThisYear ? '' : ` ${parts.year}`}`
}

/** "15 need you · 3 waiting on others · 1 coming up · 197 later". */
export const countsLine = (counts: PlateCounts) =>
  [
    `${counts.now} ${counts.now === 1 ? 'needs' : 'need'} you`,
    `${counts.waiting} waiting on others`,
    `${counts.coming} coming up`,
    `${counts.later} later`,
  ].join(DOT)

/** A member's name from the reply's people, on one line; none when the reply has no name. */
function nameOf(people: Record<string, string>, who: number): string | undefined {
  const name = textOf(people[String(who)])
  return name === undefined ? undefined : oneLine(name)
}

/** A card's tag: its words, the row field they are read from, and its colour. */
type Tag = { text: string; source: string; tone: string }

/**
 * A card's tag, from the row's own fields and never from the plain words: how late, how long it
 * has waited on the person, started, on whom it waits and how long, or when it is due; "(A GUESS)"
 * where the fact it states was read from words and is unsure.
 */
export function tagOf(row: PlateRow, people: Record<string, string>): Tag | undefined {
  const guess = (flag: unknown) => (flag === true ? ' (A GUESS)' : '')
  const days = (n: number) => `${n} ${n === 1 ? 'DAY' : 'DAYS'}`
  const since = isNumber(row.since_days) && row.since_days >= 0 ? `${DOT}${row.since_days === 0 ? 'TODAY' : days(row.since_days)}` : ''
  const due = isDay(row.due) ? dayName(row.due) : undefined
  switch (row.why) {
    case 'late': {
      const late = isNumber(row.days_late) && row.days_late > 0 ? `${days(row.days_late)} LATE` : 'LATE'
      return { text: `${late}${guess(row.due_suggested)}`, source: 'row.days_late', tone: 'red' }
    }
    case 'today':
      return { text: `DUE TODAY${guess(row.due_suggested)}`, source: 'row.why', tone: 'yellow' }
    case 'tomorrow':
      return { text: `DUE TOMORROW${guess(row.due_suggested)}`, source: 'row.why', tone: 'yellow' }
    case 'waiting_on_you':
      return { text: `WAITING ON YOU${since}${guess(row.waiting_suggested)}`, source: 'row.since_days', tone: 'yellow' }
    case 'started':
      return { text: 'STARTED', source: 'row.why', tone: 'green' }
    case 'waiting':
    case 'handed': {
      const waitsOn = isNumber(row.on) ? nameOf(people, row.on) : typeof row.on === 'string' ? textOf(oneLine(row.on)) : undefined
      const head = waitsOn === undefined ? 'WAITING' : `ON ${waitsOn.toUpperCase()}`
      const unsure = row.why === 'handed' ? row.doer_suggested : row.waiting_suggested
      return { text: `${head}${since}${guess(unsure)}`, source: 'row.on', tone: 'magenta' }
    }
    case 'due':
    default:
      return due === undefined
        ? undefined
        : { text: `DUE ${due.toUpperCase()}${guess(row.due_suggested)}`, source: 'row.due', tone: 'cyan' }
  }
}

/**
 * A card's dim line: what it is part of, who it is from, when it last moved, each where known, and
 * "maybe yours (a guess)" where the board is unsure the item is the person's to do. On a handed row
 * that guess is about the member it waits on, and its tag says so.
 */
export function linePieces(row: PlateRow, plate: PlateReply): { key: string; text: string }[] {
  const pieces: { key: string; text: string }[] = []
  const part = partOf(row.part)
  if (part !== undefined) {
    pieces.push({ key: `datum:row.part:${row.id}`, text: part.unfiled === true ? 'Not filed yet' : oneLine(part.name ?? '') })
  }
  if (row.from === undefined) {
    // The reply names a writer only when it is not the person whose plate this is.
    pieces.push({ key: `datum:row.from:${row.id}`, text: 'written by you' })
  } else if (isNumber(row.from)) {
    const writer = nameOf(plate.people, row.from)
    if (writer !== undefined) pieces.push({ key: `datum:people:from:${row.id}`, text: `from ${writer}` })
  }
  const moved = isDay(row.moved) ? movedLabel(row.moved, plate.today) : undefined
  if (moved !== undefined) pieces.push({ key: `datum:row.moved:${row.id}`, text: moved })
  if (row.doer_suggested === true && row.why !== 'handed') {
    pieces.push({ key: `datum:row.doer_suggested:${row.id}`, text: 'maybe yours (a guess)' })
  }
  return pieces
}

/** The last plate this session read, as the pane holds it now. */
export function lastOf(current: PlateView): PlateReply | null {
  if (current.kind === 'shown') return current.plate
  if ('last' in current) return current.last
  return null
}
