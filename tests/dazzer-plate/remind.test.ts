// The save reminder the module gives (hooks/remind.ts, called from hooks/recall.tsx): in a copy of the
// plugin with no scripts/capture-sweep.sh, as the one in Claude's own store, it comes beside the
// person's next message once enough went by, in the script's own words, never twice for one stretch,
// never while Dazzer is off, and it opens no record of the chat; where the script is there, or cannot be
// looked for, the module says nothing of it.
//
// RUN FROM A COPY, as plate.test.ts says: of plugins/dazzer, then of store/claude. Which files this copy
// holds is answered here, so both hold both ways. The world beneath the module is stood up by hand; every
// name and id is made up.

import { describe, expect, mock } from 'claude-code/testing'
import type { Engine, MockClock } from 'claude-code/testing'
import type { On, PluginOptions } from 'claude-code'

import { REMIND_AFTER, RUN_LOG_MOST, runOf } from '../hooks/remind'
import type { ReportEvent } from '../hooks/report'
import { added, offList, test } from './closed'
import words, { COPY } from './words'

declare function setTimeout(run: () => void, ms: number): unknown

const NO_REMINDERS = 'the store copy carries no reminders'
const TWICE = 'the save reminder comes twice, from the script and from the module'
const UNTRUE = 'the plugin says nothing was saved when something was'
const WRONG = 'the save reminder differs from what the script gives'
const NO_HOLD: PluginOptions = { startup_hold_seconds: 0 }

const DATA = '/home/ana/.claude/plugins/data/dazzer-synced'
const LOG = `${DATA}/capture/receipts.jsonl`
const NOTE = `${DATA}/capture/chat-7f3a.control`
const REMINDER = words.unsavedLine.replace('${thread}', () => 'chat-7f3a')
const RECALLED = '- Recorded: nothing new.'

type World = { files: Map<string, string>; read: string[]; contexts: (readonly string[])[]; events: ReportEvent[]; clock: MockClock; isScripted: boolean; isBlind: boolean }

function world(on: On, given: Partial<World> = {}): World {
  const w: World = { files: new Map(), read: [], contexts: [], events: [], clock: mock.clock(on, { now: Date.parse('2026-12-05T09:00:00Z') }), isScripted: false, isBlind: false, ...given }
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_DATA: DATA } }))
  on('env.get', ($, e) => ({ value: e.name === 'HOME' ? '/home/ana' : undefined }))
  on('tool.list', () => ({ value: ['recall', 'computer_report'].map(name => ({ name: `mcp__claude_ai_Dazzer__${name}`, description: name, mcp: true })) }))
  on('state.get', { plugin: 'engine', key: 'servers' }, () => ({ value: { value: [{ name: 'claude.ai Dazzer', scope: 'claudeai', state: 'connected' }], version: 1 } }))
  on('session.id', () => ({ value: 'chat-7f3a' }))
  on('session.version', () => ({ value: { version: '2.1.339', base: '2.1.339' } }))
  on('session.info', () => ({ value: { transcriptPath: '/home/ana/.claude/projects/work/chat-7f3a.jsonl', configRoot: '/home/ana/.claude' } }))
  on('session.cwd', () => ({ value: '/work' }))
  on('fs.exists', ($, e) => {
    if (w.isBlind) return { deny: 'no look can be made here' }
    if (e.path.endsWith('/scripts/capture-sweep.sh') || e.path.endsWith('/scripts/launch.sh')) return { value: w.isScripted }
    return { value: w.files.has(e.path) || e.path.endsWith('/hooks/recall.tsx') }
  })
  on('fs.read', ($, e) => {
    w.read.push(e.path)
    if (e.path.endsWith('/.claude-plugin/plugin.json')) return { value: JSON.stringify({ name: 'dazzer', version: COPY.version }) }
    const file = w.files.get(e.path)
    return file === undefined ? { deny: `no file ${e.path}` } : { value: file }
  })
  on('fs.write', ($, e) => {
    w.files.set(e.path, e.text)
    return { value: undefined }
  })
  on('fs.rename', ($, e) => {
    const { from, to } = e as unknown as { from: string; to: string }
    w.files.set(to, w.files.get(from) ?? '')
    w.files.delete(from)
    return { value: undefined }
  })
  on('fs.list', () => ({ value: [] }))
  const store = new Map<string, unknown>([['speaking', 'full']])
  on('store.get', ($, e) => ({ value: store.get(e.key) }))
  on('store.set', ($, e) => {
    store.set(e.key, JSON.parse(JSON.stringify(e.value)))
    return { value: undefined }
  })
  on('mcp.call', ($, e) => {
    if (e.tool !== 'computer_report') return { value: { content: [{ type: 'text', text: RECALLED }], isError: false } }
    const events = e.args.events as ReportEvent[]
    w.events.push(...events)
    return { value: { content: [{ type: 'text', text: JSON.stringify({ results: events.map(one => ({ event_key: one.event_key, outcome: 'kept' })) }) }], isError: false } }
  })
  on('session.compact', () => ({ messages: [{ role: 'user', text: 'Summary of the chat so far.', toolUses: [] }] }))
  on('prompt.submit', ($, e) => {
    w.contexts.push(e.context ?? [])
    added.push(...offList(e.context))
    return { text: e.text, context: e.context }
  })
  on('tool.call', ($, e) => {
    const input = e as unknown as { tool: string; text?: string }
    if (input.text === 'fails') return { result: {}, text: 'Dazzer refused this save.', isError: true }
    return { result: { success: true }, text: 'done', ...(input.tool.endsWith('__recall') ? { isReadOnly: true } : {}) } as never
  })
  return w
}

