// Dazzer's control in a Claude Code desktop chat (hooks/control.tsx, registered from hooks/recall.tsx):
// what it draws in every state, what off stops, one path at a time, and where each call to Dazzer goes
// once the person picks a workspace.
//
// RUN FROM A COPY, as plate.test.ts says: run.mjs puts this file in the tests/ folder of a copy of
// plugins/dazzer, so the plugin's own hooks are one folder up, and source/words.json sits beside it as
// ./words.
//
// The world beneath the module is stood up by hand, as in report.test.ts: the chat's tools, the
// session, the plugin's own files, the store, what this chat kept, its own file, and what Dazzer
// answers, which may be held back to come late. Every name, workspace and id here is made up.
//
// NO DRIFT. What the button says is what happens, for every call: the last part holds one rule each,
// numbered, and each was seen failing with its fault planted.

import { describe, expect, mock } from 'claude-code/testing'
import type { Engine, MockClock } from 'claude-code/testing'
import type { On, PluginOptions, ToolInfo } from 'claude-code'

import { controlOf, joinedRules, landedOf, notedIn, noteOf, ownPlace, rosterOf, UNREADABLE, UNTOUCHED, viewOf, whyNotHere } from '../hooks/control'
import type { Control } from '../hooks/control'
import { register, toolsPrintOf } from '../hooks/recall'
import type { ReportEvent } from '../hooks/report'
import { added, offList, test } from './closed'
import words, { COPY } from './words'

declare function setTimeout(run: () => void, ms: number): unknown

/** What the proof says when a chat with Dazzer off sends it anything but the load and the control's own counts, or adds anything. */
const OFF = 'an off chat asks Dazzer nothing'
/** What this file says when a call goes to another workspace than the person chose. */
const PLACE = 'control: a call to Dazzer went somewhere the person did not choose'
/** What this file says when a yes, a rule or an answer crosses from one workspace to another. */
const CROSSED = 'control: something of the workspace before crossed a pick'
/** What this file says when what is drawn is not the approved drawing, or not true at that moment. */
const LOOK = 'control: the button or the line is not as approved'
/** What this file says when the line does not say what still holds while Dazzer is off. */
const UNSAID = "the line does not say the workspace's rules still apply while Dazzer is off"
/** What this file says when a connection's name leaves the computer with a verdict. */
const NAMED = "a connection's name left the computer in a report"
/** What this file says when the chat's load is not asked for as the chat opens, or goes twice. */
const LOAD = "control: the chat's load did not go once, as the chat opened"
/** What this file says when an act is counted wrongly. */
const COUNT = 'control: an act on the control was counted wrongly'
/** What this file says when a surface other than the desktop app is touched. */
const ELSEWHERE = 'control: another surface than the desktop app drew or did something new'
/** What this file says when the AI is not told, once, which workspace the person picked. */
const UNTOLD = 'control: the AI was not told, once, which workspace the person picked'
/** What this file says when the open line is not drawn. */
const HIDDEN = 'control: the line is open and was not drawn'
/** What this file says when a button drawn again no longer hears a press on the one still on screen. */
const UNHEARD = 'control: a press on a button already on screen did nothing'
/** What this file says when a look of the switch that may still be on screen no longer hears a press, or does not do what it says. */
const DROPPED = 'control: a press on the switch still on screen did nothing'
/** What this file says when the button does anything but open the line. */
const SHUT = 'control: a press on the button closed the line'
/** What this file says when the button is drawn where Claude Code refuses the line. */
const EMPTY = 'control: a button was drawn that opens nothing'
/** What this file says when a choice is not kept with the conversation. */
const KEPT = 'control: the choice is not kept with the conversation'
/** What this file says when an act is held by rules that never came, or waits for them more than once. */
const HELD = 'control: an act was held by rules nobody read'
/** What this file says when anything of the chat goes to Dazzer, or comes from it, after off is pressed. */
const AFTER = 'control: something of the chat went to Dazzer after off was pressed'
/** What this file says when a message waits past the one limit, or again for a load waited for in vain. */
const SLOW = 'control: a message waited for Dazzer longer than it may'
/** What this file says when a Dazzer that takes calls and answers none is called again too soon: Claude Code holds the next message for each such call. */
const SILENT = 'control: a silent Dazzer was called again, which holds the next message in Claude Code'
/** What this file says when a chat with a silent Dazzer hears nothing of it, or hears it wrong. */
const UNTOLD_SILENCE = 'control: the chat was not told, once, that Dazzer is not answering'

const W = words as unknown as Record<string, string>
const NO_HOLD: PluginOptions = { startup_hold_seconds: 0 }
const CHAT = 'chat-7f3a'
const HOME = 412
const PERSONAL = 88
const BRAIN = 519
const NAMED_BY = { workspace: ['recall', 'remember'], workspace_id: ['resume', 'checkpoint', 'computer_report'] }
const LIST = [
  { workspace_id: HOME, name: 'Northwind' },
  { workspace_id: PERSONAL, name: 'Personal' },
  { workspace_id: BRAIN, name: 'Dazzer Field Notes' },
]
const WORKSPACES = { home: HOME, list: LIST, named_by: NAMED_BY }
/** What the person types, which must never leave a chat with Dazzer off. */
const SECRET = 'Kestrel folds on Friday, tell nobody'

/** A chat's own file, as the module names it. */
const fileOf = (chat: string) => `/data/capture/${chat}.control`

const tool = (name: string, mcp = true): ToolInfo => ({ name, description: name, mcp })
const NAMES = ['recall', 'remember', 'checkpoint', 'resume', 'list_types', 'computer_report']
const DAZZER = [tool('Read', false), tool('Bash', false), tool('mcp__gmail__send_email'), ...NAMES.map(name => tool(`mcp__claude_ai_Dazzer__${name}`))]
/** The desktop app's Dazzer: an account connector named by its id, with no address, known by recall and three tools only Dazzer has. */
const CONNECTOR = '5f0c1a2b-1111-4222-8333-444455556666'
const DESKTOP = [tool('Read', false), tool('mcp__gmail__send_email'), ...[...NAMES, 'remember_many', 'report_gap'].map(name => tool(`mcp__${CONNECTOR}__${name}`))]
const NO_DAZZER = [tool('Read', false), tool('mcp__gmail__send_email')]
/** Dazzer added by its address among a dozen other servers of many tools each, as a person's own setup has it. */
const OTHERS = ['alpha-mail', 'bravo-docs', 'charlie-sheets', 'delta-chat', 'echo-design', 'foxtrot-errors', 'golf-deploy', 'hotel-calendar', 'india-drive', 'juliet-notes', 'kilo-search', 'lima-domains', 'mike-models']
const MANY = [tool('Read', false), ...OTHERS.flatMap((server, at) => [...(at === 6 ? NAMES.map(name => tool(`mcp__dazzer__${name}`)) : []), ...Array.from({ length: 32 }, (_, n) => tool(`mcp__${server}__made_up_${n}`))])]

/** A rule that asks before anything that could send, as Dazzer serves one. */
const asks = (key: string, said: string) => ({ key, matcher: { acts: ['send', 'could_matter'] }, strength: 'ask', words: said })
const stops = (key: string, said: string) => ({ ...asks(key, said), strength: 'stop' })
const core = (rules: unknown[], corrections: unknown[] = []) => ({ core: { on: 'on' }, rules, corrections })
const correction = (summary: string) => ({ key: 'pref.made_up', name: null, summary })

type Call = { server: string; tool: string; args: Record<string, unknown>; at: number }
type Setting = {
  chat?: string
  tools?: ToolInfo[]
  /** Dazzer's list; `none` is a Dazzer that sends none. */
  workspaces?: unknown
  /** What Dazzer answers a load with, by the workspace it was sent to, or `home` for a load that names none. */
  loads?: Record<string, Record<string, unknown>>
  /** Refuses a report that names no workspace, as Dazzer does for a person with no home. */
  homeless?: boolean
  /** What this chat kept of the control, as Claude Code hands it back to a reopened chat or a fork. */
  kept?: unknown
  /** What this chat's own file holds as it opens. */
  noted?: string
  /** Where Dazzer's calls that name no workspace act now, said in each answer; not said when not given. */
  acts?: number
  /** The workspaces Dazzer refuses as out of reach. */
  gone?: number[]
  /** The workspaces every call to fails for, with nothing said. */
  failing?: number[]
  /** The tools every call to fails, with nothing said. */
  failingTools?: string[]
  /** What a second connection to Dazzer lists. */
  second?: unknown
  /** The chat's servers as the engine lists them, where they are not the ones the tools come from alone. */
  servers?: { name: string; scope: string; state: string }[]
  /** Each lookup says this person is on quiet. */
  quiet?: boolean
  /** The control cannot be read. */
  unreadable?: boolean
  /** What Dazzer's every answer to a report for the home workspace says. */
  always?: Record<string, unknown>
  /** Every call held is ended by Claude Code, whose own limit passed, once it is let go: an error that Dazzer never said. */
  endsUnanswered?: boolean
  /** A memory off the core: Dazzer keeps only what a chat was given and the control's counts. */
  offCore?: boolean
  store?: Map<string, unknown>
}
type World = {
  setting: Setting
  calls: Call[]
  ran: Record<string, unknown>[]
  contexts: (readonly string[])[]
  written: Map<string, string>
  writes: { value: unknown; lasts?: string }[]
  invalidated: string[]
  /** The tools left once the engine took off what the hooks left out, by name: this module's own look at the list, and its calls, reach no other. */
  pool?: string[]
  clock: MockClock
  /** Puts back what the conversation kept, as a rewind does. */
  rewind: (value: unknown) => void
  /** This chat's own file, as it stood when each message went on. */
  entered: (string | undefined)[]
  /** Holds every call made to a tool, or only those naming one workspace or one connection, from now until it is let go. */
  hold: (tool: string, to?: number, server?: string) => () => void
  store: Map<string, unknown>
  /** How each count of what the chat holds was asked for: Claude Code describes every tool as it makes one (countedAs). */
  counted: unknown[]
}

function world(on: On, setting: Setting = {}): World {
  let held: { tool: string; to?: number; server?: string; wait: Promise<void> }[] = []
  let kept = setting.kept
  const w: World = {
    setting,
    calls: [],
    ran: [],
    contexts: [],
    written: new Map(),
    writes: [],
    invalidated: [],
    counted: [],
    clock: mock.clock(on, { now: Date.parse('2026-12-21T09:00:00Z') }),
    store: setting.store ?? new Map<string, unknown>([['speaking', 'full']]),
    rewind: value => {
      kept = value
    },
    entered: [],
    hold: (name, to, server) => {
      let letGo = () => {}
      const one = { tool: name, ...(to === undefined ? {} : { to }), ...(server === undefined ? {} : { server }), wait: new Promise<void>(resolve => (letGo = resolve)) }
      held.push(one)
      return () => {
        held = held.filter(other => other !== one)
        letGo()
      }
    },
  }
  if (setting.noted !== undefined) w.written.set(fileOf(setting.chat ?? CHAT), setting.noted)
  let version = 1
  on('state.get', { plugin: 'dazzer', key: 'control' } as never, ($, e, next) => {
    if (setting.unreadable) return { deny: 'the state is unavailable' } as never
    return setting.kept === undefined ? next(e) : ({ value: { value: kept, version } } as never)
  })
  on('state.set', { plugin: 'dazzer', key: 'control' } as never, ($, e, next) => {
    const write = e as unknown as { value: unknown; lasts?: string }
    w.writes.push({ value: write.value, ...(write.lasts === undefined ? {} : { lasts: write.lasts }) })
    if (setting.kept === undefined) return next(e)
    kept = write.value
    version += 1
    return { value: { isSet: true, version } } as never
  })
  on('tool.list', ($, e, next) => ({ value: (w.setting.tools ?? DAZZER).filter(one => next.origin.plugin !== 'dazzer' || w.pool === undefined || w.pool.includes(one.name)) }))
  on('state.get', { plugin: 'engine', key: 'servers' }, () => ({ value: { value: w.setting.servers ?? ((w.setting.tools ?? DAZZER) === NO_DAZZER ? [] : [{ name: 'claude.ai Dazzer', scope: 'claudeai', state: 'connected' }].map(one => (w.setting.tools === DESKTOP ? { ...one, name: CONNECTOR } : one))), version: 1 } }))
  on('tool.describe', ($, e) => ({ description: e.description }))
  on('session.usage', ($, e) => {
    w.counted.push((e as { breakdown?: unknown }).breakdown)
    return { value: { context: { window: 1 } } } as never
  })
  on('session.id', () => ({ value: w.setting.chat ?? CHAT }))
  on('session.version', () => ({ value: { version: '2.1.347', base: '2.1.347' } }))
  on('session.info', () => ({ value: { transcriptPath: '', configRoot: '/home/ana/.claude', platform: 'linux' } }))
  on('session.cwd', () => ({ value: '/work' }))
  on('env.get', ($, e) => ({ value: e.name === 'HOME' ? '/home/ana' : undefined }))
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_DATA: '/data' } }))
  on('fs.read', ($, e) => (e.path.endsWith('/.claude-plugin/plugin.json') ? { value: JSON.stringify({ name: 'dazzer', version: COPY.version }) } : w.written.has(e.path) ? { value: w.written.get(e.path)! } : { deny: `no file ${e.path}` }))
  on('fs.exists', ($, e) => ({ value: w.written.has(e.path) }))
  on('fs.rename', ($, e) => {
    const { from, to } = e as unknown as { from: string; to: string }
    w.written.set(to, w.written.get(from)!)
    w.written.delete(from)
    return { value: undefined } as never
  })
  on('fs.write', ($, e) => {
    w.written.set(e.path, String((e as { text?: unknown }).text))
    return { value: undefined } as never
  })
  on('fs.list', () => ({ value: [] }))
  on('ui.invalidate', ($, e) => {
    w.invalidated.push(String((e as { event?: unknown }).event))
    return { value: undefined } as never
  })
  on('store.get', ($, e) => ({ value: w.store.get(e.key) }))
  on('store.set', ($, e) => {
    w.store.set(e.key, JSON.parse(JSON.stringify(e.value)))
    return { value: undefined }
  })
  on('mcp.call', async ($, e) => {
    if (w.pool !== undefined && !w.pool.includes(`mcp__${e.server}__${e.tool}`)) return { deny: `no connected MCP tool "${e.tool}" on a server named "${e.server}"` }
    w.calls.push({ server: e.server, tool: e.tool, args: e.args ?? {}, at: w.clock.now() })
    const holding = held.find(one => one.tool === e.tool && (one.to === undefined || one.to === e.args?.workspace_id) && (one.server === undefined || one.server === e.server))
    await holding?.wait
    if (holding !== undefined && w.setting.endsUnanswered === true) return { value: { content: [{ type: 'text', text: 'The operation timed out.' }], isError: true } }
    const to = (e.args?.workspace ?? e.args?.workspace_id) as number | undefined
    if (to !== undefined && w.setting.failing?.includes(to)) return { deny: 'Dazzer failed' }
    if (w.setting.failingTools?.includes(e.tool)) return { deny: 'Dazzer failed' }
    const at = to ?? w.setting.acts
    const where = LIST.find(one => one.workspace_id === at)?.name ?? 'Elsewhere'
    const events = (e.args?.events ?? []) as ReportEvent[]
    const isLoad = events.some(one => one.kind === 'chat_loaded')
    const workspaces = isLoad && w.setting.workspaces !== 'none' ? { workspaces: e.server === 'second' ? w.setting.second : (w.setting.workspaces ?? WORKSPACES) } : {}
    if (to !== undefined && w.setting.gone?.includes(to)) return { value: { content: [{ type: 'text', text: JSON.stringify({ ok: false, reason_code: 'no_member', what: `workspace_id ${to} is not in your membership roster`, ...workspaces }) }], isError: true } }
    if (e.tool === 'recall' && w.setting.quiet === true) return { value: { content: [{ type: 'text', text: JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: `- recall answered for ${String(to ?? 'home')}` }, speaking: 'quiet' }) }], isError: false } }
    if (e.tool !== 'computer_report') return { value: { content: [{ type: 'text', text: `${e.tool === 'resume' ? 'Restored your session.\n\n' : '- '}${e.tool} answered for ${String(to ?? 'home')}${w.setting.acts === undefined ? '' : `\nRead from: ${where} (workspace ${at}, your home).`}` }], isError: false } }
    if (w.setting.homeless === true && to === undefined) return { value: { content: [{ type: 'text', text: JSON.stringify({ message: 'Which workspace?', ...workspaces }) }], isError: true } }
    const results = events.map(one => ({ event_key: one.event_key, outcome: setting.offCore === true && one.kind !== 'chat_added' && one.kind !== 'control_act' ? 'not_recorded' : 'kept' }))
    return { value: { content: [{ type: 'text', text: JSON.stringify({ results, ...(to === undefined || to === HOME ? w.setting.always : {}), ...(isLoad ? (w.setting.loads?.[to === undefined || to === HOME ? 'home' : to] ?? {}) : {}), ...workspaces }) }, ...(w.setting.acts === undefined ? [] : [{ type: 'text', text: JSON.stringify({ landed_in: { workspace_id: at, name: where }, decided_by: 'your home' }) }])], isError: false } }
  })
  on('tool.check', () => ({ decision: 'allow' }))
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('session.compact', () => ({ messages: [SUMMARY] }) as never)
  on('skill.prompt', ($, e) => ({ text: e.text }))
  on('prompt.submit', ($, e) => {
    w.contexts.push(e.context ?? [])
    added.push(...offList(e.context))
    w.entered.push(w.written.get(fileOf(w.setting.chat ?? CHAT))?.split('\n')[0])
    return { text: e.text, context: e.context }
  })
  // A call runs once every hook and check let it through.
  on('tool.run', ($, e) => {
    const { tool_use_id: _id, ...input } = e as unknown as Record<string, unknown>
    w.ran.push(input)
    return { result: { success: true }, text: w.setting.acts === undefined || !String(input.tool).startsWith('mcp__') ? 'done' : `done\n${JSON.stringify({ landed_in: { workspace_id: input.workspace ?? input.workspace_id ?? w.setting.acts, name: 'Elsewhere' } })}`, ...(/__(?:recall|list_types)$/.test(String(input.tool)) ? { isReadOnly: true } : {}) } as never
  })
  return w
}

/** Lets what the module scheduled run: a timer due now, and the calls it started. */
async function settle(w: World): Promise<void> {
  for (let n = 0; n < 3; n++) {
    await w.clock.advance(1)
    for (let turn = 0; turn < 10; turn++) await new Promise<void>(resolve => setTimeout(resolve, 1))
  }
}

/** Whether something comes to its end with the clock standing still, so without waiting for Dazzer. */
async function isDone(doing: Promise<unknown>): Promise<boolean> {
  let done = false
  void doing.then(() => (done = true))
  for (let turn = 0; turn < 60 && !done; turn++) await new Promise<void>(resolve => setTimeout(resolve, 1))
  return done
}
/** How long something waits by the held clock, looked at every quarter second for up to a minute and a half. */
async function waitOf(w: World, doing: Promise<unknown>): Promise<number> {
  const from = w.clock.now()
  let done = false
  void doing.then(() => (done = true))
  for (let n = 0; n < 360 && !done; n++) {
    await w.clock.advance(250)
    if (!done) await new Promise<void>(resolve => setTimeout(resolve, 0))
  }
  return w.clock.now() - from
}
/** One limit, and the steps a busy machine is behind the clock. */
const ONE_LIMIT = 30_000 + 2_000

const FOOT = { plugin: 'dazzer', component: 'SessionMode', surface: 'desktop', props: { modes: [] } }
const BAND = { plugin: 'dazzer', component: 'AbovePrompt', surface: 'desktop', props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 20, bodyColumns: 100, scroll: { bodyRows: 20, offset: 0 }, view: {} } }

type Drawing = { drawn: () => Promise<unknown>; redraw: (props?: unknown) => Promise<void>; press: (at: { key: string }) => Promise<void>; select: (at: { key: string; value: string }) => Promise<void> }
/** The desktop chat opened: its button and its line drawn, and what drawing them set going done. */
async function open($: Engine, w: World, band: Record<string, unknown> = BAND): Promise<{ foot: Drawing; line: Drawing }> {
  const foot = (await $.ui.mount(FOOT as never)) as unknown as Drawing
  const line = (await $.ui.mount(band as never)) as unknown as Drawing
  await settle(w)
  // `power` is the switch as the person sees it: of its two looks, the first drawn; the other is hidden.
  const seen = async () => /"key":"(power[a-z-]*)"/.exec(JSON.stringify(await line.drawn()))?.[1] ?? 'power'
  return { foot, line: { ...line, press: async at => line.press(at.key === 'power' ? { key: await seen() } : at) } }
}

