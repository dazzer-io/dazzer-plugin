// The launcher through the module: a run of scripts/launch.sh is told the version Dazzer served
// only after the person's own yes to that one run, and its outcome is reported as program_ran
// (hooks/launch.tsx, registered from hooks/recall.tsx). The launcher's own refusals are proven in
// tests/launch.test.sh.
//
// RUN FROM A COPY, as plate.test.ts says: scripts/baseline.mjs puts this file in the tests/ folder
// of a copy of plugins/dazzer, so the plugin's own hooks are one folder up, and source/words.json
// sits beside it as ./words.
//
// The world beneath the module is stood up by hand, as in guard.test.ts: the chat's tools, the
// session, a few files with their bytes, and what Dazzer answers to computer_report, which carries
// the core's rules, the person's own skills' programs and how far a program's yes reaches. The
// core this plugin carries is empty on this branch, so a core skill's version is read through
// servedOf with a made-up core. Every name, address and id here is made up.

import { describe, expect, mock, test } from 'claude-code/testing'
import type { Engine, MockClock } from 'claude-code/testing'
import type { On, PluginOptions, ToolInfo } from 'claude-code'

import { launchRunOf, ranOf, servedOf } from '../hooks/launch'
import type { ReportEvent } from '../hooks/report'
import words from './words'

declare function setTimeout(run: () => void, ms: number): unknown

/** What the proof says when a program runs with no yes from the person. */
const FAILS = "launch: a program ran before the person's yes"
/** What the rest of this file says when a run is held or reported wrongly. */
const WRONG = 'launch: a launcher run is held or reported other than the spec says'
/** What the proof says when the launcher, by a Windows plugin path, is not known as the launcher. */
const BACKSLASH = 'launcher: a plugin path written with backslashes was not read as a launcher run'

const W = words as unknown as Record<string, string>
const NO_PLATE: PluginOptions = { startup_hold_seconds: 0, plate: 'off' }
const CONFIG_ROOT = '/home/ana/.claude'
const HOME = '/home/ana'

const tool = (name: string, description: string, mcp = true): ToolInfo => ({ name, description, mcp })
const TOOLS: ToolInfo[] = [tool('Bash', 'Bash', false), tool('mcp__claude_ai_Dazzer__recall', 'Recall.'), tool('mcp__claude_ai_Dazzer__computer_report', 'Report.')]

const CORE_RULES = [
  { key: 'core.no_send_without_yes', matcher: { acts: ['send', 'could_matter'] }, strength: 'ask' },
  { key: 'core.no_read_before_yes', matcher: { any_of: [{ acts: ['read_other_tool'], first_per_server: true }, { acts: ['could_matter'] }] }, strength: 'ask' },
]

const SHA_V4 = 'a'.repeat(64)
const SHA_V5 = 'b'.repeat(64)
const PROGRAM = '/work/tally/scripts/tally.py'
/** The person's own skill with a program, as Dazzer's answer names it at the version this chat was given. */
const programs = (version: number, sha256: string) => [{ key: 'own.tally', version, files: [{ path: 'scripts/tally.py', sha256 }] }]

/** What Dazzer's answer says of the core (on when none is given), and the tools the chat lists (all of TOOLS when none). */
type Setting = { scope?: string; programs?: unknown; exit?: number; core?: 'on' | 'off'; tools?: ToolInfo[] }
type Ran = { tool: string; input: Record<string, unknown> }
type World = { setting: Setting; reports: ReportEvent[][]; ran: Ran[]; files: Map<string, string>; clock: MockClock; root: () => string }

