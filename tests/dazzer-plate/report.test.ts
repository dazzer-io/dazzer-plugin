// What the plugin reports to Dazzer from the computer: what a chat loaded and each of its own skills
// opened, with how it was opened, queued in the chat and sent to Dazzer's computer_report through
// the chat's own Dazzer connection (hooks/report.tsx, registered from hooks/recall.tsx). What waits
// in a chat is read from what the next message sends, as Dazzer sees it.
//
// RUN FROM A COPY, as plate.test.ts says: scripts/baseline.mjs puts this file in the tests/ folder
// of a copy of plugins/dazzer, so the plugin's own hooks are one folder up, and source/words.json
// sits beside it as ./words.
//
// The world beneath the module is stood up by hand: the chat's tools, the session, the plugin's own
// files, Claude Code's record of installed plugins, the store, and what Dazzer answers. Each skill
// opens in the engine's order: a typed /name runs its prompt.submit and then expands the skill; the
// Skill tool expands the skill while its call is still running. Every name and id here is made up.
//
// WHAT A CHAT WAS GIVEN. Every message the module adds to, the resume after a compaction, each skill
// body opened and each run of the save reminder queue a chat_added of their own; the tests of the
// other kinds read past it (`reported`), and its own describe reads it (`added`).

import { describe, expect, mock } from 'claude-code/testing'
import type { Engine, MockClock } from 'claude-code/testing'
import type { On, PluginOptions, ToolInfo } from 'claude-code'

import { folderDigestOf, provenanceOf, QUEUE_MOST, withQueued } from '../hooks/report'
import type { Queue, ReportEvent } from '../hooks/report'
import { CORE_CARRIED } from '../hooks/core-carried'
import { coreParts } from '../hooks/start'
import { received, refusalOf, SENT, test } from './sent-to-dazzer'
import words from './words'

declare function setTimeout(run: () => void, ms: number): unknown

/** What the proof says while an open is not queued. */
const NOT_QUEUED = 'open report: a skill opened and nothing was queued'
/** What the rest of this file says when a report is wrong. */
const WRONG = 'open report: what the plugin reports differs from what the computer saw'
/** What the proof says while a message the module added to is not recorded. */
const NO_RECORD = 'chat record: a message the module added text to queued no chat_added'
/** What the proof says when the load names other parts than the plugin and the core it carries. */
const PARTS = 'open report: the load names other parts than the plugin and the core it carries'
/** The core part a chat's load names, read from the generated record itself rather than from start's
 * coreParts(): none while the plugin carries no core. */
const CARRIED = CORE_CARRIED as unknown as { version: number }
const CORE_PART = CARRIED.version > 0 ? [{ name: 'core', version: String(CARRIED.version) }] : []
/** What the proof says when a core skill's version goes in a shape Dazzer's A_VERSION refuses. */
const CARRIED_TEXT = "carried version: a core skill's version was sent as text, which Dazzer refuses"
/** A core skill the plugin carries, read from the generated record, whose key is its folder's name
 * under skills/; none while the plugin carries no core. */
const CORE_KEY = (CORE_CARRIED as unknown as { ways: readonly { key: string }[] }).ways[0]?.key

const NO_PLATE: PluginOptions = { startup_hold_seconds: 0, plate: 'off' }
const SKILL = 'using-dazzer'
/** Where Claude Code keeps its own files, invented. */
const CONFIG_ROOT = '/home/ana/.claude'
const STARTED = { cwd: '/work', surface: 'terminal', isInteractive: true } as const
/** sha256 of each invented chat id, computed outside the plugin. */
const HASH: Record<string, string> = {
  'chat-7f3a': 'cd6d09b43f2fb1f08a92567877d0e8dfe9f5be09466950710c31247dd0556676',
  'chat-one': '60fcee5b15394f30cf022d7bab40b68f7b1abc3943fda39e306f843eae893613',
  'chat-two': '759e1ac319dd7cf555842fe0792b57402690ee358e2c03659b4a2ecb8314e025',
  'chat-three': '674d50b5d995631ee0b86ea72cfd1a8abcd9d735bb38de2d9c39a4c4e47d6d46',
  'chat-four': '2cb3197a7a69020a42e26ba864fb70f0d363b0208fc9a4fa3e16d4c9b4f264b2',
}

const tool = (name: string, mcp = true): ToolInfo => ({ name, description: name, mcp })
const DAZZER = [tool('Read', false), tool('mcp__claude_ai_Dazzer__recall'), tool('mcp__claude_ai_Dazzer__computer_report')]
/** A Dazzer from before this release: no computer_report. */
const OLDER_DAZZER = [tool('Read', false), tool('mcp__claude_ai_Dazzer__recall')]