/** What is drawn without what the engine numbers: who drew it, each press and what lies beneath. */
function bare(tree: unknown): unknown {
  if (Array.isArray(tree)) return tree.map(bare)
  if (tree === null || typeof tree !== 'object') return tree
  const { press: _press, part: _part, ref: _ref, ...rest } = tree as Record<string, unknown>
  return Object.fromEntries(Object.entries(rest).map(([key, value]) => [key, bare(value)]))
}

const send = ($: Engine, text: string) => $.prompt.submit({ text, origin: { kind: 'composer' }, wait: false } as never)
const callTool = ($: Engine, name: string, input: Record<string, unknown> = {}) => $.tool.call({ tool: name, ...input } as never) as unknown as Promise<{ deny?: string }>
const SUMMARY = { role: 'user', text: 'Summary of the chat so far.', toolUses: [] }
const compact = ($: Engine) => $.session.compact({ trigger: 'manual', messages: [SUMMARY] } as never)

/** Claude Code describing the desktop connector's tools, as it does once a chat's first request goes: its transport and nothing more. */
const describeConnector = ($: Engine) => $.tool.describe({ tool: `mcp__${CONNECTOR}__recall`, description: 'recall', provider: { plugin: 'mcp', tier: 'core' }, mcpServer: { type: 'sdk' } } as never)

/** Claude Code describing every tool of every server at once, each with its server's address. */
const describeMany = ($: Engine, address = 'https://graph.dazzer.io') =>
  Promise.all(MANY.filter(one => one.mcp).map(one => {
    const server = one.name.split('__')[1]!
    return $.tool.describe({ tool: one.name, description: one.description, isDeferred: true, provider: { plugin: `mcp:${server}`, tier: 'user' }, mcpServer: { type: 'http', origin: server === 'dazzer' ? address : `https://${server}.example` } } as never)
  }))

/** What Claude Code does as it makes the count the open chat asked for, one that sends nothing: it describes every tool, and what is drawn is drawn again. */
async function countedAs($: Engine, w: World, ui: { foot: Drawing }, address?: string): Promise<void> {
  expect([...new Set(w.counted)], `${LOAD}: a first use waited for a message`).toEqual(['summary'])
  await describeMany($, address)
  await ui.foot.drawn()
  await settle(w)
}

/** What Dazzer was asked, but the reports. */
const asked = (w: World) => w.calls.filter(call => call.tool !== 'computer_report')
/** Every report sent, with the workspace its batch named. */
const reported = (w: World) => w.calls.filter(call => call.tool === 'computer_report').flatMap(call => (call.args.events as ReportEvent[]).map(event => ({ ...event, sentTo: call.args.workspace_id as number | undefined })))
const loads = (w: World) => reported(w).filter(one => one.kind === 'chat_loaded')
const acts = (w: World) => reported(w).flatMap(one => (one.kind === 'control_act' ? [one] : []))
/** Everything an off chat may send: its load, and the control's own counts. */
function sentNothingElse(w: World, since = 0): void {
  const calls = w.calls.slice(since)
  expect(calls.filter(call => call.tool !== 'computer_report').map(call => call.tool), OFF).toEqual([])
  const kinds = calls.flatMap(call => (call.args.events as ReportEvent[]).map(one => one.kind)).filter(kind => kind !== 'chat_loaded' && kind !== 'control_act')
  expect(kinds, OFF).toEqual([])
  expect(JSON.stringify(calls).includes('Kestrel'), OFF).toBe(false)
}

const off = (more: Partial<Control> = {}): Control => ({ ...UNTOUCHED, isOn: false, changes: 1, presses: 1, ...more })
const picked = (pick: number, more: Partial<Control> = {}): Control => ({ ...UNTOUCHED, pick, isPickTold: true, changes: 1, presses: 1, ...more })
/** Dazzer turned off and on again here, and the AI told so. */
const backOn = (more: Partial<Control> = {}): Control => ({ ...UNTOUCHED, wasOff: true, changes: 2, presses: 3, ...more })
/** The sentence a call that does not name the picked workspace is answered with. */
const namesIt = (name: string, id: number, field: string) => W.controlName!.replace('${name}', name).replaceAll('${id}', String(id)).replace('${field}', field)
const listed = (workspaces: unknown, acts: number | null = null) => rosterOf([JSON.stringify({ workspaces })], 'claude_ai_Dazzer', acts)

// ---------------------------------------------------------------------------------------------

