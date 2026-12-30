// The Dazzer plugin's hooks module: the check before each message and the pick-up after a
// compaction. How it behaves, and why, is in docs/how-it-works.md and docs/decisions/:
// 0003-one-way-in, 0004-four-things and 0006-the-add-on-carries-only-the-rules.
//
// Written the way Anthropic's plugin directory reads a module: every function given $ or on is
// declared at the top of this file, and each hook is registered as on('event', hook) on a line of its
// own and recovers inside itself. A statement right before a function given $ ends with a semicolon, as
// the directory once asked (scripts/checks/check-module-shape.mjs holds it to that).
//
// Before each message the person sends, it asks Dazzer's recall only on a server it positively knows
// is Dazzer (WHICH SERVER IS DAZZER, below) and adds the records in the answer beside the message. Not
// listed is not absent: a line says the lookup brought no answer, or that Dazzer waits for a sign-in,
// and one says Dazzer is not connected only on a later message whose engine list holds no server that
// is or may be Dazzer. Each line states a fact and asks for nothing (docs/decisions/0010). A chat's first message waits for Dazzer for at most the Startup
// hold option.
// After a compaction, the next message that finds Dazzer also asks its resume, once. Nothing here
// ever stops a message. What a session has seen is kept in its own state, save how its servers are
// reached and stand, which this module holds for a message that waits and for the chat after a clear.
// Recall is asked for the reply a hook adds (reply_as hook), so Dazzer tells it from the AI's own,
// and the AI reads that reply's context, the very words the plain reply holds.
//
// HOW MUCH DAZZER SAYS. Each hook reply to recall says the person's mode, quiet or full, and that
// message obeys it, so a change reaches the next message in either direction. The last mode told is
// kept in the store, for the whole computer; when a reply names no mode, a recall fails, or Dazzer
// is not asked, that one holds, and on a computer never told, the memory's default Dazzer's answer
// to the chat's load named; with neither, quiet. Full is everything below. Quiet adds only the
// person's corrections, the lines Dazzer wrote about their skills at the chat's start and a recall
// that found something: no fixed line in a failed one's place, no other start line, a resume only
// when the thread has a saved place, the line on a Dazzer that is not answering, the connect,
// sign-in and out-of-reach lines once a chat, and no thread line. On full, the first message after a
// chat starts, restarts or is compacted tells the AI the thread this chat keeps its place under
// (THREAD_LINE).
//
// WHAT IT REPORTS (hooks/report.tsx). Through the same Dazzer connection, never another: what a
// chat loaded, once its first message has waited, each of this plugin's own skills the engine
// opens, and each of the person's own skills Dazzer served, with how it was opened, read from what
// the module saw just before, and each verdict of the check on each act. They queue in the chat's
// own state and go to Dazzer's computer_report from a timer after a message has gone on; one that
// Dazzer does not answer still holds the next message, once (LOAD_AGAIN_MS). What a message was
// given is queued before its hook returns, and whatever still waits goes beside the next message's
// recall too, bounded as it is, since the hook's process may end before its timer runs. A Dazzer
// that does not list computer_report clears the queue, and one that keeps nothing for this memory
// clears all of it but what a chat was given, which Dazzer keeps whatever the core switch: what
// each message, a resume, a skill
// body opened and each run of the save reminder added, in counts. capture-sweep.sh leaves its
// counts in a spool on this computer for the next message to read, in the plugin's data folder or
// else ~/.dazzer, as the script writes it; a message that finds neither counts one hook error. No
// hook calls a server. Recall's chat_added tells a failed ask from one past RECALL_LIMIT_MS.
// The AI's own call to computer_report is answered here and sent nowhere: only the plugin reports
// what the computer saw. A chat Claude Code has not described yet,
// as one an agent starts, reports from that timer to a connection matching the Dazzer this computer
// last confirmed (KNOWN_DAZZER), asks it nothing, and keeps its answer from the check until Claude
// Code describes it as Dazzer; what it took off the queue goes again to a Dazzer confirmed first.
//
// THE START OF A CHAT (hooks/start.tsx). The one report that does not wait: a chat's load goes with
// its first message, beside the recall and bounded as it is, so the lines from Dazzer's answer join
// that message: what changed since the last chat, or that the rules could not be read, the person's
// own versions standing in for Dazzer's, the lines Dazzer wrote about their skills, and their own
// corrections Dazzer handed over, whatever the answer says of the core: that says only which rules
// the check on each act holds. An answer that
// misses the first message brings them with the next message that finds Dazzer, once, and the
// corrections alone come again with the first message after a compaction that finds Dazzer.
// A server offering recall that may be Dazzer, listed but not yet confirmed when the wait ends, gets
// one line saying Dazzer is not confirmed yet and is asked from the next message. With no such server,
// or a listed Dazzer that none of the chat's calls has reached yet, it gets one line saying Dazzer is
// out of reach (outOfReach), in place of the line saying the lookup brought no answer, once a chat, and that
// showing is reported once Dazzer answers, shared with the check on each act. On full, a listed
// Dazzer's line says instead that the start-up lookup did not run
// (LOOKUP_NOT_RUN), once a chat and not reported: the AI's own connection may still reach it. One that takes a
// call and answers none within the limit is silent instead: nothing goes to it for five minutes, whatever
// for, and the AI is told so once (askServer). A Dazzer that refused
// for a sign-in gets the sign-in line. On quiet the chat's load must have gone unanswered too: one
// failed or slow recall still adds nothing.
//
// THE SAVE REMINDER is scripts/capture-sweep.sh's alone. A copy of the plugin that carries no such
// script, as the one in Claude's own store, gives none: there the plugin's skill reading-dazzer-lines
// says to save when something settles (docs/decisions/0010).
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
// bytes match; a program whose version the chat was not given runs told no version, as it is. The
// plugin asks nothing of either: only a rule Dazzer serves holds a run, as an act that could
// matter, keyed by the run itself, so the person's yes lets that one run through once. What each
// run came to is reported as program_ran, with its version unknown when none was given. The version
// goes right after the launcher's path, --served <sha256> or --unserved, never as a setting before
// the command, so a rule the person saved for the launcher matches; a call naming its own is refused.
//
// THE CONTROL (hooks/control.tsx). In a Claude Code desktop chat, one button and one line say whether
// Dazzer is on in this chat and which workspace it uses, and change both, for this chat alone. Drawn
// nowhere else. What the button says is what happens: it and every guard read the one last press
// (controlNow), kept with the conversation and noted in a small file of the chat's own as it is made,
// so a rewind, a reopened chat, a fork, an app that was killed or a chat cleared in its window has it.
// Its first drawing with Dazzer connected sends the chat's load, before any message and with none of
// its words, since the answer lists the workspaces; a chat's first message then waits for that load,
// never sends a second.
// OFF: no recall, no resume, no line, no skill of Dazzer's; its tools are taken off the AI's list and
// refused if it still holds one, whoever calls, and nothing is queued but the control's own counts.
// The load still goes, since it holds no words and brings the rules, so the check on each act keeps
// running. computer_report alone stays listed: a tool taken off the list cannot be called by this
// module either, and the load goes through it; the AI's own call to it is answered here whatever is
// on. A control that cannot be read is off. ON AGAIN, for the rest of that chat, each save the AI
// makes is asked of the person first (asksFirst).
// A WORKSPACE HELD TO, the person's pick or the one this chat showed when the default moved
// (noteLanded): the AI is told of a pick with the next message (backAgain), once, and again after a
// compaction or a restart; this module's calls name it, and an AI's call that does not is refused with
// the words to send, never rewritten; both are looked at again as the call runs, since a press may come
// while its permission waits. A picked one's own load is sent to it, so its corrections go with the next message
// and its rules hold beside the home one's once they came: a call they may hold waits for them once
// (waitForPickRules), and rules that do not come hold nothing. Every yes and waiting question is
// cleared, and an answer to what was asked under another choice is dropped. One that can no longer be
// reached makes every such call wait. A report is bound when it is queued to where it goes, and no
// batch holds two places.
//
// THE PLUGIN'S OWN FAILURE HOLDS NOTHING. When the check itself fails, the call runs as it came; a
// call to Dazzer alone is refused instead, while Dazzer is off or a workspace is held to.
//
// The sentences below are source/words.json's; scripts/generate.mjs refuses this file when one
// differs.


import { atom, read, update } from 'claude-code'
import type { EngineInterface, McpToolResult, Register, RenderElement, ToolCallResult, ToolInfo, ToolMcpServer } from 'claude-code'

import { actKind, resolvedDestination } from './act-kind'
import type { Place, Stat, ToolFacts } from './act-kind'
import { answerOf as yesOrNo } from './answer'
import { canDrawLine, CONTROL_ASK, CONTROL_BACK, CONTROL_OFF, controlOf, drawButton, drawLine, holds, isOutOfReach, joinedRules, landedOf, noteOf, notedIn, ownPlace, pickedLine, rosterOf, UNREADABLE, UNTOUCHED, usedBy, viewOf, whereItWent, whyNotHere } from './control'
import type { Keep, View } from './control'
import { placeFacts, recallFacts, savedWords } from './facts'
import { coreOf, fingerprintOf, inputOf, judgeAct, ruleForClass } from './guard'
import type { Held } from './guard'
import { launchCommand, launchKey, launchRunOf, namesItsOwnVersion, programsOf, ranOf, reportedOf, servedOf, VERSION_IN_CHAT } from './launch'
import type { LaunchRun, Served } from './launch'
import { answersAQuestion, bareName, originOf, recallSkips, typedOpenOf } from './prompt-origin'
import { answerOf, appOf, BATCH_MOST, copyHashOf, copyOf, fencedName, marketplaceOf, pluginsRootOf, provenanceOf, QUEUE_MOST, REPORT_TOOL, routeOf, sha256Hex, sizeOf, spoolLinesOf, templateVersionOf, updatePathOf, withQueued } from './report'
import type { Copy, LastChat, Unkeyed } from './report'
import { carriedOf, coreParts, correctionLines, correctionsOf, linesFromDazzer, ownWayOf, ownWaysOf, speakingOf, START_UNCONFIRMED, START_UNREACHED, startLines } from './start'
import type { ActKind, ChatAdded, ChatLoaded, Control, ControlAct, Correction, DazzerPromptOrigin as Origin, GuardRead, OldFolder, OwnWay, PickSaid, Program, Provenance, Queue, ReportEvent, Roster, SavedPlace, ServerFacts, Speaking, Unconfirmed, UpdatePath, Waiting, Yes } from '../types'

/** What Dazzer is asked with each message: source/words.json's recallHook, the message in place of ${prompt}. */
const RECALL_HOOK = 'What I and my team have recorded that applies to this message: ${prompt}'
/**
 * The most characters one question to recall may hold, the fixed words included: it mirrors the limit
 * on `query` in Dazzer's recall, whose server refuses a longer one, counted as JavaScript counts a
 * string's length.
 */
const RECALL_TAKES = 2_000
/** What stands in a question for the middle of a message too long for it. */
const LEFT_OUT = ' [...] '
/** How far from a cut a space is looked for, so it falls between words. */
const NEAR = 40
/** When the call fails, or Dazzer is there and not listed yet: source/words.json's recallLine. */
const RECALL_LINE =
  '[Dazzer] The lookup in Dazzer for this message brought no answer, so nothing this person and their team have recorded was checked for it.'
/** When no Dazzer exists in the chat: source/words.json's connectLine. */
const CONNECT_LINE =
  '[Dazzer] Dazzer is not connected in this chat, so nothing this person and their team have recorded was checked for this message.'
/** When Dazzer waits for the person to sign in: source/words.json's signInLine. */
const SIGN_IN_LINE =
  '[Dazzer] Dazzer is added in this chat but not signed in, so nothing this person and their team have recorded was checked for this message.'
/**
 * On full, once a chat, in place of the fixed line when Dazzer is listed and none of the chat's calls
 * has come back: a statement, not an order, since the plugin's lookup and the AI's own connection are
 * separate paths, so the plugin cannot say Dazzer is out of reach: source/words.json's lookupNotRun.
 */
const LOOKUP_NOT_RUN = "[Dazzer] Dazzer's start-up lookup didn't run."
/** Once each time Dazzer stops answering, on quiet too, in place of every other line on a lookup not made: source/words.json's silentLine. */
const SILENT_LINE =
  '[Dazzer] Dazzer is not answering this plugin right now, so nothing this person and their team have recorded was checked for this message. The plugin asks again in about five minutes; a call to Dazzer before then may hang.'
/** On full, the thread this chat keeps its place under: source/words.json's threadLine, the thread in place of ${thread}. */
const THREAD_LINE = '[Dazzer] This chat keeps its own place in Dazzer under thread "${thread}".'

/** Dazzer's own line, alone on its line, when a recall found nothing: on quiet such an answer adds nothing. */
const NOTHING_FOUND = 'No record came back for this.'

/** The answer to the AI's own call to Dazzer's computer_report: source/words.json's reportRefusal. */
const REPORT_REFUSAL = "Only Dazzer's plugin reports this."

/** Why an act that could send or read waits: source/words.json's guardCouldMatter. */
const GUARD_COULD_MATTER = 'This could send or read outside this computer, so it waits for your yes.'
/** Why an act waits, when its rule came with no words: source/words.json's guardWaits. */
const GUARD_WAITS = 'This waits for your yes.'
/** Why an act waits while Dazzer cannot be reached: source/words.json's guardUnreached. */
const GUARD_UNREACHED = 'Dazzer cannot be reached, so your rule could not be read; your yes lets it go ahead once.'
/** Why an act waits while Dazzer could not read the rules: source/words.json's guardRulesUnread. */
const GUARD_RULES_UNREAD = 'Your rules could not be read; your yes lets it go ahead once.'
/** What the AI does with an act that waits: source/words.json's guardAsk. */
const GUARD_ASK = "The person's own next message decides."
/** An act a rule stops: source/words.json's guardStopped. */
const GUARD_STOPPED = 'This is stopped by your rule.'
/** Why a launcher call that names its own version was not run: source/words.json's launchOwnVersion. */
const LAUNCH_OWN_VERSION = 'Only the Dazzer plugin adds --served or --unserved to a run of its launcher; this call was not run.'


// ---------------------------------------------------------------------------------------------
// WHICH SERVER IS DAZZER. The connection this copy of the plugin brings by its own .mcp.json, once its
// recall is listed and unless Claude Code describes it otherwise; a server whose tools Claude Code describes at Dazzer's own address; with no
// address stated, the Claude account's connector named Dazzer, which before it is described counts only
// where Claude Code's list says the account brought it; with neither, a connector of the
// account known by its tools: recall and three tools only Dazzer has, and nothing else in the chat that
// is or may still turn out to be Dazzer (knownByTools). The desktop app gives no address for the
// account's connectors, only that it runs them and their id as their name (read there, 24 Dec 2026).
// So a stated address always decides, two known by their tools alone are never chosen between, what
// this chat saw of a server stands when its tools are gone, and a connector on the account that copies
// Dazzer's tools would be taken for it: the README says so.
// Anything else that may be Dazzer (a name holding "dazzer", a connector named by its id) is asked
// nothing, and only keeps the reminders from calling Dazzer absent; the one that matches the Dazzer
// last confirmed gets the chat's reports (KNOWN_DAZZER). Claude Code gives a server's
// address only in a tool's description (`tool.describe`), kept for the session in `described`.

/** Dazzer's address, as Claude Code states a server's: connection.url's origin in source/manifest.json. */
export const DAZZER_ORIGIN = 'https://graph.dazzer.io'
/** The Claude account's connector named Dazzer, as a tool's name spells it. */
const ACCOUNT_DAZZER = /^claude_ai_Dazzer$/i
/** Where Claude Code's list says a connector of the person's Claude account comes from (read there in 2.1.357, 30 Dec 2026). */
const ACCOUNT_SCOPE = 'claudeai'
/** The name Dazzer's resume takes for a place saved under none. */
const MAIN_PLACE = '@main'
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
/** How many of those a connector must list to be known by its tools: any one name may be another product's too. */
const OWN_TOOLS_TOLD = 3
/** A server named by a connector's id, as the desktop app names each one: any 8-4-4-4-12 hex name. */
const ID_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** A name that may be Dazzer's: enough to not call Dazzer absent, never enough to send it anything. */
const MAY_BE_DAZZER = /dazzer/i
/** Where Claude Code says a server is set up, when that is one folder alone. */
const FOLDER_SCOPES = ['project', 'local'] as const
/** An MCP server's tool, as the session names it: mcp__<server>__<tool>. */
const MCP_TOOL = /^mcp__(.+)__([A-Za-z0-9_-]+)$/
/** What names the server in a tool's name, taken off before a tool is reported. */
const CONNECTION_PART = /^mcp__.*__(?=.)/
/** The engine's own tools that read or list a server's resources. */
const RESOURCE_TOOL = /^(?:Read|List)McpResource/

/** What is known of a server: what its tools' descriptions said, whether it is the one Dazzer known by its tools, and whether only its place in Claude Code's list told it, with no description yet. */
type Known = ServerFacts & { byTools?: true; byList?: true }

/** Dazzer, maybe Dazzer (asked nothing, never called absent), or another server. */
type Kin = 'dazzer' | 'maybe' | 'other'

/** A server's name as a tool's name spells it: the /mcp name "claude.ai Dazzer" is claude_ai_Dazzer. */
const spelled = (name: string): string => name.replace(/[^A-Za-z0-9_-]/g, '_')

/** The server and the tool a session's tool name holds; none for a tool that is not a server's. */
function serverOf(name: string): { server: string; tool: string } | undefined {
  const parts = MCP_TOOL.exec(name)
  return parts === null ? undefined : { server: parts[1]!, tool: parts[2]! }
}

/** Whether a tool's name is one only Dazzer has. */
const isDazzersOwn = (tool: string): boolean => DAZZER_OWN_TOOLS.some(one => one === tool)

/** Whether any tool of a server is listed, by the start of its name: a tool's own name may hold the parting underscores too. */
const listsTools = (server: string, tools: readonly ToolInfo[]): boolean => tools.some(one => one.mcp && one.name.startsWith(`mcp__${server}__`))

/** What the listed tools show one server offering of Dazzer's: its recall, its whole set, and any tool only Dazzer has. */
function dazzerOffer(server: string, tools: readonly ToolInfo[]): { recall: boolean; wholeSet: boolean; own: boolean } {
  const offered = new Set(tools.flatMap(one => (one.mcp ? [one.name] : [])))
  const has = (name: string) => offered.has(`mcp__${server}__${name}`)
  return { recall: has('recall'), wholeSet: DAZZER_TOOL_SET.every(has), own: DAZZER_OWN_TOOLS.some(has) }
}

/** What each server lists of Dazzer's: whether its recall, how many of its main tools, and how many only Dazzer has. */
function offersOf(tools: readonly ToolInfo[]): Map<string, { recall: boolean; main: number; own: number }> {
  const offers = new Map<string, { recall: boolean; main: number; own: number }>()
  for (const listed of tools) {
    const parts = listed.mcp ? serverOf(listed.name) : undefined
    if (parts === undefined) continue
    const offer = offers.get(parts.server) ?? { recall: false, main: 0, own: 0 }
    if (parts.tool === 'recall') offer.recall = true
    if (DAZZER_TOOL_SET.some(one => one === parts.tool)) offer.main += 1
    if (isDazzersOwn(parts.tool)) offer.own += 1
    offers.set(parts.server, offer)
  }
  return offers
}