type Call = { server: string; tool: string; args: Record<string, unknown> }
type Setting = {
  tools?: ToolInfo[]
  chat?: string
  version?: string
  /** How Claude Code's record of installed plugins names the folder the plugin runs from. */
  copy?: 'installed' | 'folder'
  /** The store, shared across chats when given; `throws` refuses every read and write. */
  store?: Map<string, unknown> | 'throws'
  /** What Dazzer answers each event, by its key; kept when not given. */
  outcome?: (key: string, kind: string) => string
  /** The servers the engine lists; the account's Dazzer connector, connected, when not given. */
  servers?: { name: string; scope: string; state: string }[]
  /** What Dazzer's recall does with each message, by its count from 1: answers when not given. */
  recall?: (n: number) => 'answers' | 'refused' | 'late'
  /** The plugin's data folder, as Claude Code hands it to the plugin's hooks; none when not given. */
  data?: string
  /** The chat's folder and the files in it the module may look for; no look can be made when not given. */
  files?: Map<string, string>
  /** The folders under the plugin's skills/; using-dazzer and keeping-your-place when not given. */
  skills?: string[]
}
type World = { calls: Call[]; clock: MockClock; tools: ToolInfo[]; finishCall: () => void; files: Map<string, string> }

function world(on: On, setting: Setting = {}): World {
  const w: World = { calls: [], clock: mock.clock(on, { now: Date.parse('2026-12-05T09:00:00Z') }), tools: setting.tools ?? DAZZER, finishCall: () => {}, files: setting.files ?? new Map() }
  const chat = setting.chat ?? 'chat-7f3a'
  let root = ''
  let recalls = 0
  if (setting.files !== undefined) {
    on('session.cwd', () => ({ value: '/work' }))
    on('fs.exists', ($, e) => ({ value: w.files.has(e.path) }))
  }
  on('process.hookEnv', () => (setting.data === undefined ? { deny: 'no hook env here' } : { value: { CLAUDE_PLUGIN_DATA: setting.data } }))
  on('tool.list', () => ({ value: w.tools }))
  on('state.get', { plugin: 'engine', key: 'servers' }, () => ({
    value: { value: setting.servers ?? [{ name: 'claude.ai Dazzer', scope: 'claudeai', state: 'connected' }], version: 1 },
  }))
  on('session.id', () => ({ value: chat }))
  on('session.version', () => ({ value: { version: '2.1.326', base: '2.1.326' } }))
  on('session.info', () => ({ value: { transcriptPath: '', configRoot: CONFIG_ROOT } }))
  on('fs.read', ($, e) => {
    if (e.path.endsWith('/.claude-plugin/plugin.json')) {
      root = e.path.slice(0, -'/.claude-plugin/plugin.json'.length)
      return { value: JSON.stringify({ name: 'dazzer', version: setting.version ?? '1.1.1' }) }
    }
    if (e.path === `${CONFIG_ROOT}/plugins/installed_plugins.json`) {
      const installPath = setting.copy === 'folder' ? '/home/ana/.claude/plugins/cache/dazzer/dazzer/1.1.0' : root
      return { value: JSON.stringify({ version: 2, plugins: { 'dazzer@dazzer': [{ scope: 'user', installPath, version: '1.1.1' }] } }) }
    }
    const file = w.files.get(e.path)
    return file === undefined ? { deny: `no file ${e.path}` } : { value: file }
  })
  on('fs.list', ($, e) =>
    e.path.endsWith('/skills')
      ? { value: (setting.skills ?? [SKILL, 'keeping-your-place']).map(name => ({ name, kind: 'dir', size: 0, mtimeMs: 0, isLink: false })) }
      : { deny: `no folder ${e.path}` },
  )
  const store = setting.store ?? new Map<string, unknown>()
  on('store.get', ($, e) => (store === 'throws' ? { deny: 'the store is unavailable' } : { value: store.get(e.key) }))
  on('store.set', ($, e) => {
    if (store === 'throws') return { deny: 'the store is unavailable' }
    store.set(e.key, JSON.parse(JSON.stringify(e.value)))
    return { value: undefined }
  })
  on('mcp.call', async ($, e) => {
    if (e.tool === 'computer_report') received(e.args.events as unknown[])
    w.calls.push({ server: e.server, tool: e.tool, args: e.args })
    const recall = e.tool === 'recall' ? (setting.recall?.((recalls += 1)) ?? 'answers') : 'answers'
    if (recall === 'refused') return { deny: 'MCP server not connected' }
    // A recall that never answers: the module gives up on it at its own limit.
    if (recall === 'late') await new Promise<void>(() => {})
    if (e.tool === 'computer_report') {
      const events = e.args.events as ReportEvent[]
      const results = events.map(one => ({ event_key: one.event_key, outcome: setting.outcome?.(one.event_key, one.kind) ?? 'kept' }))
      return { value: { content: [{ type: 'text', text: JSON.stringify({ results }, null, 2) }], isError: false } }
    }
    return { value: { content: [{ type: 'text', text: 'Recorded: nothing new.' }], isError: false } }
  })
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('session.compact', () => ({ messages: [{ role: 'user', text: 'Summary of the chat so far.', toolUses: [] }] }))
  on('command.run', () => ({ text: '' }))
  on('skill.prompt', ($, e) => ({ text: e.text }))
  on('prompt.submit', ($, e) => ({ text: e.text, context: e.context }))
  // A tool call runs until the test finishes it, so a skill can open while it runs.
  on('tool.call', async () => {
    await new Promise<void>(resolve => {
      w.finishCall = resolve
    })
    return { result: { success: true }, text: 'done' }
  })
  return w
}