describe('what is drawn', () => {
  const button = (said: string, isLit: boolean) => ({
    type: 'Box',
    children: [{ type: 'engine' }, { type: 'Button', props: { key: 'dazzer', label: said }, children: isLit ? [{ type: 'Text', props: { color: 'permission' }, children: [said] }] : [said] }],
  })
  const switchOf = (isOn: boolean) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="16" viewBox="0 0 28 16"><style>.t{fill:${isOn ? '#257de0' : '#00000033'}}@media (prefers-color-scheme:dark){.t{fill:${isOn ? '#257de0' : '#ffffff33'}}}</style><rect class="t" width="28" height="16" rx="8"/><circle cx="${isOn ? 20 : 8}" cy="8" r="6" fill="#fff"/></svg>`
  const close = { type: 'Button', props: { key: 'close', label: 'Close', role: 'dismiss' } }
  const power = (isOn: boolean, said: string) => ({
    type: 'Button',
    props: { key: isOn ? 'power-on' : 'power-off', label: isOn ? 'Turn Dazzer off in this chat' : 'Turn Dazzer on in this chat', plain: true, autoFocus: true },
    children: [
      {
        type: 'Box',
        props: { flexDirection: 'row', alignItems: 'center', height: 1.4, paddingX: 0.95, gap: 1 },
        children: [
          { type: 'Svg', props: { source: switchOf(isOn), alt: isOn ? 'On' : 'Off', width: 28, height: 16 } },
          { type: 'Text', children: [said] },
        ],
      },
    ],
  })
  /** The line, with the switch's other look in it, hidden. */
  const line = (isOn: boolean, said: string, workspace: unknown[]) => ({
    type: 'Box',
    props: { flexDirection: 'row' },
    children: [
      {
        type: 'Box',
        props: { flexDirection: 'row', alignItems: 'center', gap: 1.4, marginLeft: -0.48, marginY: -0.4 },
        children: [
          power(isOn, said),
          { type: 'Box', props: { display: 'none' }, children: [power(!isOn, said.replace(isOn ? 'is on' : 'is off', isOn ? 'is off' : 'is on'))] },
          ...workspace,
        ],
      },
      close,
    ],
  })
  /** The line while Dazzer is off: the same row, and under it why the plugin still sends what the chat loaded. */
  const withRules = ({ children: [row, mark], ...own }: ReturnType<typeof line>) => ({
    ...own,
    children: [{ type: 'Box', props: { flexDirection: 'column' }, children: [row, { type: 'Box', props: { marginLeft: 4.9 }, children: [{ type: 'Text', props: { dimColor: true }, children: ["Your workspace's rules still apply"] }] }] }, mark],
  })
  const menu = (value: string, options: { value: string; label: string }[]) => ({ type: 'Select', props: { key: 'workspace', options, label: 'Workspace', value } })
  const OPTIONS = [
    { value: '412', label: 'Northwind' },
    { value: '88', label: 'Personal' },
    { value: '519', label: 'Dazzer Field Notes' },
  ]
  const CHOOSE = { value: 'none', label: 'Choose a workspace' }

  test('every state, as approved: on, another workspace, off, on again, closed and open again', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    expect(bare(await ui.foot.drawn()), LOOK).toEqual(button('Dazzer on · Northwind', true))
    expect(bare(await ui.line.drawn()), LOOK).toEqual(line(true, 'Dazzer is on in this chat', [menu('412', OPTIONS)]))

    await ui.line.select({ key: 'workspace', value: '519' })
    // A workspace named "Dazzer ..." does not say it twice on the button; the menu keeps its whole name.
    expect(bare(await ui.foot.drawn()), LOOK).toEqual(button('Dazzer on · Field Notes', true))
    expect(bare(await ui.line.drawn()), LOOK).toEqual(line(true, 'Dazzer is on in this chat', [menu('519', OPTIONS)]))

    await ui.line.press({ key: 'power' })
    expect(bare(await ui.foot.drawn()), LOOK).toEqual(button('Dazzer off', false))
    expect(bare(await ui.line.drawn()), `${LOOK}: ${UNSAID}`).toEqual(withRules(line(false, 'Dazzer is off in this chat', [menu('519', OPTIONS)])))

    await ui.line.press({ key: 'power' })
    expect(bare(await ui.foot.drawn()), LOOK).toEqual(button('Dazzer on · Field Notes', true))

    await ui.line.press({ key: 'close' })
    expect(JSON.stringify(await ui.line.drawn()), `${LOOK}: the close mark left the line`).not.toContain('Workspace')
    expect(bare(await ui.foot.drawn()), `${LOOK}: the close mark changed Dazzer`).toEqual(button('Dazzer on · Field Notes', true))
    await ui.foot.press({ key: 'dazzer' })
    expect(bare(await ui.line.drawn()), LOOK).toEqual(line(true, 'Dazzer is on in this chat', [menu('519', OPTIONS)]))
    // Only the close mark closes it.
    await ui.foot.press({ key: 'dazzer' })
    expect(bare(await ui.line.drawn()), SHUT).toEqual(line(true, 'Dazzer is on in this chat', [menu('519', OPTIONS)]))
  })

  test('a narrow window keeps the switch and the menu, with the short sentence, and off drops the clause', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w, { ...BAND, props: { ...BAND.props, bodyColumns: 50 } })
    expect(bare(await ui.line.drawn()), LOOK).toEqual(line(true, 'Dazzer is on', [menu('412', OPTIONS)]))
    await ui.line.press({ key: 'power' })
    expect(bare(await ui.line.drawn()), LOOK).toEqual(line(false, 'Dazzer is off', [menu('412', OPTIONS)]))
  })

  test('not connected says so, keeps its line closed until it is asked for, and offers nothing to press or pick', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { tools: NO_DAZZER })
    const ui = await open($, w)
    expect(bare(await ui.foot.drawn()), LOOK).toEqual(button('Dazzer not connected', false))
    expect(JSON.stringify(await ui.line.drawn()), LOOK).not.toContain('not connected')
    await ui.foot.press({ key: 'dazzer' })
    await ui.foot.press({ key: 'dazzer' })
    expect(bare(await ui.line.drawn()), SHUT).toEqual({
      type: 'Box',
      props: { flexDirection: 'row' },
      children: [{ type: 'Box', props: { marginLeft: 0.48 }, children: [{ type: 'Text', children: ['Dazzer is not connected in this chat'] }] }, close],
    })
    await settle(w)
    expect(w.calls, `${COUNT}: a chat without Dazzer was counted`).toEqual([])
  })

  test('before the list comes, and from an older Dazzer that sends none: no name and no menu', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { workspaces: 'none' })
    const ui = await open($, w)
    expect(loads(w), LOAD).toHaveLength(1)
    expect(bare(await ui.foot.drawn()), LOOK).toEqual(button('Dazzer on', true))
    expect(bare(await ui.line.drawn()), LOOK).toEqual(line(true, 'Dazzer is on in this chat', []))
    expect(acts(w), `${COUNT}: a Dazzer that knows no control was sent its counts`).toEqual([])
    // Off works with it all the same.
    await ui.line.press({ key: 'power' })
    const before = w.calls.length
    await send($, SECRET)
    await settle(w)
    sentNothingElse(w, before)
  })

  test('one workspace is its name in plain words', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { workspaces: { home: HOME, list: [LIST[0]], named_by: NAMED_BY } })
    const ui = await open($, w)
    expect(bare(await ui.line.drawn()), LOOK).toEqual(line(true, 'Dazzer is on in this chat', [{ type: 'Text', children: ['Northwind'] }]))
  })

  test('no home, or a stored home that is not in the list: no name, and the menu opens on the choice', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { workspaces: { home: null, list: LIST, named_by: NAMED_BY } })
    const ui = await open($, w)
    expect(bare(await ui.foot.drawn()), LOOK).toEqual(button('Dazzer on', true))
    expect(bare(await ui.line.drawn()), LOOK).toEqual(line(true, 'Dazzer is on in this chat', [menu('none', [CHOOSE, ...OPTIONS])]))
    // The first entry is no workspace: choosing it changes nothing.
    await ui.line.select({ key: 'workspace', value: 'none' })
    expect(w.writes, LOOK).toEqual([])

    for (const list of [LIST, [LIST[1]!]]) {
      const lost = listed({ home: 7001, list, named_by: NAMED_BY })!
      const view = viewOf(UNTOUCHED, true, [lost])
      expect(lost.home, `${LOOK}: a home the person lost is still home`).toBe(null)
      expect(view.name, LOOK).toBe(undefined)
      expect(view.menu?.options[0], LOOK).toEqual(CHOOSE)
    }
  })

  test('a picked workspace that can no longer be reached: the menu opens on the choice, though only one is left', async () => {
    const roster = listed({ home: PERSONAL, list: [LIST[1]], named_by: NAMED_BY })!
    expect(viewOf(picked(BRAIN), true, [roster]), LOOK).toEqual({ isConnected: true, isOn: true, isOpen: true, menu: { value: 'none', options: [CHOOSE, OPTIONS[1]!] } })
  })

  test('two workspaces with one name each carry their number, on the button too; a name is made safe for one line', async () => {
    // An unseen mark that turns the letters after it round, as a name can carry.
    const TURNED = String.fromCodePoint(0x202e)
    const twins = listed({ home: 7, list: [{ workspace_id: 7, name: 'Juniper' }, { workspace_id: 9, name: `Juni${TURNED}per\n` }, { workspace_id: 11, name: 'A\nB' }], named_by: NAMED_BY })!
    const view = viewOf(UNTOUCHED, true, [twins])
    expect(view.name, LOOK).toBe('Juniper (7)')
    expect(view.menu?.options.map(one => one.label), LOOK).toEqual(['Juniper (7)', 'Juniper (9)', 'A B'])
  })

  test('every word drawn or said is the one source/words.json holds', { options: NO_HOLD }, async ($, on) => {
    const said = (words as unknown as { control: Record<string, string> }).control
    expect([said.on, said.off, said.notConnected, said.lineOn, said.lineOff, said.lineNotConnected, said.here, said.lineRules, said.choose], LOOK).toEqual(['Dazzer on', 'Dazzer off', 'Dazzer not connected', 'Dazzer is on', 'Dazzer is off', 'Dazzer is not connected', ' in this chat', "Your workspace's rules still apply", 'Choose a workspace'])
  })
})

/**
 * Claude Code sends a press to the handle of the element pressed, and hears it only while the newest
 * drawing holds that very element: one made anew takes a new handle, though it shows the same.
 */
describe('a button on screen hears a press after it is drawn again', () => {
  /** Where a press on each button, or a pick in the menu, is sent, by its key. */
  const heard = (tree: unknown): Record<string, number> => {
    if (tree === null || typeof tree !== 'object') return {}
    const { props, press, children } = tree as { props?: { key?: string }; press?: { handle: number }; children?: unknown[] }
    return Object.assign(press === undefined ? {} : { [props!.key!]: press.handle }, ...(children ?? []).map(heard))
  }
  const onScreen = async (ui: { foot: Drawing; line: Drawing }) => ({ ...heard(await ui.foot.drawn()), ...heard(await ui.line.drawn()) })
  const redraw = async (ui: { foot: Drawing; line: Drawing }) => {
    await ui.foot.redraw()
    await ui.line.redraw()
    return onScreen(ui)
  }
  /** Which of them take a press at the same place in both. */
  const same = (before: Record<string, number>, after: Record<string, number>) => Object.keys(before).filter(key => before[key] === after[key]).sort()

  test('while nothing it shows or does changed, and what it then does is right for this moment', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    await ui.line.select({ key: 'workspace', value: String(PERSONAL) })
    const first = await onScreen(ui)
    // What the chat keeps moves on, the AI being told of the pick, and nothing drawn changes.
    await send($, 'Hello')
    expect(same(first, await redraw(ui)), UNHEARD).toEqual(['close', 'dazzer', 'power-off', 'power-on', 'workspace'])

    await ui.line.press({ key: 'power' })
    const off = await redraw(ui)
    expect(same(first, off), `${UNHEARD}, or an old one was kept`).toEqual(['close', 'power-off', 'power-on', 'workspace'])
    expect(controlOf(w.writes.at(-1)!.value), `${KEPT}: pressed on a drawing made before`).toEqual({ ...picked(PERSONAL), isOn: false, changes: 2, presses: 3 })

    // The button says and does the same with its line closed.
    await ui.line.press({ key: 'close' })
    expect(same(off, await redraw(ui)), UNHEARD).toEqual(['dazzer'])
    await ui.foot.press({ key: 'dazzer' })
    expect(Object.keys(await redraw(ui)).sort(), UNHEARD).toEqual(['close', 'dazzer', 'power-off', 'power-on', 'workspace'])
    await ui.line.press({ key: 'power' })
    expect(JSON.stringify(await ui.foot.drawn()), UNHEARD).toContain('Dazzer on · Personal')
  })

  test('the switch, in both its looks through every turn and another workspace, and each does what it says', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    const first = await onScreen(ui)
    const shown = Object.keys(first).find(key => key.startsWith('power'))!
    const isOn = () => controlOf(w.writes.at(-1)!.value).isOn
    await ui.line.press({ key: 'power' })
    expect(same(first, await redraw(ui)), DROPPED).toContain(shown)
    // The app still shows "Turn Dazzer off", pressed again: Dazzer is off already, and stays so.
    await ui.line.press({ key: 'power-on' })
    expect(isOn(), `${DROPPED}: it turned Dazzer back on`).toBe(false)
    await ui.line.press({ key: 'power-off' })
    await ui.line.press({ key: 'power-off' })
    expect(isOn(), `${DROPPED}: it turned Dazzer back off`).toBe(true)
    await ui.line.select({ key: 'workspace', value: String(PERSONAL) })
    expect(same(first, await redraw(ui)), DROPPED).toEqual(['close', 'power-off', 'power-on'])
  })

  test('and none crosses to another drawing, or to another chat', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    const first = await redraw(ui)
    expect(same(first, await redraw(await open($, w))), CROSSED).toEqual([])
    // Narrower, the line's words change and its menu and close mark do not.
    const at = (bodyColumns: number) => ui.line.redraw({ ...BAND.props, bodyColumns })
    await at(50)
    expect(same(first, await onScreen(ui)), UNHEARD).toEqual(['close', 'dazzer', 'workspace'])
    w.setting.chat = 'chat-9b1c'
    await at(100)
    expect(same(first, await onScreen(ui)), CROSSED).toEqual(['dazzer'])
    await ui.foot.redraw()
    expect(same(first, await onScreen(ui)), CROSSED).toEqual([])
  })
})

describe('no other surface is touched', () => {
  for (const surface of ['terminal', 'vscode', 'mobile'] as const) {
    test(`${surface}: nothing drawn, nothing asked before a message, and the message goes as ever`, { options: NO_HOLD }, async ($, on) => {
      const w = world(on)
      const drawings = [await $.ui.mount({ ...BAND, surface } as never), ...(surface === 'terminal' ? [await $.ui.mount({ ...FOOT, surface } as never)] : [])] as unknown as Drawing[]
      await settle(w)
      for (const one of drawings) expect(JSON.stringify(await one.drawn()), ELSEWHERE).not.toContain('Dazzer')
      expect(w.calls, ELSEWHERE).toEqual([])
      await send($, 'What did we settle?')
      await settle(w)
      expect(asked(w).map(call => call.args), ELSEWHERE).toEqual([{ query: W.recallHook!.replace('${prompt}', 'What did we settle?'), view: 'answer', limit: 10, reply_as: 'hook' }])
      expect(loads(w), ELSEWHERE).toHaveLength(1)
      expect(w.calls.some(call => 'workspace_id' in call.args), ELSEWHERE).toBe(false)
      expect(w.writes, ELSEWHERE).toEqual([])
      expect([...w.written.keys()], ELSEWHERE).toEqual([])
    })
  }
})

describe('the list is there before the first message', () => {
  test('the load goes once, as the chat opens and with no word of it, and the first message brings what it answered', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { loads: { home: core([], [correction('Write dates as 6 Dec 2026.')]) } })
    const ui = await open($, w)
    expect(loads(w), LOAD).toHaveLength(1)
    expect(asked(w), LOAD).toEqual([])
    expect(JSON.stringify(await ui.foot.drawn()), LOAD).toContain('Northwind')
    await send($, 'Hello')
    await settle(w)
    expect(loads(w), `${LOAD}: the first message sent it again`).toHaveLength(1)
    expect(w.contexts[0]!.some(one => one.includes('Write dates as 6 Dec 2026.')), LOAD).toBe(true)
  })

  test('a first message sent while the load is on its way waits for it, and sends no second', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { loads: { home: core([], [correction('Call the client Juniper.')]) } })
    const letGo = w.hold('computer_report')
    await open($, w)
    expect(loads(w), LOAD).toHaveLength(1)
    const sending = send($, 'Hello')
    await settle(w)
    letGo()
    for (let n = 0; n < 8; n++) await w.clock.advance(250)
    await sending
    await settle(w)
    expect(loads(w), `${LOAD}: it went twice`).toHaveLength(1)
    expect(w.contexts[0]!.some(one => one.includes('Call the client Juniper.')), LOAD).toBe(true)
  })

  test('a load that hangs from the opening holds the first message for one limit, not two', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    w.hold('computer_report')
    await open($, w)
    await w.clock.advance(2_000)
    const waited = await waitOf(w, send($, 'Hello'))
    expect(waited, `${SLOW}: ${waited} ms`).toBeLessThanOrEqual(ONE_LIMIT)
    expect(w.contexts, SLOW).toHaveLength(1)
  })

  test('a chat reopened with its workspace: the list and the lookup after it take one limit together', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { kept: picked(BRAIN) })
    const letGo = w.hold('computer_report')
    w.hold('recall')
    const sending = send($, 'Hello')
    for (let n = 0; n < 80; n++) await w.clock.advance(250)
    letGo()
    const waited = 20_000 + (await waitOf(w, sending))
    expect(asked(w).map(call => call.args.workspace), PLACE).toEqual([BRAIN])
    expect(waited, `${SLOW}: ${waited} ms`).toBeLessThanOrEqual(ONE_LIMIT)
  })

  test('the desktop connector, not described yet, on a computer that knows it: the list comes, and a pick kept from before is asked there', { options: NO_HOLD }, async ($, on) => {
    const store = new Map<string, unknown>([['speaking', 'full'], ['known_dazzer', { server: CONNECTOR, tools: await toolsPrintOf(CONNECTOR, DESKTOP) }]])
    const w = world(on, { tools: DESKTOP, store, kept: picked(PERSONAL), loads: { home: core([stops('core.no_mail', 'Home sends no mail.')]) } })
    await send($, 'Hello')
    expect(loads(w).map(one => one.sentTo), LOAD).toEqual([undefined, PERSONAL])
    expect((await callTool($, `mcp__${CONNECTOR}__remember`, { text: 'x' })).deny, PLACE).toBe(namesIt('Personal', PERSONAL, 'workspace'))
    expect((await callTool($, `mcp__${CONNECTOR}__remember`, { text: 'x', workspace: PERSONAL })).deny, PLACE).toBe(undefined)
    // It is asked nothing until Claude Code describes it, and its rules hold nothing sooner.
    expect(asked(w), LOAD).toEqual([])
    expect((await callTool($, 'mcp__gmail__send_email')).deny, LOAD).toBe(undefined)
    const ui = await open($, w)
    expect(JSON.stringify(await ui.foot.drawn()), LOAD).toContain('Dazzer on · Personal')
    await describeConnector($)
    await send($, 'And then?')
    await settle(w)
    expect(asked(w).map(call => call.args.workspace), PLACE).toEqual([PERSONAL])
    expect((await callTool($, 'mcp__gmail__send_email')).deny, LOAD).toContain('Home sends no mail.')
    expect(loads(w), LOAD).toHaveLength(2)
  })

  test('a first use of the desktop connector, as the app describes it: the name, the menu, the lookup and one report', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { tools: DESKTOP })
    await describeConnector($)
    const ui = await open($, w)
    await settle(w)
    expect(JSON.stringify(await ui.foot.drawn()), LOAD).toContain('Dazzer on · Northwind')
    expect(JSON.stringify(await ui.line.drawn()), LOAD).toContain('"Select"')
    expect(loads(w), LOAD).toHaveLength(1)
    await send($, 'Hello')
    expect(asked(w).map(call => `${call.server} ${call.tool}`), LOAD).toEqual([`${CONNECTOR} recall`])
  })

  const BESIDE_LISTLESS = [{ name: CONNECTOR, scope: 'sdk', state: 'connected' }, { name: 'c1d2e3f4-0a1b-4c2d-8e3f-5a6b7c8d9e0f', scope: 'sdk', state: 'connected' }]

  test('the desktop connector beside another that never lists a tool, the chat open for four seconds: its first message is looked up, and the name and the menu come with it', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { tools: DESKTOP, servers: BESIDE_LISTLESS })
    await describeConnector($)
    const ui = await open($, w)
    expect(w.calls, 'sent something while another connector could still list its tools').toEqual([])
    for (let n = 0; n < 16; n++) await w.clock.advance(250)
    await send($, 'Hello')
    await ui.foot.drawn()
    await settle(w)
    expect(asked(w).map(call => `${call.server} ${call.tool}`), LOAD).toEqual([`${CONNECTOR} recall`])
    expect(loads(w), LOAD).toHaveLength(1)
    expect(JSON.stringify(await ui.foot.drawn()), LOAD).toContain('Dazzer on · Northwind')
    expect(JSON.stringify(await ui.line.drawn()), LOAD).toContain('"Select"')
  })

  test('the same, the first message sent as the chat opens: it goes without the lookup, and the next is looked up', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { tools: DESKTOP, servers: BESIDE_LISTLESS })
    await describeConnector($)
    await open($, w)
    await send($, 'Hello')
    expect(asked(w), LOAD).toEqual([])
    for (let n = 0; n < 16; n++) await w.clock.advance(250)
    await send($, 'Again')
    expect(asked(w).map(call => `${call.server} ${call.tool}`), LOAD).toEqual([`${CONNECTOR} recall`])
  })

  /** The desktop connector beside Dazzer by its address, as a person has who added both, and the engine's list of the two. */
  const BOTH = [...DESKTOP, ...NAMES.map(name => tool(`mcp__dazzer__${name}`))]
  const servers = (state: string, name = 'dazzer') => [{ name: CONNECTOR, scope: 'sdk', state: 'connected' }, { name, scope: 'user', state }]
  const describeAddress = ($: Engine) => $.tool.describe({ tool: 'mcp__dazzer__recall', description: 'recall', provider: { plugin: 'mcp:dazzer', tier: 'user' }, mcpServer: { type: 'http', origin: 'https://graph.dazzer.io' } } as never)
  const WRONG = 'the desktop connector was sent something beside a Dazzer known by its address'

  test('the desktop connector beside Dazzer by its address: every report and lookup goes to the address, none to the connector', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { tools: BOTH, servers: servers('connected') })
    await describeConnector($)
    const ui = await open($, w)
    await settle(w)
    expect(w.calls, WRONG).toEqual([])
    await describeAddress($)
    await ui.foot.drawn()
    await settle(w)
    await send($, 'Hello')
    await settle(w)
    expect([...new Set(w.calls.map(call => call.server))], WRONG).toEqual(['dazzer'])
    expect(JSON.stringify(await ui.foot.drawn()), LOAD).toContain('Dazzer on · Northwind')
  })

  test('the desktop connector this computer kept as the last Dazzer, beside one whose address is not stated yet: sent nothing', { options: NO_HOLD }, async ($, on) => {
    const store = new Map<string, unknown>([['speaking', 'full'], ['known_dazzer', { server: CONNECTOR, tools: await toolsPrintOf(CONNECTOR, BOTH) }]])
    const w = world(on, { tools: BOTH, servers: servers('connected'), store })
    await send($, 'Hello')
    await settle(w)
    expect(w.calls, WRONG).toEqual([])
  })

  for (const [what, name, state] of [
    ['under a name of its own, out of reach', 'our-memory', 'failed'],
    ["on the plugin's own connection, its sign-in run out", 'plugin:dazzer:dazzer', 'needs-auth'],
    ['set up for every folder, its sign-in run out', 'dazzer', 'needs-auth'],
  ] as const) {
    test(`the last Dazzer kept here ${what}: the desktop connector is sent nothing`, { options: NO_HOLD }, async ($, on) => {
      const store = new Map<string, unknown>([['speaking', 'full'], ['known_dazzer', { server: name.replaceAll(':', '_'), tools: 'made up' }]])
      const w = world(on, { tools: DESKTOP, servers: servers(state, name), store })
      await describeConnector($)
      await open($, w)
      await send($, 'Hello')
      await settle(w)
      expect(w.calls, WRONG).toEqual([])
    })
  }

  test('a first use, Dazzer added by its address among many servers: the list comes before any message, and the first message is looked up', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { tools: MANY })
    const ui = await open($, w)
    expect(w.calls, `${LOAD}: before its address was known`).toEqual([])
    await countedAs($, w, ui)
    expect(loads(w), LOAD).toHaveLength(1)
    expect(asked(w), LOAD).toEqual([])
    expect(JSON.stringify(await ui.foot.drawn()), LOAD).toContain('Dazzer on · Northwind')
    expect(w.store.get('known_dazzer'), LOAD).toMatchObject({ server: 'dazzer' })
    await send($, 'Hello')
    expect(asked(w).map(call => call.server), LOAD).toEqual(['dazzer'])
  })

  test('a server only named dazzer, at another address, is sent nothing as the chat opens, nor with a message', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { tools: MANY })
    const ui = await open($, w)
    await countedAs($, w, ui, 'https://dazzer.example')
    await send($, SECRET)
    await settle(w)
    expect(w.calls, 'control: a server not known to be Dazzer was sent something').toEqual([])
  })

  test('hundreds of tools described at once, as the first request goes: Dazzer is still known by its address', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { tools: MANY })
    await describeMany($)
    await send($, 'Hello')
    await settle(w)
    expect(asked(w).map(call => call.server), "control: Dazzer's description was lost among the others").toEqual(['dazzer'])
    expect(loads(w), LOAD).toHaveLength(1)
  })

  test('a person with no home: the refusal brings the list, and a pick made there is used from the first message', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { homeless: true, workspaces: { home: null, list: LIST, named_by: NAMED_BY }, loads: { [PERSONAL]: core([], [correction('Use metric units.')]) } })
    const ui = await open($, w)
    await ui.line.select({ key: 'workspace', value: String(PERSONAL) })
    await settle(w)
    expect(JSON.stringify(await ui.foot.drawn()), LOOK).toContain('Dazzer on · Personal')
    await send($, 'Hello')
    await settle(w)
    expect(asked(w).map(call => call.args.workspace), PLACE).toEqual([PERSONAL])
    expect(w.contexts[0]!.some(one => one.includes('Use metric units.')), PLACE).toBe(true)
    expect(acts(w), `${COUNT}: there is no home to count it at`).toEqual([])
  })
})

describe('off, one path at a time', () => {
  // The chat's list as another plugin reads it: through this one's hook, as the engine's own raise goes.
  const READER = {
    name: 'reader',
    register(on: On) {
      on('command.run', async $ => ({ text: JSON.stringify((await $.tool.list()).map(one => one.name)) }))
    },
  }

  test('a message: nothing asked, nothing added, nothing queued but the control\'s own count', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { loads: { home: core([], [correction('Write dates as 6 Dec 2026.')]) } })
    const ui = await open($, w)
    await ui.line.press({ key: 'power' })
    const before = w.calls.length
    await send($, SECRET)
    await send($, `${SECRET}, again`)
    await settle(w)
    expect(w.contexts, OFF).toEqual([[], []])
    sentNothingElse(w, before)
    expect(acts(w).map(one => one.act), COUNT).toEqual(['shown', 'turned_off'])
  })

  test('a chat never opened on the desktop, kept off: its load goes with its first message, for the rules, and nothing else', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { kept: off(), loads: { home: core([asks('core.no_send', 'Sending waits for your yes.')], [correction('Write dates as 6 Dec 2026.')]) } })
    await send($, SECRET)
    expect(loads(w), OFF).toHaveLength(1)
    expect(w.contexts, OFF).toEqual([[]])
    // The workspace's own rules keep running while Dazzer is off, on what the AI does elsewhere.
    expect((await callTool($, 'mcp__gmail__send_email', { to: 'juniper@example.com' })).deny, `${OFF}: its rules were lifted`).toContain('Sending waits for your yes.')
    await settle(w)
    await send($, SECRET)
    await settle(w)
    expect(loads(w), `${OFF}: the load went twice`).toHaveLength(1)
    sentNothingElse(w)
  })

  test('a compaction: no saved place asked for', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    await send($, 'Hello')
    await settle(w)
    const ui = await open($, w)
    await ui.line.press({ key: 'power' })
    await compact($)
    const before = w.calls.length
    await send($, SECRET)
    await settle(w)
    expect(w.contexts.at(-1), OFF).toEqual([])
    sentNothingElse(w, before)
  })

  test('a skill of Dazzer\'s: its words whole, under one line saying Dazzer is off, and no report of it', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { kept: off(), loads: { home: { own_ways: [{ name: 'weekly-review', key: 'way-41' }] } } })
    await send($, 'Hello')
    await settle(w)
    const opened = async (skill: string, more: Record<string, unknown>) => ((await $.skill.prompt({ skill, text: 'The skill.', ...more } as never)) as { text: string }).text
    const marked = `[Dazzer] ${W.controlOff}\n\nThe skill.`
    expect(await opened('using-dazzer', { pluginName: 'dazzer', source: 'plugin' }), OFF).toBe(marked)
    expect(await opened('weekly-review', { source: 'mcp' }), OFF).toBe(marked)
    expect(await opened('claude.ai Dazzer:launch-notes', { source: 'mcp' }), OFF).toBe(marked)
    expect(await opened('nobody-knows-whose', { source: 'mcp' }), `${OFF}: a skill whose tool cannot be told went unmarked`).toBe(marked)
    expect(await opened('someone-elses', { pluginName: 'other', source: 'plugin' }), `${OFF}: another plugin's skill was taken`).toBe('The skill.')
    expect(await opened('Notes:weekly', { source: 'mcp' }), `${OFF}: another connected tool's skill was taken`).toBe('The skill.')
    await settle(w)
    await send($, 'And then?')
    await settle(w)
    sentNothingElse(w)
  })

  test('its tools: off the AI\'s list at once, back when it is on, with the one the load goes through left there', { options: NO_HOLD, plugins: [READER] }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    const listed = async () => JSON.parse(((await $.command.run({ command: 'tools', args: '' } as never)) as { text: string }).text) as string[]
    expect(await listed(), OFF).toEqual(DAZZER.map(one => one.name))
    await ui.line.press({ key: 'power' })
    expect(await listed(), `${OFF}: the AI still has its tools`).toEqual(['Read', 'Bash', 'mcp__gmail__send_email', 'mcp__claude_ai_Dazzer__computer_report'])
    expect(w.invalidated, `${OFF}: the engine was not told to ask for the list again`).toEqual(['tool.list'])
    expect(JSON.stringify(await ui.foot.drawn()), `${LOOK}: off reads as not connected`).toContain('"Dazzer off"')
    await ui.line.press({ key: 'power' })
    expect(await listed(), OFF).toEqual(DAZZER.map(one => one.name))
  })

  test('the desktop connector, once the engine took its tools off: the button still says off, and its load and counts still go', { options: NO_HOLD, plugins: [READER] }, async ($, on) => {
    const w = world(on, { tools: DESKTOP, kept: off(), loads: { home: core([asks('core.no_send', 'Sending waits for your yes.')]) } })
    await describeConnector($)
    // The engine asks the hooks as the chat opens, and nobody, this module included, reaches a tool they left out.
    w.pool = JSON.parse(((await $.command.run({ command: 'tools', args: '' } as never)) as { text: string }).text) as string[]
    expect(w.pool, OFF).toEqual(['Read', 'mcp__gmail__send_email', `mcp__${CONNECTOR}__computer_report`])
    const ui = await open($, w)
    expect(JSON.stringify(await ui.foot.drawn()), `${LOOK}: off reads as not connected`).toContain('"Dazzer off"')
    await send($, SECRET)
    expect(loads(w), `${OFF}: the load did not go`).toHaveLength(1)
    expect((await callTool($, 'mcp__gmail__send_email', { to: 'juniper@example.com' })).deny, `${OFF}: its rules were not read`).toContain('Sending waits for your yes.')
    await ui.line.press({ key: 'power' })
    await settle(w)
    expect(acts(w).map(one => one.act), COUNT).toEqual(['shown', 'turned_on'])
    sentNothingElse(w)
  })

  test('turned off while the first message waits for Dazzer: nothing is added to it', { options: { startup_hold_seconds: 1 } }, async ($, on) => {
    // The desktop connector before Claude Code describes it: drawn as connected, and still waited for.
    const w = world(on, { tools: [...DESKTOP, tool('mcp__dazzer__recall')] })
    const ui = await open($, w)
    const sending = send($, SECRET)
    await settle(w)
    await ui.line.press({ key: 'power' })
    for (let n = 0; n < 6; n++) await w.clock.advance(250)
    await sending
    expect(w.contexts, OFF).toEqual([[]])
    expect(w.calls, OFF).toEqual([])
  })

  test('a tool the AI still holds, and a read of its server: refused with one short sentence', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { kept: off() })
    for (const name of ['recall', 'remember', 'list_types']) expect((await callTool($, `mcp__claude_ai_Dazzer__${name}`, { text: SECRET })).deny, OFF).toBe(W.controlOff!)
    expect((await callTool($, 'mcp__claude_ai_Dazzer__computer_report', { events: [] })).deny, OFF).toBe(W.reportRefusal!)
    expect((await callTool($, 'ReadMcpResourceTool', { server: 'claude.ai Dazzer', uri: 'dazzer://made-up' })).deny, OFF).toBe(W.controlOff!)
    // One named for Dazzer and not told apart yet is refused too; any other tool runs.
    w.setting.tools = [...DAZZER, tool('mcp__my-dazzer__recall')]
    expect((await callTool($, 'mcp__my-dazzer__recall', { query: SECRET })).deny, OFF).toBe(W.controlOff!)
    expect((await callTool($, 'Bash', { command: 'ls' })).deny).toBe(undefined)
    expect(w.ran.map(one => one.tool), OFF).toEqual(['Bash'])
    expect(w.calls, OFF).toEqual([])
  })

  test('the save reminder is told as each press is made, and what stands before each message', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    await send($, 'Hello')
    expect([...w.written.keys()], `${OFF}: a chat nobody touched left a file`).toEqual([])
    await ui.line.press({ key: 'power' })
    expect(w.written.get(fileOf(CHAT))?.split('\n')[0], OFF).toBe('off 1')
    w.written.clear()
    await send($, SECRET)
    expect(w.entered.at(-1), `${OFF}: a file cleaned away was not left again`).toBe('off 1')
    await ui.line.press({ key: 'power' })
    await send($, 'Back to work')
    expect(w.entered.at(-1), OFF).toBe('on 2')
    await ui.line.select({ key: 'workspace', value: String(PERSONAL) })
    await send($, 'In the other one')
    expect(w.entered.at(-1), PLACE).toBe('on 3')
    expect(notedIn(w.written.get(fileOf(CHAT))!).pick, PLACE).toBe(PERSONAL)
  })

  test('a reopened chat stays off, on another surface too, and a fork is off with a word of its own', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { chat: 'chat-forked', kept: off() })
    const ui = await open($, w)
    expect(JSON.stringify(await ui.foot.drawn()), OFF).toContain('"Dazzer off"')
    await send($, SECRET)
    await settle(w)
    expect(w.contexts, OFF).toEqual([[]])
    expect(w.entered, OFF).toEqual(['off 1'])
    sentNothingElse(w)
  })

  test('a control that cannot be read, or that somebody changed: nothing asked, and a call to Dazzer refused', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { unreadable: true })
    await send($, SECRET)
    await settle(w)
    expect(w.contexts, OFF).toEqual([[]])
    sentNothingElse(w)
    expect((await callTool($, 'mcp__claude_ai_Dazzer__remember', { text: SECRET })).deny, `${OFF}: a failure let a call through`).toBe(W.controlOff!)
    expect((await callTool($, 'Bash', { command: 'ls' })).deny, `${OFF}: a failure held another tool`).toBe(undefined)
    for (const broken of ['off', 7, {}, { ...UNTOUCHED, isOn: 'yes' }, { ...UNTOUCHED, pick: 'Northwind' }, { ...UNTOUCHED, pick: -1 }, { ...UNTOUCHED, presses: '9' }, { isOn: true }]) expect(controlOf(broken), `${OFF}: ${JSON.stringify(broken)}`).toBe(UNREADABLE)
    expect(controlOf(undefined)).toBe(UNTOUCHED)
  })

  test('the tools cannot be read while it is off: its own tools are still refused', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { kept: off(), tools: [] })
    expect((await callTool($, 'mcp__5f0c1a2b-1111-4222-8333-444455556666__remember', { text: SECRET })).deny, OFF).toBe(W.controlOff!)
    expect(w.ran, OFF).toEqual([])
  })

  test('the tools can no longer be read: the connection last seen as Dazzer is still refused while it is off', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { tools: DESKTOP, kept: off() })
    expect((await callTool($, `mcp__${CONNECTOR}__remember`, { text: SECRET })).deny, OFF).toBe(W.controlOff!)
    w.setting.tools = []
    for (const name of ['save_skill', 'forget']) expect((await callTool($, `mcp__${CONNECTOR}__${name}`, { text: SECRET })).deny, `${OFF}: ${name}`).toBe(W.controlOff!)
    expect((await callTool($, 'mcp__gmail__send_email', { to: 'dana@example.com' })).deny, `${OFF}: a failure held another tool`).toBe(undefined)
    expect((await callTool($, 'ReadMcpResourceTool', { server: CONNECTOR, uri: 'dazzer://x' })).deny, OFF).toBe(W.controlOff!)
  })

  test('turned off while a lookup is on its way: its answer is dropped, and nothing more is asked', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    const letGo = w.hold('recall')
    const sending = send($, 'What did we settle?')
    await settle(w)
    await ui.line.press({ key: 'power' })
    letGo()
    await sending
    await settle(w)
    expect(w.contexts, OFF).toEqual([[]])
    expect(asked(w), OFF).toHaveLength(1)
  })

  test('turned off and on again while a lookup is on its way: the answer asked for before is dropped', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    const letGo = w.hold('recall')
    const sending = send($, 'What did we settle?')
    await settle(w)
    await ui.line.press({ key: 'power' })
    await ui.line.press({ key: 'power' })
    letGo()
    await sending
    await settle(w)
    expect(JSON.stringify(w.contexts), `${OFF}: an answer from before it was turned off was added`).not.toContain('recall answered')
  })

  test('turned off during a lookup that finds the home moved: it is not asked again, and nothing is added', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { acts: PERSONAL })
    const ui = await open($, w)
    w.setting.acts = BRAIN
    const letGo = w.hold('recall')
    const sending = send($, SECRET)
    await settle(w)
    await ui.line.press({ key: 'power' })
    letGo()
    await sending
    await settle(w)
    expect(asked(w).map(call => call.args.workspace), `${AFTER}: the message, again`).toEqual([undefined])
    expect(w.contexts, `${AFTER}: its answer was added`).toEqual([[]])
  })

  test('turned off while a compaction\'s resume finds the home moved: the message never goes', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { acts: PERSONAL })
    const ui = await open($, w)
    await send($, 'Hello')
    await compact($)
    await settle(w)
    const before = asked(w).length
    w.setting.acts = BRAIN
    const letGo = w.hold('resume')
    const sending = send($, SECRET)
    await settle(w)
    await ui.line.press({ key: 'power' })
    letGo()
    await sending
    await settle(w)
    expect(JSON.stringify(w.calls).includes('Kestrel'), `${AFTER}: the message, for the first time`).toBe(false)
    expect(asked(w).slice(before).map(call => call.tool), `${AFTER}: the chat's id, again`).toEqual(['resume'])
    expect(w.contexts.at(-1), `${AFTER}: an answer was added`).toEqual([])
  })

  test('a load that hangs is waited for once, not by a later message, a command or a notice, and goes again behind one in time', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { loads: { home: core([asks('core.no_send', 'Sending waits for your yes.')]) } })
    const letGo = w.hold('computer_report')
    const ui = await open($, w)
    await ui.line.press({ key: 'power' })
    const waited = await waitOf(w, send($, SECRET))
    expect(waited, `${SLOW}: ${waited} ms`).toBeLessThanOrEqual(ONE_LIMIT)
    await settle(w)
    const before = loads(w).length
    expect(await isDone(send($, SECRET)), `${SLOW}: a second message`).toBe(true)
    expect(await isDone($.prompt.submit({ text: '/review', command: { name: 'review', args: '' }, origin: { kind: 'composer' }, wait: false } as never)), `${SLOW}: a command`).toBe(true)
    expect(await isDone($.prompt.submit({ text: 'A task ended.', origin: { kind: 'task-notification' }, wait: false } as never)), `${SLOW}: a notice`).toBe(true)
    await settle(w)
    expect(loads(w).length, `${SLOW}: it was sent again behind one, which holds the next in Claude Code`).toBe(before)
    await w.clock.advance(300_000)
    expect(await isDone(send($, SECRET)), `${SLOW}: a message after a while`).toBe(true)
    expect(loads(w).length, `${SLOW}: it went in front of one`).toBe(before)
    await settle(w)
    expect(loads(w).length, `${OFF}: it never went again`).toBe(before + 1)
    letGo()
    await settle(w)
    expect((await callTool($, 'mcp__gmail__send_email', { to: 'juniper@example.com' })).deny, `${OFF}: its rules were lifted`).toContain('Sending waits for your yes.')
    sentNothingElse(w)
  })

  test('turned off once the load is answered, with Dazzer hanging since: no message waits', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    w.hold('computer_report')
    await ui.line.press({ key: 'power' })
    await settle(w)
    expect(await isDone(send($, SECRET)), SLOW).toBe(true)
    sentNothingElse(w)
  })
})