const send = ($: Engine, text: string, origin: Record<string, unknown> = { kind: 'composer' }) => $.prompt.submit({ text, origin, wait: false } as never)
let calls = 0
/** The AI making this many tool calls, in the main chat or in a subagent's loop. */
async function work($: Engine, times: number, agentId?: string): Promise<void> {
  for (let n = 0; n < times; n++) await $.tool.call({ tool: 'Read', tool_use_id: `t${(calls += 1)}`, file_path: '/work/notes.md', ...(agentId === undefined ? {} : { agentId }) } as never)
}
/** The reminders the AI was given, by message. */
const given = (w: World) => w.contexts.map(context => context.filter(line => line.startsWith(REMINDER.slice(0, 30))))
const runs = (w: World) => (w.files.get(LOG) ?? '').split('\n').filter(Boolean).map(line => JSON.parse(line) as Record<string, string>)
const reasons = (w: World) => runs(w).map(one => one.reason)
/** What the button leaves in the chat's own file, as a press writes it. */
const pressed = (w: World, isOn: boolean, changes: number, pick: number | null = null) =>
  w.files.set(NOTE, `${isOn ? 'on' : 'off'} ${changes}\n${JSON.stringify({ isOn, pick, isOpen: null, wasOff: false, isTold: true, changes, presses: changes })}\n`)

async function settle(w: World): Promise<void> {
  await w.clock.advance(1)
  for (let turn = 0; turn < 20; turn++) await new Promise<void>(resolve => setTimeout(resolve, 2))
}

describe('the save reminder, given by the module', () => {
  test("it comes with the next message once enough went by, in the script's words, and not again until as much more does", { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    await send($, 'Hello')
    await work($, REMIND_AFTER - 2)
    await send($, 'One short')
    expect(given(w), `${WRONG}: it came early`).toEqual([[], []])
    await send($, 'Now')
    expect(given(w)[2], NO_REMINDERS).toEqual([REMINDER])
    expect(w.contexts[2]![0], `${WRONG}: it displaced Dazzer's answer`).toBe(RECALLED)
    await send($, 'And then?')
    await work($, REMIND_AFTER - 2)
    await send($, 'Again')
    expect(given(w).slice(3), `${WRONG}: the next stretch`).toEqual([[], [REMINDER]])
  })

  test("each run is one line of the run log, in the script's shape, never a word of the chat", { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    await send($, 'the zebra plan')
    await work($, REMIND_AFTER)
    await send($, 'the zebra plan again')
    expect(runs(w), WRONG).toEqual([
      { at: '2026-12-05T09:00:00Z', mechanism: 'capture', tool: 'claude-code', version: COPY.version, status: 'quiet', reason: 'below-threshold' },
      { at: '2026-12-05T09:00:00Z', mechanism: 'capture', tool: 'claude-code', version: COPY.version, status: 'fired', reason: 'threshold-reached' },
    ])
    expect(w.files.get(LOG), WRONG).not.toContain('zebra')
  })

  test('a run log past its most bytes is moved aside, and a new one starts', { options: NO_HOLD }, async ($, on) => {
    const full = `${'x'.repeat(RUN_LOG_MOST)}\n`
    const w = world(on, { files: new Map([[LOG, full]]) })
    await send($, 'Hello')
    expect(w.files.get(`${LOG}.1`), WRONG).toBe(full)
    expect(runs(w), WRONG).toHaveLength(1)
  })

  test('its characters and lines are reported once, as a run of the script is, and not as the message\'s own', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    await send($, 'Hello')
    await work($, REMIND_AFTER)
    await send($, 'Now')
    await settle(w)
    await send($, 'And then?')
    await settle(w)
    const added = w.events.filter((one): one is Extract<ReportEvent, { kind: 'chat_added' }> => one.kind === 'chat_added')
    expect(added.filter(one => one.source === 'capture_sweep').map(one => [one.chars_added, one.lines_added, one.hook_errors]), `${WRONG}: its counts`).toEqual([[[...REMINDER].length, 1, 0]])
    expect(added.filter(one => one.source === 'module')[1]?.chars_added, `${WRONG}: counted twice`).toBe([...RECALLED].length)
  })

  test("a subagent's calls, and prompts the person did not send, count for nothing", { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    await send($, 'Hello')
    await work($, REMIND_AFTER * 2, 'helper-1')
    for (let n = 0; n < REMIND_AFTER; n++) await send($, 'A note', { kind: 'task-notification' })
    await send($, 'Now')
    expect(given(w).flat(), WRONG).toEqual([])
  })

  test('after any save to Dazzer the count starts again, and a failed save, a read or another tool leaves it', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    const save = (more: Record<string, unknown> = {}) => $.tool.call({ tool: 'mcp__claude_ai_Dazzer__remember', tool_use_id: `s${(calls += 1)}`, text: 'Shipping is free above 80.', ...more } as never)
    await send($, 'Hello')
    await work($, REMIND_AFTER)
    await save()
    await send($, 'Now')
    expect(given(w).flat(), `${UNTRUE}: it came right after a save`).toEqual([])
    // A document handed over by Dazzer's own command is a save too.
    await work($, REMIND_AFTER)
    await $.tool.call({ tool: 'Bash', tool_use_id: `s${(calls += 1)}`, command: 'cd notes && dazzer add brief.md' } as never)
    await send($, 'And then')
    expect(given(w).flat(), `${UNTRUE}: it came right after a document was handed over`).toEqual([])
    await work($, REMIND_AFTER)
    await save({ text: 'fails' })
    await $.tool.call({ tool: 'Bash', tool_use_id: `s${(calls += 1)}`, command: 'echo dazzer add' } as never)
    await $.tool.call({ tool: 'mcp__claude_ai_Dazzer__recall', tool_use_id: `s${(calls += 1)}`, query: 'shipping' } as never)
    await $.tool.call({ tool: 'mcp__gmail__send_email', tool_use_id: `s${(calls += 1)}`, to: 'a@example.com' } as never)
    await send($, 'And now')
    expect(given(w).at(-1), `${UNTRUE}: something else was taken for a save`).toEqual([REMINDER])
  })
})