/** Lets what is running reach its next wait, with no time passing. */
async function ticks(): Promise<void> {
  for (let turn = 0; turn < 20; turn++) await new Promise<void>(resolve => setTimeout(resolve, 2))
}

/** Lets what the module scheduled run: a timer due now, and the calls it started. */
async function settle(w: World): Promise<void> {
  await w.clock.advance(1)
  await ticks()
}

/** The person typing a message, or a slash command, and pressing Enter. */
const send = ($: Engine, text: string) => $.prompt.submit({ text, origin: { kind: 'composer' }, wait: false } as never)
/** One of the plugin's skills, expanded for the model as the engine expands it. */
const expand = ($: Engine, skill: string, pluginName = 'dazzer') => $.skill.prompt({ skill, text: 'The skill.', pluginName, source: 'plugin' })
/** A slash command run, its prompt.submit then its skill expanded, from `origin`. */
async function typed($: Engine, name: string, origin: Record<string, unknown> = { kind: 'composer' }, isMeta?: true): Promise<void> {
  await $.prompt.submit({ text: `/${name}`, command: { name, args: '' }, origin, wait: false, ...(isMeta ? { isMeta } : {}) } as never)
  await expand($, name)
}

/** Every event the module sent to Dazzer's computer_report. */
const everything = (w: World) => w.calls.filter(call => call.tool === 'computer_report').flatMap(call => call.args.events as ReportEvent[])
/** Every event sent but what a chat was given, which its own describe reads. */
const reported = (w: World) => everything(w).filter(one => one.kind !== 'chat_added')
/** What a chat was given, as sent. */
const added = (w: World) => everything(w).filter((one): one is Extract<ReportEvent, { kind: 'chat_added' }> => one.kind === 'chat_added')
/** What waited in the chat: what the next message sends. */
async function waiting($: Engine, w: World): Promise<ReportEvent[]> {
  const before = reported(w).length
  await send($, 'And then?')
  await settle(w)
  return reported(w).slice(before)
}
const opensIn = (events: ReportEvent[]) => events.filter(one => one.kind === 'skill_opened')

describe('how a skill was opened', () => {
  test('a typed /name is opened typed, and so is /dazzer:name', { options: NO_PLATE }, async ($, on) => {
    const w = world(on)
    for (const name of [SKILL, `dazzer:${SKILL}`]) {
      await typed($, name)
      const open = opensIn(await waiting($, w))[0]
      expect(open, `${NOT_QUEUED}: /${name}`).toBeDefined()
      expect(open, `${WRONG}: /${name}`).toMatchObject({ skill: SKILL, plugin: 'dazzer', route: 'typed', session_hash: HASH['chat-7f3a'] })
    }
  })

  test('the same command from a plugin, or hidden, is opened in a way not known', { options: NO_PLATE }, async ($, on) => {
    const w = world(on)
    await send($, 'Hello')
    await typed($, SKILL, { kind: 'plugin', name: 'other' })
    await typed($, SKILL, { kind: 'composer' }, true)
    await typed($, SKILL, { kind: 'plugin', name: 'other', asUser: true })
    const routes = opensIn(await waiting($, w)).map(one => one.kind === 'skill_opened' && one.route)
    expect(routes, NOT_QUEUED).toHaveLength(3)
    expect(routes, WRONG).toEqual(['unknown', 'unknown', 'unknown'])
  })

  test('a Skill tool open is opened through the Skill tool, and its call adds no second report', { options: NO_PLATE }, async ($, on) => {
    const w = world(on)
    await send($, 'Hello')
    const call = $.tool.call({ tool: 'Skill', tool_use_id: 't1', skill: `dazzer:${SKILL}` } as never)
    await ticks()
    await expand($, `dazzer:${SKILL}`)
    w.finishCall()
    await call
    const found = opensIn(await waiting($, w))
    expect(found, NOT_QUEUED).toHaveLength(1)
    expect(found[0], WRONG).toMatchObject({ skill: SKILL, route: 'skill_tool' })
  })

  test("a skill opened before the chat's first prompt is a preload; another plugin's skill is not reported", { options: NO_PLATE }, async ($, on) => {
    const w = world(on)
    await expand($, 'commit', 'other')
    await expand($, SKILL)
    const found = opensIn(await waiting($, w))
    expect(found, NOT_QUEUED).toHaveLength(1)
    expect(found[0], WRONG).toMatchObject({ skill: SKILL, route: 'preload' })
  })
})

