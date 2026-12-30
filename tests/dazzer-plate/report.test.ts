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

import { folderDigestOf, provenanceOf, QUEUE_MOST, sha256Hex, withQueued } from '../hooks/report'
import type { Queue, ReportEvent } from '../hooks/report'
import { test } from './limit'
import words from './words'

declare function setTimeout(run: () => void, ms: number): unknown

/** What the proof says while an open is not queued. */
const NOT_QUEUED = 'open report: a skill opened and nothing was queued'
/** What the rest of this file says when a report is wrong. */
const WRONG = 'open report: what the plugin reports differs from what the computer saw'
/** What the proof says while a message the module added to is not recorded. */
const NO_RECORD = 'chat record: a message the module added text to queued no chat_added'
/** What the proof says while what an earlier message queued waits for a timer that may never fire. */
const WAITED = 'chat record: a report waiting from an earlier message did not go with the next one'
/** What the proof says when the load names a part beside the plugin: the add-on carries only Dazzer's rules, never a core. */
const PARTS = 'open report: the load names other parts than the plugin'
/** What the proof says when a carried skill's version goes in a shape Dazzer refuses (plugin#90). */
const CARRIED_TEXT = "carried version: a carried skill's version was sent other than as a whole number, which Dazzer refuses"
/** What the proof says while a chat_added, or the load, goes without the Claude app that ran the chat. */
const NO_APP = 'chat record: a chat_added named no Claude app'
/** What the proof says while a user copy and a project copy on one computer read as one install, or the load names no marketplace. */
const ONE_COPY = 'chat record: the load did not name its own installed copy and marketplace'
/** What the proof says while the record of installed plugins is looked for anywhere but Claude's plugins folder. */
const NOT_FOUND = "plugins folder: the record of installed plugins was not read from Claude's plugins folder"

const NO_PLATE: PluginOptions = { startup_hold_seconds: 0, plate: 'off' }
const SKILL = 'using-dazzer'
const RESTORED = 'Restored your session.\n\nDrafting the Lumen launch note.'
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
  /**
   * How Claude Code's record of installed plugins names the folder the plugin runs from: its user
   * copy, its project copy beside a user copy elsewhere, or no copy at all.
   */
  copy?: 'installed' | 'project' | 'folder'
  /** The marketplace the record's id names after its @; dazzer when not given. */
  marketplace?: string
  /** The folder Claude Code's record of installed plugins sits in; the invented config root's plugins folder when not given. */
  plugins?: string
  /** What the engine gives the module for other variables, as CLAUDE_CODE_ENTRYPOINT or CLAUDE_CONFIG_DIR; none when not given. */
  env?: Record<string, string>
  /** The session's config root; the invented one when not given, none when null. */
  configRoot?: string | null
  /** The store, shared across chats when given; `throws` refuses every read and write. */
  store?: Map<string, unknown> | 'throws'
  /** What Dazzer answers each event, by its key; kept when not given. */
  outcome?: (key: string, kind: string) => string
  /** The servers the engine lists; the account's Dazzer connector, connected, when not given. */
  servers?: { name: string; scope: string; state: string }[]
  /** What Dazzer's recall does with each message, by its count from 1: answers when not given. */
  recall?: (n: number) => 'answers' | 'refused' | 'late'
  /** What Dazzer's computer_report does with each call, by its count from 1: answers when not given. */
  report?: (n: number) => 'answers' | 'refused'
  /** The plugin's data folder, as Claude Code hands it to the plugin's hooks; none when not given. */
  data?: string
  /** The home folder the engine reads; an invented one when not given, none when null. */
  home?: string | null
  /** The plugin's own .mcp.json; none when not given, as in the copy from GitHub. */
  mcp?: string
  /** The chat's folder and the files in it the module may look for; no look can be made when not given. */
  files?: Map<string, string>
}
type World = { calls: Call[]; clock: MockClock; tools: ToolInfo[]; finishCall: () => void; files: Map<string, string> }

