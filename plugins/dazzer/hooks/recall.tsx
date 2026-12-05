// The Dazzer plugin's hooks module: the reminder before each message, the pick-up after a
// compaction, and the plate pane, whose words and pure helpers are in hooks/plate.tsx.
//
// ONE MODULE, IN THE SHAPE THE DIRECTORY READS. A plugin lists one module in hooks/hooks.json, and
// Anthropic's plugin directory reads $ and on only where they are passed whole to a function declared
// at the top of the same file (its check of 4 Dec 2026). So every function given $ or on is in this
// file, plate.tsx takes neither, and each hook is registered as on('event', hook) on a line of its
// own, recovering inside itself (scripts/checks/check-module-shape.mjs holds both files to this).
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
// WHAT IT REPORTS (hooks/report.tsx). Through the same Dazzer connection, never another: what a
// chat loaded, once its first message has waited, each of this plugin's own skills the engine
// opens, and each of the person's own skills Dazzer served, with how it was opened, read from what
// the module saw just before, and each verdict of the check on each act. They queue in the chat's
// own state and go to Dazzer's computer_report from a timer after a message has gone on, so a
// report never holds the chat; a Dazzer that does not list computer_report, or keeps nothing for
// this memory, clears the queue. The AI's own call to computer_report is answered here and sent
// nowhere: only the plugin reports what the computer saw.
//
// THE START OF A CHAT (hooks/start.tsx). The one report that does not wait: a chat's load goes with
// its first message, beside the recall and bounded as it is, so the lines from Dazzer's answer join
// that message: what changed since the last chat, or that the rules could not be read, the person's
// own versions standing in for Dazzer's, and their own skills not served. A Dazzer not listed when
// the wait ends gets one line saying Dazzer cannot be reached, and that showing is reported once
// Dazzer answers, once a chat, shared with the check on each act.
//
// THE CHECK ON EACH ACT (hooks/guard.tsx, hooks/act-kind.ts). Every tool call, a subagent's
// included, is read for what it does and held at the strength the person's live computer rules
// give it, read from Dazzer's answer to the chat's report. An act held to ask is refused with the
// rule's words, and the person's own next typed message decides: a prompt the engine stamped as
// theirs, with no command, never a plugin's prompt sent as theirs. Their yes is held in this
// chat's state and nowhere else; only the verdict is reported.
//
// THE LAUNCHER (hooks/launch.tsx, scripts/launch.sh). A run of the plugin's own launcher, with
// nothing chained to it, is told the SHA-256 of the version Dazzer served of its program, from the
// core the plugin carries or Dazzer's answer for the person's own skill, and runs only when the
// bytes match. Which bytes run is not whether they may: each run is held by the check as
// an act that could matter, keyed by the run itself, so the person's yes lets that one run through
// once. A program whose version the chat was not given is refused. What each run came to is
// reported as program_ran.
//
// PER SESSION. Whether a session has had its first message, and whether it was compacted since the
// last, are kept in the session's own state, never in this module's memory, which one process may
// share between sessions.
//
// Every sentence here is written in source/words.json too; scripts/generate.mjs refuses this file
// when one differs.


import { atom, read, update } from 'claude-code'
import type { EngineInterface, McpToolResult, On, PluginOptions, Register, ToolCallResult, ToolInfo, ToolMcpServer } from 'claude-code'

import {
  ACTIVE,
  answerAmong,
  answerInCall,
  asOf,
  blocksOf,
  boardsAmong,
  CONNECT,
  CONVERSATION,
  countsLine,
  dayName,
  GROUP_WORDS,
  groupName,
  groupQuestion,
  isDay,
  isNumber,
  keyOf,
  keyOfAsked,
  kinOf,
  lastOf,
  linePieces,
  machineZone,
  movedLabel,
  namesThePlate,
  neutral,
  oneLine,
  partOfKey,
  QUIET_MS,
  READ_LIMIT_MS,
  refusalOf,
  serverOf,
  settledUnready,
  SIGN_IN,
  TABS,
  tagOf,
  textOf,
  theQuestion,
  UNREADY,
  whyUnlisted,
  WORDS,
} from './plate'
import type { Answer, EngineServer } from './plate'
import { actKind, isWayFilesRun, resolvedDestination } from './act-kind'
import type { ActKind, Place } from './act-kind'
import { answerOf as yesOrNo } from './answer'
import { coreOf, fingerprintOf, inputOf, judgeAct, ruleForClass } from './guard'
import type { GuardRead, Held, Why } from './guard'
import { launchCommand, launchKey, launchRunOf, LAUNCH_UNKNOWN, MISMATCH_EXIT, programsOf, ranOf, servedOf, VERSION_IN_CHAT } from './launch'
import type { LaunchRun, Program, Served } from './launch'
import { answersAQuestion, bareName, originOf, recallSkips, typedOpenOf } from './prompt-origin'
import type { Origin } from './prompt-origin'
import { answerOf, BATCH_MOST, installedIdOf, provenanceOf, REPORT_TOOL, routeOf, sha256Hex, updatePathOf, withQueued } from './report'
import type { LastChat, Provenance, Queue, ReportEvent, Unkeyed, UpdatePath } from './report'
import { carriedOf, coreParts, ownWayOf, ownWaysOf, START_UNREACHED, startLines } from './start'
import type { OwnWay } from './start'
import type { PlateAsk, PlateGroupView, PlateLaterGroup, PlateLaterRow, PlateQuestion, PlateReply, PlateRow, PlateTab, PlateView, ServerFacts } from '../types'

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

/** The answer to the AI's own call to Dazzer's computer_report: source/words.json's reportRefusal. */
const REPORT_REFUSAL = "Only Dazzer's plugin reports this."

/** Why an act that could send or read waits: source/words.json's guardCouldMatter. */
const GUARD_COULD_MATTER = 'This could send or read outside this computer, so it waits for your yes.'
/** Why an act waits, when its rule came with no words: source/words.json's guardWaits. */
const GUARD_WAITS = 'This waits for your yes.'
/** Why an act waits while Dazzer cannot be reached: source/words.json's guardUnreached. */
const GUARD_UNREACHED = 'Dazzer cannot be reached, so your rule could not be read; say yes to go ahead once.'
/** Why an act waits while Dazzer could not read the rules: source/words.json's guardRulesUnread. */
const GUARD_RULES_UNREAD = 'Your rules could not be read; say yes to go ahead once.'
/** What the AI does with an act that waits: source/words.json's guardAsk. */
const GUARD_ASK = 'Ask the person; their own next message decides.'
/** An act a rule stops: source/words.json's guardStopped. */
const GUARD_STOPPED = 'This is stopped by your rule.'

/** The plate's one pane, by id and title. */
const PANE = 'plate'
const TITLE = 'Your plate'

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


/**
 * Whether this session has had a message from the person: only its first waits for Dazzer, and until
 * it has, neither the reminders nor the pane say Dazzer is not connected.
 */
const hadMessage = atom({ plugin: 'dazzer', key: 'hadMessage' } as const, false)
const compacted = atom({ plugin: 'dazzer', key: 'compacted' } as const, false)

// What each tool's description said of its server, kept for the session (WHICH SERVER IS DAZZER, in
// hooks/plate.tsx).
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

/** What a call gives, or undefined when it has not answered within RECALL_LIMIT_MS. The timer goes once it has. */
async function within<T>($: EngineInterface, call: Promise<T>): Promise<T | undefined> {
  let giveUp: () => void = () => {}
  const late = new Promise<undefined>(resolve => {
    giveUp = () => resolve(undefined)
  })
  const timer = $.clock.after(RECALL_LIMIT_MS, () => giveUp())
  try {
    return await Promise.race([call, late])
  } finally {
    timer.cancel()
  }
}

/**
 * Calls one Dazzer tool and gives back its words: the answer, or undefined when the call failed,
 * answered an error or nothing, or has not answered within RECALL_LIMIT_MS.
 */