describe('what a chat loaded', () => {
  test('the first message reports the load before it goes on, and the opens waiting once it has, each with its chat', { options: NO_PLATE }, async ($, on) => {
    const w = world(on)
    await $.session.start(STARTED)
    const started = new Date(w.clock.now()).toISOString()
    await typed($, SKILL)
    // The report goes late: the chat started a minute before its first message.
    await w.clock.advance(60_000)
    await send($, 'Hello')
    expect(reported(w).map(one => one.kind), `${WRONG}: a report other than the load went before the message had gone on`).toEqual(['chat_loaded'])
    await settle(w)
    const sent = reported(w)
    expect(sent.map(one => one.kind), NOT_QUEUED).toEqual(['chat_loaded', 'skill_opened'])
    for (const one of sent) expect(one.session_hash, `${WRONG}: an event without its chat`).toBe(HASH['chat-7f3a'])
    expect(new Set(sent.map(one => one.event_key)).size, `${WRONG}: two events share a key`).toBe(2)
    const { parts, ...load } = sent[0] as ReportEvent & { parts?: unknown }
    expect(parts, PARTS).toEqual([{ name: 'plugin:dazzer', version: '1.1.1' }, ...CORE_PART])
    expect(load, WRONG).toEqual({
      kind: 'chat_loaded',
      event_key: load.event_key,
      session_hash: HASH['chat-7f3a'],
      app_version: '2.1.326',
      plugin_provenance: 'installed',
      update_path: 'first',
      install_hash: (load as { install_hash?: string }).install_hash,
      started_at: started,
      skills_carried: [{ name: SKILL }, { name: 'keeping-your-place' }],
    })
    expect((load as { install_hash?: string }).install_hash, `${WRONG}: the computer is not named by a hash`).toMatch(/^[0-9a-f]{64}$/)
    expect(await waiting($, w), `${WRONG}: what Dazzer kept still waits`).toEqual([])
  })

  test("a core skill's version goes as a positive whole number, in the load and in its open", { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { skills: [SKILL, ...(CORE_KEY === undefined ? [] : [CORE_KEY])] })
    await send($, 'Hello')
    await settle(w)
    const load = reported(w).find(one => one.kind === 'chat_loaded') as { skills_carried?: { name: string; version?: unknown }[] } | undefined
    expect(load, NOT_QUEUED).toBeDefined()
    // With no core carried there is no core skill to name, so no skill carries a version at all.
    if (CORE_KEY === undefined) {
      expect(load!.skills_carried?.filter(one => 'version' in one), `${WRONG}: a version for a skill no core carries`).toEqual([])
      return
    }
    await expand($, CORE_KEY)
    const open = (opensIn(await waiting($, w)) as { skill?: string; version?: unknown }[]).find(one => one.skill === CORE_KEY)
    expect(open, `${NOT_QUEUED}: ${CORE_KEY}`).toBeDefined()
    const versions = [load!.skills_carried?.find(one => one.name === CORE_KEY)?.version, open!.version]
    for (const version of versions) expect(typeof version === 'number' && Number.isInteger(version) && version > 0, `${CARRIED_TEXT}: ${JSON.stringify(version)}`).toBe(true)
  })

  test('a plugin no installed copy is, as with --plugin-dir, says where it came from is not known', { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { copy: 'folder' })
    await send($, 'Hello')
    await settle(w)
    expect(reported(w)[0], WRONG).toMatchObject({ kind: 'chat_loaded', plugin_provenance: 'unknown' })
  })

  test("the engine's own id names where the plugin came from", () => {
    expect(provenanceOf('dazzer@dazzer'), WRONG).toBe('installed')
    expect(provenanceOf('dazzer@inline'), WRONG).toBe('inline')
    for (const id of ['dazzer@builtin', 'dazzer@skills-dir', 'dazzer@synced', 'dazzer', undefined]) expect(provenanceOf(id), `${WRONG}: ${id}`).toBe('unknown')
  })

  test('a store that cannot be read says how the plugin got here is not known', { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { store: 'throws' })
    await send($, 'Hello')
    await settle(w)
    const load = reported(w)[0]
    expect(load, WRONG).toMatchObject({ kind: 'chat_loaded', update_path: 'unknown' })
    expect(load, `${WRONG}: a computer named with no key`).not.toHaveProperty('install_hash')
  })
})