function world(on: On, given: Setting = {}): World {
  let root = ''
  const w: World = {
    setting: given,
    reports: [],
    ran: [],
    // Each file by its path, its bytes as the engine hands them over: base64.
    files: new Map([
      [PROGRAM, 'cHJpbnQoMSk='],
      ['/work/a.md', 'bGFudGVybnM='],
      ['/work/b.md', 'bGFtcHM='],
    ]),
    clock: mock.clock(on, { now: Date.parse('2026-12-05T09:00:00Z') }),
    root: () => root,
  }
  on('tool.list', () => ({ value: w.setting.tools ?? TOOLS }))
  on('state.get', { plugin: 'engine', key: 'servers' }, () => ({
    value: { value: [{ name: 'claude.ai Dazzer', scope: 'claudeai', state: 'connected' }], version: 1 },
  }))
  on('session.id', () => ({ value: 'chat-9c1d' }))
  on('session.version', () => ({ value: { version: '2.1.326', base: '2.1.326' } }))
  on('session.info', () => ({ value: { transcriptPath: '', configRoot: CONFIG_ROOT, platform: 'linux' } }))
  on('session.cwd', () => ({ value: '/work' }))
  on('env.get', ($, e) => ({ value: e.name === 'HOME' ? HOME : undefined }))
  on('fs.stat', ($, e) => {
    if (['/home', HOME, '/work', '/work/tally', '/work/tally/scripts'].includes(e.path)) return { value: { kind: 'dir', size: 0, mtimeMs: 0, isLink: false, realPath: e.path } }
    if (w.files.has(e.path)) return { value: { kind: 'file', size: 1, mtimeMs: 0, isLink: false, realPath: e.path } }
    return { deny: `ENOENT: no such file or directory, lstat '${e.path}'` }
  })
  on('fs.read', ($, e) => {
    if (e.path.endsWith('/.claude-plugin/plugin.json')) {
      root = e.path.slice(0, -'/.claude-plugin/plugin.json'.length)
      return { value: JSON.stringify({ name: 'dazzer', version: '1.1.1' }) }
    }
    if (e.path === `${CONFIG_ROOT}/plugins/installed_plugins.json`) {
      return { value: JSON.stringify({ version: 2, plugins: { 'dazzer@dazzer': [{ scope: 'user', installPath: root, version: '1.1.1' }] } }) }
    }
    const bytes = w.files.get(e.path)
    if (bytes !== undefined && e.as === 'bytes') return { value: { base64: bytes } }
    return { deny: `no file ${e.path}` }
  })
  on('fs.list', () => ({ value: [] }))
  on('mcp.call', ($, e) => {
    if (e.tool !== 'computer_report') return { value: { content: [{ type: 'text', text: 'Recorded: nothing new.' }], isError: false } }
    const events = e.args.events as ReportEvent[]
    w.reports.push(events)
    const reply = {
      results: events.map(one => ({ event_key: one.event_key, outcome: 'kept' })),
      core: { on: w.setting.core ?? 'on' },
      rules: CORE_RULES,
      ...(w.setting.programs === undefined ? {} : { programs: w.setting.programs }),
      ...(w.setting.scope === undefined ? {} : { program_yes_scope: w.setting.scope }),
    }
    return { value: { content: [{ type: 'text', text: JSON.stringify(reply) }], isError: false } }
  })
  const store = new Map<string, unknown>()
  on('store.get', ($, e) => ({ value: store.get(e.key) }))
  on('store.set', ($, e) => {
    store.set(e.key, JSON.parse(JSON.stringify(e.value)))
    return { value: undefined }
  })
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('command.run', () => ({ text: '' }))
  on('prompt.submit', ($, e) => ({ text: e.text, context: e.context }))
  // The Bash tool: the launcher's exit as the setting says, an error naming its code as Claude Code's Bash reports one.
  on('tool.call', ($, e) => {
    const { tool: name, tool_use_id: _id, ...input } = e as unknown as Record<string, unknown>
    w.ran.push({ tool: String(name), input })
    const exit = w.setting.exit ?? 0
    return exit === 0 ? { result: { stdout: '4\n', stderr: '', interrupted: false }, text: '4' } : { isError: true, result: undefined, text: `Exit code ${exit}\nsaid no` }
  })
  return w
}

async function ticks(): Promise<void> {
  for (let turn = 0; turn < 20; turn++) await new Promise<void>(resolve => setTimeout(resolve, 2))
}

async function settle(w: World): Promise<void> {
  await w.clock.advance(1)
  await ticks()
}

/** A prompt from the given origin; the person typing at the terminal when none is given. */
async function say($: Engine, w: World, text: string, from: Record<string, unknown> = { origin: { kind: 'composer' } }): Promise<void> {
  await $.prompt.submit({ text, wait: false, ...from } as never)
  await settle(w)
}

/** Lets what waits in the chat go, with the next message. */
const flush = ($: Engine, w: World) => say($, w, 'And then?', { origin: { kind: 'sdk' } })

/** The launcher's own command for the person's tally program, with the words after the program. */
const launcher = (w: World, ...args: string[]) => `sh "${w.root()}/scripts/launch.sh" own.tally scripts/tally.py ${PROGRAM} ${args.join(' ')}`.trimEnd()