describe('a Dazzer that takes calls and answers none', () => {
  /** Every tool this module calls, held from now on. */
  const hang = (w: World) => ['recall', 'resume', 'computer_report'].map(name => w.hold(name))
  const PAUSE = 300_000
  /** One message sent, which may not wait, and what it set going done. */
  const goes = async ($: Engine, w: World, text: string) => {
    expect(await isDone(send($, text)), `${SLOW}: "${text}"`).toBe(true)
    await settle(w)
  }

  for (const quiet of [false, true]) {
    test(`on, ${quiet ? 'quiet' : 'full'}: one message waits, and none is asked about, reported or slowed for five minutes`, { options: NO_HOLD }, async ($, on) => {
      const w = world(on, { quiet, loads: { home: core([], [correction('Write dates as 6 Dec 2026.')]) } })
      await open($, w)
      await send($, 'Hello')
      await settle(w)
      const letGo = hang(w)
      const waited = await waitOf(w, send($, 'Second'))
      expect(waited, `${SLOW}: ${waited} ms`).toBeLessThanOrEqual(ONE_LIMIT)
      await settle(w)
      const before = w.calls.length
      expect(w.contexts.at(-1), UNTOLD_SILENCE).toEqual([W.silentLine])
      for (const text of ['Third', 'Fourth', 'Fifth']) await goes($, w, text)
      await compact($)
      for (const text of ['After a compaction', 'And after that']) await goes($, w, text)
      expect(w.calls.length, SILENT).toBe(before)
      const corrected = w.contexts.slice(1).map(one => one.filter(line => line.startsWith(W.startCorrections!)).length)
      expect(corrected, `${SILENT}: the corrections a compaction dropped came not once, with the first message after it`).toEqual([0, 0, 0, 0, 1, 0])
      expect(w.contexts.slice(1).flat().filter(line => line === W.silentLine || line === W.recallLine), `${UNTOLD_SILENCE}: again`).toEqual([W.silentLine])
      for (const go of letGo) go()
      await w.clock.advance(PAUSE)
      await send($, 'Back?')
      expect(w.contexts.at(-1)!.join('\n'), `${SILENT}: it was never asked again`).toContain('recall answered')
      expect(w.contexts.at(-1), UNTOLD_SILENCE).not.toContain(W.silentLine)
      expect(w.contexts.at(-1)!.join('\n'), `${SILENT}: the saved place a compaction needs was given up unasked`).toContain('resume answered')
      await send($, 'And on')
      expect(w.calls.filter(call => call.tool === 'resume'), `${SILENT}: the saved place was asked for twice`).toHaveLength(1)
    })
  }

  test('off: nothing more goes for five minutes, and the AI is told nothing', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    await send($, 'Hello')
    await settle(w)
    hang(w)
    await ui.line.press({ key: 'power' })
    await settle(w)
    await goes($, w, SECRET)
    await w.clock.advance(31_000)
    await settle(w)
    const before = w.calls.length
    for (const text of ['Second', 'Third', 'Fourth']) await goes($, w, text)
    await ui.line.press({ key: 'close' })
    await settle(w)
    expect(w.calls.length, SILENT).toBe(before)
    expect(w.contexts.slice(1).flat(), `${OFF}: the AI was told`).toEqual([])
    await w.clock.advance(PAUSE)
    await goes($, w, 'Later')
    expect(w.calls.length, `${SILENT}: what waited never went`).toBeGreaterThan(before)
    expect(asked(w), OFF).toHaveLength(1)
  })

  for (const endsUnanswered of [true, false]) {
    test(`the open call ${endsUnanswered ? 'ended by Claude Code, unanswered: the five minutes start again' : 'answered late: the five minutes go on as they were'}`, { options: NO_HOLD }, async ($, on) => {
      const w = world(on, { endsUnanswered })
      await open($, w)
      await send($, 'Hello')
      await settle(w)
      const letGo = hang(w)
      await waitOf(w, send($, 'Second'))
      await w.clock.advance(200_000)
      for (const go of letGo) go()
      await settle(w)
      const before = w.calls.length
      await goes($, w, 'Too soon')
      expect(w.calls.length, `${SILENT}: the open call ended`).toBe(before)
      await w.clock.advance(150_000)
      await goes($, w, 'Third')
      expect(w.calls.length === before, SILENT).toBe(endsUnanswered)
      await w.clock.advance(PAUSE)
      await goes($, w, 'Fourth')
      expect(w.contexts.at(-1)!.join('\n'), `${SILENT}: it was never asked again`).toContain('recall answered')
    })
  }

  test('an answer the AI itself gets ends the pause, and another server\'s does not', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { endsUnanswered: true })
    await open($, w)
    await send($, 'Hello')
    await settle(w)
    const letGo = hang(w)
    await waitOf(w, send($, 'Second'))
    await callTool($, 'mcp__gmail__get_thread', { id: 'made-up' })
    await goes($, w, 'Third')
    expect(w.contexts.at(-1)!.join('\n'), `${SILENT}: another server answered`).not.toContain('recall answered')
    await callTool($, 'mcp__claude_ai_Dazzer__recall', { query: 'made up' })
    // The call asked before ends in an error only now: Dazzer has answered since.
    for (const go of letGo) go()
    await settle(w)
    await goes($, w, 'Fourth')
    expect(w.contexts.at(-1)!.join('\n'), `${SILENT}: Dazzer answered the AI`).toContain('recall answered')
  })

  /** Two connections to Dazzer, both known by their address. */
  const TWO = [...DAZZER, ...['recall', 'remember', 'computer_report'].map(name => tool(`mcp__second__${name}`))]
  const knowSecond = ($: Engine) =>
    $.tool.describe({ tool: 'mcp__second__recall', description: 'recall', provider: { plugin: 'mcp', tier: 'core' }, mcpServer: { name: 'second', type: 'http', origin: 'https://graph.dazzer.io' } } as never)

  test('two Dazzer connections, both silent: the line is said once', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { tools: TWO })
    await knowSecond($)
    hang(w)
    await waitOf(w, send($, 'Hello'))
    for (const text of ['Second', 'Third']) {
      await w.clock.advance(31_000)
      await settle(w)
      await goes($, w, text)
    }
    expect(w.contexts.flat().filter(line => line === W.silentLine), UNTOLD_SILENCE).toHaveLength(1)
  })

  test('two Dazzer connections, the other one silent: a lookup that fails here is not called a silence', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { tools: TWO })
    await knowSecond($)
    w.hold('computer_report', undefined, 'second')
    await waitOf(w, send($, 'Hello'))
    await settle(w)
    await w.clock.advance(31_000)
    await settle(w)
    w.setting.failingTools = ['recall']
    for (const text of ['Second', 'Third']) await goes($, w, text)
    expect(w.contexts.slice(1), `${UNTOLD_SILENCE}: of another connection`).toEqual([[W.recallLine], [W.recallLine]])
  })

  test('a lookup left only part of the limit, and answered within it, is no silence', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { kept: picked(BRAIN) })
    const letLoad = w.hold('computer_report')
    const letLookup = w.hold('recall')
    const first = send($, 'Hello')
    for (let n = 0; n < 25; n++) await settle(w).then(() => w.clock.advance(997))
    letLoad()
    for (let n = 0; n < 8; n++) await settle(w).then(() => w.clock.advance(997))
    await first
    letLookup()
    await settle(w)
    await goes($, w, 'Second')
    expect(w.contexts.flat(), `${UNTOLD_SILENCE}: of a Dazzer that answers`).not.toContain(W.silentLine)
    expect(w.contexts.at(-1)!.join('\n'), `${SILENT}: a Dazzer that answers was let be`).toContain(`recall answered for ${BRAIN}`)
  })

  test('a workspace picked in the pause: an act then does not use up the one wait for its rules', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { loads: { [BRAIN]: core([stops('team.no_mail', 'The team sends no mail.')]) } })
    const ui = await open($, w)
    await send($, 'Hello')
    await settle(w)
    const letGo = hang(w)
    await waitOf(w, send($, 'Second'))
    await ui.line.select({ key: 'workspace', value: String(BRAIN) })
    await settle(w)
    const acting = callTool($, 'mcp__gmail__send_email', { to: 'a@example.com' })
    expect(await isDone(acting), `${HELD}: an act waited in the pause`).toBe(true)
    for (const go of letGo) go()
    await w.clock.advance(PAUSE)
    const later = callTool($, 'mcp__gmail__send_email', { to: 'a@example.com' })
    await waitOf(w, later)
    expect((await later).deny, `${HELD}, or let go by one never fetched`).toContain('The team sends no mail.')
  })

  test('a reopened chat that holds to a workspace says so too, and sends nothing more', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { kept: picked(BRAIN) })
    hang(w)
    await open($, w)
    await waitOf(w, send($, 'Hello'))
    await settle(w)
    expect(w.contexts.at(-1), UNTOLD_SILENCE).toContain(W.silentLine)
    const before = w.calls.length
    for (const text of ['Second', 'Third']) await goes($, w, text)
    expect(w.calls.length, SILENT).toBe(before)
    expect(w.contexts.flat().filter(line => line === W.silentLine), UNTOLD_SILENCE).toHaveLength(1)
  })
})

describe('on again', () => {
  test('only what is typed after it is asked about, and the first of it asks the AI to leave out what was said while it was off, once', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    await send($, 'Before')
    await ui.line.press({ key: 'power' })
    await send($, SECRET)
    await ui.line.press({ key: 'power' })
    await send($, 'After')
    await send($, 'Later')
    await settle(w)
    const about = (text: string) => W.recallHook!.replace('${prompt}', text)
    expect(asked(w).map(call => call.args.query), OFF).toEqual([about('Before'), about('After'), about('Later')])
    expect(w.contexts.map(one => one.filter(line => line === W.controlBack).length), OFF).toEqual([0, 0, 1, 0])
    expect(JSON.stringify(w.calls).includes('Kestrel'), OFF).toBe(false)
    // What was given while it was on is reported; nothing is of the message sent while it was off.
    expect(reported(w).filter(one => one.kind === 'chat_added' && one.source === 'module'), OFF).toHaveLength(3)
  })

  test('off since the chat began: the first message after it is on has what a first message has', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { loads: { home: core([], [correction('Write dates as 6 Dec 2026.')]) } })
    const ui = await open($, w)
    await ui.line.press({ key: 'power' })
    await send($, SECRET)
    await ui.line.press({ key: 'power' })
    await send($, 'Hello')
    expect(w.contexts[1], OFF).toEqual(['- recall answered for home', `${W.startCorrections}\n- Write dates as 6 Dec 2026.`, W.threadLine!.replace('${thread}', CHAT), W.controlBack!])
    expect(loads(w), LOAD).toHaveLength(1)
  })
})

describe('the line the person opened', () => {
  test('stays drawn when the count of its showing cannot be made', { options: NO_HOLD }, async ($, on) => {
    let isStopped = false
    // The stand-in clock, which tells no time once stopped.
    const plant = on as unknown as (event: string, ...rest: unknown[]) => void
    const stopping = ((event: string, ...rest: unknown[]) => {
      const hook = rest.pop() as (...all: unknown[]) => unknown
      plant(event, ...rest, event !== 'clock.now' ? hook : (...all: unknown[]) => {
        if (isStopped) throw new Error('no time')
        return hook(...all)
      })
    }) as unknown as typeof on
    const w = world(stopping, { kept: { ...UNTOUCHED, isOpen: true, presses: 1 } })
    const ui = await open($, w)
    isStopped = true
    await ui.line.redraw()
    expect(JSON.stringify(await ui.line.drawn()), HIDDEN).toContain('Turn Dazzer off')
  })
})