// Four chats on one computer, one after another, sharing the plugin's store.
describe('how the plugin reached its version, across four chats', () => {
  const store = new Map<string, unknown>()
  const loadOf = async ($: Engine, on: On, chat: string, version: string, after?: ($: Engine) => Promise<unknown>) => {
    const w = world(on, { chat, version, store })
    await send($, 'Hello')
    await settle(w)
    await after?.($)
    return reported(w).find(one => one.kind === 'chat_loaded')
  }

  test('the first chat on this computer reads first', { options: NO_PLATE }, async ($, on) => {
    expect(await loadOf($, on, 'chat-one', '1.1.1'), WRONG).toMatchObject({ update_path: 'first' })
  })
  test('the same version reads none', { options: NO_PLATE }, async ($, on) => {
    expect(await loadOf($, on, 'chat-two', '1.1.1'), WRONG).toMatchObject({ update_path: 'none' })
  })
  test("a newer version with no plugin command since reads background, Claude Code's own refresh", { options: NO_PLATE }, async ($, on) => {
    const load = await loadOf($, on, 'chat-three', '1.1.2', chat => chat.command.run({ command: 'plugin', args: '' } as never))
    expect(load, WRONG).toMatchObject({ update_path: 'background' })
  })
  test('a newer version after /plugin reads by_command', { options: NO_PLATE }, async ($, on) => {
    expect(await loadOf($, on, 'chat-four', '1.1.3'), WRONG).toMatchObject({ update_path: 'by_command', session_hash: HASH['chat-four'] })
  })
})

describe('sending the reports', () => {
  test('the call is the one the README lists: computer_report with the events, on a message', { options: NO_PLATE }, async ($, on) => {
    const w = world(on)
    await send($, 'Hello')
    await settle(w)
    const listed = (words as unknown as { reports?: { tool: string; when: string[]; args: Record<string, unknown> }[] }).reports ?? []
    const calls = w.calls.filter(call => call.tool !== 'recall')
    // The load goes with the message and what the message was given once it has gone on: one call, made twice.
    const shapes = [...new Set(calls.map(call => JSON.stringify({ tool: call.tool, args: Object.keys(call.args) })))].map(one => JSON.parse(one))
    expect(shapes, WRONG).toEqual(listed.filter(one => one.when.includes('prompt.submit')).map(one => ({ tool: one.tool, args: Object.keys(one.args) })))
    expect([...new Set(calls.map(call => call.server))], WRONG).toEqual(['claude_ai_Dazzer'])
  })

  test('no Dazzer at all: the reports wait, and go once it is', { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { tools: [tool('Read', false)], servers: [] })
    await send($, 'Hello')
    await settle(w)
    expect(w.calls, WRONG).toEqual([])
    w.tools = DAZZER
    expect((await waiting($, w)).map(one => one.kind), `${WRONG}: the reports were let go`).toEqual(['chat_loaded', 'notice_shown'])
  })

  test('the account connector connected with no tools loaded: the load waits and goes once it is listed, and no showing of a line never shown', { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { tools: [tool('Read', false)] })
    await send($, 'Hello')
    await settle(w)
    expect(w.calls, WRONG).toEqual([])
    w.tools = DAZZER
    expect((await waiting($, w)).map(one => one.kind), `${WRONG}: the load was let go, or a Dazzer present was reported unreachable`).toEqual(['chat_loaded'])
  })

  test('a Dazzer without computer_report gets nothing, and what waited is let go', { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { tools: OLDER_DAZZER })
    await send($, 'Hello')
    await settle(w)
    expect(reported(w), WRONG).toEqual([])
    w.tools = DAZZER
    expect(await waiting($, w), `${WRONG}: what waited was kept for a Dazzer without computer_report`).toEqual([])
  })

  test('an event Dazzer could not keep goes again with the next message, under the same key', { options: NO_PLATE }, async ($, on) => {
    let refusals = 1
    const w = world(on, { outcome: () => (refusals-- > 0 ? 'not_kept' : 'kept') })
    await send($, 'Hello')
    await settle(w)
    const first = reported(w)
    expect((await waiting($, w)).map(one => one.event_key), `${WRONG}: an event not kept was not sent again under its key`).toEqual([first[0]!.event_key])
    expect(await waiting($, w), `${WRONG}: a kept event was sent again`).toEqual([])
  })

  test('a memory not on the core keeps nothing, and the queue is let go', { options: NO_PLATE }, async ($, on) => {
    let answer = 'not_recorded'
    const w = world(on, { outcome: () => answer })
    await send($, 'Hello')
    await settle(w)
    expect(reported(w).length, WRONG).toBe(1)
    answer = 'kept'
    expect(await waiting($, w), `${WRONG}: what a memory off the core answered still waits`).toEqual([])
  })

  test("the AI's own call to Dazzer's computer_report is answered on the computer and sent nowhere", { options: NO_PLATE }, async ($, on) => {
    const w = world(on)
    const answer = await $.tool.call({ tool: 'mcp__claude_ai_Dazzer__computer_report', tool_use_id: 't9', events: [] } as never)
    expect(answer, WRONG).toEqual({ deny: (words as unknown as { reportRefusal: string }).reportRefusal })
    expect(w.calls, WRONG).toEqual([])
  })

  test('past 200 waiting, the oldest goes', () => {
    let queue: Queue = { events: [], made: 0 }
    for (let n = 0; n < QUEUE_MOST + 3; n++) {
      queue = withQueued(queue, { kind: 'skill_opened', event_key: `k${n}`, session_hash: 'h', skill: SKILL, plugin: 'dazzer', route: 'unknown' })
    }
    expect(queue.events.length, WRONG).toBe(QUEUE_MOST)
    expect(queue.events[0]!.event_key, WRONG).toBe('k3')
    expect(queue.dropped, `${WRONG}: what the queue let go was not counted`).toBe(3)
  })
})