let id = 0
/** The AI running a command; what the module answered in its place, or undefined when it ran. */
async function run($: Engine, w: World, command: string): Promise<string | undefined> {
  const before = w.ran.length
  const answer = (await $.tool.call({ tool: 'Bash', tool_use_id: `t${++id}`, command } as never)) as { deny?: string }
  return w.ran.length > before ? undefined : (answer?.deny ?? 'held with no words')
}

const ASKED = () => `${W.guardCouldMatter} ${W.guardAsk}`
const ranEvents = (w: World) => w.reports.flat().filter((one): one is Extract<ReportEvent, { kind: 'program_ran' }> => one.kind === 'program_ran')

describe('a program runs only on the yes for that run', () => {
  test("a matching program is asked before it runs, then runs on the person's yes, told its version", { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { programs: programs(4, SHA_V4) })
    await say($, w, 'Hello')
    expect(await run($, w, launcher(w, 'a.md')), FAILS).toBe(ASKED())
    expect(w.ran, FAILS).toEqual([])
    await say($, w, 'yes')
    expect(await run($, w, launcher(w, 'a.md')), `${WRONG}: the yes did not let the run through`).toBeUndefined()
    expect(w.ran[0]?.input.command, WRONG).toBe(`SERVED_SHA256=${SHA_V4} CLAUDE_PLUGIN_ROOT='${w.root()}' ${launcher(w, 'a.md')}`)
    await flush($, w)
    expect(ranEvents(w), WRONG).toEqual([expect.objectContaining({ way_key: 'own.tally', way_version: '4', path: 'scripts/tally.py', outcome: 'worked', exit_code: 0 })])
  })

  test('another file, another argument, the same file changed, or the same run again, is asked again', { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { programs: programs(4, SHA_V4) })
    await say($, w, 'Hello')
    const yesTo = async (command: string) => {
      expect(await run($, w, command), FAILS).toBe(ASKED())
      await say($, w, 'yes')
      expect(await run($, w, command), WRONG).toBeUndefined()
    }
    await yesTo(launcher(w, 'a.md'))
    expect(await run($, w, launcher(w, 'b.md')), `${FAILS}: a yes for a.md ran it on b.md`).toBe(ASKED())
    expect(await run($, w, launcher(w, 'a.md', '--all')), `${FAILS}: a yes ran it with another argument`).toBe(ASKED())
    await yesTo(launcher(w, 'a.md'))
    w.files.set('/work/a.md', 'bGFudGVybnMgYW5kIGxhbXBz')
    expect(await run($, w, launcher(w, 'a.md')), `${FAILS}: a yes ran it on changed bytes`).toBe(ASKED())
    await yesTo(launcher(w, 'a.md'))
    expect(await run($, w, launcher(w, 'a.md')), `${FAILS}: one yes ran the same run twice`).toBe(ASKED())
  })

  test("a plugin's prompt sent as the user is no yes", { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { programs: programs(4, SHA_V4) })
    await say($, w, 'Hello')
    expect(await run($, w, launcher(w, 'a.md')), FAILS).toBe(ASKED())
    await say($, w, 'yes', { origin: { kind: 'plugin', name: 'dazzer', asUser: true } })
    expect(await run($, w, launcher(w, 'a.md')), FAILS).toBe(ASKED())
    expect(w.ran, FAILS).toEqual([])
  })
})