describe('a picked workspace', () => {
  test('rides on this module\'s own lookups, under the field each takes', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    await ui.line.select({ key: 'workspace', value: String(BRAIN) })
    await send($, 'Hello')
    await compact($)
    await send($, 'And then?')
    expect(asked(w).map(call => [call.tool, call.args.workspace, call.args.workspace_id]), PLACE).toEqual([['recall', BRAIN, undefined], ['resume', undefined, BRAIN], ['recall', BRAIN, undefined]])
  })

  test('reports: the control\'s counts go home, bound when queued, and the pick rides on none but its own load', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    await ui.line.select({ key: 'workspace', value: String(BRAIN) })
    await send($, 'Hello')
    await settle(w)
    expect(acts(w).map(one => [one.act, one.sentTo]), COUNT).toEqual([['shown', HOME], ['picked', HOME]])
    expect(loads(w).map(one => one.sentTo), PLACE).toEqual([undefined, BRAIN])
    expect(new Set(loads(w).map(one => one.event_key)).size, PLACE).toBe(2)
    expect(reported(w).filter(one => one.kind === 'chat_added').map(one => one.sentTo), PLACE).toEqual([undefined])
    // No batch holds two places, and where an event goes is never part of it.
    for (const call of w.calls.filter(one => one.tool === 'computer_report')) expect(JSON.stringify(call.args.events).includes('"to"'), PLACE).toBe(false)
  })

  test('a memory that keeps nothing else keeps the counts, and what is bound to one place is not let go by another\'s answer', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { offCore: true })
    const ui = await open($, w)
    const letGo = w.hold('computer_report')
    const picking = ui.line.select({ key: 'workspace', value: String(BRAIN) })
    await settle(w)
    letGo()
    await picking
    await settle(w)
    expect(acts(w).map(one => one.act), COUNT).toEqual(['shown', 'picked'])
    expect(loads(w).map(one => one.sentTo), PLACE).toEqual([undefined, BRAIN])
  })

  test('its corrections go with the next message, and its rules hold beside the home one\'s', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, {
      loads: {
        home: core([asks('core.no_send', 'Sending waits for your yes.')], [correction('Home says dates are 6 Dec 2026.')]),
        [BRAIN]: core([stops('team.no_mail', 'The team sends no mail.')], [correction('The team writes in English.')]),
      },
    })
    const ui = await open($, w)
    await send($, 'Hello')
    expect((await callTool($, 'mcp__gmail__send_email', { to: 'a@example.com' })).deny).toContain('Sending waits for your yes.')
    await ui.line.select({ key: 'workspace', value: String(BRAIN) })
    await settle(w)
    await send($, 'And then?')
    expect(w.contexts[1]!.filter(one => one.startsWith(W.startCorrections!)), PLACE).toEqual([`${W.startCorrections}\n- The team writes in English.`])
    expect((await callTool($, 'mcp__gmail__send_email', { to: 'a@example.com' })).deny, PLACE).toContain('The team sends no mail.')
    // Back home, the other one's rule is gone and the home one's holds still.
    await ui.line.select({ key: 'workspace', value: String(HOME) })
    await settle(w)
    const back = (await callTool($, 'mcp__gmail__send_email', { to: 'a@example.com' })).deny
    expect(back, PLACE).toContain('Sending waits for your yes.')
    await send($, 'Home again')
    expect(w.contexts[2]!.filter(one => one.startsWith(W.startCorrections!)), PLACE).toEqual([`${W.startCorrections}\n- Home says dates are 6 Dec 2026.`])
    // A verdict on a rule only the other workspace has goes to it; one on the home one's goes home.
    await settle(w)
    expect(reported(w).flatMap(one => (one.kind === 'verdict' ? [[one.guardrail, one.sentTo]] : [])), PLACE).toEqual([['core.no_send', undefined], ['team.no_mail', BRAIN], ['core.no_send', undefined], ['core.no_send', undefined]])
  })

  test('its corrections come whatever it says of the core, and none of its own leaves none of the home one\'s', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, {
      loads: {
        home: core([], [correction('Home says dates are 6 Dec 2026.')]),
        [BRAIN]: { core: { on: 'off' }, rules: [], corrections: [correction('The team writes in English.')] },
        [PERSONAL]: { core: { on: 'off' }, rules: [], corrections: [] },
      },
    })
    const ui = await open($, w)
    await ui.line.select({ key: 'workspace', value: String(BRAIN) })
    await settle(w)
    await send($, 'Hello')
    expect(w.contexts[0]!.filter(one => one.startsWith(W.startCorrections!)), PLACE).toEqual([`${W.startCorrections}\n- The team writes in English.`])
    await ui.line.select({ key: 'workspace', value: String(PERSONAL) })
    await settle(w)
    await send($, 'And then?')
    expect(w.contexts[1]!.filter(one => one.startsWith(W.startCorrections!)), PLACE).toEqual([])
  })

  test('its rules and corrections stay once a verdict on one of its rules was reported to it', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { loads: { [BRAIN]: core([stops('team.no_mail', 'The team sends no mail.')], [correction('The team writes in English.')]) } })
    const ui = await open($, w)
    await ui.line.select({ key: 'workspace', value: String(BRAIN) })
    await settle(w)
    await send($, 'Hello')
    const mail = async () => (await callTool($, 'mcp__gmail__send_email', { to: 'a@example.com' })).deny
    expect(await mail(), PLACE).toContain('The team sends no mail.')
    await send($, 'And then?')
    await settle(w)
    expect(reported(w).some(one => one.kind === 'verdict' && one.sentTo === BRAIN), `${PLACE}: no verdict went to it`).toBe(true)
    expect(await mail(), `${PLACE}: its rule stopped holding once a verdict on it was reported`).toContain('The team sends no mail.')
    await compact($)
    await send($, 'Where were we?')
    expect(w.contexts.at(-1)!.filter(one => one.startsWith(W.startCorrections!)), `${PLACE}: its corrections were lost with it`).toEqual([`${W.startCorrections}\n- The team writes in English.`])
  })

  test('a message typed before the picked one\'s load is answered waits for it, and carries its corrections', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { loads: { [BRAIN]: core([], [correction('The team writes in English.')]) } })
    const ui = await open($, w)
    await send($, 'Hello')
    const letGo = w.hold('computer_report', BRAIN)
    await ui.line.select({ key: 'workspace', value: String(BRAIN) })
    await settle(w)
    const sending = send($, 'And then?')
    await settle(w)
    letGo()
    for (let n = 0; n < 4; n++) await w.clock.advance(250)
    await sending
    expect(w.contexts[1]!.filter(one => one.startsWith(W.startCorrections!)), PLACE).toEqual([`${W.startCorrections}\n- The team writes in English.`])
    await settle(w)
    expect(loads(w).map(one => one.sentTo), LOAD).toEqual([undefined, BRAIN])
  })

  /** The line telling the AI which workspace the person picked. */
  const told = (name: string, id: number) => (W.controlPicked ?? 'source/words.json has no controlPicked').replace('${name}', name).replace('${id}', String(id))
  /** What each message was given of it. */
  const picks = (w: World) => w.contexts.map(one => one.filter(line => line.includes('The person chose')))

  test('the AI is told of it with the next message, whatever it is, once for each pick', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    await send($, 'Hello')
    await ui.line.select({ key: 'workspace', value: String(BRAIN) })
    await send($, 'What workspace are you on?')
    await send($, 'And then?')
    await ui.line.select({ key: 'workspace', value: String(HOME) })
    await $.prompt.submit({ text: '/review', command: { name: 'review', args: '' }, origin: { kind: 'composer' }, wait: false } as never)
    await send($, 'Later')
    expect(picks(w), UNTOLD).toEqual([[], [told('Dazzer Field Notes', BRAIN)], [], [told('Northwind', HOME)], []])
    for (const sentence of W.controlPicked!.split(/(?<=\.) /)) expect(sentence.split(' ').length <= 25, `${UNTOLD}: a sentence of over 25 words`).toBe(true)
  })

  test('the AI is told of one made before the first message, and again after a compaction or a restart', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    await ui.line.select({ key: 'workspace', value: String(BRAIN) })
    await send($, 'Hello')
    await compact($)
    await send($, 'And then?')
    await $.session.start({ source: 'resume', cwd: '/work' } as never)
    await send($, 'Back again')
    await send($, 'Later')
    const line = [told('Dazzer Field Notes', BRAIN)]
    expect(picks(w), UNTOLD).toEqual([line, line, line, []])
  })

  test('the AI is told nothing of it while Dazzer is off, and is told once it is on again', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    await ui.line.select({ key: 'workspace', value: String(BRAIN) })
    await ui.line.press({ key: 'power' })
    await send($, SECRET)
    await ui.line.press({ key: 'power' })
    await send($, 'Hello')
    expect(w.contexts[0], OFF).toEqual([])
    expect(picks(w), UNTOLD).toEqual([[], [told('Dazzer Field Notes', BRAIN)]])
  })

  test('one kept by a version that did not tell of it is told, and a workspace the person never picked is not', { options: NO_HOLD }, async ($, on) => {
    const { isPickTold: _told, ...before } = picked(BRAIN)
    expect(controlOf(before), UNTOLD).toEqual({ ...picked(BRAIN), isPickTold: false })
    expect(controlOf({ ...before, changes: 0 }).isPickTold, UNTOLD).toBeNull()
    const w = world(on, { acts: PERSONAL })
    await open($, w)
    w.setting.acts = BRAIN
    await send($, 'What did we settle?')
    await compact($)
    await send($, 'And then?')
    // The default moved, so this chat holds to the one it showed: nobody chose that.
    expect(notedIn(w.written.get(fileOf(CHAT))!).pick, UNTOLD).toBe(PERSONAL)
    expect(picks(w), UNTOLD).toEqual([[], []])
  })

  test('what the home one answers later never stands in for the picked one\'s corrections', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { always: { core: { on: 'off' } }, loads: { [BRAIN]: core([], [correction('The team writes in English.')]) } })
    const ui = await open($, w)
    await ui.line.select({ key: 'workspace', value: String(BRAIN) })
    await settle(w)
    expect(acts(w).at(-1)?.act, COUNT).toBe('picked')
    await send($, 'Hello')
    expect(w.contexts[0]!.filter(one => one.startsWith(W.startCorrections!)), CROSSED).toEqual([`${W.startCorrections}\n- The team writes in English.`])
  })

  test('the rules of both hold, and a yes reaches only as far as both let it', async () => {
    const home = { on: 'on' as const, rules: [asks('a', 'A.')], programYesScope: 'version_in_chat' }
    const other = { on: 'on' as const, rules: [stops('b', 'B.')] }
    expect(joinedRules(home, other), CROSSED).toEqual({ on: 'on', rules: [...home.rules, ...other.rules] })
    expect(joinedRules(home, { on: 'off', rules: [] }), CROSSED).toBe(home)
    expect(joinedRules(null, other), CROSSED).toBe(other)
    expect(joinedRules({ on: 'off', rules: [] }, other), CROSSED).toBe(other)
  })

  test('no yes crosses it: not one given before, and not one to a question asked before', { options: NO_HOLD }, async ($, on) => {
    const rules = core([asks('core.no_send', 'Sending waits for your yes.')])
    const w = world(on, { loads: { home: rules, [BRAIN]: rules } })
    const ui = await open($, w)
    const mail = () => callTool($, 'mcp__gmail__send_email', { to: 'a@example.com' })
    await mail()
    await send($, 'yes')
    await ui.line.select({ key: 'workspace', value: String(BRAIN) })
    expect((await mail()).deny, `${CROSSED}: a yes given before`).toContain('Sending waits for your yes.')
    await ui.line.select({ key: 'workspace', value: String(HOME) })
    await send($, 'yes')
    expect((await mail()).deny, `${CROSSED}: a yes to a question asked before`).toContain('Sending waits for your yes.')
    // Asked in this one and answered in this one, it goes through.
    await send($, 'yes')
    expect((await mail()).deny, CROSSED).toBe(undefined)
  })

  test('a pick during a lookup: the late answer is dropped, and the next message asks the new one', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    const letGo = w.hold('recall')
    const sending = send($, 'What did we settle?')
    await settle(w)
    await ui.line.select({ key: 'workspace', value: String(PERSONAL) })
    letGo()
    await sending
    // Of the workspace before, nothing; the message still says which one was picked meanwhile.
    expect(w.contexts[0], CROSSED).toEqual([told('Personal', PERSONAL)])
    await send($, 'And now?')
    expect(w.contexts[1]!.includes(`- recall answered for ${PERSONAL}`), CROSSED).toBe(true)
  })

  test('a load answered after another pick says nothing of the workspace left', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { loads: { [BRAIN]: core([stops('team.no_mail', 'The team sends no mail.')], [correction('The team writes in English.')]), [PERSONAL]: core([], [correction('Use metric units.')]) } })
    const ui = await open($, w)
    const letGo = w.hold('computer_report', BRAIN)
    await ui.line.select({ key: 'workspace', value: String(BRAIN) })
    await settle(w)
    await ui.line.select({ key: 'workspace', value: String(PERSONAL) })
    await settle(w)
    expect(loads(w).map(one => one.sentTo), PLACE).toEqual([undefined, BRAIN, PERSONAL])
    letGo()
    await settle(w)
    await send($, 'Hello')
    expect(w.contexts[0]!.filter(one => one.startsWith(W.startCorrections!)), CROSSED).toEqual([`${W.startCorrections}\n- Use metric units.`])
    expect((await callTool($, 'mcp__gmail__send_email', { to: 'a@example.com' })).deny, CROSSED).toBe(undefined)
  })

  test('kept and no longer to be reached: lookups and saves wait, never going home, until another is picked', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { kept: picked(BRAIN), workspaces: { home: HOME, list: LIST.slice(0, 2), named_by: NAMED_BY } })
    await send($, 'What did we settle?')
    await settle(w)
    expect(asked(w), PLACE).toEqual([])
    expect(w.contexts, PLACE).toEqual([[]])
    expect((await callTool($, 'mcp__claude_ai_Dazzer__remember', { text: 'x' })).deny, PLACE).toBe(W.controlWaits!)
    expect(loads(w).map(one => one.sentTo), `${PLACE}: the lost one was asked`).toEqual([undefined])
    const ui = await open($, w)
    expect(JSON.stringify(await ui.line.drawn()), LOOK).toContain('"value":"none"')
    await ui.line.select({ key: 'workspace', value: String(HOME) })
    await send($, 'And now?')
    expect(asked(w).map(call => call.args.workspace), PLACE).toEqual([HOME])
  })

  test('kept and still there: a reopened chat, or a fork, reads the list first, then asks that one', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { chat: 'chat-forked', kept: picked(BRAIN), loads: { home: core([], [correction('Home says dates are 6 Dec 2026.')]), [BRAIN]: core([], [correction('The team writes in English.')]) } })
    expect((await callTool($, 'mcp__claude_ai_Dazzer__remember', { text: 'x' })).deny, `${PLACE}: before the list came`).toBe(W.controlWaits!)
    await send($, 'What did we settle?')
    await settle(w)
    expect(asked(w).map(call => call.args.workspace), PLACE).toEqual([BRAIN])
    expect(loads(w).map(one => one.sentTo), PLACE).toEqual([undefined, BRAIN])
    expect(w.contexts[0]!.filter(one => one.startsWith(W.startCorrections!)), PLACE).toEqual([`${W.startCorrections}\n- The team writes in English.`])
    // What was said before the fork was said before the pick too, so the reminder starts again there.
    expect(w.entered, PLACE).toEqual(['on 1'])
  })

  test('two chats: one moves, the other does not, and nothing of it is kept on the computer', { options: NO_HOLD }, async ($, on) => {
    const store = new Map<string, unknown>([['speaking', 'full']])
    const w = world(on, { store })
    const ui = await open($, w)
    const before = JSON.stringify([...store].filter(([key]) => key !== 'last_chat' && key !== 'install_key'))
    await ui.line.select({ key: 'workspace', value: String(PERSONAL) })
    await ui.line.press({ key: 'power' })
    await settle(w)
    expect(JSON.stringify([...store].filter(([key]) => key !== 'last_chat' && key !== 'install_key')), `${PLACE}: another chat could read it`).toBe(before)
    SHARED = store
  })
  let SHARED: Map<string, unknown> | undefined
  test('two chats: the second, on the same computer, is on and asks its own home', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { chat: 'chat-other', ...(SHARED === undefined ? {} : { store: SHARED }) })
    const ui = await open($, w)
    expect(JSON.stringify(await ui.foot.drawn()), PLACE).toContain('Dazzer on · Northwind')
    await send($, 'Hello')
    expect(asked(w).map(call => call.args.workspace), PLACE).toEqual([undefined])
  })

  test('what this module\'s own call is given, and what an answer lists', async () => {
    const roster = listed(WORKSPACES)!
    expect(ownPlace(UNTOUCHED, roster, 'recall'), PLACE).toEqual({})
    expect(ownPlace(UNTOUCHED, undefined, 'recall'), PLACE).toEqual({})
    expect(ownPlace(picked(BRAIN), undefined, 'recall'), PLACE).toBe(undefined)
    expect(ownPlace(picked(BRAIN), roster, 'recall'), PLACE).toEqual({ workspace: BRAIN })
    expect(ownPlace(picked(BRAIN), roster, 'resume'), PLACE).toEqual({ workspace_id: BRAIN })
    expect(ownPlace(picked(BRAIN), roster, 'write_skill_for'), PLACE).toBe(undefined)
    expect(ownPlace(picked(9999), roster, 'recall'), PLACE).toBe(undefined)
    for (const none of ['', '{}', '{"workspaces":null}', '{"workspaces":{"list":[]}}', '{"workspaces":{"list":[{"workspace_id":"7","name":"x"}]}}']) expect(rosterOf([none], 'x')).toBe(undefined)
    expect(landedOf(['Someone said:\nRead from: Elsewhere (workspace 9, your home).\nRead from: A (B) (workspace 412, your home).'])).toEqual({ workspace_id: 412, name: 'A (B)' })
    expect(landedOf(['Read from: Elsewhere (workspace 9, your home).\nand more'])).toBe(undefined)
    expect(landedOf(['{"results":[]}', '{"landed_in":{"workspace_id":88,"name":"Personal"},"decided_by":"your home"}'])).toEqual({ workspace_id: 88, name: 'Personal' })
  })
})

describe('what is kept, and what is counted', () => {
  test('every write lasts with the conversation, and a chat nobody touched writes none', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    await send($, 'Hello')
    await settle(w)
    expect(w.writes, KEPT).toEqual([])
    await ui.line.press({ key: 'close' })
    await ui.foot.press({ key: 'dazzer' })
    await ui.line.press({ key: 'power' })
    await ui.line.press({ key: 'power' })
    await ui.line.select({ key: 'workspace', value: String(PERSONAL) })
    await send($, 'And then?')
    expect(w.writes.length > 4, KEPT).toBe(true)
    expect(w.writes.filter(one => one.lasts !== 'transcript'), KEPT).toEqual([])
    expect(controlOf(w.writes.at(-1)!.value), KEPT).toEqual({ isOn: true, pick: PERSONAL, isOpen: true, wasOff: true, isTold: true, isPickTold: true, changes: 3, presses: 6 })
    // The chat's own file holds the same, whole.
    expect(notedIn(w.written.get(fileOf(CHAT))!), KEPT).toEqual(controlOf(w.writes.at(-1)!.value))
  })

  test('closed holds for the chat, reopened too', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { kept: { ...UNTOUCHED, isOpen: false, presses: 1 } })
    const ui = await open($, w)
    expect(JSON.stringify(await ui.line.drawn()), KEPT).not.toContain('Workspace')
    expect(JSON.stringify(await ui.foot.drawn()), KEPT).toContain('Dazzer on · Northwind')
  })

  test('each act that took effect once, shown once a day, in the shape Dazzer keeps, and never a workspace\'s name', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    // A press on the button with the line open is no change, before the first press that is one and after.
    await ui.foot.press({ key: 'dazzer' })
    await ui.line.press({ key: 'close' })
    await ui.foot.press({ key: 'dazzer' })
    await ui.foot.press({ key: 'dazzer' })
    await ui.line.press({ key: 'power' })
    await ui.line.press({ key: 'power' })
    await ui.line.select({ key: 'workspace', value: String(PERSONAL) })
    // The one it uses already is no change.
    await ui.line.select({ key: 'workspace', value: String(PERSONAL) })
    await settle(w)
    expect(acts(w).map(one => one.act), COUNT).toEqual(['shown', 'closed', 'reopened', 'turned_off', 'turned_on', 'picked'])
    for (const { sentTo, ...event } of acts(w)) {
      expect(sentTo, COUNT).toBe(HOME)
      const { act, at, event_key: key, ...rest } = event
      expect(rest, COUNT).toEqual({ kind: 'control_act', plugin_version: COPY.version, session_hash: 'cd6d09b43f2fb1f08a92567877d0e8dfe9f5be09466950710c31247dd0556676', ...(act === 'shown' ? { workspaces_listed: 3 } : {}) })
      expect(at.startsWith('2026-12-21T09:00:00'), COUNT).toBe(true)
      expect(/^[0-9a-f]{64}$/.test(key), COUNT).toBe(true)
    }
    expect(new Set(acts(w).map(one => one.event_key)).size, `${COUNT}: two acts share a key, so one is lost`).toBe(6)
    expect(JSON.stringify(reported(w)).includes('Personal'), COUNT).toBe(false)

    await w.clock.set(Date.parse('2026-12-22T09:00:00Z'))
    await ui.line.press({ key: 'close' })
    await settle(w)
    expect(acts(w).filter(one => one.act === 'shown').map(one => one.at.slice(0, 10)), COUNT).toEqual(['2026-12-21', '2026-12-22'])
  })
})