function world(on: On, setting: Setting = {}): World {
  const w: World = { calls: [], clock: mock.clock(on, { now: Date.parse('2026-12-05T09:00:00Z') }), tools: setting.tools ?? DAZZER, finishCall: () => {}, files: setting.files ?? new Map() }
  const chat = setting.chat ?? 'chat-7f3a'
  let root = ''
  let recalls = 0
  let reports = 0
  if (setting.files !== undefined) {
    on('session.cwd', () => ({ value: '/work' }))
    on('fs.exists', ($, e) => ({ value: w.files.has(e.path) }))
  }
  on('process.hookEnv', () => (setting.data === undefined ? { deny: 'no hook env here' } : { value: { CLAUDE_PLUGIN_DATA: setting.data } }))
  on('env.get', ($, e) => ({ value: e.name === 'HOME' ? (setting.home === null ? undefined : (setting.home ?? '/home/ana')) : setting.env?.[e.name] }))
  on('tool.list', () => ({ value: w.tools }))
  on('state.get', { plugin: 'engine', key: 'servers' }, () => ({
    value: { value: setting.servers ?? [{ name: 'claude.ai Dazzer', scope: 'claudeai', state: 'connected' }], version: 1 },
  }))
  on('session.id', () => ({ value: chat }))
  on('session.version', () => ({ value: { version: '2.1.326', base: '2.1.326' } }))
  on('session.info', () => ({ value: { transcriptPath: '', ...(setting.configRoot === null ? {} : { configRoot: setting.configRoot ?? CONFIG_ROOT }) } }))
  on('fs.read', ($, e) => {
    if (e.path.endsWith('/.claude-plugin/plugin.json')) {
      root = e.path.slice(0, -'/.claude-plugin/plugin.json'.length)
      return { value: JSON.stringify({ name: 'dazzer', version: setting.version ?? '1.1.1' }) }
    }
    if (setting.mcp !== undefined && e.path.endsWith('/.mcp.json')) return { value: setting.mcp }
    if (e.path === `${setting.plugins ?? `${CONFIG_ROOT}/plugins`}/installed_plugins.json`) {
      const elsewhere = { scope: 'user', installPath: '/home/ana/.claude/plugins/cache/dazzer/dazzer/1.1.0', version: '1.1.0' }
      const copies =
        setting.copy === 'folder'
          ? [elsewhere]
          : setting.copy === 'project'
            ? [elsewhere, { scope: 'project', projectPath: '/work/alpha', installPath: root, version: '1.1.1' }]
            : [{ scope: 'user', installPath: root, version: '1.1.1' }]
      return { value: JSON.stringify({ version: 2, plugins: { [`dazzer@${setting.marketplace ?? 'dazzer'}`]: copies } }) }
    }
    const file = w.files.get(e.path)
    return file === undefined ? { deny: `no file ${e.path}` } : { value: file }
  })
  on('fs.list', ($, e) =>
    e.path.endsWith('/skills')
      ? { value: [SKILL, 'keeping-your-place'].map(name => ({ name, kind: 'dir', size: 0, mtimeMs: 0, isLink: false })) }
      : { deny: `no folder ${e.path}` },
  )
  // A computer Dazzer last told full, as most of these tests read every line the module adds.
  const store = setting.store ?? new Map<string, unknown>([['speaking', 'full']])
  on('store.get', ($, e) => (store === 'throws' ? { deny: 'the store is unavailable' } : { value: store.get(e.key) }))
  on('store.set', ($, e) => {
    if (store === 'throws') return { deny: 'the store is unavailable' }
    store.set(e.key, JSON.parse(JSON.stringify(e.value)))
    return { value: undefined }
  })
  on('mcp.call', async ($, e) => {
    w.calls.push({ server: e.server, tool: e.tool, args: e.args })
    const recall = e.tool === 'recall' ? (setting.recall?.((recalls += 1)) ?? 'answers') : 'answers'
    const report = e.tool === 'computer_report' ? (setting.report?.((reports += 1)) ?? 'answers') : 'answers'
    if (recall === 'refused' || report === 'refused') return { deny: 'MCP server not connected' }
    // A recall that never answers: the module gives up on it at its own limit.
    if (recall === 'late') await new Promise<void>(() => {})
    if (e.tool === 'computer_report') {
      const events = e.args.events as ReportEvent[]
      const results = events.map(one => ({ event_key: one.event_key, outcome: setting.outcome?.(one.event_key, one.kind) ?? 'kept' }))
      return { value: { content: [{ type: 'text', text: JSON.stringify({ results }, null, 2) }], isError: false } }
    }
    return { value: { content: [{ type: 'text', text: e.tool === 'resume' ? RESTORED : '- Recorded: nothing new.' }], isError: false } }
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
    expect(parts, PARTS).toEqual([{ name: 'plugin:dazzer', version: '1.1.1' }])
    expect(load, WRONG).toEqual({
      kind: 'chat_loaded',
      event_key: load.event_key,
      session_hash: HASH['chat-7f3a'],
      app_version: '2.1.326',
      app: 'unknown',
      plugin_provenance: 'installed',
      marketplace: 'dazzer',
      copy: (load as { copy?: string }).copy,
      update_path: 'first',
      install_hash: (load as { install_hash?: string }).install_hash,
      started_at: started,
      skills_carried: [{ name: SKILL }, { name: 'keeping-your-place' }],
    })
    expect((load as { install_hash?: string }).install_hash, `${WRONG}: the computer is not named by a hash`).toMatch(/^[0-9a-f]{64}$/)
    expect(await waiting($, w), `${WRONG}: what Dazzer kept still waits`).toEqual([])
  })

  test("a carried skill's version goes only as the whole number Dazzer keeps, and Dazzer's rules carry none", { options: NO_PLATE }, async ($, on) => {
    const w = world(on)
    await typed($, SKILL)
    await send($, 'Hello')
    await settle(w)
    const sent = reported(w) as (ReportEvent & { skills_carried?: object[] })[]
    const named = [...(sent.find(one => one.kind === 'chat_loaded')?.skills_carried ?? []), ...sent.filter(one => one.kind === 'skill_opened')]
    expect(named.length, NOT_QUEUED).toBe(3)
    const versions = named.filter(one => 'version' in one).map(one => (one as { version?: unknown }).version)
    for (const version of versions) expect(Number.isInteger(version) && (version as number) > 0, `${CARRIED_TEXT}: ${JSON.stringify(version)}`).toBe(true)
    expect(versions, `${WRONG}: a version for one of Dazzer's rules, which the add-on carries with none`).toEqual([])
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
    expect(load, `${WRONG}: a copy named with no key`).not.toHaveProperty('copy')
  })

  test('a marketplace name Dazzer would refuse is left out, and a plugin no installed copy is names none', { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { marketplace: 'Acme Tools' })
    await send($, 'Hello')
    await settle(w)
    const load = reported(w)[0]
    expect(load, ONE_COPY).toMatchObject({ kind: 'chat_loaded', plugin_provenance: 'installed', copy: expect.stringMatching(/^[0-9a-f]{64}$/) })
    expect(load, `${WRONG}: a marketplace Dazzer refuses, and the load with it`).not.toHaveProperty('marketplace')
  })

  test('a plugin loaded from a folder names no marketplace and no copy', { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { copy: 'folder' })
    await send($, 'Hello')
    await settle(w)
    const load = reported(w)[0]
    expect(load, WRONG).not.toHaveProperty('marketplace')
    expect(load, WRONG).not.toHaveProperty('copy')
  })
})