describe('what a chat was given', () => {
  const RECALLED = 'Recorded: nothing new.'
  const LINE = (words as unknown as { recallLine: string }).recallLine
  /** What every chat_added carries beside its counts: the mode and the versions. */
  const core = coreParts()[0]
  const CARRIES = { speaking: 'full', plugin_version: '1.1.1', ...(core === undefined ? {} : { core_set_version: Number(core.version) }) }
  const NOTHING_FAILED = { recall_failed: 0, recall_timed_out: 0, hook_errors: 0 }
  const sized = (text: string) => ({ chars_added: [...text].length, lines_added: text.split('\n').length })
  const from = (w: World, source: string) => added(w).filter(one => one.source === source)

  test('each message the module adds to queues one chat_added with what it added, the mode and the versions', { options: NO_PLATE }, async ($, on) => {
    const w = world(on)
    await send($, 'Hello')
    await settle(w)
    await send($, 'And then?')
    await settle(w)
    const module = from(w, 'module')
    expect(module, NO_RECORD).toHaveLength(2)
    expect(module[0], WRONG).toEqual({ kind: 'chat_added', event_key: module[0]!.event_key, session_hash: HASH['chat-7f3a'], source: 'module', ...sized(RECALLED), ...NOTHING_FAILED, ...CARRIES })
    expect(new Set(added(w).map(one => one.event_key)).size, `${WRONG}: two records share a key`).toBe(added(w).length)
  })

  test('a recall that fails and one that does not answer in time are told apart', { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { recall: n => (n === 2 ? 'refused' : n === 3 ? 'late' : 'answers') })
    await send($, 'Hello')
    await settle(w)
    await send($, 'And then?')
    await settle(w)
    const late = send($, 'And after that?')
    await ticks()
    await w.clock.advance(30_000)
    await late
    await settle(w)
    const module = from(w, 'module')
    expect(module, NO_RECORD).toHaveLength(3)
    expect(module.map(one => [one.recall_failed, one.recall_timed_out]), `${WRONG}: a failed and a late recall read alike`).toEqual([[0, 0], [1, 0], [0, 1]])
    expect(module[1], WRONG).toMatchObject(sized(LINE))
  })

  test('the resume after a compaction is a chat_added of its own', { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { tools: [...DAZZER, tool('mcp__claude_ai_Dazzer__resume')] })
    await send($, 'Hello')
    await settle(w)
    await $.session.compact({ trigger: 'manual', messages: [{ role: 'user', text: 'Summary of the chat so far.', toolUses: [] }] } as never)
    await send($, 'And then?')
    await settle(w)
    expect(from(w, 'resume'), NO_RECORD).toEqual([expect.objectContaining({ source: 'resume', ...sized(RECALLED), ...NOTHING_FAILED, ...CARRIES })])
    expect(from(w, 'module'), `${WRONG}: the resume was counted with the module's own lines`).toHaveLength(2)
    expect(from(w, 'module')[1], WRONG).toMatchObject(sized(RECALLED))
  })

  test("a skill body opened is a chat_added of its own; another plugin's skill is not", { options: NO_PLATE }, async ($, on) => {
    const w = world(on)
    await expand($, 'commit', 'other')
    await expand($, SKILL)
    await send($, 'Hello')
    await settle(w)
    expect(from(w, 'skill_body'), NO_RECORD).toEqual([expect.objectContaining({ ...sized('The skill.'), ...NOTHING_FAILED, ...CARRIES })])
  })

  test("each run of the save reminder its spool holds goes once, as one chat_added from capture_sweep", { options: NO_PLATE }, async ($, on) => {
    const data = '/home/ana/.claude/plugins/data/dazzer-dazzer'
    const spool = `${data}/capture/chat-7f3a.added`
    const w = world(on, { data })
    w.files.set(spool, '214 1 0\nnot a line\n0 0 1\n')
    await send($, 'Hello')
    await settle(w)
    expect(from(w, 'capture_sweep').map(one => [one.chars_added, one.lines_added, one.hook_errors]), NO_RECORD).toEqual([[214, 1, 0], [0, 0, 1]])
    await send($, 'And then?')
    await settle(w)
    expect(from(w, 'capture_sweep'), `${WRONG}: a run of the save reminder was reported twice`).toHaveLength(2)
    w.files.set(spool, `${w.files.get(spool)}220 1 0\n`)
    await send($, 'And after that?')
    await settle(w)
    expect(from(w, 'capture_sweep').slice(2), `${WRONG}: a later run was not reported`).toEqual([expect.objectContaining({ chars_added: 220, lines_added: 1, ...NOTHING_FAILED, ...CARRIES })])
  })

  test('past 200 waiting, the next chat_added says how many went', { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { tools: [tool('Read', false)], servers: [] })
    // Each open queues two events: its own and its body's.
    for (let n = 0; n < QUEUE_MOST / 2 + 1; n++) await expand($, SKILL)
    w.tools = DAZZER
    await send($, 'Hello')
    await settle(w)
    expect(from(w, 'module'), NO_RECORD).toHaveLength(1)
    expect(from(w, 'module')[0]!.queue_dropped, `${WRONG}: what the queue let go was not reported`).toBe(2)
  })

  test("a memory off the core keeps what a chat was given, so it is not let go with the rest", { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { outcome: (key, kind) => (kind === 'chat_added' ? 'kept' : 'not_recorded') })
    await expand($, SKILL)
    await send($, 'Hello')
    await settle(w)
    expect(from(w, 'skill_body'), `${NO_RECORD}: let go with a memory off the core`).toHaveLength(1)
    expect(from(w, 'module'), NO_RECORD).toHaveLength(1)
  })
})