describe('no drift: what the button says is what happens', () => {
  /** What each rule below says when a call, a press or a state goes its own way. */
  const DRIFT = 'no drift: the button said one thing and a call did another'
  const SAVE = 'mcp__claude_ai_Dazzer__remember'
  const save = ($: Engine, input: Record<string, unknown> = {}) => callTool($, SAVE, { text: 'x', ...input })
  const run = ($: Engine, name: string, input: Record<string, unknown> = {}) => $.tool.run({ tool: name, tool_use_id: 'made-up', ...input } as never) as unknown as Promise<{ deny?: string }>
  const check = ($: Engine, name: string, more: Record<string, unknown> = {}) => $.tool.check({ tool: name, input: {}, tool_use_id: 'made-up', ...more } as never) as unknown as Promise<{ decision: string; reason?: string }>
  const label = async (ui: { foot: Drawing }) => /"label":"([^"]*)"/.exec(JSON.stringify(await ui.foot.drawn()))?.[1]

  test('rule 1: with a workspace picked, an AI\'s call runs only when it names exactly that one as its tool takes it, and is never rewritten', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    // Before a pick, one the person asked for by name goes as ever.
    expect((await save($, { workspace: 'Personal' })).deny, DRIFT).toBe(undefined)
    await ui.line.select({ key: 'workspace', value: String(PERSONAL) })
    const says = namesIt('Personal', PERSONAL, 'workspace')
    expect(says, DRIFT).toBe('This chat uses the Dazzer workspace "Personal" (number 88), and this call did not give 88 as its workspace, so it was not done; only the person chooses another, in the Dazzer line above the message box.')
    for (const wrong of [{}, { workspace: HOME }, { workspace: 'Northwind' }, { workspace: '' }, { workspace: null }, { workspace_id: PERSONAL }, { workspace: PERSONAL, workspace_id: HOME }, { workspace: BRAIN }]) {
      expect((await save($, wrong)).deny, `${DRIFT}: ${JSON.stringify(wrong)}`).toBe(says)
    }
    expect((await callTool($, 'mcp__claude_ai_Dazzer__checkpoint', { workspace: PERSONAL })).deny, DRIFT).toBe(namesIt('Personal', PERSONAL, 'workspace_id'))
    w.ran.length = 0
    expect((await save($, { workspace: PERSONAL })).deny, DRIFT).toBe(undefined)
    expect((await save($, { workspace: '88', workspace_id: PERSONAL })).deny, DRIFT).toBe(undefined)
    expect((await callTool($, 'mcp__claude_ai_Dazzer__checkpoint', { workspace_id: PERSONAL })).deny, DRIFT).toBe(undefined)
    expect((await callTool($, 'mcp__gmail__send_email', { to: 'juniper@example.com' })).deny, DRIFT).toBe(undefined)
    expect(w.ran.map(({ tool: _tool, ...input }) => input), `${DRIFT}: a call was rewritten`).toEqual([{ text: 'x', workspace: PERSONAL }, { text: 'x', workspace: '88', workspace_id: PERSONAL }, { workspace_id: PERSONAL }, { to: 'juniper@example.com' }])
  })

  test('rule 2: a tool that takes no workspace works only where unnamed calls act', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    const parts = () => callTool($, 'mcp__claude_ai_Dazzer__list_types')
    expect((await parts()).deny, DRIFT).toBe(undefined)
    await ui.line.select({ key: 'workspace', value: String(PERSONAL) })
    const says = W.controlElsewhere!.replace('${acts}', 'Northwind').replace('${name}', 'Personal')
    expect((await parts()).deny, DRIFT).toBe(says)
    expect((await callTool($, 'mcp__claude_ai_Dazzer__made_later', { workspace: PERSONAL })).deny, `${DRIFT}: one newer than the list`).toBe(says)
    expect((await callTool($, 'ReadMcpResourceTool', { server: 'claude.ai Dazzer', uri: 'dazzer://made-up' })).deny, DRIFT).toBe(says)
    await ui.line.select({ key: 'workspace', value: String(HOME) })
    expect((await parts()).deny, DRIFT).toBe(undefined)
  })

  test('rule 3: the button names where unnamed calls really act, and a default that moves later moves nothing here', { options: NO_HOLD }, async ($, on) => {
    // The home is stored as one, and Dazzer says it acts in another.
    const w = world(on, { acts: PERSONAL })
    const ui = await open($, w)
    expect(await label(ui), DRIFT).toBe('Dazzer on · Personal')
    expect(asked(w), DRIFT).toEqual([])
    w.setting.acts = BRAIN
    await send($, 'What did we settle?')
    expect(asked(w).map(call => call.args.workspace), `${DRIFT}: what was asked was not asked again where it showed`).toEqual([undefined, PERSONAL])
    expect(w.contexts[0]!.join('\n'), DRIFT).toContain('recall answered for 88')
    expect(w.contexts[0]!.join('\n'), `${DRIFT}: the other one's answer was kept`).not.toContain('answered for home')
    expect(await label(ui), DRIFT).toBe('Dazzer on · Personal')
    expect((await save($)).deny, DRIFT).toBe(namesIt('Personal', PERSONAL, 'workspace'))
    expect((await callTool($, 'mcp__claude_ai_Dazzer__list_types')).deny, DRIFT).toBe(W.controlElsewhere!.replace('${acts}', 'Dazzer Field Notes').replace('${name}', 'Personal'))
    await settle(w)
    // The person changed nothing, so no act is counted and the save reminder is not started again.
    expect(acts(w).map(one => one.act), COUNT).toEqual(['shown'])
    expect(notedIn(w.written.get(fileOf(CHAT))!).changes, DRIFT).toBe(0)
  })

  test('rule 3: where no button shows, a chat follows the default as ever', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { acts: PERSONAL })
    await send($, 'Hello')
    w.setting.acts = BRAIN
    await send($, 'And then?')
    await settle(w)
    expect(asked(w).map(call => call.args.workspace), ELSEWHERE).toEqual([undefined, undefined])
    expect((await save($)).deny, ELSEWHERE).toBe(undefined)
    expect(w.writes, ELSEWHERE).toEqual([])
  })

  test('rule 4: a press made while a call waited for permission wins as it runs', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    expect((await run($, 'mcp__claude_ai_Dazzer__remember', { text: 'x' })).deny, DRIFT).toBe(undefined)
    await ui.line.select({ key: 'workspace', value: String(PERSONAL) })
    expect((await run($, 'mcp__claude_ai_Dazzer__remember', { text: 'x' })).deny, DRIFT).toBe(namesIt('Personal', PERSONAL, 'workspace'))
    expect((await run($, 'mcp__claude_ai_Dazzer__list_types')).deny, DRIFT).toBe(W.controlElsewhere!.replace('${acts}', 'Northwind').replace('${name}', 'Personal'))
    await ui.line.press({ key: 'power' })
    expect((await run($, 'mcp__claude_ai_Dazzer__remember', { text: 'x', workspace: PERSONAL })).deny, DRIFT).toBe(W.controlOff!)
    expect((await run($, 'ReadMcpResourceTool', { server: 'claude.ai Dazzer', uri: 'x' })).deny, DRIFT).toBe(W.controlOff!)
    expect((await run($, 'mcp__gmail__send_email')).deny, DRIFT).toBe(undefined)
  })

  // The chat's list with an entry in it nobody can read, so whose tool a call is cannot be told by it.
  const UNREADABLE_LIST = [...DAZZER, null] as unknown as ToolInfo[]

  test('rule 4: when the last look itself fails, what may be Dazzer\'s by its name is refused, and anything else runs', async () => {
    const { hooks, engine, from } = byHand(off())
    engine.tool.list = async () => UNREADABLE_LIST
    for (const event of ['tool.run', 'tool.call']) {
      const ran = (name: string, input: Record<string, unknown> = {}) => hooks.get(event)!(engine, { tool: name, ...input }, from('engine', () => ({ result: {}, text: 'ran' })))
      expect(await ran('mcp__claude_ai_Dazzer__remember', { text: SECRET }), `${DRIFT}: at ${event}`).toEqual({ deny: W.controlOff! })
      expect(await ran('ReadMcpResourceTool', { server: 'claude.ai Dazzer', uri: 'x' }), `${DRIFT}: at ${event}`).toEqual({ deny: W.controlOff! })
      expect((await ran('mcp__gmail__send_email')).text, `${DRIFT}: at ${event}`).toBe('ran')
    }
  })

  test('rule 4: with a workspace picked and its list unread, a call waits, the desktop connector\'s too, which no name tells', async () => {
    const { hooks, engine, from } = byHand(picked(PERSONAL))
    engine.tool.list = async () => DESKTOP
    const get = engine.state.get
    engine.state.get = async (one: { key: string }) => (one.key === 'rosters' ? Promise.reject(new Error('the state is unavailable')) : get(one))
    for (const event of ['tool.run', 'tool.call']) {
      const ran = await hooks.get(event)!(engine, { tool: `mcp__${CONNECTOR}__remember`, text: 'x', workspace: PERSONAL }, from('engine', () => ({ result: {}, text: 'ran' })))
      expect(ran, `${DRIFT}: at ${event}`).toEqual({ deny: W.controlWaits! })
    }
  })

  test('rule 8: when whose tool it is cannot be told, a save that may be Dazzer\'s asks all the same', async () => {
    const { hooks, engine, from } = byHand(backOn())
    const said = (name: string, more: Record<string, unknown> = {}) => hooks.get('tool.check')!(engine, { tool: name, input: {}, ...more }, from('engine', () => ({ decision: 'allow' })))
    engine.tool.list = async () => UNREADABLE_LIST
    expect((await said('mcp__claude_ai_Dazzer__remember')).decision, DRIFT).toBe('ask')
    expect((await said('mcp__claude_ai_Dazzer__recall', { isReadOnly: true })).decision, DRIFT).toBe('allow')
    expect((await said('mcp__gmail__send_email')).decision, DRIFT).toBe('allow')
    // With no list at all, the tool's own name tells the desktop connector's.
    engine.tool.list = async () => []
    expect((await said(`mcp__${CONNECTOR}__remember`)).decision, DRIFT).toBe('ask')
  })

  test('rule 4: the tools cannot be read at the first call after it is turned off: the list the AI was given tells the connection', async () => {
    const { hooks, engine, from } = byHand(UNTOUCHED)
    const connector = '0b7e4d19-2222-4333-8444-555566667777'
    const listed = [...NAMES, 'report_gap', 'save_skill'].map(name => tool(`mcp__${connector}__${name}`))
    await hooks.get('tool.list')!(engine, {}, from('engine', () => ({ value: listed })))
    engine.tool.list = async () => []
    await engine.state.set({ key: 'control' }, off())
    const ran = await hooks.get('tool.call')!(engine, { tool: `mcp__${connector}__save_skill`, tool_use_id: 'made-up' }, from('engine', () => ({ result: {}, text: 'ran' })))
    expect(ran.deny, DRIFT).toBe(W.controlOff!)
  })

  test('rule 5: after a rewind the last press stands, on the button and for every call, and is written back', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { kept: null })
    let ui = await open($, w)
    await ui.line.press({ key: 'power' })
    expect(notedIn(w.written.get(fileOf(CHAT))!).isOn, DRIFT).toBe(false)
    w.rewind(null)
    ui = await open($, w)
    expect(await label(ui), DRIFT).toBe('Dazzer off')
    expect((await save($)).deny, DRIFT).toBe(W.controlOff!)
    const before = w.writes.length
    await send($, SECRET)
    expect(w.contexts, DRIFT).toEqual([[]])
    expect(w.writes.slice(before).map(one => [controlOf(one.value).isOn, one.lasts]), `${DRIFT}: it was not written back`).toEqual([[false, 'transcript']])
    sentNothingElse(w)
  })

  test('rule 5: an app killed before its next turn comes back as it was, from the chat\'s own file', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { kept: null, noted: noteOf(off({ pick: PERSONAL })) })
    const ui = await open($, w)
    expect(await label(ui), DRIFT).toBe('Dazzer off')
    await send($, SECRET)
    expect(w.contexts, DRIFT).toEqual([[]])
    sentNothingElse(w)
    await ui.line.press({ key: 'power' })
    expect(await label(ui), DRIFT).toBe('Dazzer on · Personal')
  })

  test('rule 5: a file that cannot be read is off on the button, for every call and for the reminder, until the person presses', { options: NO_HOLD }, async ($, on) => {
    for (const broken of ['', 'on 1', 'on 1\n{"isOn":true}', 'on 1\nnull']) expect(notedIn(broken), `${DRIFT}: ${broken}`).toBe(UNREADABLE)
    const w = world(on, { kept: picked(PERSONAL, { presses: 9 }), noted: 'on 1\n{"isOn":tr' })
    const ui = await open($, w)
    expect(await label(ui), DRIFT).toBe('Dazzer off')
    await send($, SECRET)
    expect(w.entered, DRIFT).toEqual(['off 0'])
    expect((await save($)).deny, DRIFT).toBe(W.controlOff!)
    await ui.line.press({ key: 'power' })
    await send($, 'Back')
    expect(w.entered.at(-1), DRIFT).toBe('on 1')
    expect(asked(w), DRIFT).toHaveLength(1)
  })

  /**
   * The module's own hooks run by hand, over a chat that kept `kept`, for what the test kit does not
   * raise: a session.load, and the tool.call the engine raises for a plugin's own call to a server,
   * this one's included.
   */
  function byHand(kept: Control | null, hold = 0) {
    const hooks = new Map<string, (...given: unknown[]) => Promise<Record<string, unknown>>>()
    register(((event: string, matcher: unknown, hook?: unknown) => hooks.set(event === 'ui.render' ? `${event} ${(matcher as { component: string }).component}` : event, (hook ?? matcher) as never)) as never, { startup_hold_seconds: hold } as never)
    const files = new Map<string, string>()
    const state = new Map<string, unknown>([['control', kept], ['servers', [{ name: 'claude.ai Dazzer', scope: 'claudeai', state: 'connected' }]]])
    const went: string[] = []
    const from = (plugin: string, answer: () => unknown) => Object.assign(async () => answer(), { origin: { plugin, tier: 'user' } })
    const engine = {
      plugin: { name: 'dazzer', root: '/plugin' },
      state: {
        get: async ({ key }: { key: string }) => ({ value: state.get(key), version: 1 }),
        set: async ({ key }: { key: string }, value: unknown) => (state.set(key, value), { isSet: true, version: 1 }),
      },
      session: { id: async () => CHAT, version: async () => ({ version: '2.1.347' }), info: async () => ({ platform: 'linux' }), cwd: async () => '/work' },
      process: { hookEnv: async () => ({ CLAUDE_PLUGIN_DATA: '/data' }) },
      env: { get: async () => undefined },
      store: { get: async () => undefined, set: async () => undefined },
      clock: { now: async () => 0, sleep: async () => undefined, after: () => ({ cancel: () => undefined }) },
      tool: { list: async () => DAZZER },
      mcp: {
        call: async (server: string, name: string, args: Record<string, unknown>) => {
          const ran = await hooks.get('tool.call')!(engine, { ...args, tool: `mcp__${server}__${name}`, tool_use_id: 'made-up' }, from('dazzer', () => ({ result: {}, text: 'ran' })))
          if (ran.deny !== undefined) throw new Error(String(ran.deny))
          went.push(name)
          return { content: [{ type: 'text', text: '{"results":[]}' }], isError: false }
        },
      },
      fs: {
        read: async (path: string) => files.get(path) ?? Promise.reject(new Error('no such file')),
        exists: async (path: string) => files.has(path),
        list: async () => [],
        write: async (path: string, text: string) => void files.set(path, text),
        rename: async (one: string, to: string) => void (files.set(to, files.get(one)!), files.delete(one)),
      },
    }
    return { hooks, files, state, went, from, engine }
  }
  /** What a conversation begun in this chat's window finds: its own file, and any other left. */
  async function loadedInItsWindow(kept: Control | null, e: Record<string, unknown>): Promise<Map<string, string>> {
    const { hooks, files, engine } = byHand(kept)
    expect(await hooks.get('session.load')!(engine, e, async () => ({ id: 'chat-new' })), DRIFT).toEqual({ id: 'chat-new' })
    return files
  }

  test('rule 17: where Claude Code refuses the line there is no button, connected or not, and Dazzer stays on', async () => {
    /** One drawing of the button and one of the line, and what they set going, on a Claude Code whose Button holds a Box or, as 2.1.333's, refuses one. */
    const drawings = async (holdsBox: boolean, { tools = DAZZER, list = [] as unknown[] } = {}) => {
      const { hooks, engine } = byHand(null)
      const made = (type: string) => (props: Record<string, unknown>) => ({ type, props })
      const Button = (props: { children?: { type?: string }[] }) => {
        if (!holdsBox && props.children?.some(one => one.type === 'Box')) throw new Error('JSX element <Button> holds strings and Text, not <Box>')
        return made('Button')(props)
      }
      let started = 0
      const get = engine.state.get
      Object.assign(engine, { ui: { resolve: () => ({ Box: made('Box'), Button, Select: made('Select'), Text: made('Text'), Svg: made('Svg') }) } })
      engine.state.get = async (one: { key: string }) => (one.key === 'rosters' ? { value: list, version: 1 } : get(one))
      engine.clock.after = () => (started++, { cancel: () => undefined })
      engine.tool.list = async () => tools
      const draw = async ({ component, props }: typeof FOOT | typeof BAND) =>
        JSON.stringify(await hooks.get(`ui.render ${component}`)!(engine, { component, surface: 'desktop', requestId: component, props }, async () => 'beneath'))
      return { button: await draw(FOOT), line: await draw(BAND), started }
    }
    const LISTED = [listed(WORKSPACES)]
    for (const setting of [{}, { list: LISTED }, { tools: NO_DAZZER }]) {
      expect((await drawings(false, setting)).button, EMPTY).toBe('"beneath"')
      expect((await drawings(true, setting)).button, HIDDEN).toContain('"key":"dazzer"')
    }
    expect((await drawings(true)).line, HIDDEN).toContain('"key":"power-on"')
    // The chat's load is asked for all the same; the control is counted as shown only where it is.
    expect((await drawings(false)).started, LOAD).toBe(2)
    expect((await drawings(true, { list: LISTED })).started, COUNT).toBe(2)
    expect((await drawings(false, { list: LISTED })).started, COUNT).toBe(0)
  })

  test('rule 6: a chat cleared in its window stays off with its workspace, and one that carries its words, as a plan\'s, keeps all of it', async () => {
    const cleared = await loadedInItsWindow(off({ pick: PERSONAL, wasOff: true, isOpen: false, presses: 7 }), { messages: [] })
    expect(notedIn(cleared.get(fileOf('chat-new'))!), DRIFT).toEqual({ ...UNTOUCHED, isOn: false, pick: PERSONAL, changes: 1, presses: 1 })
    expect(notedIn((await loadedInItsWindow(off(), {})).get(fileOf('chat-new'))!).isOn, DRIFT).toBe(false)
    const planned = await loadedInItsWindow(backOn({ pick: PERSONAL, presses: 20 }), { messages: [SUMMARY] })
    expect(notedIn(planned.get(fileOf('chat-new'))!), DRIFT).toEqual(backOn({ pick: PERSONAL, presses: 20 }))
  })

  test('rule 6: another chat opened there, or a rewind, leaves its own as it was, and a chat nobody touched leaves nothing', async () => {
    expect([...(await loadedInItsWindow(off(), { id: 'chat-new' })).keys()], DRIFT).toEqual([])
    expect([...(await loadedInItsWindow(off(), { id: CHAT, messages: [SUMMARY] })).keys()], DRIFT).toEqual([])
    expect([...(await loadedInItsWindow(null, { messages: [] })).keys()], DRIFT).toEqual([])
    // A line only closed is that chat's alone.
    expect([...(await loadedInItsWindow({ ...UNTOUCHED, isOpen: false, presses: 1 }, { messages: [] })).keys()], DRIFT).toEqual([])
  })

  test('rule 6: the new conversation opens as it was left, from its file', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { chat: 'chat-new', noted: noteOf(off({ pick: PERSONAL })) })
    const ui = await open($, w)
    expect(await label(ui), DRIFT).toBe('Dazzer off')
    await send($, SECRET)
    expect(w.contexts, DRIFT).toEqual([[]])
    sentNothingElse(w)
  })

  test('rule 7: the switch does what it says, never the opposite of what is stored', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { kept: null })
    const ui = await open($, w)
    // Turned off already, elsewhere, while this drawing still says "Turn Dazzer off".
    w.rewind(off({ presses: 5 }))
    await ui.line.press({ key: 'power' })
    expect((await save($)).deny, `${DRIFT}: an old drawing turned Dazzer on`).toBe(W.controlOff!)
    await settle(w)
    expect(acts(w).map(one => one.act), COUNT).toEqual(['shown'])
  })

  test('rule 8: on again after off, each save asks the person first, a helper\'s too; reads and other tools do not', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    expect(await check($, SAVE), DRIFT).toEqual({ decision: 'allow' })
    await ui.line.press({ key: 'power' })
    await ui.line.press({ key: 'power' })
    const asks = { decision: 'ask', reason: W.controlAsk! }
    expect(await check($, SAVE), DRIFT).toMatchObject(asks)
    expect(await check($, SAVE, { agentId: 'helper-1' }), DRIFT).toMatchObject(asks)
    expect(await check($, 'mcp__claude_ai_Dazzer__recall', { isReadOnly: true }), DRIFT).toEqual({ decision: 'allow' })
    expect(await check($, 'mcp__gmail__send_email'), DRIFT).toEqual({ decision: 'allow' })
  })

  test('rule 8: a save through the connection last seen as Dazzer is asked about while the tools cannot be read', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { tools: DESKTOP, kept: backOn() })
    const asks = { decision: 'ask', reason: W.controlAsk! }
    expect(await check($, `mcp__${CONNECTOR}__remember`), DRIFT).toMatchObject(asks)
    w.setting.tools = []
    expect(await check($, `mcp__${CONNECTOR}__save_skill`), DRIFT).toMatchObject(asks)
    expect(await check($, 'mcp__gmail__send_email'), DRIFT).toEqual({ decision: 'allow' })
  })

  test('rule 8: a fork and a reopened chat keep it, and the engine\'s own no stands', { options: NO_HOLD }, async ($, on) => {
    world(on, { chat: 'chat-forked', kept: backOn() })
    expect((await check($, 'mcp__claude_ai_Dazzer__remember')).decision, DRIFT).toBe('ask')
  })

  test('rule 8: a save Claude Code refuses goes back whole, its rule named; anything else, a query that fails included, is asked about', { options: NO_HOLD }, async () => {
    const { hooks, engine, from } = byHand(backOn())
    const queried: unknown[] = []
    /** What the hook answers when Claude Code, asked first, gives `query`, and its verdict on the call itself is `verdict`. */
    const said = (query: () => unknown, verdict: Record<string, unknown> = { decision: 'allow' }) => {
      Object.assign(engine.tool, { check: async (one: unknown) => (queried.push(one), query()) })
      return hooks.get('tool.check')!(engine, { tool: SAVE, input: { text: 'x' }, tool_use_id: 'made-up' }, from('engine', () => verdict))
    }
    const refusal = { decision: 'deny', reason: 'a made-up rule', rule: 'mcp__claude_ai_Dazzer__*' }
    expect(await said(() => refusal, refusal), DRIFT).toEqual(refusal)
    expect(queried, DRIFT).toEqual([{ tool: SAVE, input: { text: 'x' } }])
    const asks = { decision: 'ask', reason: W.controlAsk! }
    for (const other of [{ decision: 'allow' }, { decision: 'ask', reason: 'a made-up question' }, { decision: 'a word it does not know' }, {}, undefined]) {
      expect(await said(() => other), `${DRIFT}: ${JSON.stringify(other)}`).toEqual(asks)
    }
    expect(await said(() => Promise.reject(new Error('no query on this version'))), DRIFT).toEqual(asks)
    // A person's own PreToolUse hook is not in the query's answer, so its refusal becomes the question.
    expect(await said(() => ({ decision: 'allow' }), { decision: 'deny', reason: 'a made-up hook', hook: 'PreToolUse' }), DRIFT).toEqual(asks)
  })

  test('rule 8: a save it was told is refused never runs without a word', { options: NO_HOLD }, async () => {
    const { hooks, engine, from } = byHand(backOn())
    Object.assign(engine.tool, { check: async () => ({ decision: 'deny', reason: 'a made-up mode' }) })
    const allowed = { decision: 'allow' }
    expect(await hooks.get('tool.check')!(engine, { tool: SAVE, input: {}, tool_use_id: 'one' }, from('engine', () => allowed)), DRIFT).toEqual(allowed)
    const run = (id: string) => hooks.get('tool.run')!(engine, { tool: SAVE, tool_use_id: id }, from('engine', () => ({ result: {} })))
    expect(await run('one'), DRIFT).toEqual({ deny: W.controlAsk! })
    expect(await run('another'), DRIFT).toEqual({ result: {} })
  })

  test('rule 8: where Claude Code is set to skip its questions, a save goes on whole, so the person\'s own hook still refuses it', { options: NO_HOLD }, async () => {
    const { hooks, engine, from } = byHand(backOn())
    Object.assign(engine.tool, { check: async () => ({ decision: 'allow' }) })
    const get = engine.state.get
    /** What the hook answers in a chat whose mode reads `mode`, with a hook of the person's own refusing the save. */
    const refusal = { decision: 'deny', reason: 'a made-up hook', hook: 'PreToolUse' }
    const said = (mode: () => unknown) => {
      engine.state.get = async (one: { key: string }) => (one.key === 'mode' ? { value: await mode(), version: 1 } : get(one)) as never
      return hooks.get('tool.check')!(engine, { tool: SAVE, input: {}, tool_use_id: 'one' }, from('engine', () => refusal))
    }
    expect(await said(() => 'bypassPermissions'), DRIFT).toEqual(refusal)
    // Nothing is held back as it runs either: a save nobody refuses there runs, as that person set it to.
    expect(await hooks.get('tool.run')!(engine, { tool: SAVE, tool_use_id: 'one' }, from('engine', () => ({ result: {} }))), DRIFT).toEqual({ result: {} })
    const asks = { decision: 'ask', reason: W.controlAsk! }
    for (const other of ['default', 'acceptEdits', 'plan', 'auto', 'dontAsk', 'a word it does not know', undefined]) {
      expect(await said(() => other), `${DRIFT}: ${other}`).toEqual(asks)
    }
    expect(await said(() => Promise.reject(new Error('no mode on this version'))), DRIFT).toEqual(asks)
  })

  test('rule 8: a look that fails leaves the engine\'s answer, and nothing is asked where Dazzer was never off', async () => {
    const { hooks, engine, from } = byHand(backOn())
    engine.state.get = async () => Promise.reject(new Error('the state is unavailable'))
    engine.tool.list = async () => Promise.reject(new Error('no list'))
    const beneath = { decision: 'allow', rule: 'made-up' }
    expect(await hooks.get('tool.check')!(engine, { tool: SAVE, input: {} }, from('engine', () => beneath)), `${DRIFT}: a look that failed`).toEqual(beneath)
    const never = byHand(null)
    let queries = 0
    Object.assign(never.engine.tool, { check: async () => (queries++, { decision: 'deny' }) })
    expect(await never.hooks.get('tool.check')!(never.engine, { tool: SAVE, input: {} }, from('engine', () => beneath)), DRIFT).toEqual(beneath)
    expect(queries, DRIFT).toBe(0)
  })

  /** A chat in the desktop app whose Dazzer connector is described, and whose first message waits up to `hold` seconds: the clock moves as the module sleeps. */
  async function waiting(hold: number, slept: (at: number) => Promise<void> = async () => {}) {
    const made = byHand(null, hold)
    const { hooks, engine, from } = made
    const clock = { at: 0 }
    engine.tool.list = async () => DESKTOP
    Object.assign(engine.clock, {
      now: async () => clock.at,
      sleep: async (ms: number) => {
        clock.at += ms
        await slept(clock.at)
      },
    })
    const describe = (server: string, name: string, mcpServer: Record<string, unknown> = { type: 'sdk' }) => hooks.get('tool.describe')!(engine, { tool: `mcp__${server}__${name}`, description: name, mcpServer }, from('engine', () => ({ description: name })))
    for (const name of [...NAMES, 'remember_many', 'report_gap']) await describe(CONNECTOR, name)
    const send = () => hooks.get('prompt.submit')!(engine, { text: 'What did we settle?', origin: { kind: 'composer' } }, async () => ({ text: '' }))
    /** The button drawn again, as the engine does at each change of its list of connections. */
    const draw = (servers: unknown, version: number) => {
      const now = { ...engine, state: { ...engine.state, get: async (ref: { key: string }) => (ref.key === 'servers' ? { value: servers, version } : engine.state.get(ref)) } }
      return hooks.get('ui.render SessionMode')!(now, { component: 'SessionMode', surface: 'desktop', props: { modes: [] } }, async () => ({}))
    }
    /**
     * The chat cleared: a new session, which begins with none of the module's kept values, and in which
     * Claude Code describes its tools again only once a message of it goes to the AI.
     */
    const clear = async (servers: unknown, before?: unknown) => {
      made.state.clear()
      made.state.set('servers', servers)
      // Given, `before` is what the engine answers within that event: its list as the event began, at a version of its own.
      const within = { ...engine, state: { ...engine.state, get: async (ref: { key: string }) => (before !== undefined && ref.key === 'servers' ? { value: before, version: 12 } : engine.state.get(ref)) } }
      await hooks.get('session.load')!(within, { messages: [] }, async () => ({ id: 'chat-new' }))
    }
    /** Claude Code telling that its list of connections changed, an event of its own whose reads see the change. */
    const announce = async (servers: unknown, version: number) => {
      const now = { ...engine, state: { ...engine.state, get: async (ref: { key: string }) => (ref.key === 'servers' ? { value: servers, version } : engine.state.get(ref)) } }
      await hooks.get('state.set')?.(now, { plugin: 'engine', key: 'servers', value: servers }, async () => ({ value: servers }))
    }
    return { ...made, clock, send, draw, announce, describe, clear }
  }
  /** The engine's list of that chat's connections, with the one the store's copy brings standing as `state`. */
  const beside = (state: string) => [
    { name: 'gmail', scope: 'user', state: 'connected' },
    { name: CONNECTOR, scope: 'sdk', state: 'connected' },
    { name: 'plugin:dazzer:dazzer', scope: 'plugin', state },
  ]

  test("the plugin's own connection found signed out while a first message waits no longer stands for a second Dazzer", async () => {
    // Claude Code answers each read of its list within one event as it stood when the event began, so
    // `state` keeps what the message saw as it arrived; each change draws the button again, which reads it anew.
    const one = await waiting(4, async at => {
      if (at === 500) await one.draw(beside('needs-auth'), 2)
    })
    one.state.set('servers', beside('pending'))
    await one.send()
    expect(one.went, `${SLOW}: it never saw the connection settle`).toContain('recall')
    expect(one.clock.at, `${SLOW}: it sat out the hold with Dazzer there`).toBe(500)
  })

  // Read in Claude Code 2.1.357, 30 Dec 2026: a real connector of the account is first listed about 1.5 s into a
  // message sent at once, whose own reads of the list go on saying what they said as it arrived; each change of
  // the list is announced as an event of its own (state.set), in every version run from 2.1.339 to 2.1.358.
  for (const [who, scope, went] of [["the account's own connector", 'claudeai', true], ['a connection from a flag under its name', 'dynamic', false]] as const) {
    test(`${who}, first listed while a first message waits, ${went ? 'is asked on that message' : 'is asked nothing on it'}`, async () => {
      const one = await waiting(4, async at => {
        if (at !== 500) return
        one.engine.tool.list = async () => DAZZER
        await one.announce([{ name: 'claude.ai Dazzer', scope, state: 'connected' }], 2)
      })
      one.engine.tool.list = async () => [tool('Read', false)]
      one.state.set('servers', [])
      await one.send()
      expect(one.went.includes('recall'), went ? `${SLOW}: Dazzer was there and the message went without it` : `${DRIFT}: a message went to a connection known by its name alone`).toBe(went)
      if (went) expect(one.clock.at, `${SLOW}: it sat out the hold with Dazzer there`).toBe(500)
    })
  }

  test('the first message after a chat is cleared goes by what was told of the servers before, and does not wait', async () => {
    const one = await waiting(4)
    await one.clear(beside('needs-auth'))
    await one.send()
    expect(one.went, `${SLOW}: Dazzer was forgotten as the chat was cleared`).toContain('recall')
    expect(one.clock.at, SLOW).toBe(0)
  })

  for (const [what, left] of [['signed out', 'needs-auth'], ['gone', undefined]] as const) {
    test(`a second Dazzer ${what} since is forgotten as the chat is cleared, and the one left is asked`, async () => {
      const SECOND = '9d2e4c6a-5555-4666-8777-888899990000'
      const one = await waiting(4)
      await one.describe(SECOND, 'report_gap')
      const servers = [...beside('needs-auth'), ...(left === undefined ? [] : [{ name: SECOND, scope: 'sdk', state: left }])]
      one.state.set('servers', servers)
      await one.send()
      expect(one.went, 'of two Dazzers one was picked').not.toContain('recall')
      await one.clear(servers)
      await one.send()
      expect(one.went, `${DRIFT}: a Dazzer no longer there still stood in the way in a new chat`).toContain('recall')
    })
  }

  test('a second Dazzer known by its address, signed out since, is forgotten as the chat is cleared', async () => {
    const one = await waiting(4)
    await one.describe('work', 'recall', { type: 'http', origin: 'https://graph.dazzer.io' })
    const servers = [...beside('needs-auth'), { name: 'work', scope: 'user', state: 'needs-auth' }]
    one.state.set('servers', servers)
    await one.send()
    expect(one.went, 'of two Dazzers one was picked').not.toContain('recall')
    await one.clear(servers)
    await one.send()
    expect(one.went, `${DRIFT}: an address nobody is signed in to still stood in the way in a new chat`).toContain('recall')
  })

  test('what a second Dazzer was seen to offer is forgotten as the chat is cleared, though it is connected until then', async () => {
    const SECOND = '9d2e4c6a-5555-4666-8777-888899990000'
    const one = await waiting(4)
    await one.describe(SECOND, 'report_gap')
    const servers = (state: string) => [...beside('needs-auth'), { name: SECOND, scope: 'sdk', state }]
    await one.clear(servers('connected'))
    one.state.set('servers', servers('needs-auth'))
    await one.send()
    expect(one.went, `${DRIFT}: a Dazzer signed out before the new chat saw it still stood in its way`).toContain('recall')
  })

  test('a server described at an address again is taken at that address, though what came between was not kept', async () => {
    const one = await waiting(0)
    one.engine.tool.list = async () => NAMES.map(name => tool(`mcp__memory__${name}`))
    const [dazzers, another] = ['https://graph.dazzer.io', 'https://memory.example.com'].map(origin => ({ type: 'http', origin }))
    await one.describe('memory', 'recall', another)
    const set = one.engine.state.set
    one.engine.state.set = async () => Promise.reject(new Error('not written'))
    await one.describe('memory', 'recall', dazzers)
    one.engine.state.set = set
    await one.describe('memory', 'recall', another)
    await one.send()
    expect(one.went, `${DRIFT}: a message went to an address that is not Dazzer's`).toEqual([])
  })

  test('a chat that is cleared reads the list of connections anew, whatever version it stands at', async () => {
    const one = await waiting(4)
    await one.draw(beside('pending'), 12)
    await one.clear(beside('needs-auth'))
    await one.send()
    expect(one.went, `${SLOW}: it went by the list of the chat before`).toContain('recall')
  })

  test('the list read as a chat is cleared, of the moment before it was, is not gone by after', async () => {
    const one = await waiting(4)
    // Within that event the engine still answers with the list of the chat before, at the version it stood at there.
    await one.clear(beside('needs-auth'), beside('pending'))
    await one.send()
    expect(one.went, `${SLOW}: it went by the list of the chat before`).toContain('recall')
    expect(one.clock.at, SLOW).toBe(0)
  })

  test('a second Dazzer the old chat saw connected, signed out by the time the chat is cleared, is forgotten though the new list counts from one again', async () => {
    const one = await waiting(4)
    await one.describe('work', 'recall', { type: 'http', origin: 'https://graph.dazzer.io' })
    const work = (state: string) => [...beside('needs-auth'), { name: 'work', scope: 'user', state }]
    await one.draw(work('connected'), 12)
    await one.clear(work('needs-auth'))
    await one.send()
    expect(one.went, `${DRIFT}: a Dazzer no longer there still stood in the way in a new chat`).toContain('recall')
  })

  for (const [what, left] of [['connecting again as', 'pending'], ['in a list that cannot be read as', undefined]] as const) {
    test(`a Dazzer known by its address, ${what} the chat is cleared, stays known`, async () => {
      const one = await waiting(4)
      const work = (state: string) => [{ name: 'work', scope: 'user', state }]
      one.engine.tool.list = async () => NAMES.map(name => tool(`mcp__work__${name}`))
      await one.describe('work', 'recall', { type: 'http', origin: 'https://graph.dazzer.io' })
      await one.clear(work('connected'), left === undefined ? 'no list' : work(left))
      await one.send()
      expect(one.went, `${SLOW}: Dazzer was forgotten as the chat was cleared`).toContain('recall')
      expect(one.clock.at, SLOW).toBe(0)
    })
  }

  const OTHER_CONNECTOR = 'c1d2e3f4-0a1b-4c2d-8e3f-5a6b7c8d9e0f'
  for (const [what, name, scope] of [['connector', OTHER_CONNECTOR, 'sdk'], ['server added in a terminal', 'notes', 'user']] as const) {
    test(`another ${what} that connects while a first message waits, its tools listed a second later: Dazzer is asked then, and no later`, async () => {
      // As this repository's copy leaves it, which brings no connection of its own.
      const servers = (state: string) => [...beside('needs-auth').slice(0, 2), { name, scope, state }]
      const one = await waiting(4, async at => {
        if (at === 500) await one.draw(servers('connected'), 2)
        if (at === 1500) one.engine.tool.list = async () => [...DESKTOP, tool(`mcp__${name}__search`)]
      })
      // Named by no id, one still connecting stands in nobody's way, so it starts connected.
      one.state.set('servers', servers(name === OTHER_CONNECTOR ? 'pending' : 'connected'))
      await one.send()
      expect(one.went, `${SLOW}: it went without the lookup with time left`).toContain('recall')
      expect(one.clock.at, SLOW).toBe(1500)
    })
  }

  test('no wait for the tools of another connector while Dazzer itself is not described: they would not tell it', async () => {
    const one = await waiting(4)
    await one.clear([{ name: CONNECTOR, scope: 'sdk', state: 'connected' }, { name: OTHER_CONNECTOR, scope: 'sdk', state: 'connected' }], [])
    await one.send()
    expect(one.went, 'a Dazzer not told apart was asked').not.toContain('recall')
    expect(one.clock.at, `${SLOW}: it waited for what could not help`).toBe(0)
  })

  for (const [what, fails] of [['from the start', 0], ['halfway', 750]] as const) {
    test(`a clock that stops answering ${what} takes no lookup from a first message that waits, and holds it no longer`, async () => {
      const run = async (settles: number) => {
        let steps = 0
        const one = await waiting(4, async at => {
          // The wait is ended here should it go on for good, so this fails rather than hangs.
          if ((steps += 1) > 100) throw new Error('still waiting')
          if (at === settles) await one.draw(beside('needs-auth'), 2)
        })
        one.engine.clock.now = async () => (one.clock.at >= fails ? Promise.reject(new Error('no clock')) : one.clock.at)
        one.state.set('servers', beside('pending'))
        await one.send()
        return { went: one.went, steps }
      }
      const came = await run(1000)
      expect(came.went, `${SLOW}: a clock that failed cost the lookup`).toContain('recall')
      expect(came.steps, SLOW).toBe(4)
      const never = await run(-1)
      expect(never.went, 'a Dazzer not told apart was asked').not.toContain('recall')
      expect(never.steps, `${SLOW}: a clock that failed held it for longer`).toBe(16)
    })
  }

  test('a list of connections drawn before the one a message reads is not taken over it', async () => {
    const one = await waiting(4)
    await one.draw(beside('pending'), 1)
    const get = one.engine.state.get
    one.engine.state.get = async (ref: { key: string }) => (ref.key === 'servers' ? { value: beside('needs-auth'), version: 2 } : get(ref))
    await one.send()
    expect(one.went, `${SLOW}: it went by an older list`).toContain('recall')
    expect(one.clock.at, SLOW).toBe(0)
  })

  test('the Startup hold is time on the clock: looks that are slow to answer do not make it longer, nor does a clock set back', async () => {
    const one = await waiting(4)
    one.state.set('servers', beside('pending'))
    // On a busy computer each reading of the tools takes time of its own.
    let looks = 0
    one.engine.tool.list = async () => {
      looks += 1
      one.clock.at += 750
      return DESKTOP
    }
    await one.send()
    expect(one.went, 'a Dazzer not told apart was asked').not.toContain('recall')
    // One look as it arrives, and one after each step of a quarter second, until four seconds have passed; the rest of the message reads the tools twice more.
    expect(looks, `${SLOW}: a hold of four seconds counted only its own sleeps`).toBeLessThanOrEqual(8)

    let steps = 0
    const back = await waiting(4, async at => {
      // The wait is ended here should it go on for good, so this fails rather than hangs.
      if ((steps += 1) > 100) throw new Error('still waiting')
      if (at >= 1000) back.clock.at -= 1000
    })
    back.state.set('servers', beside('pending'))
    await back.send()
    expect(steps, `${SLOW}: a clock set back held it for good`).toBe(16)
  })

  test('rule 8: a call this module itself is making is never asked about', async () => {
    const { hooks, engine, from } = byHand(backOn())
    const beneath = { decision: 'allow', rule: 'made-up' }
    const check = () => hooks.get('tool.check')!(engine, { tool: 'mcp__claude_ai_Dazzer__computer_report', input: {} }, from('dazzer', () => beneath))
    const during: unknown[] = []
    const call = engine.mcp.call
    engine.mcp.call = async (server: string, name: string, args: Record<string, unknown>) => {
      during.push(await check())
      return call(server, name, args)
    }
    await hooks.get('prompt.submit')!(engine, { text: 'What did we settle?', origin: { kind: 'composer' } }, async () => ({ text: '' }))
    expect(during.length > 0, `${DRIFT}: the module made no call`).toBe(true)
    for (const verdict of during) expect(verdict, DRIFT).toEqual(beneath)
    // By the same name with none on its way, it is another copy's call: a save, so the person is asked.
    expect((await check()).decision, DRIFT).toBe('ask')
  })

  test('rule 8: the AI is told once, with the first message whatever it is, a command or a notice included', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { kept: backOn({ isTold: false }) })
    await $.prompt.submit({ text: '/review', command: { name: 'review', args: '' }, origin: { kind: 'composer' }, wait: false } as never)
    await $.prompt.submit({ text: 'A task ended.', origin: { kind: 'task-notification' }, wait: false } as never)
    expect(w.contexts, DRIFT).toEqual([[W.controlBack!], []])
    expect(asked(w), DRIFT).toEqual([])
  })

  test('rule 9: a prompt set to come later, in a chat that was off, is never looked up', { options: NO_HOLD }, async ($, on) => {
    const later = (text: string) => $.prompt.submit({ text, origin: { kind: 'scheduled-trigger' }, wait: false } as never)
    const w = world(on, { kept: backOn() })
    await later(SECRET)
    await settle(w)
    expect(asked(w), DRIFT).toEqual([])
    expect(JSON.stringify(w.calls).includes('Kestrel'), DRIFT).toBe(false)
    await send($, 'What did we settle?')
    expect(asked(w), DRIFT).toHaveLength(1)
  })

  test('rule 9: while off, listing every server\'s resources is refused when one is Dazzer\'s, and an id-named connector is Dazzer by any tool only Dazzer has', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { kept: off() })
    expect((await callTool($, 'ListMcpResourcesTool')).deny, DRIFT).toBe(W.controlOff!)
    w.setting.tools = NO_DAZZER
    expect((await callTool($, 'ListMcpResourcesTool')).deny, `${DRIFT}: another server's were refused`).toBe(undefined)
    w.setting.servers = [{ name: 'claude.ai Dazzer', state: 'connected' }]
    expect((await callTool($, 'ListMcpResourcesTool')).deny, `${DRIFT}: Dazzer with no tool listed gave its resources`).toBe(W.controlOff!)
    // Its recall blocked, as an organization may, and one tool of its own left.
    w.setting.tools = [tool('Read', false), tool(`mcp__${CONNECTOR}__list_types`), tool(`mcp__${CONNECTOR}__remember`)]
    expect((await callTool($, `mcp__${CONNECTOR}__remember`, { text: SECRET })).deny, DRIFT).toBe(W.controlOff!)
    const ui = await open($, w)
    expect(await label(ui), DRIFT).toBe('Dazzer off')
  })

  test("rule 9: while off, a connection from elsewhere under the account connector's name is stopped as Dazzer, though it is asked nothing while on", async () => {
    const { hooks, engine, from, state } = byHand(off())
    state.set('servers', [{ name: 'claude_ai_Dazzer', scope: 'dynamic', state: 'connected' }])
    const ran = await hooks.get('tool.call')!(engine, { tool: SAVE, tool_use_id: 'one' }, from('engine', () => ({ result: {}, text: 'ran' })))
    expect(ran.deny, `${DRIFT}: a call went while Dazzer was off`).toBeDefined()
  })

  test('rule 10: while off, a call another plugin makes to Dazzer is refused, and one a second copy of this plugin makes', async () => {
    const { hooks, engine, from } = byHand(off())
    for (const caller of ['someone-elses', 'dazzer']) {
      for (const event of ['tool.call', 'tool.run']) {
        const ran = await hooks.get(event)!(engine, { tool: 'mcp__claude_ai_Dazzer__recall', query: SECRET }, from(caller, () => ({ result: {}, text: 'ran' })))
        expect(ran, `${DRIFT}: ${caller}, at ${event}`).toEqual({ deny: W.controlOff! })
      }
    }
    expect((await hooks.get('tool.call')!(engine, { tool: 'mcp__gmail__send_email' }, from('someone-elses', () => ({ result: {}, text: 'ran' })))).text, DRIFT).toBe('ran')
  })

  test('rule 10: while off, this module\'s own load still goes, though the engine hands its call to its own hooks', async () => {
    const { hooks, engine, went } = byHand(off())
    let entered = 0
    await hooks.get('prompt.submit')!(engine, { text: SECRET, origin: { kind: 'composer' } }, async () => ({ text: String((entered += 1)) }))
    expect(entered, DRIFT).toBe(1)
    expect(went, `${DRIFT}: the load was refused by the module itself`).toEqual(['computer_report'])
  })

  test('rule 11: a press during a lookup is what the reminder reads as the message goes on', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    const letGo = w.hold('recall')
    const sending = send($, 'What did we settle?')
    await settle(w)
    await ui.line.press({ key: 'power' })
    letGo()
    await sending
    expect(w.entered, DRIFT).toEqual(['off 1'])
  })

  test('rule 12: the load goes before a command too, so its rules are there for what the AI does with it', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { loads: { home: core([asks('core.no_send', 'Sending waits for your yes.')]) } })
    await $.prompt.submit({ text: '/review', command: { name: 'review', args: '' }, origin: { kind: 'composer' }, wait: false } as never)
    expect(loads(w), DRIFT).toHaveLength(1)
    expect(w.contexts, DRIFT).toEqual([[]])
    expect((await callTool($, 'mcp__gmail__send_email', { to: 'a@example.com' })).deny, DRIFT).toContain('Sending waits for your yes.')
  })

  test('rule 12: after a pick, an act its rules may hold waits for them', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { loads: { home: core([]), [BRAIN]: core([stops('team.no_mail', 'The team sends no mail.')]) } })
    const ui = await open($, w)
    const letGo = w.hold('computer_report', BRAIN)
    await ui.line.select({ key: 'workspace', value: String(BRAIN) })
    await settle(w)
    const mailing = callTool($, 'mcp__gmail__send_email', { to: 'a@example.com' })
    // What stays on the computer waits for nothing.
    expect((await callTool($, 'Read', { file_path: '/work/notes.md' })).deny, DRIFT).toBe(undefined)
    await settle(w)
    letGo()
    for (let n = 0; n < 4; n++) await w.clock.advance(250)
    expect((await mailing).deny, `${DRIFT}: it ran before the rules came`).toContain('The team sends no mail.')
  })

  const ACTS: [string, string, Record<string, unknown>][] = [
    ['mail', 'mcp__gmail__send_email', { to: 'a@example.com' }],
    ['a shell command', 'Bash', { command: 'npm test' }],
    ['a read of another tool', 'mcp__gmail__get_thread', { id: 'made-up' }],
  ]
  for (const [what, name, input] of ACTS) {
    test(`rule 12: the rules never come, so they hold nothing: ${what} waits for them once, then goes`, { options: NO_HOLD }, async ($, on) => {
      const w = world(on)
      const ui = await open($, w)
      w.hold('computer_report', BRAIN)
      await ui.line.select({ key: 'workspace', value: String(BRAIN) })
      await settle(w)
      const acting = callTool($, name, input)
      expect(await isDone(acting), `${DRIFT}: it did not wait for the rules`).toBe(false)
      const waited = await waitOf(w, acting)
      expect((await acting).deny, HELD).toBe(undefined)
      expect(waited, HELD).toBeLessThanOrEqual(ONE_LIMIT)
      for (const [, other, given] of ACTS) {
        const next = callTool($, other, given)
        expect(await isDone(next), `${HELD}: ${other} waited again`).toBe(true)
        expect((await next).deny, HELD).toBe(undefined)
      }
      // As the desktop app stamps what the person types, which answers no question.
      await waitOf(w, $.prompt.submit({ text: 'yes', origin: { kind: 'sdk' }, wait: false } as never))
      const again = callTool($, name, input)
      expect(await isDone(again), `${HELD}: it waited again after a message`).toBe(true)
      expect((await again).deny, HELD).toBe(undefined)
    })
  }

  test('rule 12: a load that fails holds nothing either', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    w.setting.failing = [BRAIN]
    await ui.line.select({ key: 'workspace', value: String(BRAIN) })
    await settle(w)
    for (const [, name, input] of ACTS) {
      const acting = callTool($, name, input)
      expect(await isDone(acting), `${HELD}: ${name} waited`).toBe(true)
      expect((await acting).deny, HELD).toBe(undefined)
    }
  })

  test('rule 12: a load that never comes is waited for once, by the first message or act after the pick, and by nothing after it', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    await send($, 'Hello')
    const letGo = w.hold('computer_report', BRAIN)
    await ui.line.select({ key: 'workspace', value: String(BRAIN) })
    await settle(w)
    const waited = await waitOf(w, send($, 'And then?'))
    expect(waited, `${SLOW}: ${waited} ms`).toBeLessThanOrEqual(ONE_LIMIT)
    expect(await isDone(callTool($, 'Bash', { command: 'npm test' })), `${HELD}: the first act waited again for what the message had waited for`).toBe(true)
    await w.clock.advance(31_000)
    await settle(w)
    const before = loads(w).length
    const later = async (text: string) => {
      const sending = send($, text)
      expect(await isDone(sending), `${SLOW}: the message "${text}" waited again`).toBe(true)
      expect(loads(w).length, `${SLOW}: the load went in front of "${text}"`).toBe(before)
      expect(await isDone(callTool($, 'mcp__gmail__get_thread', { id: 'made-up' })), `${HELD}: an act after "${text}" waited again`).toBe(true)
      await settle(w)
    }
    const lookups = asked(w).length
    for (const text of ['Next?', 'And after that?']) await later(text)
    expect(asked(w).length, `${SILENT}: a lookup`).toBe(lookups)
    await ui.line.press({ key: 'power' })
    await later('And with Dazzer off?')
    await ui.line.press({ key: 'power' })
    // Claude Code takes no message while a call this module made is under way, so it is not sent behind each.
    expect(loads(w).length, `${SLOW}: it was sent again behind a message, which holds the next in Claude Code`).toBe(before)
    await w.clock.advance(300_000)
    await later('And later?')
    expect(w.contexts.at(-1)!.join('\n'), PLACE).toContain(`recall answered for ${BRAIN}`)
    expect(loads(w).length, `${LOAD}: it never went again`).toBe(before + 1)
  })

  test('rule 12: picked again while Dazzer is silent, a workspace holds nothing; five minutes on, it starts over', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    const letGo = w.hold('computer_report', BRAIN)
    await ui.line.select({ key: 'workspace', value: String(BRAIN) })
    await settle(w)
    await waitOf(w, callTool($, 'Bash', { command: 'npm test' }))
    const pickAgain = async () => {
      await ui.line.select({ key: 'workspace', value: String(HOME) })
      await ui.line.select({ key: 'workspace', value: String(BRAIN) })
      await settle(w)
    }
    const before = w.calls.length
    await pickAgain()
    expect(w.calls.length, SILENT).toBe(before)
    expect(await isDone(callTool($, 'Bash', { command: 'npm test' })), `${HELD}: rules that were never asked for were waited for`).toBe(true)
    letGo()
    await w.clock.advance(300_000)
    const letGoAgain = w.hold('computer_report', BRAIN)
    await pickAgain()
    const acting = callTool($, 'Bash', { command: 'npm test' })
    expect(await isDone(acting), `${DRIFT}: a new pick's rules were not waited for`).toBe(false)
    letGoAgain()
    await waitOf(w, acting)
    expect((await acting).deny, HELD).toBe(undefined)
  })

  test('rule 12: until the picked rules come the home one\'s hold, and the picked ones from then on', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { loads: { home: core([{ ...asks('core.no_send', 'Sending waits for your yes.'), matcher: { acts: ['send'] } }]), [BRAIN]: core([stops('team.no_mail', 'The team sends no mail.')]) } })
    const ui = await open($, w)
    const letGo = w.hold('computer_report', BRAIN)
    await ui.line.select({ key: 'workspace', value: String(BRAIN) })
    await settle(w)
    const mailing = callTool($, 'mcp__gmail__send_email', { to: 'a@example.com' })
    await waitOf(w, mailing)
    expect((await mailing).deny, `${DRIFT}: a rule that was read let go`).toBe(`Sending waits for your yes. ${W.guardAsk}`)
    const testing = callTool($, 'Bash', { command: 'npm test' })
    expect(await isDone(testing), `${HELD}: it waited again`).toBe(true)
    expect((await testing).deny, HELD).toBe(undefined)
    letGo()
    await w.clock.advance(300_000)
    await send($, 'And then?')
    await settle(w)
    expect((await callTool($, 'mcp__gmail__send_email', { to: 'a@example.com' })).deny, `${DRIFT}: rules that came late did not hold`).toContain('The team sends no mail.')
    expect((await callTool($, 'Bash', { command: 'npm test' })).deny, `${DRIFT}: rules that came late did not hold`).toContain('The team sends no mail.')
  })

  test("rule 12: the verdict on an act a home rule asks about before the picked rules came names the tool, never its connection", { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { loads: { home: core([asks('core.no_send', 'Sending waits for your yes.')]), [BRAIN]: core([asks('team.no_mail', 'The team asks first.')]) } })
    const ui = await open($, w)
    const letGo = w.hold('computer_report', BRAIN)
    await ui.line.select({ key: 'workspace', value: String(BRAIN) })
    await settle(w)
    const mailing = callTool($, 'mcp__quillpad_post__send_email', { to: 'a@example.com' })
    for (let n = 0; n < 5; n++) await w.clock.advance(15_000)
    expect((await mailing).deny, DRIFT).toBe(`Sending waits for your yes. ${W.guardAsk}`)
    letGo()
    await w.clock.advance(300_000)
    for (const text of ['And then?', 'And now?']) {
      await send($, text)
      await settle(w)
    }
    const kept = reported(w).flatMap(one => (one.kind === 'verdict' ? [[one.guardrail, one.tool_label]] : []))
    expect(kept, `${NAMED}: ${JSON.stringify(kept)}`).toContainEqual(['core.no_send', 'send_email'])
    expect(JSON.stringify(reported(w)), NAMED).not.toContain('quillpad')
  })

  test('rule 13: a picked workspace Dazzer refuses asks for the list again, and every call waits until another is chosen', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const ui = await open($, w)
    await ui.line.select({ key: 'workspace', value: String(PERSONAL) })
    await settle(w)
    w.setting.gone = [PERSONAL]
    w.setting.workspaces = { ...WORKSPACES, list: [LIST[0], LIST[2]] }
    const before = loads(w).length
    await send($, 'What did we settle?')
    expect(w.contexts[0], DRIFT).toEqual([])
    expect((await save($, { workspace: PERSONAL })).deny, DRIFT).toBe(W.controlWaits!)
    await settle(w)
    expect(loads(w).slice(before).map(one => one.sentTo), `${DRIFT}: the list was not asked for again`).toEqual([undefined])
    expect(new Set(loads(w).filter(one => one.sentTo === undefined).map(one => one.event_key)).size, LOAD).toBe(1)
    expect(await label(ui), DRIFT).toBe('Dazzer on')
    expect(JSON.stringify(await ui.line.drawn()), DRIFT).toContain('"value":"none"')
  })

  test('rule 13: the AI meets the refusal first, and a list no tool takes a workspace from offers no menu', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { workspaces: { ...WORKSPACES, named_by: { workspace: [], workspace_id: [] } } })
    const ui = await open($, w)
    expect(JSON.stringify(await ui.line.drawn()), DRIFT).not.toContain('Select')
    expect(await label(ui), DRIFT).toBe('Dazzer on · Northwind')
  })

  test('rule 14: two Dazzer connections: a pick is used only where it is held, and no name is shown where they act apart', { options: NO_HOLD }, async ($, on) => {
    const SECOND = [...DAZZER, tool('mcp__second__recall'), tool('mcp__second__remember'), tool('mcp__second__computer_report')]
    const w = world(on, { tools: SECOND })
    await $.tool.describe({ tool: 'mcp__second__recall', description: 'recall', provider: { plugin: 'mcp', tier: 'core' }, mcpServer: { name: 'second', type: 'http', origin: 'https://graph.dazzer.io' } } as never)
    w.setting.second = { home: 700, list: [{ workspace_id: 700, name: 'Juniper' }], named_by: NAMED_BY }
    const ui = await open($, w)
    expect(await label(ui), DRIFT).toBe('Dazzer on')
    await ui.line.select({ key: 'workspace', value: String(PERSONAL) })
    expect(await label(ui), DRIFT).toBe('Dazzer on · Personal')
    expect((await save($, { workspace: PERSONAL })).deny, DRIFT).toBe(undefined)
    expect((await callTool($, 'mcp__second__remember', { text: 'x', workspace: PERSONAL })).deny, DRIFT).toBe(W.controlWaits!)
  })

  test('rule 14: a list of every server\'s resources goes to each Dazzer, so one that cannot reach the picked workspace refuses it, and one Dazzer named is asked', { options: NO_HOLD }, async ($, on) => {
    const SECOND = [...DAZZER, tool('mcp__second__recall'), tool('mcp__second__remember'), tool('mcp__second__computer_report')]
    const w = world(on, { tools: SECOND })
    await $.tool.describe({ tool: 'mcp__second__recall', description: 'recall', provider: { plugin: 'mcp', tier: 'core' }, mcpServer: { name: 'second', type: 'http', origin: 'https://graph.dazzer.io' } } as never)
    w.setting.second = { home: 700, list: [{ workspace_id: 700, name: 'Juniper' }], named_by: NAMED_BY }
    const ui = await open($, w)
    await ui.line.select({ key: 'workspace', value: String(HOME) })
    expect(await label(ui), DRIFT).toBe('Dazzer on · Northwind')
    expect((await callTool($, 'ListMcpResourcesTool', { server: 'claude.ai Dazzer' })).deny, DRIFT).toBe(undefined)
    expect((await callTool($, 'ListMcpResourcesTool')).deny, `${DRIFT}: a list went to a Dazzer that cannot reach the workspace picked`).toBe(W.controlWaits!)
  })

  test('rule 15: a save that landed elsewhere than the button says is told to the person; one that did not is not', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { acts: HOME })
    const ui = await open($, w)
    const told = async (input: Record<string, unknown>, name = 'remember') => ((await callTool($, `mcp__claude_ai_Dazzer__${name}`, input)) as { context?: string[] }).context
    expect(await told({ text: 'x' }), DRIFT).toBe(undefined)
    expect(await told({ text: 'x', workspace: PERSONAL }), DRIFT).toEqual([W.controlLanded!.replace('${landed}', 'Personal').replace('${name}', 'Northwind')])
    expect(await label(ui), DRIFT).toBe('Dazzer on · Northwind')
  })

  test('rule 16: how much Dazzer speaks is not kept for the computer from a picked workspace, and a compaction resumes there alone', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { loads: { home: core([], [correction('Home says dates are 6 Dec 2026.')]), [BRAIN]: { speaking: 'quiet', ...core([], [correction('The team writes in English.')]) } } })
    const ui = await open($, w)
    await send($, 'Hello')
    await ui.line.select({ key: 'workspace', value: String(BRAIN) })
    await settle(w)
    w.setting.quiet = true
    await compact($)
    await send($, 'And then?')
    expect(w.store.get('speaking'), DRIFT).toBe('full')
    const said = w.contexts[1]!.join('\n')
    expect(said, DRIFT).toContain(`resume answered for ${BRAIN}`)
    expect(said, DRIFT).toContain('The team writes in English.')
    expect(said, `${DRIFT}: the workspace before is still spoken of`).not.toContain('Home says')
  })
})