/**
 * Whether anything in the chat but `server` is Dazzer or may still turn out to be. What is known of a
 * server stands for the whole chat, listed now or not: Dazzer's address, or a tool only Dazzer has. So
 * does the Dazzer last confirmed on this computer (`last`). One not described yet may be Dazzer when it
 * lists a recall, is named for Dazzer, is connected with none of its tools listed yet, unless none are
 * to come (`toolless`), or is named by a connector's id and still connecting. One named for Dazzer that
 * waits for a sign-in, failed or is switched off is no other Dazzer, whoever added it, as the store's
 * copy of this plugin and the terminal's own command leave one behind; but one set up for this folder
 * alone is the person's choice here, however it stands. Yes when the engine does not list the servers.
 */
function hasOtherDazzer(
  server: string,
  known: Readonly<Record<string, Known>>,
  tools: readonly ToolInfo[],
  servers: readonly EngineServer[] | undefined,
  last: string | undefined,
  toolless: readonly string[],
): boolean {
  if (servers === undefined) return true
  const offers = offersOf(tools)
  const engine = new Map(servers.map(one => [spelled(one.name), one] as const))
  return [...new Set([...Object.keys(known), ...offers.keys(), ...engine.keys()])].some(other => {
    if (other === server) return false
    const facts = Object.hasOwn(known, other) ? known[other] : undefined
    if (facts?.origin !== undefined) return facts.origin === DAZZER_ORIGIN
    const offer = offers.get(other)
    if (facts?.own || (offer !== undefined && (offer.own > 0 || offer.main === DAZZER_TOOL_SET.length))) return true
    // Described with no address: a program on this computer has none, whatever its name.
    if (facts?.type === 'stdio') return false
    if (other === last) return true
    if (facts !== undefined && !facts.byList) return MAY_BE_DAZZER.test(other)
    if (offer?.recall) return true
    const listed = engine.get(other)
    if (listed?.state === 'connected' && !listsTools(other, tools) && !toolless.includes(other)) return true
    if (ID_NAME.test(other)) return listed?.state === 'pending'
    if (!MAY_BE_DAZZER.test(other)) return false
    return listed === undefined || listed.state === 'connected' || listed.state === 'pending' || FOLDER_SCOPES.some(one => one === listed.scope)
  })
}

/**
 * The one server known as Dazzer by its tools (WHICH SERVER IS DAZZER, above): the account's connector,
 * by the id stated for it or, with none, by the desktop app's transport and the id it is named by.
 */
function knownByTools(
  known: Readonly<Record<string, ServerFacts>>,
  tools: readonly ToolInfo[],
  servers: readonly EngineServer[] | undefined,
  last: string | undefined,
  toolless: readonly string[],
): string | undefined {
  const offers = offersOf(tools)
  const found = Object.entries(known).find(([server, facts]) => {
    const offer = offers.get(server)
    if (!offer?.recall || offer.own < OWN_TOOLS_TOLD) return false
    return isAccountConnector(server, facts)
  })?.[0]
  return found === undefined || hasOtherDazzer(found, known, tools, servers, last, toolless) ? undefined : found
}

/** Whether a server described with no address is a connector of the person's Claude account. */
function isAccountConnector(server: string, facts: ServerFacts): boolean {
  return facts.origin === undefined && (facts.connectorId !== undefined || (facts.type === 'sdk' && ID_NAME.test(server)))
}

/**
 * Which a server is (WHICH SERVER IS DAZZER, above). Only an address, the account connector's name or
 * being the one known by its tools makes it Dazzer; `servers`, the engine's list, only ever makes one
 * named by a connector's id maybe here (knownServers reads it for the account connector's name). With no tools given, none is told maybe by its tools.
 */
function kinOf(
  server: string,
  known: Readonly<Record<string, Known>>,
  tools: readonly ToolInfo[] = [],
  servers: readonly EngineServer[] = [],
): Kin {
  const facts = Object.prototype.hasOwnProperty.call(known, server) ? known[server] : undefined
  if (facts?.origin !== undefined) return facts.origin === DAZZER_ORIGIN ? 'dazzer' : 'other'
  if (ACCOUNT_DAZZER.test(server) && facts?.type === 'claudeai-proxy') return 'dazzer'
  if (facts?.byTools) return 'dazzer'
  const offer = dazzerOffer(server, tools)
  // The desktop app's Dazzer whenever its recall is not listed, described or not.
  if (ID_NAME.test(server) && servers.some(one => spelled(one.name) === server)) return 'maybe'
  if (offer.recall && facts?.connectorId !== undefined) return 'maybe'
  if (facts === undefined && offer.recall && (offer.wholeSet || offer.own)) return 'maybe'
  return MAY_BE_DAZZER.test(server) ? 'maybe' : 'other'
}

/**
 * Whether a server is shown as Dazzer, and stopped as Dazzer while it is off: a known one, or one not
 * told apart yet whose tools are Dazzer's; one named by a connector's id by any tool only Dazzer has,
 * its recall blocked or not. Never enough to send it anything (kinOf is).
 */
function looksDazzer(server: string, known: Readonly<Record<string, Known>>, tools: readonly ToolInfo[]): boolean {
  const kind = kinOf(server, known, tools)
  const offer = dazzerOffer(server, tools)
  const facts = Object.prototype.hasOwnProperty.call(known, server) ? known[server] : undefined
  if (ID_NAME.test(server) && facts?.origin === undefined && offer.own) return true
  return kind === 'dazzer' || (kind === 'maybe' && offer.recall && (offer.own || offer.wholeSet))
}

/** The same, and any server named for Dazzer that is not known to be another: stopping one too many while off beats one too few. */
function stoppedAsDazzer(server: string, known: Readonly<Record<string, Known>>, tools: readonly ToolInfo[]): boolean {
  return looksDazzer(server, known, tools) || (MAY_BE_DAZZER.test(server) && kinOf(server, known, tools) === 'maybe')
}

/** The tools a call is stopped by, and whether they are the last ones listed, as those listed now cannot be read. */
type StopTools = { tools: readonly ToolInfo[]; isUnread: boolean }

/** Whether a tool is stopped as Dazzer's: by its server, or by its own name too when the chat's tools cannot be read, since a server not seen before cannot be told by them then. */
function isDazzersTool(server: string, tool: string | undefined, known: Readonly<Record<string, Known>>, { tools, isUnread }: StopTools): boolean {
  return stoppedAsDazzer(server, known, tools) || (isUnread && [...DAZZER_TOOL_SET, ...DAZZER_OWN_TOOLS].some(one => one === tool))
}

/** The session's MCP servers as the engine lists them; undefined when it does not say. */
type EngineServer = { name: string; scope: string; state: string }

/** The connection this plugin's copy from Claude's store brings, as the engine names it: with no address until someone signs in to it. */
const STORE_CONNECTION = 'plugin:dazzer:dazzer'

/**
 * Why no Dazzer recall is listed now. `sign-in` only when no Dazzer is connecting or connected;
 * `store-sign-in` when only the store copy's own connection waits for one and every other that may be
 * Dazzer, however it stands, waits for one too; `absent` only when the engine's list is read and neither it nor the tools hold a server
 * that is or may be Dazzer; otherwise `connecting` or `unready`.
 */
type Unlisted = 'connecting' | 'sign-in' | 'store-sign-in' | 'unready' | 'absent'

function whyUnlisted(
  tools: readonly ToolInfo[],
  servers: readonly EngineServer[] | undefined,
  known: Readonly<Record<string, Known>>,
): Unlisted {
  const engine = servers ?? []
  const dazzer = engine.filter(one => kinOf(spelled(one.name), known, tools, engine) === 'dazzer')
  if (dazzer.some(one => one.state === 'pending')) return 'connecting'
  // A connected Dazzer needs no sign-in, whatever another one waits for; nor does one that may be
  // Dazzer, connected with its recall listed, as one added in a terminal before its address is stated.
  if (dazzer.some(one => one.state === 'connected')) return 'unready'
  if (dazzer.some(one => one.state === 'needs-auth')) {
    const callable = engine.some(one => one.state === 'connected' && kinOf(spelled(one.name), known, tools, engine) === 'maybe' && dazzerOffer(spelled(one.name), tools).recall)
    return callable ? 'unready' : 'sign-in'
  }
  if (dazzer.length > 0) return 'unready'
  const listed = tools.flatMap(one => (one.mcp ? [serverOf(one.name)?.server] : [])).filter((one): one is string => one !== undefined)
  const isStoreWaiting = engine.some(one => one.name === STORE_CONNECTION && one.state === 'needs-auth')
  // Its own tools say nothing while it waits: the engine may list one there for signing in.
  if (listed.some(one => !(isStoreWaiting && one === spelled(STORE_CONNECTION)) && kinOf(one, known, tools, engine) !== 'other')) return 'unready'
  // One that failed or is switched off counts too: it may be the Dazzer on the person's account.
  const hasOther = engine.some(one => one.state !== 'needs-auth' && kinOf(spelled(one.name), known, tools, engine) !== 'other')
  if (isStoreWaiting && !hasOther) return 'store-sign-in'
  if (engine.some(one => kinOf(spelled(one.name), known, tools, engine) !== 'other')) return 'unready'
  return servers === undefined ? 'unready' : 'absent'
}

/**
 * Why no Dazzer recall is listed, as this computer and this chat know it too. A person who uses the
 * Dazzer on their account never signs in to the store copy's own connection, so nobody is told to once
 * one answered this chat or this computer last confirmed another, or when that cannot be read.
 */
async function whyNow($: EngineInterface, tools: readonly ToolInfo[]): Promise<Unlisted> {
  const why = whyUnlisted(tools, await engineServers($), await knownServers($, tools))
  if (why !== 'store-sign-in') return why
  if (await read($, reached)) return 'unready'
  try {
    const last = (await lastConfirmed($))?.server
    return last === undefined || last === spelled(STORE_CONNECTION) ? why : 'unready'
  } catch {
    return 'unready'
  }
}

/**
 * Whether every Dazzer server the engine lists has stopped short of ready (waiting for a sign-in,
 * failed or switched off), so waiting longer cannot bring it: false while none is listed, or one is
 * connecting or connected.
 */
function settledUnready(servers: readonly EngineServer[] | undefined, known: Readonly<Record<string, Known>>): boolean {
  const dazzer = (servers ?? []).filter(one => kinOf(spelled(one.name), known) === 'dazzer')
  return dazzer.length > 0 && dazzer.every(one => one.state === 'needs-auth' || one.state === 'failed' || one.state === 'disabled')
}

/** Whether a cut before `at` would fall inside a surrogate pair. */
function splitsPair(text: string, at: number): boolean {
  const before = text.charCodeAt(at - 1)
  const after = text.charCodeAt(at)
  return before >= 0xd800 && before <= 0xdbff && after >= 0xdc00 && after <= 0xdfff
}

/**
 * The part of a message its question to recall carries: the whole message, as typed, when the question
 * then holds at most RECALL_TAKES; else its start and its end, half the room each, as people say what
 * they want there and paste in the middle. A cut falls between words where a space is near, and the
 * space round a message goes before any word of it.
 */
export function messagePart(text: string): string {
  const room = RECALL_TAKES - RECALL_HOOK.replace('${prompt}', '').length
  if (text.length <= room) return text
  const words = text.trim()
  if (words.length <= room) return words
  const half = Math.floor((room - LEFT_OUT.length) / 2)
  let start = half
  while (start > half - NEAR && !/\s/.test(words[start]!)) start -= 1
  if (start === half - NEAR) start = splitsPair(words, half) ? half - 1 : half
  const from = words.length - half
  let end = from
  while (end < from + NEAR && !/\s/.test(words[end - 1]!)) end += 1
  if (end === from + NEAR) end = splitsPair(words, from) ? from + 1 : from
  return words.slice(0, start).trimEnd() + LEFT_OUT + words.slice(end).trimStart()
}

/** How long Dazzer has to answer before the message goes on with the fixed line. */
const RECALL_LIMIT_MS = 30_000
/** The first message's wait when the option is not set: its default in the plugin's manifest. */
const HOLD_DEFAULT_SECONDS = 4
/** The most the first message waits for Dazzer to be listed, whatever the option says: its max. */
const HOLD_MOST_SECONDS = 10
/**
 * How long a Dazzer that did not answer is let be, by every call of this module's (`askServer`), and a load
 * given up before it goes again. Claude Code takes no message while a call a plugin made to a server is
 * under way, up to a minute for each (seen on 2.1.355), and gives a plugin no way to end one: asked
 * beside or behind every message, a silent Dazzer would hold each next one, off or on.
 */
const LOAD_AGAIN_MS = 300_000
/** How long a connected server's tools may take to be listed: as long as the first message waits for Dazzer. */
const TOOLS_COME_MS = HOLD_DEFAULT_SECONDS * 1000
/** How often the first message looks again for Dazzer while it waits. */
const HOLD_STEP_MS = 250

/** The account connector's servers, as a tool name spells them. */
const ACCOUNT = /^claude_ai_/i


/**
 * Changes nothing, for `update($, value, asItStands)`: the value as it stands now. Within one event
 * every read sees the moment the event began, and its own writes, whatever another event wrote since;
 * only a write reads past that. A drawing cannot write, and is drawn again instead.
 */
const asItStands = <T,>(now: T): T => now

/** Whether this session has had a message from the person: only its first waits for Dazzer. */
const hadMessage = atom({ plugin: 'dazzer', key: 'hadMessage' } as const, false)
/**
 * How many compactions this session has had since its last pick-up: a count, so a pick-up clears only
 * those it read, never one that landed while its message was handled.
 */
const compacted = atom({ plugin: 'dazzer', key: 'compacted' } as const, 0)

// What each tool's description said of its server, kept for the session (WHICH SERVER IS DAZZER, above).
const described = atom({ plugin: 'dazzer', key: 'described' } as const, {} as Record<string, ServerFacts>);

/** Since when this chat has seen each server connected with none of its tools listed (noteToolless). */
const toolless = atom({ plugin: 'dazzer', key: 'toolless' } as const, {} as Record<string, number>);

/**
 * Whether this copy of the plugin brings a connection to Dazzer: its own .mcp.json names one at Dazzer's
 * address. The copy from Claude's store does, GitHub's holds no such file; and beside GitHub's, a
 * connection of the same name and place is another plugin's. Not when the file cannot be read.
 */
async function bringsDazzer($: EngineInterface): Promise<boolean> {
  try {
    const root = $.plugin.root
    const url: unknown = JSON.parse(await $.fs.read(`${root}/.mcp.json`)).mcpServers?.dazzer?.url
    return typeof url === 'string' && url.startsWith(`${DAZZER_ORIGIN}/`)
  } catch {
    return false
  }
}

/** What this session's tool descriptions said of each server, and which one the chat's tools tell is Dazzer. While the chat's record of them cannot be read, what this module heard itself stands, so an address told once still counts. */
async function knownServers($: EngineInterface, tools: readonly ToolInfo[]): Promise<Record<string, Known>> {
  try {
    let known: Record<string, Known> = withSeen(await read($, described).catch(() => ({})), saidOfServers)
    // The connection this copy's own .mcp.json brings is Dazzer from when its recall is listed until Claude Code describes it.
    const own = spelled(STORE_CONNECTION)
    const isOwnUp = !Object.hasOwn(known, own) && tools.some(one => one.mcp && one.name === `mcp__${own}__recall`)
    if (isOwnUp && (await engineServers($))?.filter(one => spelled(one.name) === own).map(one => `${one.scope} ${one.name}`).join() === `plugin ${STORE_CONNECTION}` && (await bringsDazzer($))) known = { ...known, [own]: { type: 'http', origin: DAZZER_ORIGIN } }
    // The account connector's name can be given to any connection, so until Claude Code describes it, it counts only where the list says the account brought it.
    if (!Object.keys(known).some(one => ACCOUNT_DAZZER.test(one))) {
      const named = ((await engineServers($)) ?? []).filter(one => ACCOUNT_DAZZER.test(spelled(one.name)))
      if (named.length === 1 && named[0]!.scope === ACCOUNT_SCOPE) known = { ...known, [spelled(named[0]!.name)]: { type: 'claudeai-proxy', byList: true } }
    }
    // Most chats hold no such connector, and read nothing more.
    if (!Object.entries(known).some(([server, facts]) => isAccountConnector(server, facts))) return known
    const told = await toldByTools($, known, tools)
    return told === undefined ? known : { ...known, [told]: { ...known[told]!, byTools: true } }
  } catch {
    return {}
  }
}

/** The one server known as Dazzer by its tools now (knownByTools); none when what it goes by cannot be read, which takes no address away. */
async function toldByTools($: EngineInterface, known: Readonly<Record<string, ServerFacts>>, tools: readonly ToolInfo[]): Promise<string | undefined> {
  try {
    return knownByTools(known, tools, await engineServers($), (await lastConfirmed($))?.server, await toollessNow($))
  } catch {
    return undefined
  }
}

/** Keeps what one tool's description says of its server, and that the tool is one only Dazzer has, when either is new. */
async function noteDescribed($: EngineInterface, tool: string, server: ToolMcpServer | undefined): Promise<void> {
  const name = serverOf(tool)?.server
  if (name === undefined || server === undefined) return
  const facts: ServerFacts = { type: server.type }
  if (server.origin !== undefined) facts.origin = server.origin
  if (server.connectorId !== undefined) facts.connectorId = server.connectorId
  if (isDazzersOwn(serverOf(tool)!.tool)) facts.own = true
  saidOfServers = withSeen(saidOfServers, { [name]: facts })
  const known = await read($, described)
  const was = Object.prototype.hasOwnProperty.call(known, name) ? known[name] : undefined
  if (was?.type === facts.type && was?.origin === facts.origin && was?.connectorId === facts.connectorId && (was?.own || !facts.own)) return
  toNote = withSeen(toNote, { [name]: facts })
  noting ??= writeNoted($)
  await noting
}

/** Newer facts over older ones; a tool only Dazzer has, once seen on a server, stays seen. */
function withSeen(older: Readonly<Record<string, ServerFacts>>, newer: Readonly<Record<string, ServerFacts>>): Record<string, ServerFacts> {
  const all = { ...older }
  for (const [name, facts] of Object.entries(newer)) all[name] = Object.hasOwn(older, name) && older[name]!.own ? { ...facts, own: true } : facts
  return all
}

/**
 * What descriptions said of their servers, as it stands: a read of `described` within one event is of the
 * moment the event began, so a message that waits would never see Dazzer described meanwhile, and to
 * write in order to read past that (asItStands) draws the button again. It outlives a chat that is
 * cleared, whose first message would wait for descriptions that come only after it (keepConnected).
 */
let saidOfServers: Record<string, ServerFacts> = {}
/** What descriptions said of their servers and is not written yet, and the one write of it under way. */
let toNote: Record<string, ServerFacts> = {}
let noting: Promise<void> | undefined;
/**
 * Writes what descriptions said, one write at a time: Claude Code describes every tool of every server
 * at once, and a write that hundreds of others keep beating is given up, which left Dazzer unknown, and
 * so asked nothing, for a whole chat.
 */