describe("the person's old folder", () => {
  test('its marker files found, with its template version, ride in the load; none found reads absent', { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { files: new Map([['/work/.dazzer/version.json', '{"folder":"dazzer","version":"1.1.0"}\n'], ['/work/.dazzer/skills-in-dazzer', 'Kept in Dazzer.\n']]) })
    await send($, 'Hello')
    expect(reported(w)[0], WRONG).toMatchObject({ kind: 'chat_loaded', old_folder: { present: true, template_version: '1.1.0' } })
  })

  test('a marker alone is present with no version; none is absent', { options: NO_PLATE }, async ($, on) => {
    const one = world(on, { files: new Map([['/work/.dazzer/this-computer-only', 'Here only.\n']]) })
    await send($, 'Hello')
    expect(reported(one)[0], WRONG).toMatchObject({ kind: 'chat_loaded', old_folder: { present: true } })
    expect((reported(one)[0] as { old_folder?: object }).old_folder, `${WRONG}: a version read from no file`).not.toHaveProperty('template_version')
  })

  test('no marker found is absent', { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { files: new Map() })
    await send($, 'Hello')
    expect(reported(w)[0], WRONG).toMatchObject({ kind: 'chat_loaded', old_folder: { present: false } })
  })
})

describe("a skill folder's digest", () => {
  // The same input through Dazzer's folderDigestOf (in the server's computer-report tool)
  // gives this value; a path beyond U+FFFF and one in U+E000 sort apart by bytes and by UTF-16.
  const MANIFEST = [
    { path: 'SKILL.md', hash: '59221d332361f1e4568d9f27ef9b516155d4013b11122e3137af9a4464ed07a3' },
    { path: 'scripts/run.sh', hash: 'ee97b759a5436f4cc212b147b5bc3746d6606f667aab1f56dacbb8df781a003e' },
    { path: '\u{e000}-private.md', hash: 'ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb' },
    { path: '\u{1f600}-smile.md', hash: '3e23e8160039594a33894f6564e1b1348bbd7a0088d42c4acb73eeaed59c009d' },
    { path: 'README.md', hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
  ]
  const PINNED = '211983f27bc0c94c105106a630006eb738e0903a8738b4e46c0effdf42a75ac5'

  test("is Dazzer's, byte for byte, in any order", async () => {
    expect(await folderDigestOf(MANIFEST), `${WRONG}: the folder digest is not Dazzer's`).toBe(PINNED)
    expect(await folderDigestOf([...MANIFEST].reverse()), `${WRONG}: the folder digest depends on the files' order`).toBe(PINNED)
  })
})

describe("the copy of Dazzer's shapes, read as Dazzer reads an event", () => {
  /** What this describe says when the reader keeps or refuses an event other than Dazzer would. */
  const READS = `${SENT}: the copy's reader reads an event other than Dazzer does`
  const CHAT = '7f3a'.repeat(16)
  const loaded = { kind: 'chat_loaded', event_key: 'event-1', session_hash: CHAT, plugin_provenance: 'installed', update_path: 'none', parts: [{ name: 'plugin:dazzer', version: '1.1.1' }], skills_carried: [{ name: 'dazzer-remember', version: 2 }] }
  const own = { kind: 'skill_opened', event_key: 'event-2', session_hash: CHAT, skill: 'weekly-plan', source: 'own', way_key: 'way-weekly-plan', route: 'typed' }
  const verdict = { kind: 'verdict', event_key: 'event-3', session_hash: CHAT, guardrail: 'core.no_send_without_yes', strength: 'ask', verdict: 'let_through_with_yes', act_fingerprint: 'a1'.repeat(32), tool_label: 'mcp__mail__send_email', act_class: 'send', act_ran: true, occurred_at: '2026-12-05T09:00:00.000Z' }
  const notice = { kind: 'notice_shown', event_key: 'event-4', session_hash: CHAT, notice: 'dazzer_unreachable' }

  test('keeps an event in its shape, and names the kind and the field of one it refuses', () => {
    for (const one of [loaded, own, verdict, notice]) expect(refusalOf(one), `${READS}: ${one.kind}`).toBeUndefined()
    const asText = { ...loaded, skills_carried: [{ name: 'dazzer-remember', version: 2 }, { name: 'dazzer-start', version: '1' }] }
    expect(refusalOf(asText), READS).toBe('chat_loaded.skills_carried.1.version: "1" is not integer')
    expect(refusalOf({ ...verdict, act_class: 'public_web' }), READS).toBe('verdict.act_class: "public_web" is not one of send, read_other_tool, could_matter, program')
  })

  test('reads the rules beside the fields: an if and then, and a dependentRequired', () => {
    expect(refusalOf({ ...own, version: 3 }), `${READS}: an open of a person's own way with a version`).toBe('skill_opened.version: is not kept at all')
    const { way_key: _gone, ...unnamed } = own
    expect(refusalOf(unnamed), `${READS}: an open of a person's own way with no way_key`).toBe('skill_opened.way_key: is required and missing')
    expect(refusalOf({ ...own, source: 'plugin', version: 3 }), `${READS}: the rule held an open that is not a person's own`).toBeUndefined()
    expect(refusalOf({ ...verdict, answer_language: 'en' }), READS).toBe('verdict.answer_language: is sent without answer')
    expect(refusalOf({ ...verdict, answer: 'yes', answer_language: 'en' }), READS).toBeUndefined()
  })

  test('refuses rather than passes a keyword it cannot read, or a kind the copy does not name', () => {
    const unread = { notice_shown: { type: 'object', properties: { notice: { type: 'string', enum: ['dazzer_unreachable'] } }, minProperties: 1 } }
    expect(refusalOf(notice, unread), READS).toBe('notice_shown: refused unread, since notice_shown has the keyword minProperties, which this reader cannot read')
    expect(refusalOf({ ...notice, kind: 'allowance_given' }), READS).toBe(`"allowance_given": is no kind the copy of Dazzer's shapes names`)
  })
})