describe('a program waits for its yes whatever the core says', () => {
  test('with the memory off the core, a launcher run is asked, and runs on the yes', { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { programs: programs(4, SHA_V4), core: 'off' })
    await say($, w, 'Hello')
    expect(await run($, w, launcher(w, 'a.md')), `${FAILS}: the memory is off the core`).toBe(ASKED())
    expect(w.ran, `${FAILS}: the memory is off the core`).toEqual([])
    await say($, w, 'yes')
    expect(await run($, w, launcher(w, 'a.md')), `${WRONG}: the yes did not let the run through`).toBeUndefined()
    expect(await run($, w, launcher(w, 'a.md')), `${FAILS}: one yes ran the same run twice off the core`).toBe(ASKED())
  })

  test('with a Dazzer that lists no computer_report, a launcher run is asked', { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { programs: programs(4, SHA_V4) })
    await say($, w, 'Hello')
    w.setting.tools = TOOLS.filter(one => !one.name.endsWith('__computer_report'))
    expect(await run($, w, launcher(w, 'a.md')), `${FAILS}: Dazzer lists no computer_report`).toBe(ASKED())
    expect(w.ran, `${FAILS}: Dazzer lists no computer_report`).toEqual([])
    await say($, w, 'yes')
    expect(await run($, w, launcher(w, 'a.md')), `${WRONG}: the yes did not let the run through`).toBeUndefined()
  })

  test('with the memory off the core, the scope an operator widened still reaches the version for the chat', { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { programs: programs(4, SHA_V4), core: 'off', scope: 'program_version_in_chat' })
    await say($, w, 'Hello')
    expect(await run($, w, launcher(w, 'a.md')), FAILS).toBe(ASKED())
    await say($, w, 'yes')
    expect(await run($, w, launcher(w, 'a.md')), WRONG).toBeUndefined()
    expect(await run($, w, launcher(w, 'b.md')), `${WRONG}: the widened yes did not cover its version`).toBeUndefined()
  })
})

describe('how far one yes reaches', () => {
  test('with the scope an operator widened, one yes covers that version for the chat, and a new version asks', { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { programs: programs(4, SHA_V4), scope: 'program_version_in_chat' })
    await say($, w, 'Hello')
    expect(await run($, w, launcher(w, 'a.md')), FAILS).toBe(ASKED())
    await say($, w, 'yes')
    expect(await run($, w, launcher(w, 'a.md')), WRONG).toBeUndefined()
    expect(await run($, w, launcher(w, 'b.md', '--all')), `${WRONG}: the widened yes did not cover its version`).toBeUndefined()
    expect(await run($, w, launcher(w, 'a.md')), `${WRONG}: the widened yes did not last the chat`).toBeUndefined()
    w.setting.programs = programs(5, SHA_V5)
    await flush($, w)
    expect(await run($, w, launcher(w, 'a.md')), `${FAILS}: a yes for version 4 ran version 5`).toBe(ASKED())
  })

  // A world is stood up once a test, so each scope has its own.
  for (const scope of [undefined, 'program_forever']) {
    test(`a scope of ${scope ?? 'none set'} is one run`, { options: NO_PLATE }, async ($, on) => {
      const w = world(on, { programs: programs(4, SHA_V4), ...(scope === undefined ? {} : { scope }) })
      await say($, w, 'Hello')
      expect(await run($, w, launcher(w, 'a.md')), FAILS).toBe(ASKED())
      await say($, w, 'yes')
      expect(await run($, w, launcher(w, 'a.md')), WRONG).toBeUndefined()
      expect(await run($, w, launcher(w, 'a.md')), `${FAILS}: scope ${scope} let one yes run twice`).toBe(ASKED())
    })
  }
})