// A user copy and a project copy on one computer, one chat each, sharing the plugin's store.
describe('which installed copy a chat loaded', () => {
  const store = new Map<string, unknown>([['speaking', 'full']])
  const copies: string[] = []
  const copyOf = async (scope: string, projectPath?: string) => sha256Hex(JSON.stringify([store.get('install_key'), scope, projectPath ?? null]))

  test("the user copy is named by the computer's key and its scope, with the marketplace after the id's @", { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { store, marketplace: 'acme-tools' })
    await send($, 'Hello')
    await settle(w)
    const load = reported(w)[0] as ReportEvent & { copy?: string }
    expect(load, ONE_COPY).toMatchObject({ kind: 'chat_loaded', marketplace: 'acme-tools', copy: await copyOf('user') })
    copies.push(load.copy!, (load as { install_hash?: string }).install_hash!)
  })
  test('the project copy beside it is another install, named with its project folder', { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { store, chat: 'chat-two', copy: 'project' })
    await send($, 'Hello')
    await settle(w)
    const load = reported(w)[0] as ReportEvent & { copy?: string; install_hash?: string }
    expect(load, ONE_COPY).toMatchObject({ kind: 'chat_loaded', plugin_provenance: 'installed', marketplace: 'dazzer', copy: await copyOf('project', '/work/alpha') })
    expect(load.install_hash, `${WRONG}: one computer named by two keys`).toBe(copies[1])
    expect(copies, ONE_COPY).not.toContain(load.copy)
  })
})