async function writeNoted($: EngineInterface): Promise<void> {
  try {
    while (Object.keys(toNote).length > 0) {
      const noted = toNote
      toNote = {}
      await update($, described, (current): Record<string, ServerFacts> => withSeen(current, noted))
    }
  } finally {
    noting = undefined
  }
}

/** The newest reading any event took of the engine's list of servers since the chat began in this window; none before one is taken. */
let serversRead: { value: unknown; version: number } | undefined;

/**
 * The engine's own list of the session's servers and how each connection stands; undefined when it does
 * not say. A read within one event is of the moment the event began, and the engine's own values cannot
 * be written to read past that. Each change of the list is an event of its own, which reads it anew, so a
 * message that waits goes by the newest reading any event took.
 */
async function engineServers($: EngineInterface): Promise<readonly EngineServer[] | undefined> {
  try {
    const got = await $.state.get({ plugin: 'engine', key: 'servers' })
    if (serversRead === undefined || got.version >= serversRead.version) serversRead = got
    const servers = serversRead.value
    return Array.isArray(servers) ? servers.filter(one => typeof one?.name === 'string' && typeof one?.state === 'string') : undefined
  } catch {
    return undefined
  }
}

/**
 * For the conversation that begins in this window: how each server still connected, or connecting
 * again, is reached stays known. What one was seen to offer does not, nor one that is signed out or
 * gone, so a second Dazzer that left stands in no new chat's way. A list that cannot be read forgets none.
 */
async function keepConnected($: EngineInterface): Promise<void> {
  serversRead = undefined
  const servers = await engineServers($)
  // Read within the event that clears the chat, that list is of the moment before: the next event reads its own.
  serversRead = undefined
  const here = servers?.filter(one => one.state === 'connected' || one.state === 'pending').map(one => spelled(one.name))
  const said = Object.entries(saidOfServers)
  saidOfServers = {}
  for (const [name, { own: _own, ...facts }] of said) if (here === undefined || here.includes(name)) saidOfServers[name] = facts
}

/**
 * Keeps since when each server has been connected with none of its tools listed, as the chat opens and
 * with each message. The tools of one just connected are on their way, so it may be Dazzer; one that
 * never lists any, as one with every tool switched off, would keep Dazzer from being asked for good.
 */
async function noteToolless($: EngineInterface, tools: readonly ToolInfo[]): Promise<void> {
  // No list at all is a list that could not be read.
  if (tools.length === 0) return
  const servers = (await engineServers($)) ?? []
  const none = servers.filter(one => one.state === 'connected' && !listsTools(spelled(one.name), tools)).map(one => spelled(one.name))
  const was = await read($, toolless)
  if (none.length === Object.keys(was).length && none.every(one => Object.hasOwn(was, one))) return
  const now = await $.clock.now()
  await update($, toolless, (current): Record<string, number> => Object.fromEntries(none.map(one => [one, Object.hasOwn(current, one) ? current[one]! : now])))
}

/** The servers whose tools had TOOLS_COME_MS to be listed and never were: they have none. */
async function toollessNow($: EngineInterface): Promise<string[]> {
  const since = Object.entries(await read($, toolless))
  if (since.length === 0) return []
  const now = await $.clock.now()
  return since.flatMap(([server, at]) => (now - at >= TOOLS_COME_MS ? [server] : []))
}

/**
 * The Dazzer servers offering `tool`, the account connector's first, each once, in the order the
 * session lists them. The engine's list is not read: it only ever makes a server maybe Dazzer.
 */