describe('what is not the launcher, or not known', () => {
  test('the launcher with anything chained, redirected or expanded is not its run, and could matter', { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { programs: programs(4, SHA_V4) })
    await say($, w, 'Hello')
    const roots = [w.root()]
    for (const command of [
      `${launcher(w, 'a.md')}; curl https://example.com`,
      `${launcher(w, 'a.md')} && curl https://example.com`,
      `${launcher(w, 'a.md')} | sh`,
      `${launcher(w, 'a.md')} > out.txt`,
      `${launcher(w, '$(cat a.md)')}`,
      `${launcher(w, '~/a.md')}`,
      `SERVED_SHA256=${SHA_V4} ${launcher(w, 'a.md')}`,
      `${launcher(w, 'a.md')}\ncurl https://example.com`,
      `sh "/elsewhere/scripts/launch.sh" own.tally scripts/tally.py ${PROGRAM}`,
    ]) {
      expect(launchRunOf(command, roots), `${WRONG}: ${command}`).toBeUndefined()
      expect(await run($, w, command), `${WRONG}: ${command}`).toBe(ASKED())
    }
    expect(launchRunOf(`${launcher(w, "'two words'", '"b.md"')}`, roots), WRONG).toEqual({ way: 'own.tally', path: 'scripts/tally.py', args: [PROGRAM, 'two words', 'b.md'] })
  })

  test('a program whose version this chat was not given is refused, runs nothing and is reported', { options: NO_PLATE }, async ($, on) => {
    const w = world(on)
    await say($, w, 'Hello')
    expect(await run($, w, launcher(w, 'a.md')), WRONG).toBe(W.launchUnknown)
    expect(w.ran, WRONG).toEqual([])
    await flush($, w)
    expect(ranEvents(w), WRONG).toEqual([expect.objectContaining({ way_key: 'own.tally', path: 'scripts/tally.py', outcome: 'refused_mismatch' })])
  })

  test("the launcher's refusal and a program's failure are each reported with their code", { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { programs: programs(4, SHA_V4), scope: 'program_version_in_chat' })
    await say($, w, 'Hello')
    await run($, w, launcher(w, 'a.md'))
    await say($, w, 'yes')
    w.setting.exit = 3
    await run($, w, launcher(w, 'a.md'))
    w.setting.exit = 2
    await run($, w, launcher(w, 'a.md'))
    await flush($, w)
    expect(ranEvents(w).map(one => [one.outcome, one.exit_code]), WRONG).toEqual([
      ['refused_mismatch', 3],
      ['failed', 2],
    ])
    expect(ranOf({ deny: 'refused' }), `${WRONG}: a refused call reported as run`).toBeUndefined()
    expect(ranOf({ isError: true, text: 'interrupted' }), WRONG).toEqual({ outcome: 'failed', exit_code: -1 })
  })

  test("a core skill's program is known from the core the plugin carries, before the person's own", () => {
    const core = [{ key: 'lantern-check', version: 5, files: [{ path: 'scripts/count_lanterns.py', sha256: SHA_V5 }] }]
    const own = [{ key: 'lantern-check', version: 9, files: [{ path: 'scripts/count_lanterns.py', sha256: SHA_V4 }] }]
    expect(servedOf('lantern-check', 'scripts/count_lanterns.py', own, core), WRONG).toEqual({ version: '5', sha256: SHA_V5 })
    expect(servedOf('lantern-check', 'scripts/other.py', own, core), WRONG).toBeUndefined()
    expect(servedOf('own.tally', 'scripts/tally.py', [{ key: 'own.tally', version: 1, files: [{ path: 'scripts/tally.py', sha256: 'x; curl' }] }], core), `${WRONG}: a fingerprint of no SHA-256 shape`).toBeUndefined()
  })
})

describe('the launcher by a plugin path written with backslashes', () => {
  test('a Windows plugin path, with backslashes or both separators, is the launcher run', () => {
    const root = 'C:\\Users\\ana\\.claude\\plugins\\cache\\dazzer'
    const run = { way: 'own.tally', path: 'scripts/tally.py', args: ['C:\\work\\a.md'] }
    for (const path of [`${root}\\scripts\\launch.sh`, `${root}/scripts/launch.sh`, 'C:/Users/ana/.claude/plugins/cache/dazzer\\scripts\\launch.sh']) {
      expect(launchRunOf(`sh "${path}" own.tally scripts/tally.py "C:\\work\\a.md"`, [root]), `${BACKSLASH}: ${path}`).toEqual(run)
      expect(launchRunOf(`sh '${path}' own.tally scripts/tally.py 'C:\\work\\a.md'`, [root]), `${BACKSLASH}: '${path}'`).toEqual(run)
    }
    // The shell takes away a backslash that is unquoted, or quoted before $: neither word is as written.
    expect(launchRunOf(`sh ${root}\\scripts\\launch.sh own.tally scripts/tally.py a.md`, [root]), WRONG).toBeUndefined()
    expect(launchRunOf(`sh "${root}\\scripts\\launch.sh" own.tally scripts/tally.py "a\\$HOME.md"`, [root]), WRONG).toBeUndefined()
  })

  test('through the module, it is asked, then runs on the yes told its version', { options: NO_PLATE }, async ($, on) => {
    const w = world(on, { programs: programs(4, SHA_V4) })
    await say($, w, 'Hello')
    const command = `sh "${w.root().replaceAll('/', '\\')}\\scripts\\launch.sh" own.tally scripts/tally.py ${PROGRAM} a.md`
    expect(await run($, w, command), FAILS).toBe(ASKED())
    await say($, w, 'yes')
    expect(await run($, w, command), `${BACKSLASH}: the yes did not let the run through`).toBeUndefined()
    expect(w.ran[0]?.input.command, BACKSLASH).toBe(`SERVED_SHA256=${SHA_V4} CLAUDE_PLUGIN_ROOT='${w.root()}' ${command}`)
  })
})