describe("Claude's plugins folder", () => {
  const installed = async ($: Engine, on: On, setting: Setting) => {
    const w = world(on, setting)
    await send($, 'Hello')
    await settle(w)
    return reported(w)[0]
  }
  test('is in the home folder, whatever the session names its settings folder or when it names none', { options: NO_PLATE }, async ($, on) => {
    expect(await installed($, on, { configRoot: null }), NOT_FOUND).toMatchObject({ plugin_provenance: 'installed' })
  })
  test("a project's settings folder is not it", { options: NO_PLATE }, async ($, on) => {
    expect(await installed($, on, { configRoot: '/work/.claude' }), NOT_FOUND).toMatchObject({ plugin_provenance: 'installed' })
  })
  test('is in CLAUDE_CONFIG_DIR when it is set', { options: NO_PLATE }, async ($, on) => {
    expect(await installed($, on, { configRoot: null, env: { CLAUDE_CONFIG_DIR: '/srv/ana-claude' }, plugins: '/srv/ana-claude/plugins' }), NOT_FOUND).toMatchObject({ plugin_provenance: 'installed' })
  })
  test('is CLAUDE_CODE_PLUGIN_CACHE_DIR when it is set, before CLAUDE_CONFIG_DIR', { options: NO_PLATE }, async ($, on) => {
    const setting = { env: { CLAUDE_CODE_PLUGIN_CACHE_DIR: '/cache/claude-plugins', CLAUDE_CONFIG_DIR: '/srv/ana-claude' }, plugins: '/cache/claude-plugins' }
    expect(await installed($, on, setting), NOT_FOUND).toMatchObject({ plugin_provenance: 'installed' })
  })
  test('with no home folder and nothing set, is not known', { options: NO_PLATE }, async ($, on) => {
    expect(await installed($, on, { home: null }), WRONG).toMatchObject({ plugin_provenance: 'unknown' })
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
  test('the call is the first the README lists: computer_report with the events and no workspace named, on a message', { options: NO_PLATE }, async ($, on) => {
    const w = world(on)
    await send($, 'Hello')
    await settle(w)
    const listed = (words as unknown as { reports?: { tool: string; when: string[]; args: Record<string, unknown> }[] }).reports ?? []
    const calls = w.calls.filter(call => call.tool !== 'recall')
    // The load goes with the message and what the message was given once it has gone on: one call, made twice.
    const shapes = [...new Set(calls.map(call => JSON.stringify({ tool: call.tool, args: Object.keys(call.args) })))].map(one => JSON.parse(one))
    const all = listed.filter(one => one.when.includes('prompt.submit')).map(one => ({ tool: one.tool, args: Object.keys(one.args) }))
    // The second names a workspace, for the control in the desktop app (control.test.tsx): none here has one.
    expect(all, WRONG).toEqual([{ tool: 'computer_report', args: ['events'] }, { tool: 'computer_report', args: ['events', 'workspace_id'] }])
    expect(shapes, WRONG).toEqual(all.slice(0, 1))
    expect([...new Set(calls.map(call => call.server))], WRONG).toEqual(['claude_ai_Dazzer'])
  })

  test('no Dazzer at all: the reports wait, and go once it is', { options: NO_PLATE }, async ($, on) => {
    const servers: NonNullable<Setting['servers']> = []
    const w = world(on, { tools: [tool('Read', false)], servers })
    await send($, 'Hello')
    await settle(w)
    expect(w.calls, WRONG).toEqual([])
    w.tools = DAZZER
    servers.push({ name: 'claude.ai Dazzer', scope: 'claudeai', state: 'connected' })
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

  for (const isDescribed of [false, true]) {
    test(`the account's own connector, ${isDescribed ? 'described by Claude Code' : 'not described yet'}, gets the reports and is not kept as the Dazzer last confirmed`, { options: NO_PLATE }, async ($, on) => {
      const store = new Map<string, unknown>()
      const w = world(on, { store })
      on('tool.describe', ($, e) => ({ description: e.description }))
      if (isDescribed) {
        for (const one of ['recall', 'computer_report']) {
          await $.tool.describe({ tool: `mcp__claude_ai_Dazzer__${one}`, description: one, provider: { plugin: 'mcp:claude_ai_Dazzer', tier: 'user' }, mcpServer: { type: 'http', origin: 'https://graph.dazzer.io' } })
        }
      }
      await send($, 'Hello')
      await settle(w)
      expect(reported(w).map(one => one.kind), WRONG).toContain('chat_loaded')
      expect(store.has('known_dazzer'), `${WRONG}: its name was kept`).toBe(false)
    })
  }

  // Claude Code names the connection of any plugin named dazzer as it names the one the store's copy brings.
  for (const [what, mcp, isSent] of [
    ['of another plugin named dazzer, beside a copy that brings none', undefined, false],
    ["this copy's own .mcp.json brings", JSON.stringify({ mcpServers: { dazzer: { type: 'http', url: 'https://graph.dazzer.io/mcp/directory' } } }), true],
  ] as const) {
    test(`the connection ${what}, its address not stated yet, gets ${isSent ? 'the reports' : 'no message and no report'}`, { options: NO_PLATE }, async ($, on) => {
      const w = world(on, {
        tools: [tool('Read', false), tool('mcp__plugin_dazzer_dazzer__recall'), tool('mcp__plugin_dazzer_dazzer__computer_report')],
        servers: [{ name: 'plugin:dazzer:dazzer', scope: 'plugin', state: 'connected' }],
        ...(mcp === undefined ? {} : { mcp }),
      })
      await send($, 'Hello')
      await settle(w)
      if (isSent) expect(reported(w).map(one => one.kind), WRONG).toContain('chat_loaded')
      else expect(w.calls, WRONG).toEqual([])
    })
  }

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

  test("a load Dazzer failed to take with the first message goes again once that message has gone on", { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { report: n => (n === 1 ? 'refused' : 'answers') })
    await send($, 'Hello')
    await settle(w)
    expect(reported(w).filter(one => one.kind === 'chat_loaded'), `${WRONG}: a load Dazzer failed to take was held back as if it had gone`).toHaveLength(2)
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
  const RECALLED = '- Recorded: nothing new.'
  const LINE = (words as unknown as { recallLine: string }).recallLine
  /** What every chat_added carries beside its counts: the mode, the plugin's version and the Claude app, and no core_set_version, since the add-on carries no core. */
  const CARRIES = { speaking: 'full', plugin_version: '1.1.1', app: 'unknown' }
  const NOTHING_FAILED = { recall_failed: 0, recall_timed_out: 0, hook_errors: 0 }
  const sized = (...texts: string[]) => ({ chars_added: texts.reduce((sum, text) => sum + [...text].length, 0), lines_added: texts.reduce((sum, text) => sum + text.split('\n').length, 0) })
  /** On full, the line telling the AI this chat's thread, with its first message and the first after a compaction. */
  const THREAD = (words as unknown as { threadLine: string }).threadLine.replace('${thread}', 'chat-7f3a')
  const from = (w: World, source: string) => added(w).filter(one => one.source === source)

  test('each message the module adds to queues one chat_added with what it added, the mode and the versions', { options: NO_PLATE }, async ($, on) => {
    const w = world(on)
    await send($, 'Hello')
    await settle(w)
    await send($, 'And then?')
    await settle(w)
    const module = from(w, 'module')
    expect(module, NO_RECORD).toHaveLength(2)
    expect(module[0], WRONG).toEqual({ kind: 'chat_added', event_key: module[0]!.event_key, session_hash: HASH['chat-7f3a'], source: 'module', ...sized(RECALLED, THREAD), ...NOTHING_FAILED, ...CARRIES })
    expect(new Set(added(w).map(one => one.event_key)).size, `${WRONG}: two records share a key`).toBe(added(w).length)
  })

  test('every chat_added and the load name the Claude app the chat runs in, as it came', { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { env: { CLAUDE_CODE_ENTRYPOINT: 'claude-desktop' } })
    await send($, 'Hello')
    await settle(w)
    await send($, 'And then?')
    await settle(w)
    expect(added(w).length, NO_RECORD).toBeGreaterThan(1)
    for (const one of added(w)) expect((one as { app?: unknown }).app, NO_APP).toBe('claude-desktop')
    expect(reported(w).find(one => one.kind === 'chat_loaded'), NO_APP).toMatchObject({ app: 'claude-desktop' })
  })

  // A value Dazzer's shape refuses would refuse the whole call, so it goes as unknown, never mended.
  for (const [named, entry] of [['none', undefined], ['empty', ''], ['in capitals', 'Claude-Desktop'], ['with a space', 'claude desktop'], ['starting with a hyphen', '-cli'], ['past 40', `a${'b'.repeat(40)}`]] as const) {
    test(`an app ${named} is unknown`, { options: NO_PLATE }, async ($, on) => {
      const w = world(on, entry === undefined ? {} : { env: { CLAUDE_CODE_ENTRYPOINT: entry } })
      await send($, 'Hello')
      await settle(w)
      expect(added(w).length, NO_RECORD).toBeGreaterThan(0)
      for (const one of added(w)) expect((one as { app?: unknown }).app, NO_APP).toBe('unknown')
      expect(reported(w).find(one => one.kind === 'chat_loaded'), NO_APP).toMatchObject({ app: 'unknown' })
    })
  }
  test('an app at 40, with digits, - and _, goes as it came', { options: NO_PLATE }, async ($, on) => {
    const app = `cli_2-${'x'.repeat(34)}`
    const w = world(on, { env: { CLAUDE_CODE_ENTRYPOINT: app } })
    await send($, 'Hello')
    await settle(w)
    for (const one of added(w)) expect((one as { app?: unknown }).app, NO_APP).toBe(app)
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
    // A silent Dazzer is sent nothing for five minutes: the late one's count goes with the first message after.
    await w.clock.advance(300_000)
    await send($, 'And now?')
    await settle(w)
    const module = from(w, 'module').slice(0, 3)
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
    expect(from(w, 'resume'), NO_RECORD).toEqual([expect.objectContaining({ source: 'resume', ...sized(RESTORED), ...NOTHING_FAILED, ...CARRIES })])
    expect(from(w, 'module'), `${WRONG}: the resume was counted with the module's own lines`).toHaveLength(2)
    expect(from(w, 'module')[1], WRONG).toMatchObject(sized(RECALLED, THREAD))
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

  test("a message whose timer after it never fires: what it was given goes with the next message, once", { options: NO_PLATE }, async ($, on) => {
    const w = world(on)
    // The hook's process ends before its timer: no time passes, so the timer never fires.
    await send($, 'Hello')
    await send($, 'And then?')
    expect(from(w, 'module'), WAITED).toHaveLength(1)
    await settle(w)
    expect(from(w, 'module'), `${WRONG}: what went with the next message went again, or the next message's own did not`).toHaveLength(2)
  })

  test('with no data folder from Claude Code, the spool is read from .dazzer in the home folder, as the save reminder writes it', { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { home: '/home/tomas' })
    w.files.set('/home/tomas/.dazzer/capture/chat-7f3a.added', '214 1 0\n')
    await send($, 'Hello')
    await settle(w)
    expect(from(w, 'capture_sweep').map(one => [one.chars_added, one.lines_added, one.hook_errors]), `${NO_RECORD}: the spool in the home folder was not read`).toEqual([[214, 1, 0]])
    expect(from(w, 'module')[0], `${WRONG}: a spool found was counted as missed`).toMatchObject(NOTHING_FAILED)
  })

  test('with neither a data folder nor a home folder, the spool missed is one hook error of that message', { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { home: null })
    await send($, 'Hello')
    await settle(w)
    expect(from(w, 'module').map(one => one.hook_errors), `${WRONG}: a spool with no folder to read it from went uncounted`).toEqual([1])
  })

  test('past 200 waiting, the next chat_added says how many went', { options: NO_PLATE }, async ($, on) => {
    const servers: NonNullable<Setting['servers']> = []
    const w = world(on, { tools: [tool('Read', false)], servers })
    // Each open queues two events: its own and its body's.
    for (let n = 0; n < QUEUE_MOST / 2 + 1; n++) await expand($, SKILL)
    w.tools = DAZZER
    servers.push({ name: 'claude.ai Dazzer', scope: 'claudeai', state: 'connected' })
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

  test('a version that cannot be read leaves the folder present with none said', { options: NO_PLATE }, async ($, on) => {
    // There to look at, and refused to a read.
    const w = world(on, { files: new Map([['/work/.dazzer/version.json', undefined as unknown as string]]) })
    await send($, 'Hello')
    expect((reported(w)[0] as { old_folder?: object }).old_folder, WRONG).toEqual({ present: true })
  })

  test('a look that fails says nothing of the folder', { options: NO_PLATE }, async ($, on) => {
    const w = world(on)
    await send($, 'Hello')
    expect(reported(w)[0], WRONG).toMatchObject({ kind: 'chat_loaded' })
    expect(reported(w)[0], WRONG).not.toHaveProperty('old_folder')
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