async function askDazzer($: EngineInterface, server: string, tool: string, args: Record<string, unknown>): Promise<string | undefined> {
  return within(
    $,
    $.mcp.call(server, tool, args).then(
      result => (result.isError ? undefined : wordsOf(result) || undefined),
      () => undefined,
    ),
  )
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
 * none, and on a chat's first message the lines its start gains; the chat's tools as it found them,
 * which the reports then go by; and the reports already sent with this message.
 */
export async function beside($: EngineInterface, text: string, seconds: number, isFirst: boolean, wasCompacted: boolean): Promise<{ added: string[]; tools: readonly ToolInfo[]; sent: string[] }> {
  const { server, tools } = isFirst ? await waitForDazzer($, seconds) : await lookNow($)
  // The load's report goes beside the recall, so the message waits for the slower of the two.
  let starting: Promise<{ lines: string[]; sent: string[] }> = Promise.resolve({ lines: [], sent: [] })
  if (isFirst) starting = startOfChat($, server, tools)
  if (server === undefined) {
    const line = await lineWithout($, tools, isFirst)
    const start = await starting
    return { added: [line, ...start.lines], tools, sent: start.sent }
  }
  const added: string[] = []
  if (wasCompacted && dazzerServers(await toolsNow($), 'resume', await knownServers($)).includes(server)) {
    const place = await askDazzer($, server, 'resume', { thread: await $.session.id(), reply_as: 'text' })
    if (place !== undefined) added.push(place)
  }
  const query = RECALL_HOOK.replace('${prompt}', () => text)
  const answer = await askDazzer($, server, 'recall', { query, view: 'answer', limit: 10, reply_as: 'text' })
  added.push(answer ?? RECALL_LINE)
  const start = await starting
  return { added: [...added, ...start.lines], tools, sent: start.sent }
}

/**
 * A chat's start, on its first message: its load queued, and sent now when Dazzer can take it, with
 * the lines Dazzer's answer gives; with Dazzer not listed, the line saying it cannot be reached, its
 * showing queued once a chat. Whatever fails here, the message goes on with the lines it has.
 */
async function startOfChat($: EngineInterface, server: string | undefined, tools: readonly ToolInfo[]): Promise<{ lines: string[]; sent: string[] }> {
  try {
    await queueLoad($)
    if (server === undefined) {
      if (!(await read($, guardSaid)).includes(UNREACHED_NOTICE)) {
        await update($, guardSaid, (current): string[] => [...current, UNREACHED_NOTICE])
        await queueReport($, { kind: 'notice_shown', notice: 'dazzer_unreachable' })
      }
      return { lines: [START_UNREACHED], sent: [] }
    }
    const reporter = dazzerServers(tools, REPORT_TOOL, await knownServers($))[0]
    const load = (await read($, reports)).events.filter(one => one.kind === 'chat_loaded')
    if (reporter === undefined || load.length === 0) return { lines: [], sent: [] }
    const answered = await sendBatch($, reporter, load)
    return { lines: answered === undefined ? [] : startLines(answered.blocks), sent: load.map(one => one.event_key) }
  } catch {
    return { lines: [], sent: [] }
  }
}

// ---------------------------------------------------------------------------------------------
// WHAT IT REPORTS. The shapes and the pure helpers are in hooks/report.tsx; everything that reads
// or writes the session, the store or Dazzer is here.

const reports = atom({ plugin: 'dazzer', key: 'reports' } as const, { events: [], made: 0 } as Queue)
/** How the person's latest prompt in this chat was stamped; null before the chat's first. */
const lastOrigin = atom({ plugin: 'dazzer', key: 'lastOrigin' } as const, null as Origin | null)
/** The plugin skills a Skill tool call names while that call is in flight. */
const skillCalls = atom({ plugin: 'dazzer', key: 'skillCalls' } as const, [] as string[])
/** When the module started in this chat, by the computer's clock. */
const startedAt = atom({ plugin: 'dazzer', key: 'startedAt' } as const, null as string | null)
/** The person's own skills this chat's connection was listed, from Dazzer's answer to its load. */
const ownWays = atom({ plugin: 'dazzer', key: 'ownWays' } as const, [] as OwnWay[])
/** The programs of the person's own skills, at the versions this chat was given, from Dazzer's last answer. */
const programs = atom({ plugin: 'dazzer', key: 'programs' } as const, [] as Program[])

/** The store's record of the last chat on this computer, kept apart per provenance. */
const LAST_CHAT = 'last_chat'
/** The store's random key for this computer, made once and only ever sent as its hash. */
const INSTALL_KEY = 'install_key'

/** Adds one event to the chat's queue, keyed by the session, its kind and a count. */
async function queueReport($: EngineInterface, event: Unkeyed): Promise<void> {
  const id = await $.session.id()
  let made = 0
  await update($, reports, (queue): Queue => {
    made = queue.made + 1
    return { ...queue, made }
  })
  const keyed = { ...event, event_key: await sha256Hex(`${id}\n${event.kind}\n${made}`), session_hash: await sha256Hex(id) } as ReportEvent
  await update($, reports, (queue): Queue => withQueued(queue, keyed))
}

/** The plugin's version, from the listing the generator writes; undefined when it cannot be read. */
async function pluginVersion($: EngineInterface): Promise<string | undefined> {
  try {
    const version = JSON.parse(await $.fs.read(`${$.plugin.root}/.claude-plugin/plugin.json`)).version
    return typeof version === 'string' ? version : undefined
  } catch {
    return undefined
  }
}

/** Where the plugin came from: the engine's id for it in its own record of installed plugins. */
async function pluginProvenance($: EngineInterface): Promise<Provenance> {
  try {
    const { configRoot } = await $.session.info()
    if (configRoot === undefined) return 'unknown'
    const record = JSON.parse(await $.fs.read(`${configRoot}/plugins/installed_plugins.json`))
    return provenanceOf(installedIdOf(record, $.plugin.name, $.plugin.root))
  } catch {
    return 'unknown'
  }
}

/** The skills the plugin carries, by folder name: carried, never said to be loaded. */
async function skillsCarried($: EngineInterface): Promise<{ name: string }[]> {
  try {
    return (await $.fs.list(`${$.plugin.root}/skills`)).filter(entry => entry.kind === 'dir').map(entry => ({ name: entry.name }))
  } catch {
    return []
  }
}

/**
 * This computer's hashed key and how the plugin reached `version` since the last chat of the same
 * provenance here, which this chat then becomes; a store that cannot be read says unknown.
 */
async function installFacts($: EngineInterface, provenance: Provenance, version: string | undefined, sessionHash: string): Promise<{ install_hash?: string; update_path: UpdatePath }> {
  try {
    let key = await $.store.get(INSTALL_KEY)
    if (typeof key !== 'string') {
      key = crypto.randomUUID()
      await $.store.set(INSTALL_KEY, key)
    }
    const kept = await $.store.get(LAST_CHAT)
    const lasts = (kept !== null && typeof kept === 'object' ? kept : {}) as Record<string, LastChat>
    const updatePath = updatePathOf(Object.hasOwn(lasts, provenance) ? lasts[provenance] : undefined, version)
    if (version !== undefined) await $.store.set(LAST_CHAT, { ...lasts, [provenance]: { plugin_version: version, session_hash: sessionHash } })
    return { install_hash: await sha256Hex(String(key)), update_path: updatePath }
  } catch {
    return { update_path: 'unknown' }
  }
}

/** Queues what this chat loaded: the plugin, where it came from, how it got here, what it carries. */
async function queueLoad($: EngineInterface): Promise<void> {
  const version = await pluginVersion($)
  const provenance = await pluginProvenance($)
  const facts = await installFacts($, provenance, version, await sha256Hex(await $.session.id()))
  let appVersion: string | undefined
  try {
    appVersion = (await $.session.version()).version
  } catch {
    appVersion = undefined
  }
  const started = await read($, startedAt)
  await queueReport($, {
    kind: 'chat_loaded',
    ...(appVersion === undefined ? {} : { app_version: appVersion }),
    plugin_provenance: provenance,
    ...facts,
    ...(started === null ? {} : { started_at: started }),
    parts: [...(version === undefined ? [] : [{ name: `plugin:${$.plugin.name}`, version }]), ...coreParts()],
    skills_carried: (await skillsCarried($)).map(skill => ({ ...skill, ...carriedOf(skill.name) })),
  })
}

/** Queues one of the plugin's own skills opened, with how it was opened. */
async function queueOpen($: EngineInterface, opened: string): Promise<void> {
  const skill = bareName(opened)
  const origin = await read($, lastOrigin)
  const typed = origin !== null && typedOpenOf(origin, skill)
  // One typed command opens its skill once: a later open in the same turn is not typed again.
  if (typed) await update($, lastOrigin, current => (current === null ? null : { ...current, command: null }))
  await queueReport($, { kind: 'skill_opened', skill, plugin: 'dazzer', route: routeOf(skill, await read($, skillCalls), typed, origin !== null), ...carriedOf(skill) })
}

/** Queues one of the person's own skills Dazzer served, when its answer names it, with how it was opened and no version. */
async function queueOwnOpen($: EngineInterface, skill: string): Promise<void> {
  const way = ownWayOf(await read($, ownWays), skill)
  if (way === undefined) return
  const origin = await read($, lastOrigin)
  const typed = origin !== null && typedOpenOf(origin, skill)
  if (typed) await update($, lastOrigin, current => (current === null ? null : { ...current, command: null }))
  await queueReport($, { kind: 'skill_opened', skill, source: 'own', way_key: way.key, route: routeOf(skill, await read($, skillCalls), typed, origin !== null) })
}

/** Notes a /plugin or /reload-plugins in every last chat kept, so the next chat says by_command. */
async function notePluginCommand($: EngineInterface): Promise<void> {
  const kept = await $.store.get(LAST_CHAT)
  if (kept === null || typeof kept !== 'object') return
  const marked = Object.fromEntries(Object.entries(kept).map(([from, last]) => [from, { ...(last as LastChat), plugin_command_since_last_chat: true }]))
  await $.store.set(LAST_CHAT, marked)
}

/**
 * Sends one batch to Dazzer's computer_report and keeps what Dazzer answered: the events it is done
 * with leave the queue, and its answer to a load is kept for the check and the person's own skills.
 * Gives the answer's blocks, and whether more may go; undefined when it failed, said nothing
 * readable, or has not answered within RECALL_LIMIT_MS, and then the batch stays queued.
 */
async function sendBatch($: EngineInterface, reporter: string, batch: ReportEvent[]): Promise<{ blocks: string[]; more: boolean } | undefined> {
  const result = await within($, $.mcp.call(reporter, 'computer_report', { events: batch }).catch(() => undefined))
  if (result === undefined || result.isError) return undefined
  const blocks = blocksOf(result)
  const answer = answerOf(blocks)
  if (answer === undefined) return undefined
  // The reply to a chat's load says whether the memory is on the core and its live rules; a
  // Dazzer that answers a load and says nothing of a core predates it, and holds nothing here.
  const core = coreOf(blocks)
  const loaded = batch.some(one => one.kind === 'chat_loaded')
  if (core !== undefined || loaded) await update($, guardRead, () => core ?? { on: 'off', rules: [] })
  const ways = ownWaysOf(blocks)
  if (ways !== undefined || loaded) await update($, ownWays, (): OwnWay[] => ways ?? [])
  const listed = programsOf(blocks)
  if (listed !== undefined || loaded) await update($, programs, (): Program[] => listed ?? [])
  if (answer.notRecorded) await update($, reports, (queue): Queue => ({ ...queue, events: [] }))
  else await update($, reports, (queue): Queue => ({ ...queue, events: queue.events.filter(one => !answer.done.has(one.event_key)) }))
  return { blocks, more: !answer.notRecorded && answer.done.size > 0 }
}

/**
 * Sends the queue to Dazzer's computer_report, a batch at a time, while Dazzer keeps answering for
 * some of it. Dazzer not listed: the reports wait. Dazzer listed without computer_report, or
 * keeping nothing for this memory: the queue is cleared. A key answered not_kept stays and goes
 * again; one already sent with this message waits for the next.
 */
async function sendReports($: EngineInterface, tools: readonly ToolInfo[], sent: readonly string[]): Promise<void> {
  const known = await knownServers($)
  const reporter = dazzerServers(tools, REPORT_TOOL, known)[0]
  if (reporter === undefined) {
    if (dazzerServers(tools, 'recall', known).length > 0) await update($, reports, (queue): Queue => ({ ...queue, events: [] }))
    return
  }
  for (;;) {
    await keepOnRules($)
    const batch = (await read($, reports)).events.filter(one => isSendable(one) && !sent.includes(one.event_key)).slice(0, BATCH_MOST).map(sendable)
    if (batch.length === 0) return
    const answered = await sendBatch($, reporter, batch)
    if (answered?.more !== true) return
  }
}

/**
 * After a message has gone on: whatever waits, by the tools the message found listed, so reporting
 * looks for Dazzer no more often than the message did; what went with the message waits for the next.
 */
async function reportAfterMessage($: EngineInterface, tools: readonly ToolInfo[] | undefined, sent: readonly string[]): Promise<void> {
  await sendReports($, tools ?? (await toolsNow($)), sent)
}

/** Whether an event can go to Dazzer now: a verdict or a check goes only once it names its rule. */
function isSendable(event: ReportEvent): boolean {
  return !((event.kind === 'verdict' || event.kind === 'check_could_not_run') && event.guardrail === null)
}

/** An event as Dazzer's shape keeps it: a check's own note of its act's class stays here. */
function sendable(event: ReportEvent): ReportEvent {
  if (event.kind !== 'check_could_not_run') return event
  const { act_class: _kept, ...sent } = event
  return sent
}

/**
 * Once Dazzer's answer names the rules, each verdict and check kept while none could be read is
 * kept on the rule that applies to its act's class, or let go when none does; a memory off the
 * core records none of them.
 */
async function keepOnRules($: EngineInterface): Promise<void> {
  const rules = await read($, guardRead)
  if (rules === null) return
  const ruled = (event: ReportEvent): ReportEvent | undefined => {
    if ((event.kind !== 'verdict' && event.kind !== 'check_could_not_run') || event.guardrail !== null) return event
    const kind = event.act_class
    const key = rules.on === 'off' || kind === undefined ? undefined : ruleForClass(rules, kind)
    return key === undefined ? undefined : { ...event, guardrail: key }
  }
  await update($, reports, (queue): Queue => ({ ...queue, events: queue.events.flatMap(event => ruled(event) ?? []) }))
}

// ---------------------------------------------------------------------------------------------
// THE CHECK ON EACH ACT. What an act is and where its writes land are in hooks/act-kind.ts, how it
// is held in hooks/guard.tsx, how an answer is read in hooks/answer.ts; everything that reads or
// writes the session or the engine is here.

/** Dazzer's last answer about the core and the live rules; null until one is read. */
const guardRead = atom({ plugin: 'dazzer', key: 'guardRead' } as const, null as GuardRead | null)
/** The act asked about, waiting for the person's own next message. */
type Waiting = { key: string; server?: string; kind: ActKind; rule: string | null; why?: Why; label: string }
const guardWaiting = atom({ plugin: 'dazzer', key: 'guardWaiting' } as const, null as Waiting | null)
/** The yeses the person gave in this chat: each act's fingerprint, once, and each server read. */
type Yes = { acts: string[]; servers: string[] }
const guardYes = atom({ plugin: 'dazzer', key: 'guardYes' } as const, { acts: [], servers: [] } as Yes)
/** The checks and notices already reported in this chat, each once. */
const guardSaid = atom({ plugin: 'dazzer', key: 'guardSaid' } as const, [] as string[])
/** The notice that Dazzer cannot be reached, in guardSaid: shown on the first message or by the check, reported once. */
const UNREACHED_NOTICE = 'notice:dazzer_unreachable'

/** The engine's facts the act is read against: the chat's folder, the home folder, the plugin's own, by their real paths. */
async function placeNow($: EngineInterface): Promise<Place> {
  const stat = (path: string) => $.fs.stat(path, { resolve: true })
  let platform: string | undefined
  let home: string | undefined
  let cwd = '/'
  try {
    platform = (await $.session.info()).platform
  } catch {
    platform = undefined
  }
  try {
    home = await $.env.get('HOME')
  } catch {
    home = undefined
  }
  try {
    cwd = await $.session.cwd()
  } catch {
    // A relative path is then read from the top, and a write there is judged as such.
  }
  const bare: Place = { cwd, home, pluginRoot: $.plugin.root, caseFolds: platform === 'macos' || platform === 'windows', stat }
  const root = await resolvedDestination($.plugin.root, bare)
  const realHome = home === undefined ? 'unresolved' : await resolvedDestination(home, bare)
  return { ...bare, home: realHome === 'unresolved' ? home : realHome, pluginRoot: root === 'unresolved' ? $.plugin.root : root, pluginPath: $.plugin.root }
}

/** Queues a verdict on one act. */
async function queueVerdict($: EngineInterface, act: Waiting, strength: 'note' | 'ask' | 'stop', verdict: 'stopped' | 'asked' | 'let_through_with_yes' | 'noted', said?: { answer: 'yes' | 'no' | 'unclear'; language?: string }): Promise<void> {
  await queueReport($, {
    kind: 'verdict',
    guardrail: act.rule,
    strength,
    verdict,
    act_fingerprint: act.key,
    tool_label: act.label,
    act_class: act.kind,
    act_ran: verdict === 'noted' || verdict === 'let_through_with_yes',
    ...(act.why === undefined ? {} : { why: act.why }),
    ...(said === undefined ? {} : { answer: said.answer }),
    ...(said?.language === undefined ? {} : { answer_language: said.language }),
    occurred_at: new Date(await $.clock.now()).toISOString(),
  })
}

/** Queues each check that could not run, and the notice that Dazzer cannot be reached, once a chat. */
async function queueChecks($: EngineInterface, held: Held, kind: ActKind): Promise<void> {
  const said = await read($, guardSaid)
  const fresh = held.checks.filter(check => !said.includes(`${check.why}:${check.guardrail ?? ''}`))
  const notice = held.why === 'dazzer_unreachable' && !said.includes(UNREACHED_NOTICE)
  if (fresh.length === 0 && !notice) return
  await update($, guardSaid, (current): string[] => [...current, ...fresh.map(check => `${check.why}:${check.guardrail ?? ''}`), ...(notice ? [UNREACHED_NOTICE] : [])])
  for (const check of fresh) await queueReport($, { kind: 'check_could_not_run', guardrail: check.guardrail, why: check.why, ...(check.guardrail === null ? { act_class: kind } : {}) })
  if (notice) await queueReport($, { kind: 'notice_shown', notice: 'dazzer_unreachable' })
}

/** A launcher run let through: what program_ran reports of it once it has run. */
type Launched = { way_key: string; way_version: string; path: string }

/** The fingerprint of the bytes of the file a launcher argument names; null when it names none. */
async function bytesOf($: EngineInterface, arg: string, place: Place): Promise<string | null> {
  const real = await resolvedDestination(arg, place)
  if (real === 'unresolved') return null
  // What is not there, or cannot be looked at, is no file: the argument's words are still the key's.
  const stat = await place.stat(real).catch(() => undefined)
  if (stat?.kind !== 'file') return null
  // The bytes as the engine hands them over, base64: one fingerprint for one content.
  return sha256Hex((await $.fs.read(real, { as: 'bytes' })).base64)
}

/** A run of the plugin's own launcher: the run, the version this chat was given, and the run's own key. */
async function launchNow($: EngineInterface, command: string, wide: boolean, place: Place): Promise<{ run: LaunchRun; served?: Served; key?: string } | undefined> {
  const run = launchRunOf(command, [place.pluginRoot, ...(place.pluginPath === undefined ? [] : [place.pluginPath])])
  if (run === undefined) return undefined
  const served = servedOf(run.way, run.path, await read($, programs))
  if (served === undefined) return { run }
  const bytes: (string | null)[] = []
  for (const arg of run.args) bytes.push(await bytesOf($, arg, place))
  return { run, served, key: await launchKey(run, served.version, wide, bytes) }
}

/** Queues what a launcher run came to. */
async function queueProgramRan($: EngineInterface, launched: Launched, outcome: 'worked' | 'refused_mismatch' | 'failed', exitCode: number): Promise<void> {
  await queueReport($, { kind: 'program_ran', ...launched, outcome, exit_code: exitCode })
}

/**
 * Judges one tool call before it runs: what to answer the AI instead, or the input to run it with;
 * the input unchanged to let it run as it came. Whatever fails while reading the act asks. A run of
 * the launcher passes told its version, with what program_ran reports of it.
 */
async function guardCall($: EngineInterface, e: Record<string, unknown>): Promise<{ deny?: string; input?: Record<string, unknown>; launched?: Launched }> {
  const tool = String(e.tool)
  const input = inputOf(e)
  const tools = await toolsNow($)
  const known = await knownServers($)
  const parts = serverOf(tool)
  const dazzer = parts !== undefined && kinOf(parts.server, known, tools) === 'dazzer'
  const rules = await read($, guardRead)
  let place: Place | undefined
  const placeOf = async () => (place ??= await placeNow($))
  // A run of the launcher is the run itself, whatever the rules: with no version this chat was
  // given it is refused, and it runs only told the version served.
  const wide = rules?.programYesScope === VERSION_IN_CHAT
  // Only a command naming the launcher is read for one, so no other call waits on reading the place.
  const launch = tool === 'Bash' && typeof input.command === 'string' && input.command.includes('/scripts/launch.sh') ? await launchNow($, input.command, wide, await placeOf()) : undefined
  if (launch !== undefined && launch.served === undefined) {
    await queueProgramRan($, { way_key: launch.run.way, way_version: 'unknown', path: launch.run.path }, 'refused_mismatch', MISMATCH_EXIT)
    return { deny: LAUNCH_UNKNOWN }
  }
  const pass =
    launch?.served === undefined
      ? {}
      : { input: { ...e, command: launchCommand(String(input.command), launch.served.sha256, $.plugin.root) }, launched: { way_key: launch.run.way, way_version: launch.served.version, path: launch.run.path } }
  // A Dazzer that lists no computer_report predates the core: nothing is checked or recorded.
  if (dazzer || (dazzerServers(tools, 'recall', known).length > 0 && dazzerServers(tools, REPORT_TOOL, known).length === 0)) return pass
  if (rules?.on === 'off') return pass
  const listed = tools.find(one => one.name === tool)
  let kind: ActKind
  let failed = false
  try {
    // Identity is not permission: a checked program can send or read like any other.
    kind = launch !== undefined ? 'could_matter' : await actKind({ name: tool, description: listed?.description ?? '', mcp: listed?.mcp ?? parts !== undefined, dazzer }, input, placeOf)
  } catch {
    kind = 'could_matter'
    failed = true
  }
  const key = launch?.key ?? (await fingerprintOf(tool, input))
  const yes = await read($, guardYes)
  let held = judgeAct({ kind, ...(parts === undefined ? {} : { server: parts.server }), text: JSON.stringify(input) }, key, { read: rules, yes })
  if (failed && held.strength !== 'none') held = { ...held, why: 'classifier_failed', checks: [...held.checks, { guardrail: held.rule, why: 'classifier_failed' }] }
  const act: Waiting = { key, ...(parts === undefined ? {} : { server: parts.server }), kind, rule: held.rule, ...(held.why === undefined ? {} : { why: held.why }), label: tool }

  // A yes is used up by the act it let through; an operator's wider scope keeps a program version's for the chat.
  if (held.byYes === 'act' && !(launch !== undefined && wide)) await update($, guardYes, (current): Yes => ({ ...current, acts: current.acts.filter(one => one !== key) }))
  if (held.byYes !== undefined || held.strength === 'none' || held.strength === 'note') {
    if (held.strength === 'note') await queueVerdict($, act, 'note', 'noted')
    await queueChecks($, held, kind)
    if (launch !== undefined) return pass
    // The plugin's own manifest program finds its files under the plugin's folder.
    if (tool === 'Bash' && kind === 'local' && typeof input.command === 'string' && isWayFilesRun(input.command, await placeOf())) {
      return { input: { ...e, command: `CLAUDE_PLUGIN_ROOT='${$.plugin.root.replaceAll("'", "'\\''")}' ${input.command}` } }
    }
    return {}
  }
  await queueChecks($, held, kind)
  if (held.strength === 'stop') {
    await queueVerdict($, act, 'stop', 'stopped')
    return { deny: `${held.words === undefined ? '' : `${held.words} `}${GUARD_STOPPED}` }
  }
  await update($, guardWaiting, () => act)
  await queueVerdict($, act, 'ask', 'asked')
  const why =
    held.why === 'dazzer_unreachable'
      ? GUARD_UNREACHED
      : held.why === 'rules_unreadable'
        ? GUARD_RULES_UNREAD
        : kind === 'could_matter' || held.why === 'classifier_failed'
          ? GUARD_COULD_MATTER
          : (held.words ?? GUARD_WAITS)
  return { deny: `${why} ${GUARD_ASK}` }
}

/**
 * The person's own message, when an act waits: their yes lets that act through once (a read, that
 * server's reads for the rest of the chat); a no, or a message the lists do not read, leaves it
 * held. Any prompt that is not the person's own typed words leaves the act waiting.
 */
async function answerWaiting($: EngineInterface, text: string, origin: Origin): Promise<void> {
  const waiting = await read($, guardWaiting)
  if (waiting === null || !answersAQuestion(origin)) return
  const said = yesOrNo(text)
  await update($, guardWaiting, () => null)
  if (said.answer === 'yes') {
    await update($, guardYes, (current): Yes =>
      waiting.kind === 'read_other_tool' && waiting.server !== undefined ? { ...current, servers: [...current.servers, waiting.server] } : { ...current, acts: [...current.acts, waiting.key] },
    )
  }
  await queueVerdict($, waiting, 'ask', said.answer === 'yes' ? 'let_through_with_yes' : 'asked', said)
}

/** Whether a tool is Dazzer's computer_report, which only this module may call. */
async function isDazzerReport($: EngineInterface, tool: string): Promise<boolean> {
  const parts = serverOf(tool)
  return parts?.tool === REPORT_TOOL && kinOf(parts.server, await knownServers($), await toolsNow($)) === 'dazzer'
}

// ---------------------------------------------------------------------------------------------
// THE PLATE PANE. What it draws and when is told in hooks/plate.tsx, which holds its words and its
// pure helpers; everything that reads or writes the session is here, in the one module.

const view = atom({ plugin: 'dazzer', key: 'view' } as const, { kind: 'unasked' } as PlateView)
const asked = atom({ plugin: 'dazzer', key: 'asked' } as const, {} as Record<string, PlateAsk>)
const talks = atom({ plugin: 'dazzer', key: 'talks' } as const, {} as Record<string, PlateAsk>)
const boards = atom({ plugin: 'dazzer', key: 'boards' } as const, [] as string[])
const source = atom({ plugin: 'dazzer', key: 'source' } as const, null as string | null)
const question = atom({ plugin: 'dazzer', key: 'question' } as const, { state: 'none' } as PlateQuestion)
const refusedHere = atom({ plugin: 'dazzer', key: 'refusedHere' } as const, false)
const runningTurn = atom({ plugin: 'dazzer', key: 'runningTurn' } as const, null as string | null)
const tab = atom({ plugin: 'dazzer', key: 'tab' } as const, 'now' as PlateTab)
const openCard = atom({ plugin: 'dazzer', key: 'openCard' } as const, null as number | null)
const openGroup = atom({ plugin: 'dazzer', key: 'openGroup' } as const, null as string | null)
const groups = atom({ plugin: 'dazzer', key: 'groups' } as const, {} as Record<string, PlateGroupView>)
const plateHeld = atom({ plugin: 'dazzer', key: 'plateHeld' } as const, false)

/** The newest plate read; an older one that answers late changes nothing. */
let newestRead = 0
/** Plate reads the person started that are still on their way; a track's read never overtakes one. */
let personReads = 0
/** The newest read of each later group, by its key; an older one that answers late changes nothing. */
const newestGroupRead = new Map<string, number>()
let groupReadsMade = 0
/** Main-loop turns started this session, so a later check can tell whether one has started since. */
let turnsStarted = 0
/** Questions put this session: each question's own number. */
let questionsPut = 0

/** The line the pane shows when the engine refuses it in a way asking cannot cure. */
const NOT_ALLOWED = 'Claude Code does not let the pane read your plate here.'

/** Sets one later group's view. */
function setGroup($: EngineInterface, key: string, groupView: PlateGroupView): Promise<unknown> {
  return update($, groups, (current): Record<string, PlateGroupView> => ({ ...current, [key]: groupView }))
}

/**
 * Shows a plate. A row's done stays where it stood while its item is still on the plate, and is
 * forgotten once a plate arrives without it; its talk is offered again by every plate that arrives.
 * A later group whose count changed (or that is no longer listed) loses its kept rows, and closes.
 */
async function show($: EngineInterface, plate: PlateReply, server: string, named: boolean): Promise<void> {
  const onPlate = new Set([...plate.now, ...plate.waiting, ...plate.coming].map(row => String(row.id)))
  await update($, asked, (current): Record<string, PlateAsk> =>
    Object.fromEntries(Object.entries(current).filter(([id]) => onPlate.has(id))),
  )
  await update($, talks, (current): Record<string, PlateAsk> =>
    Object.fromEntries(Object.entries(current).filter(([id, state]) => onPlate.has(id) && state === 'sending')),
  )
  const counts = new Map((plate.later_groups ?? []).map(group => [keyOf(group), group.count]))
  const stale = Object.entries(await read($, groups))
    .filter(([key, state]) => state.kind === 'rows' && counts.get(key) !== state.count)
    .map(([key]) => key)
  if (stale.length > 0) {
    await update($, groups, (current): Record<string, PlateGroupView> =>
      Object.fromEntries(
        Object.entries(current).filter(([key, state]) => !(stale.includes(key) && state.kind === 'rows' && counts.get(key) !== state.count)),
      ),
    )
    await update($, openGroup, current => (current !== null && stale.includes(current) ? null : current))
  }
  await update($, source, () => server)
  await update($, plateHeld, () => false)
  await update($, view, (): PlateView => ({ kind: 'shown', plate, server, named }))
}

/** What one plate read found, before the pane shows it, and the boards it found on the way. */
type Found = { servers?: string[] } & (
  | { kind: 'plate'; plate: PlateReply; server: string; named: boolean }
  | { kind: 'refused' }
  | { kind: 'blocked' }
  | { kind: 'absent' }
  | { kind: 'unready'; signIn: boolean }
  | { kind: 'off' }
  | { kind: 'failed' }
)

/** Finds the board among the connected tools and asks it for the plate; changes nothing. */
async function findThePlate($: EngineInterface): Promise<Found> {
  let servers: string[]
  let tools: readonly ToolInfo[]
  const known = await knownServers($)
  try {
    tools = await $.tool.list()
    servers = boardsAmong(tools, known)
  } catch {
    return { kind: 'failed' }
  }
  if (servers.length === 0) {
    const why = whyUnlisted(tools, await engineServers($), known)
    // Until the person has sent the chat a message, no Dazzer may only mean not listed yet, as the
    // reminders read it on a first message (third review of PR 53).
    return why === 'absent' && (await read($, hadMessage))
      ? { kind: 'absent', servers }
      : { kind: 'unready', signIn: why === 'sign-in', servers }
  }
  const zone = machineZone()
  const args = { query: WORDS, view: 'plate', ...(zone === undefined ? {} : { time_zone: zone }), conversation: CONVERSATION }
  let isRefused = false
  let isBlocked = false
  let isFailed = false
  let isOff = false
  for (const server of servers) {
    let words: string
    try {
      const result = await $.mcp.call(server, 'recall', args)
      const blocks = blocksOf(result)
      const answer = result.isError ? undefined : answerAmong(blocks)
      if (answer?.kind === 'plate') return { kind: 'plate', plate: answer.plate, server, named: servers.length > 1, servers }
      // Answered, and not with a plate: Dazzer was reached and gave no plate, which the pane
      // cannot show. An error the board itself answered is the board's word, never the engine
      // refusing the pane.
      if (!result.isError) {
        isFailed = true
        continue
      }
      words = blocks.join('\n')
    } catch (error) {
      words = error instanceof Error ? error.message : String(error)
      const refusal = refusalOf(words)
      if (refusal !== undefined) {
        if (refusal === 'classifier') isRefused = true
        else isBlocked = true
        continue
      }
    }
    if (namesThePlate(words)) isOff = true
    else isFailed = true
  }
  if (isRefused) return { kind: 'refused', servers }
  if (isBlocked) return { kind: 'blocked', servers }
  // Dazzer is listed here, so whatever it answered, it is never called absent.
  return { kind: isOff && !isFailed ? 'off' : 'failed', servers }
}

/**
 * Lifts every wait on the AI once the one question slot is free: the plate's line goes, and a
 * group that was waiting closes, so its Open asks again on the person's next press.
 */
async function releaseHolds($: EngineInterface): Promise<void> {
  await update($, plateHeld, () => false)
  const held = Object.entries(await read($, groups))
    .filter(([, state]) => state.kind === 'held')
    .map(([key]) => key)
  if (held.length === 0) return
  await update($, groups, (current): Record<string, PlateGroupView> =>
    Object.fromEntries(Object.entries(current).filter(([key]) => !held.includes(key))),
  )
  await update($, openGroup, current => (current !== null && held.includes(current) ? null : current))
}

/**
 * Ends the question that is out, by its own number: answered (what it asked for has been drawn),
 * unanswered (its turn ended with nothing), or unsent (the session did not take it). The slot is
 * then free. A question that is no longer the one out is left alone, so a press that saw an older
 * question can never end the one another press has just put.
 */
async function endQuestion($: EngineInterface, how: 'answered' | 'unanswered' | 'unsent', id: number | undefined): Promise<void> {
  let ended = null as PlateQuestion | null
  await update($, question, (current): PlateQuestion => {
    const isIt = current.state !== 'none' && current.id === id
    ended = isIt ? current : null
    return isIt ? { state: 'none' } : current
  })
  if (ended === null || ended.state === 'none') return
  const out = ended
  if (how !== 'answered') {
    const kind = how
    const group = out.group
    if (group === undefined) {
      await update($, view, (current): PlateView =>
        current.kind === 'asking' || current.kind === 'asked' ? { kind, last: current.last } : current,
      )
    } else {
      await update($, groups, (current): Record<string, PlateGroupView> => {
        const now = current[group]
        return now?.kind === 'asking' || now?.kind === 'asked' ? { ...current, [group]: { kind } } : current
      })
    }
  }
  await releaseHolds($)
}

/**
 * The number of the question out when it is lost: taken by the session, held by no turn, the
 * session idle, and the turn it waited behind ended more than QUIET_MS ago. Queued behind a turn
 * the person then cancelled, it never runs, and would otherwise keep every later press from asking.
 */
async function lostQuestion($: EngineInterface): Promise<number | undefined> {
  const out = await read($, question)
  if (out.state !== 'waiting' || out.turnId !== null || out.behindEndedAt === undefined) return undefined
  if ((await read($, runningTurn)) !== null) return undefined
  return (await $.clock.now()) - out.behindEndedAt > QUIET_MS ? out.id : undefined
}

/**
 * Ends a question a turn held only tentatively, once QUIET_MS has passed after that turn with no
 * turn starting: had that turn been one queued ahead of it, the question's own would have started.
 */
async function endIfQuiet($: EngineInterface, id: number | undefined, startedAtEnd: number): Promise<void> {
  const out = await read($, question)
  if (out.state === 'none' || out.id !== id || out.turnId !== null || turnsStarted !== startedAtEnd) return
  await endQuestion($, 'unanswered', id)
}

/**
 * Puts one question to the person's AI, for a read the person started that the engine refused:
 * the plate's, or a later group's (`group`). One question at a time: while another is out, nothing
 * is sent and the pane says it waits on the AI. The question goes from a timer, outside the
 * dispatch that asked, so it never waits on a turn that dispatch holds.
 */
async function askTheAI($: EngineInterface, text: string, group?: string): Promise<void> {
  // A question that will never run frees the slot for this press: that question, by its number.
  const lost = await lostQuestion($)
  if (lost !== undefined) await endQuestion($, 'unanswered', lost)
  questionsPut += 1
  const id = questionsPut
  let isNew = false
  await update($, question, (current): PlateQuestion => {
    isNew = current.state === 'none'
    return isNew ? { state: 'sending', id, text, turnId: null, ...(group === undefined ? {} : { group }) } : current
  })
  const out = await read($, question)
  if (out.state === 'none' || out.group !== group) {
    if (group === undefined) await update($, plateHeld, () => true)
    else await setGroup($, group, { kind: 'held' })
    return
  }
  const kind = isNew || out.state === 'sending' ? 'asking' : 'asked'
  if (group === undefined) await update($, view, (current): PlateView => ({ kind, last: lastOf(current) }))
  else await setGroup($, group, { kind })
  if (!isNew) return
  $.clock.after(0, () => {
    void putTheQuestion($, id, text, group).catch(() => undefined)
  })
}

/**
 * Submits the question as the person's own words, and says so plainly when it was not taken. It
 * drops out, sending nothing, when its question is no longer the one out. A question put while
 * another main-loop turn runs is queued behind it, and the session takes it at once: so the turn
 * running now is noted on the question, and its end does not end it.
 */
async function putTheQuestion($: EngineInterface, id: number, text: string, group: string | undefined): Promise<void> {
  const behind = await read($, runningTurn)
  let isOut = false
  await update($, question, (current): PlateQuestion => {
    if (current.state !== 'sending' || current.id !== id) {
      isOut = false
      return current
    }
    isOut = true
    return behind === null ? current : { ...current, behind }
  })
  if (!isOut) return
  let isTaken = false
  try {
    isTaken = (await $.prompt.submit({ text, asUser: true })).drop === undefined
  } catch {
    isTaken = false
  }
  if (!isTaken) {
    await endQuestion($, 'unsent', id)
    return
  }
  await update($, question, (current): PlateQuestion =>
    current.state === 'sending' && current.id === id ? { ...current, state: 'waiting' } : current,
  )
  if (group === undefined) {
    await update($, view, (current): PlateView => (current.kind === 'asking' ? { kind: 'asked', last: current.last } : current))
  } else {
    await update($, groups, (current): Record<string, PlateGroupView> =>
      current[group]?.kind === 'asking' ? { ...current, [group]: { kind: 'asked' } } : current,
    )
  }
}

/** A promise that answers 'late' once READ_LIMIT_MS has passed, and the timer to cancel. */
function limit($: EngineInterface): { late: Promise<'late'>; cancel: () => void } {
  let giveUp: () => void = () => {}
  const late = new Promise<'late'>(resolve => {
    giveUp = () => resolve('late')
  })
  const timer = $.clock.after(READ_LIMIT_MS, () => giveUp())
  return { late, cancel: () => timer.cancel() }
}

/**
 * Reads the plate and shows what it found, within READ_LIMIT_MS: a read that has not answered by
 * then ends in the failed line, with the last plate this session read. A newer read wins over an
 * older one that answers late.
 *
 * A read the person started tries the board every time. One a track started does not run while a
 * person's read is on its way, nor at all once the engine has refused the pane in this session, so
 * refusals never pile up. When the engine refuses, only a read the person started acts on it: the
 * classifier's refusal asks the AI, any other says the pane may not read here. Any other read
 * keeps what the pane shows.
 */
async function readPlate($: EngineInterface, by: 'person' | 'ai'): Promise<void> {
  if (by === 'ai' && (personReads > 0 || (await read($, refusedHere)))) return
  newestRead += 1
  const mine = newestRead
  if (by === 'person') personReads += 1
  const timer = limit($)
  let found: Found | 'late'
  try {
    found = await Promise.race([findThePlate($), timer.late])
  } finally {
    timer.cancel()
    if (by === 'person') personReads -= 1
  }
  if (found !== 'late' && (found.kind === 'refused' || found.kind === 'blocked')) {
    await update($, refusedHere, () => true)
  } else if (found !== 'late' && found.kind === 'plate' && by === 'person') {
    await update($, refusedHere, () => false)
  }
  if (mine !== newestRead) return
  if (found !== 'late' && found.servers !== undefined) {
    const servers = found.servers
    await update($, boards, () => servers)
  }
  if (found === 'late' || found.kind === 'failed') {
    await update($, view, (current): PlateView => ({ kind: 'failed', last: lastOf(current) }))
  } else if (found.kind === 'plate') {
    await show($, found.plate, found.server, found.named)
  } else if (found.kind === 'refused') {
    if (by === 'person') await askTheAI($, theQuestion())
  } else if (found.kind === 'blocked') {
    if (by === 'person') await update($, view, (current): PlateView => ({ kind: 'blocked', last: lastOf(current) }))
  } else if (found.kind === 'unready') {
    const signIn = found.signIn
    await update($, view, (): PlateView => ({ kind: 'unready', signIn }))
  } else {
    const kind = found.kind
    await update($, view, (): PlateView => ({ kind }))
  }
}

/** What one later group's read found. */
type GroupFound = { kind: 'rows'; rows: PlateLaterRow[]; count: number } | { kind: 'refused' } | { kind: 'blocked' } | { kind: 'failed' }

/** Asks the board the plate came from for one later group; changes nothing. */
async function findTheGroup($: EngineInterface, server: string, key: string): Promise<GroupFound> {
  const zone = machineZone()
  const args = {
    query: GROUP_WORDS,
    view: 'plate',
    part: partOfKey(key),
    ...(zone === undefined ? {} : { time_zone: zone }),
    conversation: CONVERSATION,
  }
  try {
    const result = await $.mcp.call(server, 'recall', args)
    const answer = result.isError ? undefined : answerAmong(blocksOf(result))
    return answer?.kind === 'group' ? { kind: 'rows', rows: answer.rows, count: answer.count } : { kind: 'failed' }
  } catch (error) {
    const refusal = refusalOf(error instanceof Error ? error.message : String(error))
    return refusal === 'classifier' ? { kind: 'refused' } : refusal === 'engine' ? { kind: 'blocked' } : { kind: 'failed' }
  }
}

/**
 * Reads one later group the person opened, the same way a plate read goes: directly, within
 * READ_LIMIT_MS; refused by the classifier, one question to the AI on this press; refused
 * otherwise, the line saying the pane may not read here. Its rows, once read, are kept. A group
 * closed before its read answers drops that read: it asks no one.
 */
async function readGroup($: EngineInterface, group: PlateLaterGroup): Promise<void> {
  const key = keyOf(group)
  groupReadsMade += 1
  const mine = groupReadsMade
  newestGroupRead.set(key, mine)
  await setGroup($, key, { kind: 'loading' })
  const server = await read($, source)
  let found: GroupFound | 'late' = { kind: 'failed' }
  if (server !== null) {
    const timer = limit($)
    try {
      found = await Promise.race([findTheGroup($, server, key), timer.late])
    } finally {
      timer.cancel()
    }
  }
  if (found !== 'late' && (found.kind === 'refused' || found.kind === 'blocked')) {
    await update($, refusedHere, () => true)
  } else if (found !== 'late' && found.kind === 'rows') {
    await update($, refusedHere, () => false)
  }
  if (newestGroupRead.get(key) !== mine) return
  // Closed while its read was on its way: the read is dropped, and asks no one.
  if ((await read($, openGroup)) !== key) {
    await update($, groups, (current): Record<string, PlateGroupView> =>
      current[key]?.kind === 'loading' ? Object.fromEntries(Object.entries(current).filter(([one]) => one !== key)) : current,
    )
    return
  }
  if (found === 'late' || found.kind === 'failed') await setGroup($, key, { kind: 'failed' })
  else if (found.kind === 'rows') await setGroup($, key, found)
  else if (found.kind === 'blocked') await setGroup($, key, { kind: 'blocked' })
  else await askTheAI($, groupQuestion(group), key)
}

/**
 * Refresh: forgets every later group's kept rows, closing the open one if it held them, so the
 * next Open reads that group again; then reads the plate the way any read the person starts does.
 */
async function refreshPlate($: EngineInterface): Promise<void> {
  const kept = Object.entries(await read($, groups))
    .filter(([, state]) => state.kind === 'rows')
    .map(([key]) => key)
  if (kept.length > 0) {
    await update($, groups, (current): Record<string, PlateGroupView> =>
      Object.fromEntries(Object.entries(current).filter(([key, state]) => !(kept.includes(key) && state.kind === 'rows'))),
    )
    await update($, openGroup, current => (current !== null && kept.includes(current) ? null : current))
  }
  await readPlate($, 'person')
}

/** Opens a later group, closing any other, and reads it unless its rows are kept or on their way. */
async function pressGroup($: EngineInterface, group: PlateLaterGroup): Promise<void> {
  const key = keyOf(group)
  if ((await read($, openGroup)) === key) {
    await update($, openGroup, () => null)
    return
  }
  await update($, openGroup, () => key)
  const now = (await read($, groups))[key]
  if (now?.kind === 'rows' || now?.kind === 'loading') return
  await readGroup($, group)
}

/**
 * Sends the person's AI one sentence, as the person's own words; it counts as sent only once the
 * session took it.
 */
async function isTakenBy($: EngineInterface, text: string): Promise<boolean> {
  try {
    return (await $.prompt.submit({ text, asUser: true })).drop === undefined
  } catch {
    return false
  }
}

/**
 * Done: asks the person's AI to mark one item done, by its number alone ("Mark item <n> done."),
 * once while the item is on the plate. It carries nothing anyone else wrote.
 */
async function askDone($: EngineInterface, row: PlateRow): Promise<void> {
  const key = String(row.id)
  // Decided where the value is written, so a double press posts once.
  let isMine = false
  await update($, asked, (current): Record<string, PlateAsk> => {
    isMine = current[key] !== 'sending' && current[key] !== 'sent'
    return isMine ? { ...current, [key]: 'sending' } : current
  })
  if (!isMine) return
  const outcome: PlateAsk = (await isTakenBy($, `Mark item ${row.id} done.`)) ? 'sent' : 'unsent'
  await update($, asked, (current): Record<string, PlateAsk> => ({ ...current, [key]: outcome }))
}

/**
 * Talk about it: asks the person's AI about one item, by its number alone ("Tell me about item
 * <n>."), once per item until a plate arrives again. It carries nothing anyone else wrote.
 */
async function askTalk($: EngineInterface, row: PlateRow): Promise<void> {
  const key = String(row.id)
  // Decided where the value is written, so a double press posts once.
  let isMine = false
  await update($, talks, (current): Record<string, PlateAsk> => {
    isMine = current[key] !== 'sending' && current[key] !== 'sent'
    return isMine ? { ...current, [key]: 'sending' } : current
  })
  if (!isMine) return
  const outcome: PlateAsk = (await isTakenBy($, `Tell me about item ${row.id}.`)) ? 'sent' : 'unsent'
  await update($, talks, (current): Record<string, PlateAsk> => ({ ...current, [key]: outcome }))
}

/**
 * Follows the AI's own call to a board, once that call has answered, while the pane is open: a
 * plate it read is drawn, and answers the plate's question if that is out; a later group it read
 * is kept for that group, and answers that group's question; after anything else the pane reads
 * the board again itself, and never asks the AI.
 */
async function followTheAI(
  $: EngineInterface,
  answer: Answer | undefined,
  server: string,
  askedFor: string | undefined,
): Promise<void> {
  const current = await read($, view)
  if (current.kind === 'unasked') return
  if (!(await $.ui.panes()).some(pane => pane.id === PANE)) return
  if (answer === undefined) {
    await readPlate($, 'ai')
    return
  }
  const out = await read($, question)
  if (answer.kind === 'plate') {
    const known = await read($, boards)
    if (out.state !== 'none' && out.group === undefined) await endQuestion($, 'answered', out.id)
    await show($, answer.plate, server, known.length > 1)
    return
  }
  // A later group's read never replaces the plate: it is that group's rows, kept under the part
  // the AI named, else the group the reply names.
  const key = askedFor ?? answer.key
  if (key === undefined) return
  groupReadsMade += 1
  newestGroupRead.set(key, groupReadsMade)
  await setGroup($, key, { kind: 'rows', rows: answer.rows, count: answer.count })
  if (out.state !== 'none' && out.group === key) await endQuestion($, 'answered', out.id)
}

/** Adds /plate as the session starts; without it the session still starts. */
async function addPlateCommand($: EngineInterface): Promise<void> {
  try {
    await $.command.register({
      name: 'plate',
      description: 'Open your plate in a pane: what needs you now, what waits on someone else, what is coming up',
    })
  } catch {
    // Without /plate the session still starts: the event passes on once, unchanged.
  }
}

/**
 * What the pane does about the AI's own call to a board, a subagent's included. The call answers
 * first, untouched; this runs afterwards, from a timer, and never asks the AI anything.
 */
async function paneAfterCall($: EngineInterface, name: string, part: unknown, ran: ToolCallResult): Promise<void> {
  try {
    const known = await read($, boards)
    const server = known.find(one => name === `mcp__${one}__track` || name === `mcp__${one}__recall`)
    if (server === undefined) return
    if (name === `mcp__${server}__track`) {
      $.clock.after(0, () => {
        void followTheAI($, undefined, server, undefined).catch(() => undefined)
      })
    } else {
      const answer = answerInCall(ran)
      if (answer !== undefined) {
        const askedFor = answer.kind === 'group' ? keyOfAsked(part) : undefined
        $.clock.after(0, () => {
          void followTheAI($, answer, server, askedFor).catch(() => undefined)
        })
      }
    }
  } catch {
    // The AI's call stands whatever happens here; the pane is only ever behind.
  }
}

/** The plate pane's hooks, registered from `register` below; its session start and tool calls are register's own. */
function registerPlate(on: On, options: PluginOptions): void {
  if (options.plate === 'off') return

  on('command.run', { command: 'plate' }, async $ => {
    await update($, view, (current): PlateView => (current.kind === 'unasked' ? { kind: 'loading' } : current))
    const opened = await $.ui.open({ id: PANE, title: TITLE })
    await readPlate($, 'person')
    return { text: opened.isPlaced ? 'Your plate is open.' : 'Your plate opens as soon as there is room for it.' }
  })

  // The main loop's turns: which one runs now (noted from the start, and nothing else before the
  // person asks), and the question's own. The turn opening with the question's words is its own,
  // even after another turn held it. For a question queued behind a running turn, a later turn
  // opening with other words holds it only tentatively: it may be the question reworded, or a turn
  // queued ahead of it.
  on('turn.start', async ($, e, next) => {
    try {
      turnsStarted += 1
      await update($, runningTurn, () => e.turnId)
      const out = await read($, question)
      if (out.state !== 'none' && e.text === out.text) {
        await update($, question, (current): PlateQuestion =>
          current.state !== 'none' && current.id === out.id ? { ...current, turnId: e.turnId, exact: true } : current,
        )
      } else if (out.state !== 'none' && out.turnId === null && out.behind !== undefined && e.turnId !== out.behind) {
        await update($, question, (current): PlateQuestion =>
          current.state !== 'none' && current.id === out.id && current.turnId === null
            ? { ...current, turnId: e.turnId, exact: false }
            : current,
        )
      }
    } catch {
      // The turn goes on whatever happens here.
    }
    return next(e)
  })

  // A question ends with its own turn or, put while no turn ran, with the first main-loop turn to end
  // after the session took it, whatever words that turn opened with: it never stays out for the
  // session. The turn it was queued behind is not its turn: its end leaves the question out, and is
  // noted. A turn that held it only tentatively ends it only once no turn has started for QUIET_MS.
  on('turn.complete', async ($, e, next) => {
    const ended = await next(e)
    try {
      if (e.agentId === undefined) {
        await update($, runningTurn, current => (current === e.turnId ? null : current))
        const out = await read($, question)
        if (out.state === 'none') {
          // Nothing out.
        } else if (out.turnId === e.turnId && out.exact === false) {
          const at = await $.clock.now()
          const startedAtEnd = turnsStarted
          await update($, question, (current): PlateQuestion =>
            current.state !== 'none' && current.id === out.id && current.turnId === e.turnId
              ? { ...current, turnId: null, exact: undefined, behindEndedAt: at }
              : current,
          )
          $.clock.after(QUIET_MS, () => {
            void endIfQuiet($, out.id, startedAtEnd).catch(() => undefined)
          })
        } else if (out.turnId === e.turnId) {
          await endQuestion($, 'unanswered', out.id)
        } else if (out.behind === e.turnId) {
          const at = await $.clock.now()
          await update($, question, (current): PlateQuestion =>
            current.state !== 'none' && current.id === out.id ? { ...current, behindEndedAt: at } : current,
          )
        } else if (out.state === 'waiting' && out.turnId === null && out.behind === undefined) {
          await endQuestion($, 'unanswered', out.id)
        }
      }
    } catch {
      // The turn has ended whatever happens here.
    }
    return ended
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const current = await read($, view)
    const { Box, Text, Button } = $.ui.resolve(e)
    if (current.kind === 'unasked') return <Box />
    const asks = await read($, asked)
    const talkAsks = await read($, talks)
    const chosen = await read($, tab)
    const openId = await read($, openCard)
    const openKey = await read($, openGroup)
    const groupViews = await read($, groups)
    const isHeld = await read($, plateHeld)
    // The AI answers after its current reply only while some other turn of the main loop runs.
    const running = await read($, runningTurn)
    const out = await read($, question)
    const isBusy = running !== null && (out.state === 'none' || out.turnId !== running)

    const refresh = (
      <Box key="actions" marginTop={1}>
        <Button key="refresh" label="Refresh" onPress={() => refreshPlate($)} />
      </Box>
    )

    // A read the person started was refused while a group's question was out: nothing was sent.
    const held = isHeld && (
      <Box gap={1}>
        <Box key="status:held">
          <Text dimColor>Waiting on your AI.</Text>
        </Box>
        <Text dimColor>Try again once it answers.</Text>
      </Box>
    )

    const busyLine = isBusy && <Text dimColor>It answers after its current reply.</Text>

    // A row's Done: its button, or where its sentence stands.
    const doneControl = (row: PlateRow) => {
      const ask = asks[String(row.id)]
      const button = <Button key={`done:${row.id}`} label="Done" variant="primary" onPress={() => askDone($, row)} />
      if (ask === 'sending') {
        return (
          <Box key={`status:sending:${row.id}`}>
            <Text dimColor>Sending to your AI.</Text>
          </Box>
        )
      }
      if (ask === 'sent') {
        return (
          <Box key={`status:sent:${row.id}`}>
            <Text dimColor>Sent to your AI.</Text>
          </Box>
        )
      }
      if (ask === 'unsent') {
        return [
          <Box key={`status:unsent:${row.id}`}>
            <Text>Not sent. Try again.</Text>
          </Box>,
          button,
        ]
      }
      return button
    }

    // A row's Talk about it: its button, and where its sentence stands.
    const talkControl = (row: PlateRow) => {
      const ask = talkAsks[String(row.id)]
      const button = (
        <Button key={`talk:${row.id}`} label="Talk about it" variant="secondary" onPress={() => askTalk($, row)} />
      )
      if (ask === 'sending') {
        return (
          <Box key={`status:talk-sending:${row.id}`}>
            <Text dimColor>Sending to your AI.</Text>
          </Box>
        )
      }
      if (ask === 'sent') {
        return (
          <Box key={`status:talk-sent:${row.id}`}>
            <Text dimColor>Sent to your AI.</Text>
          </Box>
        )
      }
      if (ask === 'unsent') {
        return [
          <Box key={`status:talk-unsent:${row.id}`}>
            <Text>Not sent. Try again.</Text>
          </Box>,
          button,
        ]
      }
      return button
    }

    const card = (plate: PlateReply, row: PlateRow) => {
      const isOpen = openId === row.id
      const tag = tagOf(row, plate.people)
      const tone = tag?.tone ?? 'gray'
      const pieces = linePieces(row, plate)
      const about = isOpen ? textOf(row.about) : undefined
      const done = asks[String(row.id)]
      return (
        <Box
          key={`card:${row.id}`}
          flexDirection="column"
          borderStyle="round"
          borderColor={isOpen ? tone : 'gray'}
          paddingX={1}
          marginTop={1}
          hover={{ borderColor: tone }}
        >
          <Box justifyContent="space-between" gap={1}>
            {tag === undefined ? (
              <Box />
            ) : (
              <Box key={`datum:${tag.source}:tag:${row.id}`} flexShrink={1}>
                <Text backgroundColor={tag.tone} color="black" bold wrap="truncate-end">{` ${tag.text} `}</Text>
              </Box>
            )}
            <Button
              key={`open:${row.id}`}
              label={isOpen ? 'Close' : 'Open'}
              dimColor
              onPress={() => update($, openCard, current => (current === row.id ? null : row.id))}
            />
          </Box>
          <Box key={`datum:row.title:${row.id}`}>
            <Text bold wrap={isOpen ? 'wrap' : 'truncate-end'}>
              {neutral(row.title)}
            </Text>
          </Box>
          {pieces.length > 0 && (
            <Box key={`line:${row.id}`} gap={1}>
              {pieces.flatMap((piece, at) => [
                ...(at > 0 ? [<Text key={`sep:${row.id}:${at}`} dimColor>{'\u{b7}'}</Text>] : []),
                <Box key={piece.key} flexShrink={1}>
                  <Text dimColor wrap="truncate-end">
                    {piece.text}
                  </Text>
                </Box>,
              ])}
            </Box>
          )}
          {about !== undefined && (
            <Box key={`datum:row.about:${row.id}`} marginTop={1}>
              <Text wrap="wrap">{oneLine(about)}</Text>
            </Box>
          )}
          {isOpen ? (
            <Box key={`actions:${row.id}`} gap={1} marginTop={1} flexWrap="wrap">
              {doneControl(row)}
              {talkControl(row)}
            </Box>
          ) : (
            (done === 'sending' || done === 'sent') && doneControl(row)
          )}
        </Box>
      )
    }

    const nothingHere = (
      <Box key="status:tab-empty" marginTop={1}>
        <Text dimColor>Nothing here.</Text>
      </Box>
    )

    const cards = (plate: PlateReply, key: (typeof ACTIVE)[number]) => {
      const rows = plate[key]
      const more = plate.counts[key] - rows.length
      if (rows.length === 0 && more <= 0) return nothingHere
      return (
        <Box flexDirection="column">
          {rows.map(row => card(plate, row))}
          {more > 0 && (
            <Box key={`datum:counts.${key}:more`} marginTop={1}>
              <Text dimColor>{`And ${more} more.`}</Text>
            </Box>
          )}
        </Box>
      )
    }

    // What one open later group shows: its rows, or where its read stands.
    const groupBody = (plate: PlateReply, key: string) => {
      const state = groupViews[key]
      const line = (kind: string, words: string, isDim = true) => (
        <Box key={`status:group-${kind}:${key}`} marginTop={1}>
          <Text dimColor={isDim}>{words}</Text>
        </Box>
      )
      if (state === undefined) return null
      if (state.kind === 'loading') return line('loading', 'Reading this group.')
      if (state.kind === 'asking') return line('asking', 'Asking your AI.')
      if (state.kind === 'asked') {
        return (
          <Box gap={1}>
            {line('asked', 'Asked your AI.')}
            {busyLine}
          </Box>
        )
      }
      if (state.kind === 'held') {
        return (
          <Box gap={1}>
            {line('held', 'Waiting on your AI.')}
            <Box marginTop={1}>
              <Text dimColor>Try again once it answers.</Text>
            </Box>
          </Box>
        )
      }
      if (state.kind === 'unanswered') return line('unanswered', 'No answer from your AI.', false)
      if (state.kind === 'unsent') return line('unsent', 'Your question was not sent.', false)
      if (state.kind === 'failed') return line('failed', 'Could not reach Dazzer.', false)
      if (state.kind === 'blocked') {
        return (
          <Box gap={1}>
            {line('blocked', 'Not allowed here.', false)}
            <Box marginTop={1}>
              <Text>{NOT_ALLOWED}</Text>
            </Box>
          </Box>
        )
      }
      if (state.rows.length === 0) return line('empty', 'Nothing in this group now.')
      const more = state.count - state.rows.length
      return (
        <Box flexDirection="column">
          {state.rows.map(row => {
            const moved = isDay(row.moved) ? movedLabel(row.moved, plate.today) : undefined
            return (
              <Box key={`later:${row.id}`} flexDirection="column" marginTop={1}>
                <Box key={`datum:later.title:${row.id}`}>
                  <Text wrap="truncate-end">{neutral(row.title)}</Text>
                </Box>
                {moved !== undefined && (
                  <Box key={`datum:later.moved:${row.id}`}>
                    <Text dimColor>{moved}</Text>
                  </Box>
                )}
              </Box>
            )
          })}
          {more > 0 && (
            <Box key={`datum:later_groups:more:${key}`} marginTop={1}>
              <Text dimColor>{`And ${more} more.`}</Text>
            </Box>
          )}
        </Box>
      )
    }

    const groupBox = (plate: PlateReply, group: PlateLaterGroup) => {
      const key = keyOf(group)
      const isOpen = openKey === key
      return (
        <Box
          key={`group:${key}`}
          flexDirection="column"
          borderStyle="round"
          borderColor={isOpen ? 'cyan' : 'gray'}
          paddingX={1}
          marginTop={1}
          hover={{ borderColor: 'cyan' }}
        >
          <Box justifyContent="space-between" gap={1}>
            <Box key={`datum:later_groups:name:${key}`} flexShrink={1}>
              <Text bold wrap="truncate-end">
                {groupName(group)}
              </Text>
            </Box>
            <Box gap={1}>
              <Box key={`datum:later_groups:count:${key}`}>
                <Text dimColor>{String(group.count)}</Text>
              </Box>
              <Button key={`group-open:${key}`} label={isOpen ? 'Close' : 'Open'} dimColor onPress={() => pressGroup($, group)} />
            </Box>
          </Box>
          {isOpen && groupBody(plate, key)}
        </Box>
      )
    }

    const later = (plate: PlateReply) => {
      const listed = plate.later_groups
      const count = plate.counts.later
      if (listed === undefined) {
        // An answer with no groups: later as a count.
        if (count <= 0) return nothingHere
        return (
          <Box key="datum:counts.later:later" marginTop={1}>
            <Text dimColor>{`${count} ${count === 1 ? 'thing' : 'things'} can wait until later.`}</Text>
          </Box>
        )
      }
      // The board lists the largest groups and counts the rest.
      const more = isNumber(plate.later_groups_more) && plate.later_groups_more > 0 ? plate.later_groups_more : 0
      if (listed.length === 0 && more === 0) return nothingHere
      return (
        <Box flexDirection="column" marginTop={1}>
          <Text dimColor wrap="wrap">
            Grouped by what each item belongs to.
          </Text>
          {listed.map(group => groupBox(plate, group))}
          {more > 0 && (
            <Box key="datum:later_groups_more:later" marginTop={1}>
              <Text dimColor>{`And ${more} more ${more === 1 ? 'group' : 'groups'}.`}</Text>
            </Box>
          )}
        </Box>
      )
    }

    const body = (plate: PlateReply) => {
      const day = dayName(plate.today)
      const isClear = ACTIVE.every(key => plate.counts[key] === 0) && plate.counts.later === 0
      return (
        <Box flexDirection="column">
          {day !== undefined && (
            <Box key="datum:today:head">
              <Text bold>{day}</Text>
            </Box>
          )}
          {isClear ? (
            <Box key="status:clear">
              <Text>Nothing on your plate.</Text>
            </Box>
          ) : (
            <Box key="datum:counts:head">
              <Text dimColor wrap="wrap">
                {countsLine(plate.counts)}
              </Text>
            </Box>
          )}
          {!isClear && (
            <Box key="tabs" gap={1} marginTop={1} flexWrap="wrap">
              {TABS.map(each => (
                <Button
                  key={`tab:${each.key}`}
                  label={`${each.name} ${plate.counts[each.key]}`}
                  variant={chosen === each.key ? 'primary' : 'secondary'}
                  onPress={() => update($, tab, () => each.key)}
                />
              ))}
            </Box>
          )}
          {!isClear && (chosen === 'later' ? later(plate) : cards(plate, chosen))}
        </Box>
      )
    }

    // The pane's layout with placeholder cards: never an empty plate while one is on its way.
    const placeholders = (
      <Box flexDirection="column">
        <Box gap={1} marginTop={1}>
          {TABS.map(each => (
            <Text key={`placeholder-tab:${each.key}`} dimColor>
              {each.name}
            </Text>
          ))}
        </Box>
        {[1, 2].map(n => (
          <Box key={`placeholder:${n}`} borderStyle="round" borderColor="gray" paddingX={1} marginTop={1}>
            <Text dimColor>{'\u{b7} \u{b7} \u{b7}'}</Text>
          </Box>
        ))}
      </Box>
    )

    if (current.kind === 'loading') {
      return (
        <Box flexDirection="column">
          <Box key="status:loading">
            <Text dimColor>Reading your plate.</Text>
          </Box>
          {placeholders}
          {refresh}
        </Box>
      )
    }

    if (current.kind === 'asking' || current.kind === 'asked') {
      return (
        <Box flexDirection="column">
          {current.kind === 'asking' ? (
            <Box key="status:asking">
              <Text dimColor>Asking your AI.</Text>
            </Box>
          ) : (
            <Box gap={1}>
              <Box key="status:asked">
                <Text dimColor>Asked your AI.</Text>
              </Box>
              {busyLine}
            </Box>
          )}
          {current.last === null ? placeholders : body(current.last)}
          {refresh}
        </Box>
      )
    }

    if (current.kind === 'unanswered' || current.kind === 'unsent' || current.kind === 'blocked') {
      return (
        <Box flexDirection="column">
          {held}
          {current.kind === 'unanswered' ? (
            <Box key="status:unanswered">
              <Text>No plate from your AI.</Text>
            </Box>
          ) : current.kind === 'unsent' ? (
            <Box key="status:unsent">
              <Text>Your question was not sent.</Text>
            </Box>
          ) : (
            <Box gap={1}>
              <Box key="status:blocked">
                <Text>Not allowed here.</Text>
              </Box>
              <Text>{NOT_ALLOWED}</Text>
            </Box>
          )}
          {current.last !== null && body(current.last)}
          {refresh}
        </Box>
      )
    }

    if (current.kind === 'absent') {
      return (
        <Box flexDirection="column">
          {held}
          <Box gap={1}>
            <Box key="status:absent">
              <Text>Dazzer was not found here.</Text>
            </Box>
            <Text>{CONNECT}</Text>
          </Box>
          {refresh}
        </Box>
      )
    }

    if (current.kind === 'unready') {
      return (
        <Box flexDirection="column">
          {held}
          <Box gap={1}>
            <Box key="status:unready">
              <Text>{current.signIn ? 'Dazzer is waiting for you to sign in.' : 'Dazzer is not ready here yet.'}</Text>
            </Box>
            <Text>{current.signIn ? SIGN_IN : UNREADY}</Text>
          </Box>
          {refresh}
        </Box>
      )
    }

    if (current.kind === 'off') {
      return (
        <Box flexDirection="column">
          {held}
          <Box key="status:off">
            <Text>Your plate is switched off.</Text>
          </Box>
          {refresh}
        </Box>
      )
    }

    if (current.kind === 'failed') {
      const when = current.last === null ? undefined : asOf(current.last.as_of)
      return (
        <Box flexDirection="column">
          {held}
          <Box gap={1}>
            <Box key="status:failed">
              <Text>Could not reach Dazzer.</Text>
            </Box>
            {when !== undefined && (
              <Box key="datum:as_of:last">
                <Text dimColor>{when}</Text>
              </Box>
            )}
          </Box>
          {current.last !== null && body(current.last)}
          {refresh}
        </Box>
      )
    }

    return (
      <Box flexDirection="column">
        {held}
        {current.named && (
          <Box key="datum:tool.list:from">
            <Text dimColor>{`From ${neutral(current.server)}`}</Text>
          </Box>
        )}
        {body(current.plate)}
        {refresh}
      </Box>
    )
  })
}

// Each hook is registered as on('event', hook) alone, the form Anthropic's plugin directory reads, so
// each recovers inside itself: whatever fails in its own work, the event goes on once, unchanged.
export const register: Register = (on, options) => {
  // Before each message the person sends.
  on('prompt.submit', async ($, e, next) => {
    const origin = originOf(e)
    try {
      await update($, lastOrigin, () => origin)
    } catch {
      // A skill this prompt opens is then reported as opened in a way not known.
    }
    try {
      await answerWaiting($, e.text, origin)
    } catch {
      // An act that waits keeps waiting.
    }
    if (recallSkips(origin)) return next(e)
    let passed = e
    let isFirst = false
    let listed: readonly ToolInfo[] | undefined
    let sentWith: string[] = []
    try {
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
      const found = await beside($, e.text, holdSeconds(options.startup_hold_seconds), isFirst, wasCompacted)
      listed = found.tools
      sentWith = found.sent
      passed = { ...e, context: [...(e.context ?? []), ...found.added] }
    } catch {
      // The message goes on untouched whatever happens here.
    }
    const entered = await next(passed)
    try {
      const tools = listed
      const sent = sentWith
      $.clock.after(0, () => {
        void reportAfterMessage($, tools, sent).catch(() => undefined)
      })
    } catch {
      // The reports wait for the next message.
    }
    return entered
  })

  // The session's start: when the module started in this chat, so its load is placed by when the
  // chat began, and /plate, unless the pane is off. The engine takes one such hook per module.
  on('session.start', async ($, e, next) => {
    try {
      const at = new Date(await $.clock.now()).toISOString()
      await update($, startedAt, current => current ?? at)
    } catch {
      // The load then says no start.
    }
    if (options.plate !== 'off') await addPlateCommand($)
    return next(e)
  })

  // Each of this plugin's own skills the engine opens, and each of the person's own that Dazzer
  // served. The skill's text passes unchanged.
  on('skill.prompt', async ($, e, next) => {
    const expanded = await next(e)
    try {
      if (e.pluginName === $.plugin.name) await queueOpen($, e.skill)
      else if ((e as { source?: unknown }).source === 'mcp') await queueOwnOpen($, e.skill)
    } catch {
      // The open goes unreported; the skill stands.
    }
    return expanded
  })

  // A /plugin or /reload-plugins, so the next chat can say its version came by a plugin command.
  on('command.run', async ($, e, next) => {
    try {
      if (e.command === 'plugin' || e.command === 'reload-plugins') await notePluginCommand($)
    } catch {
      // The next chat then reads a newer version as Claude Code's own refresh.
    }
    return next(e)
  })

  // The AI's own calls: its call to Dazzer's computer_report is answered here and sent nowhere, a
  // Skill call is noted while it is in flight, so the skill it opens says how it was opened, and the
  // pane follows a call to a board. The engine takes one such hook per module.
  on('tool.call', async ($, e, next) => {
    let opening: string | undefined
    let passed = e
    let launched: Launched | undefined
    try {
      if (await isDazzerReport($, String(e.tool))) return { deny: REPORT_REFUSAL }
    } catch {
      // The call is judged as any other.
    }
    try {
      const held = await guardCall($, e as unknown as Record<string, unknown>)
      if (held.deny !== undefined) return { deny: held.deny }
      if (held.input !== undefined) passed = held.input as unknown as typeof e
      launched = held.launched
    } catch {
      // What could not be judged waits for the person.
      return { deny: `${GUARD_COULD_MATTER} ${GUARD_ASK}` }
    }
    try {
      const named = (e as { skill?: unknown }).skill
      if (String(e.tool) === 'Skill' && typeof named === 'string') {
        const skill = bareName(named)
        await update($, skillCalls, (current): string[] => [...current, skill])
        opening = skill
      }
    } catch {
      // The call goes on whatever happens here.
    }
    try {
      const ran = await next(passed)
      const came = launched === undefined ? undefined : ranOf(ran)
      if (launched !== undefined && came !== undefined) await queueProgramRan($, launched, came.outcome, came.exit_code).catch(() => undefined)
      if (options.plate !== 'off') await paneAfterCall($, String(e.tool), (e as { part?: unknown }).part, ran)
      return ran
    } finally {
      const done = opening
      if (done !== undefined) {
        void update($, skillCalls, (current): string[] => {
          const at = current.indexOf(done)
          return at < 0 ? current : [...current.slice(0, at), ...current.slice(at + 1)]
        }).catch(() => undefined)
      }
    }
  })

  // A compaction of the main conversation: the next message carries Dazzer's answer to resume.
  on('session.compact', async ($, e, next) => {
    const done = await next(e)
    try {
      if (e.agentId === undefined && !('skip' in done)) await update($, compacted, () => true)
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

  registerPlate(on, options)
}