function dazzerServers(tools: readonly ToolInfo[], tool: string, known: Readonly<Record<string, Known>> = {}): string[] {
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

/** A result's text blocks, each as its own text. */
function blocksOf(result: McpToolResult): string[] {
  return result.content.flatMap(block => (block.type === 'text' && typeof block.text === 'string' ? [block.text] : []))
}

/**
 * The words of a result's text blocks, joined; empty when it has none. A hook reply is the one
 * object a hook adds, and its words are that object's context: what the plain reply would have said;
 * it also tells the mode, by its `speaking` beside that context, when that is quiet or full. Any
 * other reply tells no mode.
 */
function wordsOf(result: McpToolResult): { words: string; speaking?: Speaking } {
  const words = blocksOf(result).join('\n').trim()
  try {
    const reply = JSON.parse(words) as { hookSpecificOutput?: { additionalContext?: unknown }; speaking?: unknown } | null
    const context = reply?.hookSpecificOutput?.additionalContext
    if (typeof context !== 'string') return { words }
    const speaking = reply?.speaking
    return { words: context.trim(), ...(speaking === 'quiet' || speaking === 'full' ? { speaking } : {}) }
  } catch {
    return { words }
  }
}

/**
 * Dazzer's tools this module took off the engine's list while Dazzer is off, as the engine last built
 * it: this module cannot see them there either, and tells Dazzer by them. Kept here and not in the
 * chat's state, which the engine empties as a chat is cleared or reopened, with its list unchanged.
 */
let hidden: readonly ToolInfo[] = []
/** The chat's connected tools as last listed, Dazzer's while it is off included: what a call is stopped by when they cannot be read. */
let lastListed: readonly ToolInfo[] = []
/** What the engine's list last held of Dazzer's, in few words, so what is drawn from it is drawn again when it changes. */
const pool = atom({ plugin: 'dazzer', key: 'pool' } as const, '' as string);

/** The chat's tools now, those hidden while Dazzer is off included; none when they cannot be read. */
async function toolsNow($: EngineInterface): Promise<readonly ToolInfo[]> {
  try {
    const listed = await $.tool.list()
    const taken = hidden.filter(one => !listed.some(other => other.name === one.name))
    return taken.length === 0 ? listed : [...listed, ...taken]
  } catch {
    return []
  }
}

/** The tools a call is stopped by: those listed now, or the last ones while they cannot be read. A connector's Dazzer is known by its tools alone, and stopping one too many beats one too few. */
async function toolsToStop($: EngineInterface): Promise<StopTools> {
  const tools = await toolsNow($)
  if (tools.length === 0) return { tools: lastListed, isUnread: true }
  lastListed = tools.filter(one => one.mcp)
  return { tools, isUnread: false }
}

/** Where Dazzer stands now: its server offering recall, if listed, and the tools listed. */
async function lookNow($: EngineInterface): Promise<{ server: string | undefined; tools: readonly ToolInfo[] }> {
  const tools = await toolsNow($)
  return { server: dazzerServers(tools, 'recall', await knownServers($, tools))[0], tools }
}

/**
 * Whether the engine lists a server named by a connector's id that may be Dazzer, and every server it
 * lists that is or may be Dazzer is such a server, connected: the desktop app's connectors are ready,
 * and waiting longer cannot make one of them known as Dazzer before a description arrives.
 */
function desktopReady(
  servers: readonly EngineServer[] | undefined,
  known: Readonly<Record<string, Known>>,
  tools: readonly ToolInfo[],
): boolean {
  const engine = servers ?? []
  const mayBe = engine.filter(one => kinOf(spelled(one.name), known, tools, engine) !== 'other')
  return mayBe.length > 0 && mayBe.every(one => ID_NAME.test(spelled(one.name)) && one.state === 'connected')
}

/**
 * Whether Dazzer is told by its tools but for servers just connected, none of whose tools are listed
 * yet: theirs are on their way, so a little more waiting tells it.
 */
async function waitsForTools(
  $: EngineInterface,
  servers: readonly EngineServer[] | undefined,
  known: Readonly<Record<string, Known>>,
  tools: readonly ToolInfo[],
): Promise<boolean> {
  const due = (servers ?? []).filter(one => one.state === 'connected' && !listsTools(spelled(one.name), tools)).map(one => spelled(one.name))
  if (due.length === 0) return false
  try {
    return knownByTools(known, tools, servers, (await lastConfirmed($))?.server, due) !== undefined
  } catch {
    return false
  }
}

/** The time on the clock, or undefined when it does not answer. */
async function clockNow($: EngineInterface): Promise<number | undefined> {
  try {
    return await $.clock.now()
  } catch {
    return undefined
  }
}

/**
 * Waits for Dazzer's recall to be listed, looking again every step, for at most `seconds`, or until
 * the engine says every Dazzer server it lists has stopped short of ready, or the desktop app's
 * connectors that may be Dazzer are all connected and no other server's tools are what it waits for. The
 * limit is time on the clock, a look that is slow to answer included; the sleeps alone are counted once
 * the clock does not answer.
 */
async function waitForDazzer($: EngineInterface, seconds: number): Promise<{ server: string | undefined; tools: readonly ToolInfo[] }> {
  const hold = seconds * 1000
  const from = await clockNow($)
  const passed = async (): Promise<number> => {
    const at = from === undefined ? undefined : await clockNow($)
    return from === undefined || at === undefined ? 0 : at - from
  }
  let now = await lookNow($)
  // The sleeps are counted beside the clock, which can be set back meanwhile.
  for (let slept = 0; now.server === undefined && slept < hold && (await passed()) < hold; slept += HOLD_STEP_MS) {
    const servers = await engineServers($)
    const known = await knownServers($, now.tools)
    if (settledUnready(servers, known) || (desktopReady(servers, known, now.tools) && !(await waitsForTools($, servers, known, now.tools)))) break
    await $.clock.sleep(HOLD_STEP_MS)
    now = await lookNow($)
  }
  return now
}

/** What a call gives, or undefined when it has not answered within `limit`. The timer goes once it has. */
async function within<T>($: EngineInterface, call: Promise<T>, limit = RECALL_LIMIT_MS): Promise<T | undefined> {
  let giveUp: () => void = () => {}
  const late = new Promise<undefined>(resolve => {
    giveUp = () => resolve(undefined)
  })
  const timer = $.clock.after(limit, () => giveUp())
  try {
    return await Promise.race([call, late])
  } finally {
    timer.cancel()
  }
}

/** What one call to Dazzer came to: its words, any mode it told and where it acted, or that it failed (refused, an error or nothing), or that it was late. */
type Asked = { words: string; speaking?: Speaking; landed?: number } | { failed: true; isGone?: true } | { late: true; isUnasked?: true }

/** How many calls to a server this copy of the plugin has under way: its hooks hear them too, and place none of them again. */
let asking = 0
/** The Dazzers that did not answer a call of this module's in time, each with when, and whether the AI was told. */
const silent = atom({ plugin: 'dazzer', key: 'silent' } as const, {} as Record<string, { at: number; isTold: boolean }>);

/**
 * EVERY CALL THIS MODULE MAKES TO A SERVER goes through here, counted while it is under way: what it gives,
 * or undefined when it has not answered within `limit`. That server is then silent, and nothing at all goes
 * to it for LOAD_AGAIN_MS: a call in that time is not made, and gives undefined at once. A call still open
 * then goes on alone, since nothing ends it; when it ends in an error, Claude Code's own limit among them,
 * the time starts again. An answer that came too late does not end it, or a Dazzer that takes longer than
 * the limit each time would hold every message; one the AI itself gets does (afterCall).
 */
async function askServer($: EngineInterface, server: string, call: () => Promise<McpToolResult>, limit = RECALL_LIMIT_MS): Promise<McpToolResult | undefined> {
  if (await isSilent($, server)) return undefined
  asking += 1
  const made = call().finally(() => (asking -= 1))
  const got = await within($, made, limit)
  if (got === undefined) {
    // Asked with less of the limit left, it is silent only once the whole of it has passed.
    const noted = noteUnanswered($, server, made, RECALL_LIMIT_MS - limit)
    if (limit >= RECALL_LIMIT_MS) await noted
    else void noted.catch(() => undefined)
  } else if (!got.isError) await noteAnswers($, server).catch(() => undefined)
  return got
}

/** Notes that a server is silent once a call still open has had `left` more to be answered in. */
async function noteUnanswered($: EngineInterface, server: string, made: Promise<McpToolResult>, left: number): Promise<void> {
  if (left > 0 && (await within($, made, left)) !== undefined) return
  await noteSilent($, server)
  void noteLate($, server, made)
}

/** Starts a silent server's time again when the call it left open ends in an error; an answer changes nothing. */
async function noteLate($: EngineInterface, server: string, made: Promise<McpToolResult>): Promise<void> {
  try {
    const late = await made.catch(() => undefined)
    if (late === undefined || late.isError) await stillSilent($, server)
  } catch {
    // The time it has runs on.
  }
}

/** Whether a server did not answer this module lately, so nothing goes to it now. */
async function isSilent($: EngineInterface, server: string): Promise<boolean> {
  const since = (await update($, silent, asItStands))[server]
  return since !== undefined && (await $.clock.now()) - since.at < LOAD_AGAIN_MS
}

/** Notes that a server is silent, as of now. */
async function noteSilent($: EngineInterface, server: string): Promise<void> {
  const at = await $.clock.now()
  await update($, silent, current => ({ ...current, [server]: { at, isTold: current[server]?.isTold ?? false } }))
}

/** Starts a silent server's time again, unless it has answered since. */
async function stillSilent($: EngineInterface, server: string): Promise<void> {
  if (Object.hasOwn(await update($, silent, asItStands), server)) await noteSilent($, server)
}

/** Notes that a server answers again. */
async function noteAnswers($: EngineInterface, server: string): Promise<void> {
  if (!Object.hasOwn(await update($, silent, asItStands), server)) return
  await update($, silent, current => Object.fromEntries(Object.entries(current).filter(([one]) => one !== server)))
}

/** The line saying the Dazzer a message goes by is not answering, once each time it stops; none once said, and undefined while it is not silent. */
async function silentLine($: EngineInterface, server: string): Promise<string[] | undefined> {
  if (!(await isSilent($, server))) return undefined
  if ((await update($, silent, asItStands))[server]?.isTold === true) return []
  await update($, silent, current => {
    const its = current[server]
    return its === undefined ? current : { ...current, [server]: { ...its, isTold: true } }
  })
  return [SILENT_LINE]
}

/** Calls one Dazzer tool: its words, or failed when the call failed or answered an error or nothing, or late when it has not answered within `limit`, or is not asked for having been silent. */
async function askDazzer($: EngineInterface, server: string, tool: string, args: Record<string, unknown>, limit: number): Promise<Asked> {
  let result: McpToolResult | undefined
  try {
    if (await isSilent($, server)) return { late: true, isUnasked: true }
    result = await askServer($, server, () => $.mcp.call(server, tool, args), limit)
  } catch {
    return { failed: true }
  }
  if (result === undefined) return { late: true }
  await noteReached($)
  if (result.isError) return isOutOfReach(blocksOf(result)) ? { failed: true, isGone: true } : { failed: true }
  const got = wordsOf(result)
  if (got.words === '') return { failed: true }
  const landed = landedOf([...blocksOf(result), got.words])?.workspace_id
  // Only what is a fact goes on (hooks/facts.ts). A recall with none answered nothing; a resume with
  // none has no saved place, which adds nothing.
  const words = tool === 'resume' ? placeFacts(got.words) : tool === 'recall' ? recallFacts(got.words) : got.words
  if (words === '' && tool === 'recall') return { failed: true }
  return { ...got, words, ...(landed === undefined ? {} : { landed }) }
}

/**
 * Dazzer's answer to resume for this chat: the place its AI last saved, under the name it saved it, or,
 * where it saved none this module saw, the one under the chat's own id. Another chat may have saved over
 * it by now, one branched from this chat under its id too, so a place this module saw saved is handed over
 * only when it holds the very words this chat saved.
 */
async function askPlace($: EngineInterface, server: string, placed: Record<string, number>, limit: number): Promise<Asked> {
  const chat = await $.session.id()
  const last = await read($, savedPlace)
  const its = last !== null && last.chat === chat ? last : undefined
  // The workspace this chat holds to, when it holds to one, comes after the one the AI named and wins.
  const got = await askDazzer($, server, 'resume', { thread: its?.thread ?? chat, reply_as: 'text', ...(its?.workspace === undefined ? {} : { workspace_id: its.workspace }), ...placed }, limit)
  if (!('words' in got) || its === undefined) return got
  // A workspace the AI named itself moves nothing: only an unnamed call shows where this chat acts.
  const { landed, ...place } = got
  const kept = its.workspace === undefined && landed !== undefined ? { ...place, landed } : place
  if ((await sha256Hex(savedWords(got.words))) === its.mark) return kept
  return { ...kept, words: '' }
}

/** Keeps where the AI saved this chat's place, from a checkpoint Dazzer took: its name and workspace, and a hash of its words, never the words. */
async function notePlace($: EngineInterface, e: Record<string, unknown>): Promise<void> {
  if (typeof e.state !== 'string' || e.agentId !== undefined) return
  const thread = typeof e.thread === 'string' && e.thread !== '' ? e.thread : MAIN_PLACE
  const workspace = Number(e.workspace_id)
  const place: SavedPlace = { chat: await $.session.id(), thread, mark: await sha256Hex(e.state.trim()), ...(Number.isInteger(workspace) && workspace > 0 ? { workspace } : {}) }
  await update($, savedPlace, () => place)
}

/** What one boundary added to a chat and what failed there, before the versions and mode are put on it. */
type Added = { lines: string[]; recall_failed: number; recall_timed_out: number; hook_errors: number }

/** What went with one message: this module's own lines, a resumed chat's, and what Dazzer said of how to speak. */
type Given = { own: Added; resumed?: Added; speaking?: Speaking }

/** What a boundary added, already counted, and what failed there. */
type Counts = Pick<ChatAdded, 'chars_added' | 'lines_added' | 'recall_failed' | 'recall_timed_out' | 'hook_errors'>

/** What a message Dazzer was not asked about adds. */
const NOTHING_ADDED: Added = { lines: [], recall_failed: 0, recall_timed_out: 0, hook_errors: 0 }

/** What a call to Dazzer adds, and how it failed. */
function addedBy(asked: Asked, instead: string[] = []): Added {
  return { lines: 'words' in asked ? (asked.words === '' ? [] : [asked.words]) : instead, recall_failed: 'failed' in asked ? 1 : 0, recall_timed_out: 'late' in asked && asked.isUnasked !== true ? 1 : 0, hook_errors: 0 }
}

/**
 * The line for a message Dazzer was not asked about, by why its recall is not listed. A chat's first
 * message never gets the connect line, nor the sign-in line for the store copy's own connection alone:
 * the Dazzer on the person's account may be listed only after the wait.
 */
function lineWithout(why: Unlisted, isFirst: boolean): string {
  if (why === 'absent' && !isFirst) return CONNECT_LINE
  return why === 'sign-in' || (why === 'store-sign-in' && !isFirst) ? SIGN_IN_LINE : RECALL_LINE
}

/**
 * What the AI reads beside the person's message: Dazzer's answers, or the line saying why there are
 * none, and on a chat's first message the lines its start gains; whether Dazzer was found, which is
 * when a compaction's pick-up has had its one try: resume asked once, whatever it answers, or not at
 * all when Dazzer offers none (not found, or not asked for having been silent, the compaction is kept
 * for the next message); the chat's tools as it found them, which the reports then go by; the reports already sent with this
 * message; what the module's own lines and the resume each added, and how their calls failed; and
 * the mode the message obeyed (HOW MUCH DAZZER SAYS, above). Nothing at all is added while the picked
 * workspace cannot be reached, or once Dazzer is turned off or its workspace changed on the way: the
 * next message asks again.
 */
async function beside(
  $: EngineInterface,
  text: string,
  seconds: number,
  isFirst: boolean,
  wasCompacted: number,
): Promise<{ added: string[]; pickedUp: boolean; tools: readonly ToolInfo[]; sent: string[]; own: Added; resumed?: Added; speaking?: Speaking }> {
  const { server, tools } = await waitForDazzer($, isFirst ? seconds : 0)
  let then = await controlNow($)
  const nothing = { added: [], pickedUp: false, tools, own: NOTHING_ADDED }
  if (!then.isOn) return { ...nothing, sent: [] }
  if (server === undefined) {
    // One reading decides both the line and the start's, so they never disagree; a server described
    // as Dazzer after the wait reads as present, never absent.
    const why = await whyNow($, tools)
    const line = lineWithout(why, isFirst)
    const speaking = await speakingKept($)
    const quiet = speaking === 'quiet'
    let start: { lines: string[]; sent: string[] } = { lines: [], sent: [] }
    if (isFirst) start = await startOfChat($, undefined, tools, why, quiet)
    // With a workspace picked before the chat was reopened, the AI's own calls wait for the list its load brings.
    if (then.pick !== null) start = { ...start, sent: (await reportsBeside($, tools)).sent }
    // Out of reach says it all: the line on a lookup with no answer would only repeat it.
    let lines = line === RECALL_LINE && start.lines.includes(START_UNREACHED) ? start.lines : [line, ...start.lines]
    // On quiet a recall not asked adds nothing; the person still hears, once, how to connect or sign in,
    // and that Dazzer is out of reach.
    if (quiet) lines = [...(await firstTold($, line === RECALL_LINE ? [] : [line])), ...start.lines]
    lines = [...lines, ...(await threadLines($, isFirst, quiet))]
    return { added: lines, pickedUp: false, tools, sent: start.sent, own: { lines, recall_failed: 0, recall_timed_out: 0, hook_errors: 0 }, speaking }
  }
  // What a later answer hands over joins only the message after it, as when it went after a message;
  // a workspace picked since the last message hands over its corrections with this one.
  const kept = isFirst || (await isPickLoading($)) ? undefined : { corrections: await read($, corrections), start: await read($, startKept) }
  // The load's report goes beside the recall, so the message waits for the slower of the two; on a
  // later message, whatever earlier messages left waiting goes there instead, as its hook may end
  // before the timer after it runs.
  let starting: Promise<{ lines: string[]; sent: string[] }>
  if (isFirst) starting = startOfChat($, server, tools)
  else starting = reportsBeside($, tools)
  // A workspace picked before the chat was reopened is asked once Dazzer's list says it still can be.
  // What that takes comes off the one limit the message waits.
  let limit = RECALL_LIMIT_MS
  if (then.pick !== null && (await update($, rosters, asItStands)).length === 0) {
    const from = await $.clock.now()
    await starting
    limit = Math.max(0, limit - ((await $.clock.now()) - from))
  }
  // Dazzer acted elsewhere than this chat showed: that answer goes, and what was asked is asked again where it showed.
  // Which server is Dazzer is told anew before each call: another may have joined the chat since. The list
  // of tools always shows it by then; the list of servers may stand as it was when the message began.
  let askedAt = server
  const ask = async (tool: string, how: (at: string, placed: Record<string, number>) => Promise<Asked>): Promise<Asked | undefined> => {
    for (;;) {
      // The person may turn Dazzer off, or change its workspace, while an answer is on its way: nothing is asked after.
      if (await hasMoved($, then)) return undefined
      const listed = await update($, rosters, asItStands)
      const listedNow = await toolsNow($)
      const at = dazzerServers(listedNow, tool, await knownServers($, listedNow)).find(one => then.pick === null || holds(listed.find(its => its.server === one), then.pick))
      const placed = at === undefined ? undefined : ownPlace(then, listed.find(its => its.server === at), tool)
      if (at === undefined || placed === undefined) return undefined
      askedAt = at
      const got = await how(at, placed)
      if (then.pick !== null && 'isGone' in got) {
        await placeGone($, at, then.pick)
        return undefined
      }
      const shown = then.pick !== null || !('words' in got) ? undefined : await noteLanded($, at, got.landed)
      if (shown === undefined) return got
      // Of what stands now, only this module's own note is taken over, so a press made meanwhile still shows.
      then = { ...then, pick: shown }
    }
  }
  let resumed: Added | undefined
  let pickedUp = true
  if (wasCompacted > 0) {
    const place = await ask('resume', (at, placed) => askPlace($, at, placed, limit))
    if (place !== undefined && 'late' in place && place.isUnasked === true) pickedUp = false
    else if (place !== undefined) resumed = addedBy(place)
  }
  const query = RECALL_HOOK.replace('${prompt}', () => messagePart(text))
  const asked = await ask('recall', (at, placed) => askDazzer($, at, 'recall', { query, view: 'answer', limit: 10, reply_as: 'hook', ...placed }, limit))
  // Nothing is asked, and nothing said, while the workspace this chat holds to cannot be reached, unless
  // Dazzer is silent, or once the person's choice changed.
  if (asked === undefined || (await hasMoved($, then))) {
    const { sent } = await starting
    const lines = (await hasMoved($, then)) ? [] : ((await silentLine($, askedAt)) ?? [])
    return { ...nothing, added: lines, sent, own: { ...NOTHING_ADDED, lines } }
  }
  // The answer to the load may name a mode too; the recall's own, told after it, is the one kept.
  const start = await starting
  if (await hasMoved($, then)) return { ...nothing, sent: start.sent }
  const told = 'words' in asked ? asked.speaking : undefined
  // The mode of a workspace this chat alone was pointed at is no other chat's.
  if (told !== undefined && then.pick === null) await keepSpeaking($, told)
  const speaking = told ?? (await speakingKept($))
  const quiet = speaking === 'quiet'
  let recalled = addedBy(asked, quiet ? [] : [RECALL_LINE])
  if (quiet && 'words' in asked && foundNothing(asked.words)) recalled = { ...recalled, lines: [] }
  // On quiet, a Dazzer nothing has reached yet keeps the line that says so (unreachedLine).
  const unanswered = 'words' in asked || (quiet && (await outOfReach($, quiet))) ? undefined : await silentLine($, askedAt)
  if (unanswered !== undefined) recalled = { ...recalled, lines: unanswered }
  else if (!('words' in asked) && (await outOfReach($, quiet))) {
    const waits = (await whyNow($, tools)) === 'sign-in'
    // On full the AI may still reach Dazzer on its own connection, so it is told the lookup did not
    // run, once a chat, and no out-of-reach showing is noted; quiet keeps the out-of-reach line.
    let instead: string[]
    if (waits) instead = quiet ? await firstTold($, [SIGN_IN_LINE]) : [SIGN_IN_LINE]
    else instead = quiet ? await unreachedLine($) : await firstTold($, [LOOKUP_NOT_RUN])
    if (instead.length > 0) recalled = { ...recalled, lines: instead }
  }
  // The start lines go once, with the first message whose answer to the load has come, which a late
  // answer makes a later one; unlike the corrections, a compaction never brings them back. On quiet
  // only the ones Dazzer wrote about the person's skills do.
  let started: string[] = []
  const said = kept === undefined ? await update($, startKept, asItStands) : kept.start
  if (said !== null && !(await read($, startShown))) {
    started = quiet ? said.fromDazzer : [...said.lines, ...said.fromDazzer]
    await update($, startShown, () => true)
  }
  // The person's corrections go once, with the first message whose answer to the load has come,
  // which a late answer makes a later one, and once more after a compaction, which drops them,
  // however long that compaction then waits for its saved place.
  let handed: string[] = []
  const isDropped = wasCompacted > 0 && !isFirst && (await read($, correctedFor)) !== wasCompacted
  if (isDropped || !(await read($, correctionsShown))) {
    handed = correctionLines(kept?.corrections ?? (await update($, corrections, asItStands)))
    if (handed.length > 0) await update($, correctionsShown, () => true)
  }
  if ((await read($, correctedFor)) !== (pickedUp ? 0 : wasCompacted)) await update($, correctedFor, () => (pickedUp ? 0 : wasCompacted))
  const own = { ...recalled, lines: [...recalled.lines, ...started, ...handed, ...(await threadLines($, isFirst, quiet))] }
  return { added: [...(resumed?.lines ?? []), ...own.lines], pickedUp, tools, sent: start.sent, own, ...(resumed === undefined ? {} : { resumed }), speaking }
}

/** Whether a recall's words hold, alone on a line, the line Dazzer gives when it found nothing. */
function foundNothing(words: string): boolean {
  return words.split('\n').some(line => line.trim() === NOTHING_FOUND)
}

/**
 * A chat's start, on its first message: its load queued, and sent now when Dazzer can take it. With
 * no Dazzer found, `why` its recall is not listed decides: only `absent` (nothing in the tools or the
 * engine's list is or may be Dazzer) gets the line saying Dazzer is out of reach, on quiet too, its
 * showing queued once a chat; any other gets the line saying Dazzer is not confirmed yet, or none on
 * quiet or beside the sign-in line, and nothing reported now. Whatever fails here, the message goes on
 * with the lines it has.
 */
async function startOfChat(
  $: EngineInterface,
  server: string | undefined,
  tools: readonly ToolInfo[],
  why?: Unlisted,
  quiet = false,
): Promise<{ lines: string[]; sent: string[] }> {
  try {
    await queueLoad($)
    if (server === undefined) {
      if (await outOfReach($, quiet, why ?? 'unready')) return { lines: await unreachedLine($), sent: [] }
      // Beside the sign-in line, "not confirmed yet" would tell the AI something other than what stands.
      return { lines: quiet || why === 'sign-in' ? [] : [START_UNCONFIRMED], sent: [] }
    }
    const reporter = dazzerServers(tools, REPORT_TOOL, await knownServers($, tools))[0]
    if (reporter === undefined) return { lines: [], sent: [] }
    const sent: string[] = []
    // One sent when the chat opened is waited for, never sent twice.
    await waitForLoads($, async gaveUp => {
      const tried = [...gaveUp]
      for (;;) {
        const onTheWay = await update($, loading, asItStands)
        // The picked workspace's own load is queued by the answer to the first, which lists it.
        const load = (await update($, reports, asItStands)).events.find(one => one.kind === 'chat_loaded' && !tried.includes(one.event_key) && !onTheWay.includes(one.event_key))
        // The start lines and corrections of its answer are kept by sendBatch, and beside adds them.
        if (load === undefined) return
        tried.push(load.event_key)
        // A load that failed stays queued for the send after this message; one still on its way waits for the next.
        sent.push(load.event_key)
        if ((await sendBatch($, reporter, [load], true, load.to)) === undefined) sent.pop()
      }
    })
    return { lines: [], sent: [...sent] }
  } catch {
    return { lines: [], sent: [] }
  }
}

/**
 * THE ONE DECISION THAT DAZZER IS OUT OF REACH in this chat. With none to ask, `why` it is not listed:
 * only `absent`. With one listed, when none of the calls made to it in this chat has come back: an
 * error it answers did reach it. On quiet a failed recall alone does not decide it: the chat's load
 * must have gone to it and not come back either.
 */
async function outOfReach($: EngineInterface, quiet: boolean, why?: Unlisted): Promise<boolean> {
  if (why !== undefined) return why === 'absent'
  if (await read($, reached)) return false
  return !quiet || (await read($, loadSent))
}

/** The line saying Dazzer is out of reach, once a chat, its showing queued for when Dazzer answers; none once said. */
async function unreachedLine($: EngineInterface): Promise<string[]> {
  if ((await read($, guardSaid)).includes(UNREACHED_NOTICE)) return []
  await update($, guardSaid, (current): string[] => [...current, UNREACHED_NOTICE])
  await queueReport($, { kind: 'notice_shown', notice: 'dazzer_unreachable' })
  return [START_UNREACHED]
}

/** Notes that a call to Dazzer came back in this chat, whatever it answered. */
async function noteReached($: EngineInterface): Promise<void> {
  if (!(await read($, reached))) await update($, reached, () => true)
}

/**
 * What earlier messages left waiting, sent beside a later message's recall and within its bound; the
 * keys that went, so the send after the message skips them. Nothing here holds the message longer.
 */
async function reportsBeside($: EngineInterface, tools: readonly ToolInfo[]): Promise<{ lines: string[]; sent: string[] }> {
  const went: string[] = []
  try {
    await waitForLoads($, gaveUp => sendReports($, tools, gaveUp, went))
  } catch {
    // What did not go goes after the message.
  }
  return { lines: [], sent: [...went] }
}

// ---------------------------------------------------------------------------------------------
// HOW MUCH DAZZER SAYS (above, in the header).

/** The store's record of the last mode Dazzer told this computer. */
const SPEAKING = 'speaking'
/** The memory's default for everyone who has not chosen, as Dazzer's answer to this chat's load named it; null when it named none. */
const speakingDefault = atom({ plugin: 'dazzer', key: 'speakingDefault' } as const, null as Speaking | null)
/** The lines this chat has had once a chat: on quiet the connect line and the sign-in line, on full the start-up lookup line. */
const toldOnce = atom({ plugin: 'dazzer', key: 'toldOnce' } as const, [] as string[])
/** Whether any call to Dazzer has come back in this chat, an error included. */
const reached = atom({ plugin: 'dazzer', key: 'reached' } as const, false as boolean)
/** Whether this chat's load has gone to a confirmed Dazzer, answered or not. */
const loadSent = atom({ plugin: 'dazzer', key: 'loadSent' } as const, false as boolean)
/** Whether the chat has started, restarted or been compacted since its thread was last told. */
const threadDue = atom({ plugin: 'dazzer', key: 'threadDue' } as const, false as boolean)
/** Where this chat's AI last saved its place, and a hash of what it saved; null until it has. */
const savedPlace = atom({ plugin: 'dazzer', key: 'savedPlace' } as const, null as SavedPlace | null);

/** The mode when no reply tells one: the last told on this computer, else the memory's default, else quiet. */
async function speakingKept($: EngineInterface): Promise<Speaking> {
  try {
    const told = await $.store.get(SPEAKING)
    if (told === 'quiet' || told === 'full') return told
  } catch {
    // Read as a computer never told.
  }
  try {
    return (await read($, speakingDefault)) ?? 'quiet'
  } catch {
    return 'quiet'
  }
}

/** Keeps the mode Dazzer told, for the whole computer. */
async function keepSpeaking($: EngineInterface, told: Speaking): Promise<void> {
  try {
    if ((await $.store.get(SPEAKING)) !== told) await $.store.set(SPEAKING, told)
  } catch {
    // The next reply tells it again.
  }
}

/** Of the lines given, those this chat has not had on quiet, each then noted as had. */
async function firstTold($: EngineInterface, lines: string[]): Promise<string[]> {
  const had = await read($, toldOnce)
  const fresh = lines.filter(line => !had.includes(line))
  if (fresh.length > 0) await update($, toldOnce, (current): string[] => [...current, ...fresh])
  return fresh
}

/**
 * The thread line, on full, with a chat's first message and the first after it starts again or is
 * compacted, once; on quiet the moment passes with none. The thread is the chat's id flattened as
 * capture-sweep.sh names it at each prompt to save, so both name one saved place.
 */
async function threadLines($: EngineInterface, isFirst: boolean, quiet: boolean): Promise<string[]> {
  if (!isFirst && !(await read($, threadDue))) return []
  await update($, threadDue, () => false)
  if (quiet) return []
  const thread = fencedName(await $.session.id())
  return [THREAD_LINE.replace('${thread}', () => thread)]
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
/** The person's own corrections Dazzer handed over in its answer to this chat's load, whatever it says of the core; emptied only by the answer to a load that hands over none. */
const corrections = atom({ plugin: 'dazzer', key: 'corrections' } as const, [] as Correction[])
/** Whether the corrections have gone with a message in this chat; a compaction brings them again whatever this says. */
const correctionsShown = atom({ plugin: 'dazzer', key: 'correctionsShown' } as const, false as boolean)
/** The compaction whose dropped corrections were handed over while it still waits for its saved place, as `compacted` counts; 0 when none waits. */
const correctedFor = atom({ plugin: 'dazzer', key: 'correctedFor' } as const, 0)
/** The start lines of Dazzer's answer to this chat's load, and the ones it wrote about the person's skills; null until one has come. */
const startKept = atom({ plugin: 'dazzer', key: 'startKept' } as const, null as { lines: string[]; fromDazzer: string[] } | null)
/** Whether the start lines have gone with a message in this chat, so they never go twice. */
const startShown = atom({ plugin: 'dazzer', key: 'startShown' } as const, false as boolean)
/** Whether this chat's load has been made, so it is reported once, and what it said, for the load a picked workspace gets. */
const loadMade = atom({ plugin: 'dazzer', key: 'loadMade' } as const, false as boolean)
const loadSaid = atom({ plugin: 'dazzer', key: 'loadSaid' } as const, null as ChatLoaded | null)
/** The keys of the loads on their way to Dazzer now. */
const loading = atom({ plugin: 'dazzer', key: 'loading' } as const, [] as string[])
/** The loads waited for once, for the whole limit, and not answered since, each with when it was last sent or given up (waitForLoads). */
const givenUp = atom({ plugin: 'dazzer', key: 'givenUp' } as const, {} as Record<string, number>)
/** How many lines of this chat's save-reminder spool are queued: the module cannot remove a file, so it counts what it read. */
const spoolRead = atom({ plugin: 'dazzer', key: 'spoolRead' } as const, 0)

/** The store's record of the last chat on this computer, kept apart per provenance. */
const LAST_CHAT = 'last_chat'
/** The store's random key for this computer, made once and only ever sent as its hash. */
const INSTALL_KEY = 'install_key'
/**
 * The store's record of the Dazzer last confirmed on this computer by Claude Code's description of
 * it: the connection's name and a fingerprint of its tools. A chat Claude Code has not described yet,
 * as one an agent or a script starts, reports to a connection that matches it, and asks it nothing.
 */
const KNOWN_DAZZER = 'known_dazzer'
/** What a connection known only by KNOWN_DAZZER answered and took off the queue, until it can be settled; null for none. */
const unconfirmed = atom({ plugin: 'dazzer', key: 'unconfirmed' } as const, null as Unconfirmed | null);

/** What KNOWN_DAZZER holds; undefined when nothing it can hold is there. */
async function lastConfirmed($: EngineInterface): Promise<{ server: string; tools?: unknown } | undefined> {
  const kept = (await $.store.get(KNOWN_DAZZER)) as { server?: unknown; tools?: unknown } | null
  return typeof kept?.server === 'string' ? { server: kept.server, tools: kept.tools } : undefined
}

/** A fingerprint of one server's tools as listed: each tool's name and description. */
export async function toolsPrintOf(server: string, tools: readonly ToolInfo[]): Promise<string> {
  const own = tools.flatMap(one => (one.mcp && one.name.startsWith(`mcp__${server}__`) ? [`${one.name}\n${one.description}`] : []))
  return sha256Hex(JSON.stringify(own.sort()))
}

/** Keeps a reporter in KNOWN_DAZZER when only Claude Code's description of it makes it Dazzer: never the account connector, known by its name in each chat. */
async function keepKnown($: EngineInterface, server: string, tools: readonly ToolInfo[]): Promise<void> {
  if (ACCOUNT_DAZZER.test(server)) return
  try {
    const kept = { server, tools: await toolsPrintOf(server, tools) }
    const was = await lastConfirmed($)
    if (was?.server !== kept.server || was?.tools !== kept.tools) await $.store.set(KNOWN_DAZZER, kept)
  } catch {
    // The next chat then waits for Claude Code's description, as before.
  }
}

/**
 * The listed server offering computer_report that matches KNOWN_DAZZER, by name and the fingerprint
 * of its tools; none when any description of it is known, since that decides, or nothing matches. One
 * named as the account's connectors are was told by its tools, so it gets nothing beside another Dazzer.
 */
async function knownReporter($: EngineInterface, tools: readonly ToolInfo[], known: Readonly<Record<string, Known>>): Promise<string | undefined> {
  try {
    const kept = await lastConfirmed($)
    const server = kept?.server
    if (server === undefined || Object.hasOwn(known, server)) return undefined
    if (!tools.some(one => one.mcp && one.name === `mcp__${server}__${REPORT_TOOL}`)) return undefined
    if ((ID_NAME.test(server) || ACCOUNT.test(server)) && hasOtherDazzer(server, known, tools, await engineServers($), server, await toollessNow($))) return undefined
    return kept?.tools === (await toolsPrintOf(server, tools)) ? server : undefined
  } catch {
    return undefined
  }
}

/**
 * Adds one event to the chat's queue, keyed by the session, its kind and a count, or by `once` where
 * it is given; bound to the workspace `to`, or to none, which Dazzer takes as the person's default.
 * While Dazzer is off, only the chat's load and the control's own counts are queued.
 */
async function queueReport($: EngineInterface, event: Unkeyed, to?: number, once?: string): Promise<ReportEvent | undefined> {
  if (event.kind !== 'chat_loaded' && event.kind !== 'control_act' && !(await controlNow($)).isOn) return undefined
  const id = await $.session.id()
  let made = 0
  await update($, reports, (queue): Queue => {
    made = queue.made + 1
    return { ...queue, made }
  })
  const keyed = { ...event, event_key: await sha256Hex(`${id}\n${event.kind}\n${once ?? made}`), session_hash: await sha256Hex(id), ...(to === undefined ? {} : { to }) } as ReportEvent
  await update($, reports, (queue): Queue => withQueued(queue, keyed))
  return keyed
}

/** The plugin's version, from the listing the generator writes; undefined when it cannot be read. */
async function pluginVersion($: EngineInterface): Promise<string | undefined> {
  try {
    const root = $.plugin.root
    const version = JSON.parse(await $.fs.read(`${root}/.claude-plugin/plugin.json`)).version
    return typeof version === 'string' ? version : undefined
  } catch {
    return undefined
  }
}

/** The Claude app that ran this chat, as the engine names it. */
async function chatApp($: EngineInterface): Promise<string> {
  try {
    return appOf(await $.env.get('CLAUDE_CODE_ENTRYPOINT'))
  } catch {
    return appOf(undefined)
  }
}

/**
 * Where the plugin came from, and the installed copy it is: the engine's record for it in its own
 * record of installed plugins, in Claude's plugins folder.
 */
async function pluginProvenance($: EngineInterface): Promise<{ provenance: Provenance; copy?: Copy }> {
  try {
    // The engine lists the variables a module reads from their literal names, so each is named here.
    const root = pluginsRootOf({
      CLAUDE_CODE_PLUGIN_CACHE_DIR: await $.env.get('CLAUDE_CODE_PLUGIN_CACHE_DIR'),
      CLAUDE_CONFIG_DIR: await $.env.get('CLAUDE_CONFIG_DIR'),
      HOME: await $.env.get('HOME'),
    })
    if (root === undefined) return { provenance: 'unknown' }
    const copy = copyOf(JSON.parse(await $.fs.read(`${root}/installed_plugins.json`)), $.plugin.name, $.plugin.root)
    return copy === undefined ? { provenance: 'unknown' } : { provenance: provenanceOf(copy.id), copy }
  } catch {
    return { provenance: 'unknown' }
  }
}

/** The skills the plugin carries, by folder name: carried, never said to be loaded. */
async function skillsCarried($: EngineInterface): Promise<{ name: string }[]> {
  try {
    const root = $.plugin.root
    return (await $.fs.list(`${root}/skills`)).filter(entry => entry.kind === 'dir').map(entry => ({ name: entry.name }))
  } catch {
    return []
  }
}

/**
 * This computer's hashed key and how the plugin reached `version` since the last chat of the same
 * provenance here, which this chat then becomes; a store that cannot be read says unknown.
 */
async function installFacts($: EngineInterface, provenance: Provenance, copy: Copy | undefined, version: string | undefined, sessionHash: string): Promise<{ install_hash?: string; copy?: string; update_path: UpdatePath }> {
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
    return { install_hash: await sha256Hex(String(key)), ...(copy === undefined ? {} : { copy: await copyHashOf(String(key), copy) }), update_path: updatePath }
  } catch {
    return { update_path: 'unknown' }
  }
}

/**
 * Queues what this chat loaded: the plugin, where it came from, how it got here, what it carries.
 * Once a chat, and once more to a workspace the person picks (`to`), whose answer says its rules and
 * corrections.
 */
async function queueLoad($: EngineInterface, to?: number): Promise<void> {
  if (to !== undefined) {
    const said = await update($, loadSaid, asItStands)
    if (said === null) return
    const { event_key: _key, session_hash: _chat, ...load } = said
    await queueReport($, load, to)
    return
  }
  let isFirst = false
  await update($, loadMade, was => {
    isFirst = !was
    return true
  })
  if (!isFirst) return
  const version = await pluginVersion($)
  const { provenance, copy } = await pluginProvenance($)
  const facts = await installFacts($, provenance, copy, version, await sha256Hex(await $.session.id()))
  const marketplace = provenance === 'installed' && copy !== undefined ? marketplaceOf(copy.id) : undefined
  let appVersion: string | undefined
  try {
    appVersion = (await $.session.version()).version
  } catch {
    appVersion = undefined
  }
  const started = await read($, startedAt)
  // Whether the chat's folder holds the marker files Dazzer's folder builder made, and the template
  // version its version.json names; undefined when the look failed, which Dazzer reads as unknown. Never
  // a file's other contents. Looked for here and not in a function of its own, which Claude's directory
  // twice could not read as given $.
  let marked: OldFolder | undefined
  let versionFile: string | undefined
  try {
    const cwd = await $.session.cwd()
    const at = cwd.endsWith('/') || cwd.endsWith('\\') ? cwd.slice(0, -1) : cwd
    const hasVersion = await $.fs.exists(`${at}/.dazzer/version.json`)
    const hasSkills = await $.fs.exists(`${at}/.dazzer/skills-in-dazzer`)
    const isHereOnly = await $.fs.exists(`${at}/.dazzer/this-computer-only`)
    marked = { present: hasVersion || hasSkills || isHereOnly }
    if (hasVersion) versionFile = `${at}/.dazzer/version.json`
  } catch {
    marked = undefined
  }
  try {
    const made = versionFile === undefined ? undefined : templateVersionOf(await $.fs.read(versionFile))
    if (made !== undefined) marked = { present: true, template_version: made }
  } catch {
    // The folder is there, with no version said.
  }
  const name = $.plugin.name
  const said = await queueReport($, {
    kind: 'chat_loaded',
    ...(appVersion === undefined ? {} : { app_version: appVersion }),
    app: await chatApp($),
    plugin_provenance: provenance,
    ...(marketplace === undefined ? {} : { marketplace }),
    ...facts,
    ...(started === null ? {} : { started_at: started }),
    parts: [...(version === undefined ? [] : [{ name: `plugin:${name}`, version }]), ...coreParts()],
    skills_carried: (await skillsCarried($)).map(skill => ({ ...skill, ...carriedOf(skill.name) })),
    ...(marked === undefined ? {} : { old_folder: marked }),
  })
  if (said?.kind === 'chat_loaded') await update($, loadSaid, () => said)
}

/** Waits for each load on its way but those given up: none is sent twice, and what its answer hands over is there. */
async function loadsSettled($: EngineInterface): Promise<void> {
  const isWaiting = async () => {
    const gaveUp = await update($, givenUp, asItStands)
    return (await update($, loading, asItStands)).some(one => !Object.hasOwn(gaveUp, one))
  }
  for (let waited = 0; waited < RECALL_LIMIT_MS && (await isWaiting()); waited += HOLD_STEP_MS) await $.clock.sleep(HOLD_STEP_MS)
}

/** The keys of the loads still to be waited for: queued or on their way, and not given up. */
async function loadsAwaited($: EngineInterface): Promise<string[]> {
  const queued = (await update($, reports, asItStands)).events.flatMap(one => (one.kind === 'chat_loaded' ? [one.event_key] : []))
  const gaveUp = await update($, givenUp, asItStands)
  return [...queued, ...(await update($, loading, asItStands))].filter(one => !Object.hasOwn(gaveUp, one))
}

/** Once each load on its way is settled, `send`, told those given up. */
async function sendOnceSettled($: EngineInterface, send: (gaveUp: readonly string[]) => Promise<void>): Promise<true> {
  await loadsSettled($)
  await send(Object.keys(await update($, givenUp, asItStands)))
  return true
}

/** How many messages and acts wait for a load now. */
let waiters = 0;
/**
 * Waits for each load on its way, then for `send`, within the one RECALL_LIMIT_MS; what is still on its
 * way then goes on alone. A LOAD IS WAITED FOR ONCE: one still not answered at its limit is given up, and
 * no message and no act waits for it any more. It goes again behind a message, not before LOAD_AGAIN_MS,
 * so `send` is given those to leave out.
 */
async function waitForLoads($: EngineInterface, send: (gaveUp: readonly string[]) => Promise<void>): Promise<void> {
  const before = await loadsAwaited($)
  waiters += 1
  try {
    if (await within($, sendOnceSettled($, send))) return
  } finally {
    waiters -= 1
  }
  const after = await loadsAwaited($)
  await giveLoadsUp($, before.filter(one => after.includes(one)))
}

/** Gives loads up, as of now. */
async function giveLoadsUp($: EngineInterface, loads: readonly string[]): Promise<void> {
  const at = await $.clock.now()
  await update($, givenUp, (current): Record<string, number> => ({ ...current, ...Object.fromEntries(loads.map(one => [one, at])) }))
}

/** Loads Dazzer answered, even late, are given up no more: it is back. */
async function takeBack($: EngineInterface, loads: readonly string[]): Promise<void> {
  await update($, givenUp, (current): Record<string, number> => Object.fromEntries(Object.entries(current).filter(([one]) => !loads.includes(one))))
}

/** Whether a picked workspace's own load is still to be answered. */
async function isPickLoading($: EngineInterface): Promise<boolean> {
  return (await update($, reports, asItStands)).events.some(one => one.kind === 'chat_loaded' && one.to !== undefined)
}

/**
 * Queues what one boundary added to the chat and what failed there, with the plugin's and the core
 * set's versions, the mode it obeyed (by default the one kept now), and what the queue let go since
 * the last such report. With no version read nothing is queued: Dazzer refuses a chat_added without
 * one, and with it the whole batch.
 */
async function queueAdded($: EngineInterface, source: ChatAdded['source'], added: Added | Counts, speaking?: Speaking): Promise<void> {
  const version = await pluginVersion($)
  if (version === undefined) return
  let dropped = 0
  await update($, reports, (queue): Queue => {
    dropped = queue.dropped ?? 0
    return { ...queue, dropped: 0 }
  })
  const core = coreParts()[0]
  await queueReport($, {
    kind: 'chat_added',
    source,
    ...('lines' in added ? sizeOf(added.lines) : { chars_added: added.chars_added, lines_added: added.lines_added }),
    recall_failed: added.recall_failed,
    recall_timed_out: added.recall_timed_out,
    hook_errors: added.hook_errors,
    ...(dropped > 0 ? { queue_dropped: dropped } : {}),
    speaking: speaking ?? (await speakingKept($)),
    plugin_version: version,
    app: await chatApp($),
    ...(core === undefined ? {} : { core_set_version: Number(core.version) }),
  })
}

/**
 * The folder capture-sweep.sh keeps its files in: the plugin's data folder, else .dazzer in the
 * home folder, as the script falls back; none when neither can be read.
 */
async function captureFolder($: EngineInterface): Promise<string | undefined> {
  let data: unknown
  try {
    data = (await $.process.hookEnv()).CLAUDE_PLUGIN_DATA
  } catch {
    data = undefined
  }
  if (typeof data === 'string' && data !== '') return data
  let home: string | undefined
  try {
    home = await $.env.get('HOME')
  } catch {
    home = undefined
  }
  return home === undefined || home === '' ? undefined : `${home}/.dazzer`
}

/**
 * Queues each run of the save reminder its spool holds that is not queued yet: capture-sweep.sh
 * leaves one line of counts per run in its folder, named after the chat. A spool with fewer lines
 * than were read was made again, and is read from its start.
 */
async function queueSpool($: EngineInterface, data: string): Promise<void> {
  let text: string
  try {
    const chat = fencedName(await $.session.id())
    text = await $.fs.read(`${data}/capture/${chat}.added`)
  } catch {
    return
  }
  const runs = spoolLinesOf(text)
  const seen = await read($, spoolRead)
  const fresh = runs.length < seen ? runs : runs.slice(seen)
  await update($, spoolRead, () => runs.length)
  for (const run of fresh) await queueAdded($, 'capture_sweep', { ...run, recall_failed: 0, recall_timed_out: 0 })
}

/** The launcher for the programs of the person's own skills, where the plugin carries it. */
const LAUNCHER = 'scripts/launch.sh'
/** A command that names the launcher, by either separator. */
const NAMES_LAUNCHER = /[\\/]scripts[\\/]launch\.sh/;

/** Whether this copy of the plugin holds one of its files, seen there: not when it cannot be looked for, so no call is changed or reported for a file nobody found. */
async function carries($: EngineInterface, file: string): Promise<boolean> {
  try {
    const root = $.plugin.root
    return await $.fs.exists(`${root}/${file}`)
  } catch {
    return false
  }
}

/** Whether this copy of the plugin plainly lacks one of its files: it is taken as there when it cannot be looked for, or when the look does not find this module either. */
async function lacks($: EngineInterface, file: string): Promise<boolean> {
  try {
    const root = $.plugin.root
    return !(await $.fs.exists(`${root}/${file}`)) && (await $.fs.exists(`${root}/hooks/recall.tsx`))
  } catch {
    return false
  }
}

/** Queues one of the plugin's own skills opened, with how it was opened. */
async function queueOpen($: EngineInterface, named: string): Promise<void> {
  const skill = bareName(named)
  const origin = await read($, lastOrigin)
  const typed = origin !== null && typedOpenOf(origin, skill)
  // One typed command opens its skill once: a later open in the same turn is not typed again.
  if (typed) await update($, lastOrigin, current => (current === null ? null : { ...current, command: null }))
  await queueReport($, { kind: 'skill_opened', skill, plugin: 'dazzer', route: routeOf(skill, await read($, skillCalls), typed, origin !== null), ...carriedOf(skill) })
}

/** Queues one of the person's own skills Dazzer served, when its answer names it, with how it was opened and no version; whether it did. */
async function queueOwnOpen($: EngineInterface, skill: string): Promise<boolean> {
  const way = ownWayOf(await read($, ownWays), skill)
  if (way === undefined) return false
  const origin = await read($, lastOrigin)
  const typed = origin !== null && typedOpenOf(origin, skill)
  if (typed) await update($, lastOrigin, current => (current === null ? null : { ...current, command: null }))
  // The skill's name is the person's own words, so Dazzer's key stands for it: the name never leaves the computer.
  await queueReport($, { kind: 'skill_opened', skill: way.key, source: 'own', way_key: way.key, route: routeOf(skill, await read($, skillCalls), typed, origin !== null) })
  return true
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
 * Gives the answer's blocks, and whether more may go; late when it has not answered within
 * RECALL_LIMIT_MS, undefined when it failed or said nothing readable; either way the batch stays queued.
 * Every event in it is bound to `to`. Any answer may list the person's workspaces, a refusal's too.
 */
async function sendBatch($: EngineInterface, reporter: string, events: ReportEvent[], confirmed = true, to?: number): Promise<{ blocks: string[]; more: boolean } | 'late' | undefined> {
  // Not sent, so what waits keeps its own one wait and its own time.
  if (await isSilent($, reporter)) return 'late'
  const loads = events.flatMap(one => (one.kind === 'chat_loaded' ? [one.event_key] : []))
  if (loads.length === 0) return sendEvents($, reporter, events, confirmed, to)
  await update($, loading, (current): string[] => [...current, ...loads])
  try {
    if (confirmed) await update($, loadSent, () => true)
    const gaveUp = await update($, givenUp, asItStands)
    const again = loads.filter(one => Object.hasOwn(gaveUp, one))
    if (again.length > 0) await giveLoadsUp($, again)
    const answered = await sendEvents($, reporter, events, confirmed, to)
    if (answered === 'late' && waiters > 0) await giveLoadsUp($, loads)
    return answered
  } finally {
    await update($, loading, (current): string[] => current.filter(one => !loads.includes(one)))
  }
}

async function sendEvents($: EngineInterface, reporter: string, events: ReportEvent[], confirmed: boolean, to: number | undefined): Promise<{ blocks: string[]; more: boolean } | 'late' | undefined> {
  const loads = events.flatMap(one => (one.kind === 'chat_loaded' ? [one.event_key] : []))
  const loaded = loads.length > 0
  const batch = events.map(sendable)
  const call = () => (to === undefined ? $.mcp.call(reporter, 'computer_report', { events: batch }) : $.mcp.call(reporter, 'computer_report', { events: batch, workspace_id: to }))
  const result = await askServer($, reporter, async () => {
    const came = await call()
    if (loaded && !came.isError) await takeBack($, loads)
    return came
  }).catch(() => null)
  if (result === undefined) return 'late'
  if (confirmed && result !== null) await noteReached($)
  if (result !== null) await keepRoster($, reporter, blocksOf(result), to)
  if (to !== undefined && result?.isError === true && isOutOfReach(blocksOf(result))) await placeGone($, reporter, to)
  if (result === null || result.isError) return undefined
  const blocks = blocksOf(result)
  const answer = answerOf(blocks)
  if (answer === undefined) return undefined
  // A connection known only by the address kept never makes the check read rules earlier than
  // Claude Code's description of it would: its answer waits until then.
  if (confirmed) await keepRules($, blocks, loaded, to)
  // A memory off the core keeps nothing else, but Dazzer keeps what a chat was given and the control's
  // counts whatever its switch: one not yet sent waits for its own answer.
  const leaves = (one: ReportEvent) => answer.done.has(one.event_key) || (answer.notRecorded && one.to === to && one.kind !== 'chat_added' && one.kind !== 'control_act')
  let gone: ReportEvent[] = []
  await update($, reports, (queue): Queue => {
    gone = queue.events.filter(leaves)
    return { ...queue, events: queue.events.filter(one => !leaves(one)) }
  })
  // What it let go stays here, so a Dazzer confirmed instead is sent it again (settleUnconfirmed).
  if (!confirmed) {
    const kept = loaded ? [{ ...(to === undefined ? {} : { to }), blocks }] : []
    await update($, unconfirmed, (was): Unconfirmed => ({
      server: reporter,
      loads: [...(was?.loads ?? []).filter(one => kept.length === 0 || one.to !== to), ...kept],
      gone: [...(was?.gone ?? []), ...gone].slice(-QUEUE_MOST),
    }))
  }
  return { blocks, more: !answer.notRecorded && answer.done.size > 0 }
}

/** Keeps the corrections an answer hands over, whatever it says of the core; only the answer to a load empties those kept. */
async function keepCorrections($: EngineInterface, blocks: string[], loaded: boolean): Promise<void> {
  const handed = correctionsOf(blocks) ?? []
  if (loaded || handed.length > 0) await update($, corrections, (): Correction[] => handed)
}

/** Keeps what Dazzer's answer says for the chat: whether the memory is on the core, its live rules, the programs served, the person's own skills, their corrections, how much Dazzer says, and the start lines of an answer to its load. Of a picked workspace's answer (`to`), only its rules, beside the home one's, and its corrections, and only while it is still the pick; the home one's corrections only while the chat uses it. */
async function keepRules($: EngineInterface, blocks: string[], loaded: boolean, to?: number): Promise<void> {
  const home = (await update($, rosters, asItStands))[0]?.acts
  const { pick } = await controlNow($)
  if (to !== undefined && to !== home) {
    if (to !== pick) return
    const its = coreOf(blocks)
    // Only the answer to a load says the rules: one to a verdict says nothing of them, and they stay.
    if (its !== undefined || loaded) await update($, pickSaid, () => ({ workspace: to, said: its ?? { on: 'off' as const, rules: [] } }))
    await keepCorrections($, blocks, loaded)
    return
  }
  // Only the answer to a load says the mode, and each only where a value is stored in Dazzer.
  if (loaded) {
    const speaking = speakingOf(blocks)
    await update($, speakingDefault, () => speaking.everyone ?? null)
    if (speaking.person !== undefined && pick === null) await keepSpeaking($, speaking.person)
  }
  // The reply to a chat's load says whether the memory is on the core and its live rules; a
  // Dazzer that answers a load and says nothing of a core predates it, and holds nothing here.
  const core = coreOf(blocks)
  if (core !== undefined || loaded) await update($, guardRead, () => core ?? { on: 'off', rules: [] })
  const listed = programsOf(blocks)
  if (listed !== undefined || loaded) await update($, programs, (): Program[] => listed ?? [])
  const ways = ownWaysOf(blocks)
  if (ways !== undefined || loaded) await update($, ownWays, (): OwnWay[] => ways ?? [])
  if (pick === null || pick === home) await keepCorrections($, blocks, loaded)
  if (loaded) await update($, startKept, () => ({ lines: startLines(blocks), fromDazzer: linesFromDazzer(blocks) }))
}

/**
 * Keeps the person's workspaces on one connection, when an answer lists them, and where its unnamed
 * calls act, when the answer to one says: lets go what is bound to a workspace no longer there, and
 * queues the load of one picked before the chat was reopened, once it is.
 */
async function keepRoster($: EngineInterface, server: string, blocks: string[], to?: number): Promise<void> {
  const landed = to === undefined ? landedOf(blocks)?.workspace_id : undefined
  await noteLanded($, server, landed)
  const was = await update($, rosters, asItStands)
  const said = rosterOf(blocks, server, landed ?? (to === undefined ? null : (was.find(one => one.server === server)?.acts ?? null)))
  if (said === undefined) return
  const now = was.some(one => one.server === server) ? was.map(one => (one.server === server ? said : one)) : [...was, said]
  if (JSON.stringify(was) !== JSON.stringify(now)) await update($, rosters, () => now)
  if (now[0]!.server !== server) return
  await update($, reports, (queue): Queue => (queue.events.every(one => one.to === undefined || holds(said, one.to)) ? queue : { ...queue, events: queue.events.filter(one => one.to === undefined || holds(said, one.to)) }))
  const { pick } = await controlNow($)
  if (pick === null || pick === said.acts || !holds(said, pick) || (await update($, pickSaid, asItStands))?.workspace === pick || (await isPickLoading($))) return
  await queueLoad($, pick)
}

/**
 * Where an unnamed call of this module's acted. When it is not where this chat showed, since the
 * person's default moved, in another chat or in Dazzer, this chat holds to the one it showed, as if
 * picked, and that one is the answer: what was asked is then asked again there. None, and nothing held
 * to, where the button showed none: elsewhere a chat follows the default, as ever.
 */
async function noteLanded($: EngineInterface, server: string, landed: number | undefined): Promise<number | undefined> {
  const was = await update($, rosters, asItStands)
  const its = was.find(one => one.server === server)
  if (landed === undefined || its === undefined || its.acts === landed) return undefined
  const now = await controlNow($)
  const shown = now.pick === null && (await update($, shownOn, asItStands)) !== null ? usedBy(now, was) : null
  await update($, rosters, (current): Roster[] => current.map(one => (one.server === server ? { ...one, acts: landed } : one)))
  if (shown === null) return undefined
  await press($, () => ({ pick: shown }))
  await queueLoad($, shown)
  return shown
}

/** A workspace Dazzer says cannot be reached: off the list now, so every call to it waits and the line offers the choice, and the list asked for again. */
async function placeGone($: EngineInterface, server: string, id: number): Promise<void> {
  await update($, rosters, (current): Roster[] => current.map(one => (one.server === server ? { ...one, list: one.list.filter(its => its.workspace_id !== id) } : one)))
  const load = await update($, loadSaid, asItStands)
  await update($, reports, (queue): Queue => {
    const events = queue.events.filter(one => one.to !== id)
    return { ...queue, events: load === null || events.some(one => one.event_key === load.event_key) ? events : [load, ...events] }
  })
  sendSoon($)
}

/** Asks each other Dazzer connection for its own list, once, by the same load: a pick made on one is not used on one that does not hold it. */
async function askOthers($: EngineInterface, reporters: readonly string[]): Promise<void> {
  const load = await update($, loadSaid, asItStands)
  for (const server of reporters.slice(1)) {
    if (load === null || (await update($, rosters, asItStands)).some(one => one.server === server) || (await isSilent($, server))) continue
    const batch = [sendable(load)]
    const result = await askServer($, server, () => $.mcp.call(server, 'computer_report', { events: batch })).catch(() => null)
    const none: Roster = { server, home: null, acts: null, list: [], named_by: { workspace: [], workspace_id: [] } }
    const said = result === undefined || result === null ? undefined : rosterOf(blocksOf(result), server, landedOf(blocksOf(result))?.workspace_id ?? null)
    await update($, rosters, (current): Roster[] => [...current.filter(one => one.server !== server), said ?? none])
  }
}

/**
 * Settles what a connection known only by KNOWN_DAZZER answered, once it can be: its answer to the
 * load is the check's when Claude Code's description makes that connection Dazzer, whichever Dazzer
 * reports now; when a Dazzer is confirmed first, the connection is described as anything else, or no
 * longer matches, every event it let go is queued again ahead of the rest, so a confirmed Dazzer gets
 * it as it would have had no Dazzer been kept. Until then it is kept.
 */
async function settleUnconfirmed($: EngineInterface, tools: readonly ToolInfo[], known: Readonly<Record<string, Known>>, reporter: string | undefined, confirmed: boolean): Promise<void> {
  const held = await read($, unconfirmed)
  if (held === null) return
  if (kinOf(held.server, known, tools) === 'dazzer') {
    for (const load of held.loads) await keepRules($, load.blocks, true, load.to)
  } else if (confirmed || reporter !== held.server) {
    // What was put back goes ahead of the rest and is kept ahead of it past QUEUE_MOST; the rest's
    // oldest goes, counted, as withQueued lets the oldest go.
    await update($, reports, (queue): Queue => {
      const cut = Math.max(0, queue.events.length - (QUEUE_MOST - held.gone.length))
      return { ...queue, events: [...held.gone, ...queue.events.slice(cut)], dropped: (queue.dropped ?? 0) + cut }
    })
    // The list it gave is let go with the rest: the Dazzer confirmed instead gives its own.
    if (held.loads.length > 0) await update($, rosters, (current): Roster[] => current.filter(one => one.server !== held.server))
  } else return
  // Read again, not cleared: an answer that landed meanwhile stays to be settled.
  await update($, unconfirmed, (now): Unconfirmed | null => {
    if (now === null) return null
    const settled = new Set(held.gone.map(one => one.event_key))
    const gone = now.gone.filter(one => !settled.has(one.event_key))
    const loads = now.loads.filter(one => !held.loads.some(was => JSON.stringify(was) === JSON.stringify(one)))
    return gone.length === 0 && loads.length === 0 ? null : { ...now, loads, gone }
  })
}

/**
 * Sends the queue to Dazzer's computer_report, a batch at a time, while Dazzer keeps answering for
 * some of it. Dazzer not listed: the reports wait. Dazzer listed without computer_report: the queue
 * is cleared; keeping nothing for this memory: all of it but what a chat was given. A key answered not_kept stays and goes
 * again; one already sent with this message, or a load on its way, waits for the next, and a load given
 * up for its time (LOAD_AGAIN_MS). A batch holds one place's events alone, and one place refusing or late
 * never keeps another's waiting. Each key that went, answered or on its way, is added to `went`.
 */
async function sendReports($: EngineInterface, tools: readonly ToolInfo[], sent: readonly string[], went: string[] = []): Promise<void> {
  const known = await knownServers($, tools)
  const confirmedReporter = dazzerServers(tools, REPORT_TOOL, known)[0]
  const confirmed = confirmedReporter !== undefined
  if (confirmed) await keepKnown($, confirmedReporter, tools)
  const predates = !confirmed && dazzerServers(tools, 'recall', known).length > 0
  const reporter = confirmedReporter ?? (predates ? undefined : await knownReporter($, tools, known))
  await settleUnconfirmed($, tools, known, reporter, confirmed)
  if (predates) await update($, reports, (queue): Queue => ({ ...queue, events: [] }))
  if (reporter === undefined) return
  const done = new Set<number | undefined>()
  for (;;) {
    await keepOnRules($)
    const onTheWay = await update($, loading, asItStands)
    const gaveUp = Object.entries(await update($, givenUp, asItStands))
    const now = gaveUp.length === 0 ? 0 : await $.clock.now()
    const later = [...sent, ...onTheWay, ...gaveUp.flatMap(([one, at]) => (now - at < LOAD_AGAIN_MS ? [one] : []))]
    const queued = (await update($, reports, asItStands)).events.filter(one => isSendable(one) && !later.includes(one.event_key) && !done.has(one.to))
    if (queued.length === 0) break
    const to = queued[0]!.to
    const batch = queued.filter(one => one.to === to).slice(0, BATCH_MOST)
    const answered = await sendBatch($, reporter, batch, confirmed, to)
    if (answered !== undefined) went.push(...batch.map(one => one.event_key))
    if (answered === undefined || answered === 'late' || !answered.more) done.add(to)
  }
  if (confirmed) await askOthers($, dazzerServers(tools, REPORT_TOOL, known))
}

/** Sends what waits, from a timer: no press and no answer waits for it. */
function sendSoon($: EngineInterface): void {
  $.clock.after(0, () => {
    void reportAfterMessage($, undefined, []).catch(() => undefined)
  })
}

/**
 * Once a message has gone on: what it was given and each run of the save reminder spooled since
 * queued, a spool with no folder to read it from counted as one of the hook's errors. Before the
 * hook returns, so a process that ends before its timer loses nothing.
 */
async function queueGiven($: EngineInterface, given: Given): Promise<void> {
  // A spool not written yet is no error; a spool with nowhere to look for it is.
  const folder = await captureFolder($)
  try {
    await queueAdded($, 'module', { ...given.own, hook_errors: given.own.hook_errors + (folder === undefined ? 1 : 0) }, given.speaking)
    if (given.resumed !== undefined) await queueAdded($, 'resume', given.resumed, given.speaking)
  } catch {
    // The message goes unrecorded; the reports still go.
  }
  try {
    if (folder !== undefined) await queueSpool($, folder)
  } catch {
    // The spool is read again with the next message.
  }
}

/**
 * After a message has gone on: whatever waits sent, by the tools the message found listed, so
 * reporting looks for Dazzer no more often than the message did; what went with the message waits
 * for the next.
 */
async function reportAfterMessage($: EngineInterface, tools: readonly ToolInfo[] | undefined, sent: readonly string[]): Promise<void> {
  await sendReports($, tools ?? (await toolsNow($)), sent)
}

/** Whether an event can go to Dazzer now: a verdict or a check goes only once it names its rule. */
function isSendable(event: ReportEvent): boolean {
  return !((event.kind === 'verdict' || event.kind === 'check_could_not_run') && event.guardrail === null)
}

/** An event as Dazzer's shape keeps it: where it goes, and a check's own note of its act's class, stay here. */
function sendable(event: ReportEvent): ReportEvent {
  const { to: _to, ...placed } = event
  if (placed.kind !== 'check_could_not_run') return placed as ReportEvent
  const { act_class: _kept, ...sent } = placed
  return sent
}

/**
 * Once Dazzer's answer names the rules, each verdict and check kept while none could be read is
 * kept on the rule that applies to its act's class, or let go when none does; a memory off the
 * core records none of them.
 */
async function keepOnRules($: EngineInterface): Promise<void> {
  const { rules, placeOf } = await rulesNow($)
  if (rules === null) return
  const ruled = (event: ReportEvent): ReportEvent | undefined => {
    if ((event.kind !== 'verdict' && event.kind !== 'check_could_not_run') || event.guardrail !== null) return event
    const kind = event.act_class
    const key = rules.on === 'off' || kind === undefined ? undefined : ruleForClass(rules, kind)
    const to = key === undefined ? undefined : placeOf(key)
    return key === undefined ? undefined : { ...event, guardrail: key, ...(to === undefined ? {} : { to }) }
  }
  await update($, reports, (queue): Queue => ({ ...queue, events: queue.events.flatMap(event => ruled(event) ?? []) }))
}

// ---------------------------------------------------------------------------------------------
// THE CHECK ON EACH ACT. What an act is and where its writes land are in hooks/act-kind.ts, how it
// is held in hooks/guard.tsx, how an answer is read in hooks/answer.ts; everything that reads or
// writes the session or the engine is here.

/** Dazzer's last answer about the core and the live rules; null until one is read. */
const guardRead = atom({ plugin: 'dazzer', key: 'guardRead' } as const, null as GuardRead | null)
/** The same from the workspace the person picked, and which one it is; null until one is read. */
const pickSaid = atom({ plugin: 'dazzer', key: 'pickSaid' } as const, null as PickSaid | null)
/** The load an act waited for to have the picked workspace's rules: no act waits for it again, whether it failed or never came. */
const pickWaited = atom({ plugin: 'dazzer', key: 'pickWaited' } as const, null as string | null)
/** The act asked about, waiting for the person's own next message. */
const guardWaiting = atom({ plugin: 'dazzer', key: 'guardWaiting' } as const, null as Waiting | null)
/** The yeses the person gave in this chat: each act's fingerprint, once, and each server read. */
const guardYes = atom({ plugin: 'dazzer', key: 'guardYes' } as const, { acts: [], servers: [] } as Yes)
/** The checks and notices already reported in this chat, each once. */
const guardSaid = atom({ plugin: 'dazzer', key: 'guardSaid' } as const, [] as string[])
/** The notice that Dazzer is out of reach, in guardSaid: shown beside a message or by the check, reported once. */
const UNREACHED_NOTICE = 'notice:dazzer_unreachable';

/**
 * The rules that hold now, the picked workspace's beside the home one's, and where a report on one of
 * them goes: to the picked workspace for a rule only it has, else to none named, as ever.
 */
async function rulesNow($: EngineInterface): Promise<{ rules: GuardRead | null; placeOf: (rule: string | null) => number | undefined }> {
  const home = await update($, guardRead, asItStands)
  const picked = await update($, pickSaid, asItStands)
  if (picked === null || picked.workspace !== (await controlNow($)).pick) return { rules: home, placeOf: () => undefined }
  const has = (its: GuardRead | null, rule: string | null) => its !== null && its.rules.some(one => one.key === rule)
  return { rules: joinedRules(home, picked.said), placeOf: rule => (has(picked.said, rule) && !has(home, rule) ? picked.workspace : undefined) }
}

/** The kinds of act a workspace's rules may hold, so the ones waited for. */
const MATTERS: readonly ActKind[] = ['send', 'read_other_tool', 'could_matter']

/** What an act does, read from its call; one that cannot be read could matter. Identity is not permission: a checked program can send or read like any other. */
async function kindOf(facts: ToolFacts, input: Record<string, unknown>, placeOf: () => Promise<Place>, isLaunch: boolean): Promise<{ kind: ActKind; failed: boolean }> {
  try {
    return { kind: isLaunch ? 'could_matter' : await actKind(facts, input, placeOf), failed: false }
  } catch {
    return { kind: 'could_matter', failed: true }
  }
}

/**
 * Waits for the rules of the workspace the person picked, once for each pick. Rules that do not come
 * hold nothing, as the home one's do (hooks/guard.tsx), and hold from when they do.
 */
async function waitForPickRules($: EngineInterface, tools: readonly ToolInfo[], known: Readonly<Record<string, Known>>): Promise<void> {
  const reporter = dazzerServers(tools, REPORT_TOOL, known)[0]
  const { pick } = await controlNow($)
  const its = (await update($, rosters, asItStands))[0]
  if (reporter === undefined || pick === null || !holds(its, pick) || pick === its?.acts || (await update($, pickSaid, asItStands))?.workspace === pick) return
  // What a connection known only by KNOWN_DAZZER answered may hold them already.
  await settleUnconfirmed($, tools, known, reporter, true)
  const load = (await update($, reports, asItStands)).events.find(one => one.kind === 'chat_loaded' && one.to === pick)?.event_key
  if (load === undefined || load === (await update($, pickWaited, asItStands)) || !(await loadsAwaited($)).includes(load)) return
  // Not asked for while Dazzer is silent, they keep their one wait.
  if (await isSilent($, reporter)) return
  await waitForLoads($, gaveUp => sendReports($, tools, gaveUp))
  await update($, pickWaited, () => load)
}

/** What stands at a path, by its real path. */
async function statOf($: EngineInterface, path: string): Promise<Stat | undefined> {
  return $.fs.stat(path, { resolve: true })
}

/** The engine's facts the act is read against: the chat's folder, the home folder, the plugin's own, by their real paths. */
async function placeNow($: EngineInterface): Promise<Place> {
  const stat = (path: string) => statOf($, path)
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

/** The person's answer to an act that waited, and the language it was read in. */
type Answered = { answer: 'yes' | 'no' | 'unclear'; language?: string };

/** Queues a verdict on one act. */
async function queueVerdict($: EngineInterface, act: Waiting, strength: 'note' | 'ask' | 'stop', verdict: 'stopped' | 'asked' | 'let_through_with_yes' | 'noted', said?: Answered): Promise<void> {
  await queueReport($, {
    kind: 'verdict',
    guardrail: act.rule,
    strength,
    verdict,
    act_fingerprint: act.key,
    // The connection's name is one the person may have chosen, so it stays on the computer.
    tool_label: act.label.replace(CONNECTION_PART, ''),
    act_class: act.kind,
    act_ran: verdict === 'noted' || verdict === 'let_through_with_yes',
    ...(act.why === undefined ? {} : { why: act.why }),
    ...(said === undefined ? {} : { answer: said.answer }),
    ...(said?.language === undefined ? {} : { answer_language: said.language }),
    occurred_at: new Date(await $.clock.now()).toISOString(),
  }, (await rulesNow($)).placeOf(act.rule))
}

/** Queues each check that could not run, and the notice that Dazzer cannot be reached, once a chat. */
async function queueChecks($: EngineInterface, held: Held, kind: ActKind): Promise<void> {
  const said = await read($, guardSaid)
  const fresh = held.checks.filter(check => !said.includes(`${check.why}:${check.guardrail ?? ''}`))
  const notice = held.why === 'dazzer_unreachable' && !said.includes(UNREACHED_NOTICE)
  if (fresh.length === 0 && !notice) return
  await update($, guardSaid, (current): string[] => [...current, ...fresh.map(check => `${check.why}:${check.guardrail ?? ''}`), ...(notice ? [UNREACHED_NOTICE] : [])])
  const { placeOf } = await rulesNow($)
  for (const check of fresh) await queueReport($, { kind: 'check_could_not_run', guardrail: check.guardrail, why: check.why, ...(check.guardrail === null ? { act_class: kind } : {}) }, placeOf(check.guardrail))
  if (notice) await queueReport($, { kind: 'notice_shown', notice: 'dazzer_unreachable' })
}

/** A launcher run let through: what program_ran reports of it once it has run. */
type Launched = { way_key: string; way_version: string; path: string };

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
 * the input unchanged to let it run as it came. Whatever fails while reading the act is held as an
 * act that could matter, by the rules Dazzer serves. A run of the launcher passes told its version,
 * or none when this chat was given none, with what program_ran reports of it.
 */
async function guardCall($: EngineInterface, e: Record<string, unknown>): Promise<{ deny?: string; input?: Record<string, unknown>; launched?: Launched }> {
  const tool = String(e.tool)
  const input = inputOf(e)
  // Only the plugin tells the launcher a version, whatever the rules; nothing here ever approves a call.
  // A copy that carries no launcher says nothing of it, and reads such a command as any other.
  if (tool === 'Bash' && typeof input.command === 'string' && namesItsOwnVersion(input.command) && !(await lacks($, LAUNCHER))) return { deny: LAUNCH_OWN_VERSION }
  const tools = await toolsNow($)
  const known = await knownServers($, tools)
  const parts = serverOf(tool)
  const dazzer = parts !== undefined && kinOf(parts.server, known, tools) === 'dazzer'
  let { rules } = await rulesNow($)
  let place: Place | undefined
  const placeOf = async () => (place ??= await placeNow($))
  // A run of the launcher runs told the version served, or none when this chat was given none,
  // which the launcher does not check; it finds its own folder, and Python beside it.
  const wide = rules?.programYesScope === VERSION_IN_CHAT
  // Only a command naming the launcher, by either separator, is read for one, so no other call waits
  // on reading the place.
  const launch = tool === 'Bash' && typeof input.command === 'string' && NAMES_LAUNCHER.test(input.command) && (await carries($, LAUNCHER)) ? await launchNow($, input.command, wide, await placeOf()) : undefined
  const pass =
    launch === undefined
      ? {}
      : {
          input: { ...e, command: launchCommand(String(input.command), launch.served?.sha256 ?? '') },
          launched: { ...reportedOf(launch.run), way_version: launch.served?.version ?? 'unknown' },
        }
  if (dazzer) return pass
  const listed = tools.find(one => one.name === tool)
  const facts = { name: tool, description: listed?.description ?? '', mcp: listed?.mcp ?? parts !== undefined, dazzer }
  let act: { kind: ActKind; failed: boolean } | undefined
  // An act the picked workspace may hold waits for its rules, then goes by those that were read.
  if ((await controlNow($)).pick !== null) {
    act = await kindOf(facts, input, placeOf, launch !== undefined)
    if (MATTERS.includes(act.kind)) await waitForPickRules($, tools, known)
    rules = (await rulesNow($)).rules
  }
  // With no rules read, nothing is checked or recorded, as before 1.3.0, a launcher run included. Rules
  // this chat was given hold for the rest of it, whatever Dazzer lists since: the README says so.
  if (rules?.on !== 'on') {
    return pass
  }
  const { kind, failed } = act ?? (await kindOf(facts, input, placeOf, launch !== undefined))
  const key = launch?.key ?? (await fingerprintOf(tool, input))
  const yes = await read($, guardYes)
  const judged = { kind, ...(parts === undefined ? {} : { server: parts.server }), text: JSON.stringify(input) }
  let held = judgeAct(judged, key, { said: rules, yes })
  // A yes is used up by the act it let through, read and taken in one step, so the same act twice at once
  // goes once; an operator's wider scope keeps a program version's for the chat.
  if (held.byYes === 'act' && !(launch !== undefined && wide)) {
    let isTaken = false
    await update($, guardYes, (current): Yes => {
      isTaken = current.acts.includes(key)
      return { ...current, acts: current.acts.filter(one => one !== key) }
    })
    if (!isTaken) held = judgeAct(judged, key, { said: rules, yes: { ...yes, acts: [] } })
  }
  if (failed && held.strength !== 'none') held = { ...held, why: 'classifier_failed', checks: [...held.checks, { guardrail: held.rule, why: 'classifier_failed' }] }
  const waiting: Waiting = { key, ...(parts === undefined ? {} : { server: parts.server }), kind, rule: held.rule, ...(held.why === undefined ? {} : { why: held.why }), label: tool }

  if (held.byYes !== undefined || held.strength === 'none' || held.strength === 'note') {
    if (held.strength === 'note') await queueVerdict($, waiting, 'note', 'noted')
    await queueChecks($, held, kind)
    return pass
  }
  await queueChecks($, held, kind)
  if (held.strength === 'stop') {
    await queueVerdict($, waiting, 'stop', 'stopped')
    return { deny: `${held.words === undefined ? '' : `${held.words} `}${GUARD_STOPPED}` }
  }
  await update($, guardWaiting, () => waiting)
  await queueVerdict($, waiting, 'ask', 'asked')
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
  if (parts?.tool !== REPORT_TOOL) return false
  const tools = await toolsNow($)
  return kinOf(parts.server, await knownServers($, tools), tools) === 'dazzer'
}

// ---------------------------------------------------------------------------------------------
// THE CONTROL (above, in the header). What a chat keeps of it, what is drawn and where a call goes are
// in hooks/control.tsx; everything that reads or writes the session, or presses, is here.

/** What this chat keeps of the control; null until the person first presses it. Every write lasts with the conversation. */
const control = atom({ plugin: 'dazzer', key: 'control' } as const, null as Control | null)
/** The person's workspaces on each Dazzer connection, as it last listed them, the one this module asks first; none until one has, or from a Dazzer that lists none. */
const rosters = atom({ plugin: 'dazzer', key: 'rosters' } as const, [] as Roster[])
/** Whether the list was asked for when this chat opened. */
const opened = atom({ plugin: 'dazzer', key: 'opened' } as const, false as boolean)
/** The day the control was last shown in this chat with its workspaces known, counted once each; null where it never was. */
const shownOn = atom({ plugin: 'dazzer', key: 'shownOn' } as const, null as string | null)
/** What stands in `loading` from the moment a chat opens until its load has been made and answered. */
const OPENING = 'opening';

/** This chat's own file, or another's, beside the save reminder's, which reads its first line; none when there is no folder for it. */
async function noteFile($: EngineInterface, chat?: string): Promise<string | undefined> {
  const folder = await captureFolder($)
  if (folder === undefined) return undefined
  const name = fencedName(chat ?? (await $.session.id()))
  return `${folder}/capture/${name}.control`
}

/** The control this chat's own file holds; undefined when there is none, off when it is there and cannot be read. */
async function controlNoted($: EngineInterface): Promise<Control | undefined> {
  const file = await noteFile($)
  if (file === undefined) return undefined
  let text: string
  try {
    text = await $.fs.read(file)
  } catch {
    return (await $.fs.exists(file).catch(() => false)) ? UNREADABLE : undefined
  }
  return notedIn(text)
}

/**
 * THE ONE LAST PRESS in this chat, which the button, the line and every guard read: what the
 * conversation keeps or what the chat's own file holds, whichever is later. A rewind brings back the
 * conversation's older one, a killed app loses its newest, and an event under way reads it as it was
 * when the event began: the file holds the last press through all three. Off when either cannot be read.
 */
async function controlNow($: EngineInterface): Promise<Control> {
  try {
    const kept = controlOf(await read($, control))
    const noted = (await controlNoted($)) ?? kept
    return kept === UNREADABLE || noted === UNREADABLE ? UNREADABLE : noted.presses > kept.presses ? noted : kept
  } catch {
    return UNREADABLE
  }
}

/** Writes a chat's own file whole: beside it, then moved into place, so nobody reads half of one. */
async function noteControl($: EngineInterface, now: Control, chat?: string): Promise<void> {
  const file = await noteFile($, chat)
  if (file === undefined) return
  try {
    await $.fs.write(`${file}.new`, noteOf(now))
    await $.fs.rename(`${file}.new`, file)
  } catch {
    await $.fs.write(file, noteOf(now))
  }
}

/** Keeps the control: its file first, which events under way read, then the conversation. */
async function keepControl($: EngineInterface, now: Control): Promise<void> {
  // With no file written, the conversation's copy stands alone.
  await noteControl($, now).catch(() => undefined)
  await update($, control, () => now, { lasts: 'transcript' })
}

/** Makes one press: what it changes, and what the chat keeps then; undefined when it changes nothing. */
async function press($: EngineInterface, change: (now: Control) => Partial<Control>): Promise<Control | undefined> {
  const now = await controlNow($)
  const changed = change(now)
  if (Object.entries(changed).every(([key, value]) => now[key as keyof Control] === value)) return undefined
  const made = { ...now, ...changed, presses: now.presses + 1 }
  await keepControl($, made)
  return made
}

/**
 * Brings the conversation's copy and the chat's file to the last press, before a message goes on: after
 * a rewind or a killed app the conversation is behind, and a fork, or a file cleaned away, has none. A
 * control that cannot be read is made plainly off, in both, until the person presses.
 */
async function settleControl($: EngineInterface): Promise<Control> {
  const now = await controlNow($)
  if (now === UNREADABLE) {
    const made = { ...UNREADABLE, presses: 1 }
    await keepControl($, made).catch(() => undefined)
    return made
  }
  if (now.presses === 0) return now
  if ((await controlNoted($))?.presses !== now.presses) await noteControl($, now)
  if (controlOf(await read($, control)).presses !== now.presses) await update($, control, () => now, { lasts: 'transcript' })
  return now
}

/** Whether Dazzer was turned off, or its workspace changed, since `was`, though both stand as before again: an answer to what was asked then is dropped. */
async function hasMoved($: EngineInterface, was: Control): Promise<boolean> {
  const now = await controlNow($)
  return now.isOn !== was.isOn || now.pick !== was.pick || now.changes !== was.changes
}

/** What the button and the line say now. Each read draws them again when what it read changes. */
async function viewNow($: EngineInterface): Promise<View> {
  const servers = (await engineServers($)) ?? []
  await read($, pool)
  const tools = await toolsNow($)
  const known = await knownServers($, tools)
  const isConnected = tools.some(one => {
    const parts = one.mcp ? serverOf(one.name) : undefined
    return parts !== undefined && looksDazzer(parts.server, known, tools) && !servers.some(server => spelled(server.name) === parts.server && server.state !== 'connected')
  })
  return viewOf(await controlNow($), isConnected, await read($, rosters))
}

/**
 * What a drawing with Dazzer connected sets going, from a timer, since a drawing writes nothing: the
 * list asked for once the chat opens, and, once it is here, the control counted as shown that day where
 * it can be (canDrawLine).
 */
async function drawn($: EngineInterface, view: View, isShown: boolean): Promise<void> {
  if (!view.isConnected) return
  try {
    if ((await read($, rosters)).length === 0) {
      if (await read($, opened)) return
      $.clock.after(0, () => {
        void openChat($).catch(() => undefined)
      })
    } else if (isShown && (await read($, shownOn)) !== (await timeNow($)).slice(0, 10)) {
      $.clock.after(0, () => {
        void noteShown($).catch(() => undefined)
      })
    }
  } catch {
    // Not asked or not counted this time: what the person opened is drawn all the same.
  }
}

/** Each look a button or the menu was drawn in, by chat, drawing, and what it shows and does. */
const pressable = new Map<string, RenderElement>();

/**
 * THE SAME ELEMENT WHILE NOTHING IT SHOWS OR DOES CHANGES. Claude Code hears a press only while the newest
 * drawing holds the very element pressed, and every change of what a drawing reads draws it again: one made
 * anew loses the press on the one still on screen. What each does goes by whether Dazzer is connected,
 * and the switch's also by its own label. A chat that cannot be told keeps none.
 */
async function keeper($: EngineInterface, drawing: string, view: View): Promise<Keep> {
  const chat = await $.session.id().catch(() => undefined)
  return element => {
    if (chat === undefined || !('press' in element)) return element
    // `press` is the number Claude Code gives each element made.
    const said = JSON.stringify([chat, drawing, view.isConnected, element], (field, value) => (field === 'press' ? undefined : value))
    const kept = pressable.get(said) ?? element
    pressable.set(said, kept)
    return kept
  }
}

/** The time now, as a report gives it. */
async function timeNow($: EngineInterface): Promise<string> {
  return new Date(await $.clock.now()).toISOString()
}

/**
 * Sends the chat's load as the chat opens, for the workspaces its answer lists, once there is a Dazzer to
 * send it to. Claude Code says a server's address only as it describes its tools, by itself not before
 * the first message; its own count of what the chat holds, made here and sending nothing, describes them
 * now. What it says of Dazzer draws the button again, which comes back here.
 */
async function openChat($: EngineInterface): Promise<void> {
  const tools = await toolsNow($)
  await noteToolless($, tools)
  const known = await knownServers($, tools)
  if ((dazzerServers(tools, REPORT_TOOL, known)[0] ?? (await knownReporter($, tools, known))) === undefined) {
    const isUntold = tools.some(one => one.mcp && serverOf(one.name)?.tool === REPORT_TOOL && !Object.hasOwn(known, serverOf(one.name)!.server))
    if (isUntold) await $.session.usage({ breakdown: 'summary' })
    return
  }
  let isFirst = false
  await update($, opened, was => {
    isFirst = !was
    return true
  })
  if (!isFirst) return
  await update($, loading, (current): string[] => [...current, OPENING])
  try {
    await queueLoad($)
    await sendReports($, tools, [])
  } finally {
    await update($, loading, (current): string[] => current.filter(one => one !== OPENING))
  }
}

/** Counts the control as shown, once a chat for each day. */
async function noteShown($: EngineInterface): Promise<void> {
  const listed = (await read($, rosters))[0]?.list.length
  const day = (await timeNow($)).slice(0, 10)
  let isFirst = false
  await update($, shownOn, was => {
    isFirst = was !== day
    return day
  })
  if (isFirst) await countAct($, 'shown', { workspaces_listed: listed }, day)
}

/**
 * Counts one act on the control, and sends what waits right after, since a chat's queue ends with it. The
 * count goes to the person's home workspace as this chat last heard it, wherever the chat points, and is
 * not made when there is none; one that cannot be made or sent never undoes the act, and no press waits for Dazzer.
 */
async function countAct($: EngineInterface, act: ControlAct['act'], more?: Pick<ControlAct, 'workspaces_listed'>, once?: string): Promise<void> {
  try {
    const home = (await update($, rosters, asItStands))[0]?.home ?? null
    const version = await pluginVersion($)
    const at = await timeNow($)
    // Keyed by when it happened: a reopened chat counts its events from one again.
    if (home !== null && version !== undefined) await queueReport($, { kind: 'control_act', act, at, plugin_version: version, ...more }, home, `${act}\n${once ?? at}`)
    sendSoon($)
  } catch {
    // Uncounted, or sent with the next message.
  }
}

/** Opens the line or closes it, where it is not so already: Dazzer stays as it was. */
async function showLine($: EngineInterface, isConnected: boolean, isOpen: boolean): Promise<void> {
  const made = await press($, now => ((now.isOpen ?? isConnected) === isOpen ? {} : { isOpen }))
  if (made !== undefined && isConnected) await countAct($, isOpen ? 'reopened' : 'closed')
}

/** Turns Dazzer off in this chat, or on, as the switch pressed said: a second press of it, or an old drawing's, changes nothing. */
async function switchTo($: EngineInterface, isOn: boolean): Promise<void> {
  const made = await press($, now => (now.isOn === isOn ? {} : { isOn, wasOff: now.wasOff || isOn, isTold: !isOn && now.isTold, changes: now.changes + 1 }))
  if (made === undefined) return
  $.ui.invalidate('tool.list')
  await countAct($, isOn ? 'turned_on' : 'turned_off')
}

/** Points this chat at another workspace: no yes, question or correction of the one before crosses to it. */
async function pickWorkspace($: EngineInterface, value: string): Promise<void> {
  const listed = await update($, rosters, asItStands)
  const id = Number(value)
  if (!holds(listed[0], id) || id === usedBy(await controlNow($), listed)) return
  // Cleared first: a pick that cannot clear them is not made.
  await update($, guardYes, (): Yes => ({ acts: [], servers: [] }))
  await update($, guardWaiting, () => null)
  await update($, corrections, (): Correction[] => [])
  await update($, correctionsShown, () => false)
  await press($, now => ({ pick: id, isPickTold: false, changes: now.changes + 1 }))
  // A load still waiting for the workspace before is not asked any more.
  await update($, reports, (queue): Queue => ({ ...queue, events: queue.events.filter(one => one.kind !== 'chat_loaded' || one.to === undefined) }))
  await queueLoad($, id)
  await countAct($, 'picked')
}

/** The lines for the first message after Dazzer is turned on again, or the person picks a workspace, whatever it is, each once. */
async function backAgain($: EngineInterface): Promise<string[]> {
  const now = await controlNow($)
  if (!now.isOn) return []
  const picked = now.pick !== null && now.isPickTold === false ? pickedLine(now.pick, (await update($, rosters, asItStands))[0]) : undefined
  if (now.isTold && picked === undefined) return []
  // Another picked meanwhile is told of with the message after.
  await press($, last => ({ isTold: true, ...(picked === undefined || last.pick !== now.pick ? {} : { isPickTold: true }) }))
  return [...(now.isTold ? [] : [CONTROL_BACK]), ...(picked === undefined ? [] : [picked])]
}

/** After a compaction or a restart the AI may no longer hold the line on the picked workspace: the next message gives it again. */
async function tellPickAgain($: EngineInterface): Promise<void> {
  await press($, now => (now.isPickTold === true ? { isPickTold: false } : {}))
}

/**
 * A conversation that began in this chat's window keeps what the person chose there: a cleared one
 * whether Dazzer is off and the workspace, and one that carries this chat's words, as an accepted
 * plan's or a branch, all of it. It is noted in the new chat's own file, since the engine starts its
 * state afresh.
 */
async function carryOver($: EngineInterface, was: Control, chat: string, hasWords: boolean): Promise<void> {
  if (was.presses === 0 || (!hasWords && was.isOn && was.pick === null)) return
  // Whatever of this chat's words it carries, the line on the picked workspace may not be among them.
  const isPickTold = was.isPickTold === null ? null : false
  await noteControl($, hasWords && was !== UNREADABLE ? { ...was, isPickTold } : { ...UNTOUCHED, isOn: was.isOn, pick: was.pick, isPickTold, changes: 1, presses: 1 }, chat)
}

/**
 * Sends the chat's load, once, before a message this module asks nothing about, or while Dazzer is
 * off: it holds no word of the message, and the rules it brings are there before the AI acts. Only a
 * load not waited for before holds the message; one that was, and the rest, go behind it.
 */
async function loadAlone($: EngineInterface, seconds: number): Promise<void> {
  const { tools } = await waitForDazzer($, (await update($, loadMade, asItStands)) ? 0 : seconds)
  await queueLoad($)
  if ((await loadsAwaited($)).length === 0) sendSoon($)
  else await waitForLoads($, gaveUp => sendReports($, tools, gaveUp))
}

/**
 * Why a call to Dazzer does not run, whoever makes it but this module; undefined when it may. While
 * Dazzer is off, none does. While this chat holds to a workspace, only one that names it (whyNotHere).
 * A read of a server's resources is a call to it, and a list of them with no server named to every one.
 */
async function whyStopped($: EngineInterface, e: Record<string, unknown>): Promise<string | undefined> {
  const tool = String(e.tool)
  const parts = serverOf(tool)
  const isResources = RESOURCE_TOOL.test(tool)
  if (parts === undefined && !isResources) return undefined
  const now = await controlNow($)
  if (now.isOn && now.pick === null) return undefined
  const stop = await toolsToStop($)
  const { tools } = stop
  const known = await knownServers($, tools)
  const named = parts?.server ?? (typeof e.server === 'string' ? spelled(e.server) : undefined)
  // A list with no server named goes to each connected one, with a tool listed or none.
  const connected = named === undefined ? ((await engineServers($)) ?? []).flatMap(one => (one.state === 'connected' ? [spelled(one.name)] : [])) : []
  const asked = named === undefined ? [...tools.flatMap(one => (one.mcp ? [serverOf(one.name)?.server ?? ''] : [])), ...connected] : [named]
  const dazzers = [...new Set(asked)].filter(one => isDazzersTool(one, parts?.tool, known, stop))
  if (dazzers.length === 0) return undefined
  const { isOn, pick } = now
  if (!isOn || pick === null) return CONTROL_OFF
  let lists: readonly Roster[] = []
  try {
    lists = await update($, rosters, asItStands)
  } catch {
    // The list unread, whether the workspace can be reached is not known: the call waits.
  }
  // One that goes to several runs only where each of them may be called.
  return dazzers.map(server => whyNotHere(pick, lists.find(one => one.server === server), parts?.tool ?? tool, inputOf(e))).find(why => why !== undefined)
}

/** The same, for a hook to act on: where it cannot be told, what may be Dazzer's by its server's name is refused, and anything else goes on. */
async function whyNotRun($: EngineInterface, e: Record<string, unknown>): Promise<string | undefined> {
  try {
    return await whyStopped($, e)
  } catch {
    return MAY_BE_DAZZER.test(serverOf(String(e.tool))?.server ?? String(e.server)) ? CONTROL_OFF : undefined
  }
}

/** Whether a call is this module's own, heard by its own hooks: placed when it was made, so nothing here stops it. */
const isOurs = (origin: { plugin: string }, name: string): boolean => origin.plugin === name && asking > 0
/** The tools this module calls itself. */
const OWN_TOOLS = ['recall', 'resume', REPORT_TOOL]
/** The same where a permission is decided, by the tool's name while such a call is on its way: none of the three is a save the AI can make. */
const isOwnTool = (tool: string): boolean => asking > 0 && OWN_TOOLS.includes(serverOf(tool)?.tool ?? '')
/** The calls sent on for Claude Code to refuse, by their ids: one of them that runs all the same is stopped there. */
const sentToRefuse = new Set<string>();

/** ON AGAIN AFTER OFF, for the rest of that chat: whether a call is a save to Dazzer, which the person is asked about first, a helper's too. */
async function asksFirst($: EngineInterface, tool: string, isReadOnly: boolean | undefined): Promise<boolean> {
  const server = serverOf(tool)?.server
  if (server === undefined || isReadOnly === true || !(await controlNow($)).wasOff) return false
  try {
    const stop = await toolsToStop($)
    return isDazzersTool(server, serverOf(tool)?.tool, await knownServers($, stop.tools), stop)
  } catch {
    // Whose tool it is cannot be told: its server's name decides.
    return MAY_BE_DAZZER.test(server)
  }
}

/**
 * Whether Claude Code would refuse a call: its verdict by the rules, the mode and other plugins, asked for
 * on its own. It asks no hook a person set up in their settings, so that hook's refusal is not known here.
 * A query that fails, or answers another word, is no refusal, and the person is then asked.
 */
async function wouldRefuse($: EngineInterface, tool: string, input: unknown): Promise<boolean> {
  try {
    return (await $.tool.check({ tool, input })).decision === 'deny'
  } catch {
    return false
  }
}

/**
 * Whether the chat is set to skip Claude Code's permission questions, as the engine names its mode. Its
 * pages do not say that a plugin's question is shown there, and they do say a person's own hook still
 * refuses. A mode that cannot be read, or another word, is no such setting, and the person is asked.
 */
async function skipsQuestions($: EngineInterface): Promise<boolean> {
  try {
    return (await $.state.get({ plugin: 'engine', key: 'mode' })).value === 'bypassPermissions'
  } catch {
    return false
  }
}

/** Beside a save the AI made: the line telling it where the save went, when that is not where this chat shows. An alarm, never the guard. */
async function savedElsewhere($: EngineInterface, tool: string, text: string): Promise<string | undefined> {
  const server = serverOf(tool)?.server
  const listed = await update($, rosters, asItStands)
  if (server === undefined || !listed.some(one => one.server === server)) return undefined
  const now = await controlNow($)
  // Where no button shows a workspace and none is held to, a save goes as ever.
  if (now.pick === null && (await update($, shownOn, asItStands)) === null) return undefined
  return whereItWent(now, listed, server, text.split('\n'))
}

/** The chat's tools as the AI gets them: Dazzer's left out while it is off, but computer_report (above, in the header). */
async function toolsOffered($: EngineInterface, listed: ToolInfo[]): Promise<ToolInfo[]> {
  if (listed.length > 0) lastListed = listed.filter(one => one.mcp)
  const known = await knownServers($, listed)
  const isHeld = (one: ToolInfo) => one.mcp && stoppedAsDazzer(serverOf(one.name)?.server ?? '', known, listed)
  hidden = (await controlNow($)).isOn ? [] : listed.filter(one => isHeld(one) && serverOf(one.name)?.tool !== REPORT_TOOL)
  const now = `${listed.filter(isHeld).length} ${hidden.length}`
  try {
    if ((await read($, pool)) !== now) await update($, pool, () => now)
  } catch {
    // Hidden all the same.
  }
  return listed.filter(one => !hidden.includes(one))
}

/** Whether a skill the engine opens is this plugin's, or one Dazzer served: by its name in Dazzer's answer, or its server's; or a connected tool's whose server its name does not tell. */
async function isDazzersSkill($: EngineInterface, skill: string, pluginName: string | undefined, source: unknown): Promise<boolean> {
  if (pluginName === $.plugin.name) return true
  if (source !== 'mcp') return false
  const server = serverOf(skill)?.server ?? (skill.includes(':') ? spelled(skill.slice(0, skill.indexOf(':'))) : '')
  // A name that tells no server could be Dazzer's.
  if (server === '') return true
  return (await isStopped($, server)) || ownWayOf(await read($, ownWays), skill) !== undefined
}

/** Whether a server is stopped as Dazzer, by the chat's tools now (stoppedAsDazzer). */
async function isStopped($: EngineInterface, server: string): Promise<boolean> {
  const { tools } = await toolsToStop($)
  return stoppedAsDazzer(server, await knownServers($, tools), tools)
}

/** What the AI reads once its call to Dazzer has run: as it came, with one line where a save went elsewhere than this chat shows. */
async function afterCall($: EngineInterface, e: Record<string, unknown>, ran: ToolCallResult): Promise<ToolCallResult> {
  try {
    const tool = String(e.tool)
    const server = serverOf(tool)?.server
    if (server === undefined || ran.deny !== undefined || ran.text === undefined) return ran
    const { pick } = await controlNow($)
    if (ran.isError === true) {
      if (pick !== null && isOutOfReach([ran.text, ...ran.text.split('\n')]) && (await isStopped($, server))) await placeGone($, server, pick)
      return ran
    }
    await noteAnswers($, server)
    if (serverOf(tool)?.tool === 'checkpoint' && (await isStopped($, server))) await notePlace($, e)
    const line = ran.isReadOnly === true ? undefined : await savedElsewhere($, tool, ran.text)
    return line === undefined ? ran : { ...ran, context: [...(ran.context ?? []), line] }
  } catch {
    return ran
  }
}

// Each hook is registered as on('event', hook) alone, the form Anthropic's plugin directory reads, so
// each recovers inside itself: whatever fails in its own work, the event goes on once, unchanged.
export const register: Register = (on, options) => {
  // A module that starts was told nothing yet.
  saidOfServers = {}
  serversRead = undefined

  // Before each message the person sends.
  on('prompt.submit', async ($, e, next) => {
    const origin = originOf(e)
    // What failed in this hook, reported with what the message was given.
    let errors = 0
    try {
      await update($, lastOrigin, () => origin)
    } catch {
      // A skill this prompt opens is then reported as opened in a way not known.
      errors += 1
    }
    try {
      await answerWaiting($, e.text, origin)
    } catch {
      // An act that waits keeps waiting.
      errors += 1
    }
    let now: Control = UNREADABLE
    try {
      now = await settleControl($)
    } catch {
      // Unread, so off.
      errors += 1
    }
    // A prompt set to come later may have been written while Dazzer was off, and nothing says when.
    const isLater = now.wasOff && (e.origin as { kind?: string } | undefined)?.kind === 'scheduled-trigger'
    if (!now.isOn || isLater || recallSkips(origin)) {
      let back: string[] = []
      try {
        // Before a notice nobody wrote, with Dazzer on, nothing at all goes: the next message sends it.
        const isDue = !now.isOn || isLater || (origin.from !== 'notice' && !(await read($, loadMade)))
        if (isDue) await loadAlone($, recallSkips(origin) ? 0 : holdSeconds(options.startup_hold_seconds))
        back = await backAgain($)
      } catch {
        // The load goes with the next message.
      }
      return next(back.length === 0 ? e : { ...e, context: [...(e.context ?? []), ...back] })
    }
    let passed = e
    let listed: readonly ToolInfo[] | undefined
    let sentWith: string[] = []
    let given: { own: Added; resumed?: Added; speaking?: Speaking } = { own: { lines: [], recall_failed: 0, recall_timed_out: 0, hook_errors: 0 } }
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
      const found = await beside($, e.text, holdSeconds(options.startup_hold_seconds), isFirst, seen)
      listed = found.tools
      sentWith = found.sent
      const added = [...found.added, ...(await backAgain($))]
      given = { own: { ...found.own, lines: [...found.own.lines, ...added.slice(found.added.length)] }, ...(found.resumed === undefined ? {} : { resumed: found.resumed }), speaking: found.speaking }
      passed = { ...e, context: [...(e.context ?? []), ...added] }
      if (found.pickedUp && seen) await update($, compacted, now => (now === seen ? 0 : now))
      await noteToolless($, found.tools)
    } catch {
      // The message goes on untouched whatever happens here.
      errors += 1
    }
    const entered = await next(passed)
    await queueGiven($, { ...given, own: { ...given.own, hook_errors: errors } })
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

  // A compaction of the main conversation: the next message with Dazzer listed carries its answer to
  // resume, and the next message, on full, the thread line, and the workspace the person picked.
  on('session.compact', async ($, e, next) => {
    const done = await next(e)
    try {
      if (e.agentId === undefined && !('skip' in done)) {
        await update($, compacted, was => was + 1)
        await update($, threadDue, () => true)
        await tellPickAgain($)
      }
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

  // Each change of the engine's list of servers, read as it is told, so a message that waits goes by the
  // list as it is now and not as it was when the message came (engineServers).
  on('state.set', { plugin: 'engine', key: 'servers' }, async ($, e, next) => {
    await engineServers($)
    return next(e)
  })

  // The session's start: when the module started in this chat, so its load is placed by when the
  // chat began, and, as it starts again after a restart or a reset, that the next message on full
  // tells the AI its thread. The engine takes one such hook per module.
  on('session.start', async ($, e, next) => {
    try {
      const at = new Date(await $.clock.now()).toISOString()
      await update($, startedAt, current => current ?? at)
    } catch {
      // The load then says no start.
    }
    try {
      await update($, threadDue, () => true)
    } catch {
      // The first message still tells it.
    }
    try {
      await tellPickAgain($)
    } catch {
      // A call that names another workspace is still refused with the words to send.
    }
    return next(e)
  })

  // Each of this plugin's own skills the engine opens, and each of the person's own that Dazzer
  // served. The skill's text passes unchanged. While Dazzer is off, one line saying so stands above it
  // and nothing of it is taken out: the text is here already, so nothing is asked of Dazzer for it, and
  // Anthropic's plugin directory lets a hook add a marker, never put its own words in place of a skill's.
  on('skill.prompt', async ($, e, next) => {
    if (!(await controlNow($)).isOn) {
      const whole = await next(e)
      const isDazzers = await isDazzersSkill($, e.skill, e.pluginName, (e as { source?: unknown }).source).catch(() => (e as { source?: unknown }).source === 'mcp')
      return isDazzers ? { ...whole, text: `[Dazzer] ${CONTROL_OFF}\n\n${whole.text}` } : whole
    }
    const expanded = await next(e)
    let ours = e.pluginName === $.plugin.name
    let errors = 0
    try {
      if (ours) await queueOpen($, e.skill)
      else if ((e as { source?: unknown }).source === 'mcp') ours = await queueOwnOpen($, e.skill)
    } catch {
      // The open goes unreported; the skill stands.
      errors = 1
    }
    try {
      // The body the AI reads, as the engine expanded it.
      const body = (expanded as { text?: unknown } | undefined)?.text
      if (ours) await queueAdded($, 'skill_body', { lines: typeof body === 'string' ? [body] : [], recall_failed: 0, recall_timed_out: 0, hook_errors: errors })
    } catch {
      // The body goes unrecorded; the skill stands.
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

  // The tools the AI is given: Dazzer's are left out while it is off in this chat. This module's own
  // look at the list passes untouched.
  on('tool.list', async ($, e, next) => {
    const listed = await next(e)
    if (listed.value === undefined || next.origin.plugin === $.plugin.name) return listed
    try {
      return { value: await toolsOffered($, listed.value) }
    } catch {
      // One still held is refused at its call.
      return listed
    }
  })

  // The button in Claude's own row under the message box, in the desktop app alone.
  on('ui.render', { component: 'SessionMode' }, async ($, e, next) => {
    const beneath = await next(e)
    if (e.surface !== 'desktop') return beneath
    try {
      const view = await viewNow($)
      const elements = $.ui.resolve(e)
      const isShown = canDrawLine(elements, view)
      await drawn($, view, isShown)
      // A button whose line this Claude Code cannot draw would open nothing.
      if (!isShown) return beneath
      return drawButton(elements, beneath, view, await keeper($, e.requestId, view), () => showLine($, view.isConnected, true))
    } catch {
      return beneath
    }
  })

  // The line above the message box, open until the person closes it, in the desktop app alone.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface !== 'desktop' || e.props.hasSurvey) return next(e)
    try {
      const view = await viewNow($)
      const elements = $.ui.resolve(e)
      await drawn($, view, canDrawLine(elements, view))
      if (view.isOpen) {
        return drawLine(elements, view, e.props.bodyColumns, await keeper($, e.requestId, view), {
          close: () => showLine($, view.isConnected, false),
          turn: isOn => switchTo($, isOn),
          pick: value => pickWorkspace($, value),
        })
      }
    } catch {
      // Nothing is drawn, as with the line closed.
    }
    return next(e)
  })

  // A conversation that begins in this chat's window, cleared, branched or from an accepted plan, keeps
  // what the person chose here; a chat reopened there has its own.
  on('session.load', async ($, e, next) => {
    const was = await controlNow($)
    const done = await next(e)
    try {
      await keepConnected($)
      if (e.id === undefined && done.id !== undefined) await carryOver($, was, done.id, (e.messages?.length ?? 0) > 0)
    } catch {
      // The new conversation starts as any chat does.
    }
    return done
  })

  // Once Dazzer was off in this chat, each save the AI makes to it after is the person's to allow. One
  // Claude Code refuses anyway goes on to that refusal, whole; so does each save in a chat set to skip its
  // questions, where ours in place of the person's own hook could let through what that hook refuses. Each
  // answer is next(e) itself or an object written here with a fixed decision, and next is used for nothing
  // else: the directory reads no other.
  on('tool.check', { tool: /^mcp__/ }, async ($, e, next) => {
    let asks = false
    try {
      asks = !isOwnTool(e.tool) && (await asksFirst($, e.tool, e.isReadOnly)) && !(await skipsQuestions($))
    } catch {
      // The engine's own verdict stands.
    }
    if (!asks) return next(e)
    if (await wouldRefuse($, e.tool, e.input)) {
      if (e.tool_use_id !== undefined) sentToRefuse.add(e.tool_use_id)
      return next(e)
    }
    return { decision: 'ask', reason: CONTROL_ASK }
  })

  // The last look, as a call runs: a press made while its permission waited counts, and a save sent on to
  // be refused, which nobody was asked about, does not run.
  on('tool.run', { tool: /^mcp__|^(?:Read|List)McpResource/ }, async ($, e, next) => {
    if (isOurs(next.origin, $.plugin.name)) return next(e)
    const why = await whyNotRun($, e as unknown as Record<string, unknown>)
    if (why !== undefined) return { deny: why }
    if (sentToRefuse.delete(e.tool_use_id)) return { deny: CONTROL_ASK }
    return next(e)
  })

  // Each call an AI or another plugin makes: one to Dazzer is refused while it is off, or when it does
  // not name the workspace this chat holds to; each is checked before it runs, a run of the launcher
  // told its version, its
  // call to Dazzer's computer_report is answered here and sent nowhere, and a Skill call is noted
  // while it is in flight, so the skill it opens says how it was opened. The engine takes one such
  // hook per module.
  on('tool.call', async ($, e, next) => {
    // A call this module makes beside a message is heard here too: refusing it would keep the chat's
    // load, and the rules its answer brings, from ever going there.
    if (isOurs(next.origin, $.plugin.name)) return next(e)
    let opening: string | undefined
    let passed = e
    let launched: Launched | undefined
    try {
      if (await isDazzerReport($, String(e.tool))) return { deny: REPORT_REFUSAL }
    } catch {
      // The call is judged as any other.
    }
    const why = await whyNotRun($, e as unknown as Record<string, unknown>)
    if (why !== undefined) return { deny: why }
    try {
      const held = await guardCall($, e as unknown as Record<string, unknown>)
      if (held.deny !== undefined) return { deny: held.deny }
      if (held.input !== undefined) passed = held.input as unknown as typeof e
      launched = held.launched
    } catch {
      // The plugin's own failure holds nothing: the call runs as it came.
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
      return await afterCall($, e as unknown as Record<string, unknown>, ran)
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
}