describe('the save reminder and the button', () => {
  test('off: nothing is said or counted, and the run log says why; on again, the count starts anew', { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    await send($, 'Hello')
    await work($, REMIND_AFTER)
    pressed(w, false, 1)
    await send($, 'Off now')
    pressed(w, true, 2)
    await send($, 'On again')
    expect(given(w).flat(), `${WRONG}: what was said before the press was asked about`).toEqual([])
    expect(reasons(w), WRONG).toEqual(['below-threshold', 'turned-off', 'counting-again'])
    await work($, REMIND_AFTER)
    await send($, 'Now')
    expect(given(w).at(-1), WRONG).toEqual([REMINDER])
  })

  test('another workspace starts the count again', { options: NO_HOLD }, async ($, on) => {
    expect(runOf({ steps: REMIND_AFTER * 3, changes: 0 }, { isOn: true, changes: 1 }), WRONG).toEqual({ run: { status: 'quiet', reason: 'counting-again' }, work: { steps: 1, changes: 1 } })
    expect(runOf({ steps: REMIND_AFTER, changes: 1 }, { isOn: true, changes: 1 }).run.status, WRONG).toBe('fired')
    expect(runOf({ steps: REMIND_AFTER, changes: 0 }, { isOn: false, changes: 0 }), WRONG).toEqual({ run: { status: 'quiet', reason: 'turned-off' }, work: { steps: REMIND_AFTER, changes: 0 } })
  })
})

describe('where the script gives it', () => {
  test('with the script there, the module says nothing, counts nothing and writes no run log', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { isScripted: true })
    await send($, 'Hello')
    await work($, REMIND_AFTER * 3)
    await send($, 'Now')
    expect(given(w).flat(), TWICE).toEqual([])
    expect(w.files.has(LOG), TWICE).toBe(false)
  })

  test('when it cannot be looked for, the module says nothing', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { isBlind: true })
    await send($, 'Hello')
    await work($, REMIND_AFTER * 3)
    await send($, 'Now')
    expect(given(w).flat(), TWICE).toEqual([])
  })
})

describe('what it never opens or names', () => {
  test("it opens no record of the chat, and the module's code reads none", { options: NO_HOLD }, async ($, on) => {
    const w = world(on)
    await send($, 'Hello')
    await work($, REMIND_AFTER)
    await send($, 'Now')
    expect(given(w).at(-1), NO_REMINDERS).toEqual([REMINDER])
    expect(w.read.filter(path => path.includes('/projects/') || path.endsWith('chat-7f3a.jsonl')), "the module opened the chat's record").toEqual([])
    expect(/transcriptPath|transcript_path|session\.messages/.test(COPY.module), "the module's code reaches for the chat's record").toBe(false)
  })

  test('with no launcher there, a command naming one is read as any other, and nothing points the AI at it', { options: NO_HOLD }, async ($, on) => {
    world(on)
    const answer = await $.tool.call({ tool: 'Bash', tool_use_id: 'b1', command: 'sh /opt/dazzer/scripts/launch.sh --served 1:abc quillpad tally.py' } as never)
    expect(JSON.stringify(answer), 'the AI is pointed at a launcher this copy does not hold').not.toContain('launcher')
  })
})
