// How much the module says (hooks/recall.tsx, HOW MUCH DAZZER SAYS): each hook reply to recall says
// quiet or full, and that message obeys it; the last mode told is kept on the computer, and when a
// reply names no mode, a recall fails or Dazzer is not asked, that one holds, else the memory's
// default Dazzer's answer to the chat's load named, else quiet. Quiet adds only the person's
// corrections and a recall that found something: no fixed line for a failed or late recall, which
// chat_added still records, no start line, a resume only when the thread has a saved place, the
// connect, sign-in and out-of-reach lines once a chat, and no thread line. On full the first message, and the first
// after a chat starts again or is compacted, tells the AI the chat's thread, as own-place.sh did.
//
// RUN FROM A COPY, as plate.test.ts says: scripts/baseline.mjs puts this file in the tests/ folder
// of a copy of plugins/dazzer, so the plugin's own hooks are one folder up, and source/words.json
// sits beside it as ./words. Every name, record and id here is made up.

import { describe, expect, mock } from 'claude-code/testing'
import type { Engine, MockClock } from 'claude-code/testing'
import type { On, PluginOptions, ToolInfo } from 'claude-code'

import type { ReportEvent } from '../hooks/report'
import { added as unlisted, offList, test } from './closed'
import words from './words'

declare function setTimeout(run: () => void, ms: number): unknown

/** What the proof of a quiet first message says when it fails. */
const FAILED_FIRST = 'quiet mode: a failed first recall on a quiet account added text'
/** What the proof says when a reply naming no mode, on a computer told none, is taken for full. */
const UNNAMED = 'quiet mode: a reply that names no mode was read as full'
/** What the rest of this file says when a message obeys the wrong mode. */
const WRONG = 'quiet: a message said other than its mode allows'

const W = words as unknown as Record<string, string>
const NO_HOLD: PluginOptions = { startup_hold_seconds: 0 }
const CHAT = 'chat-7f3a'
const THREAD = W.threadLine!.replace('${thread}', CHAT)
const STARTED = { cwd: '/work', surface: 'terminal', isInteractive: true } as const
const SUMMARY = { role: 'user', text: 'Summary of the chat so far.', toolUses: [] } as const

const tool = (name: string, mcp = true): ToolInfo => ({ name, description: name, mcp })
const DAZZER = [tool('Read', false), tool('mcp__claude_ai_Dazzer__recall'), tool('mcp__claude_ai_Dazzer__resume'), tool('mcp__claude_ai_Dazzer__computer_report')]
const NO_DAZZER = [tool('Read', false), tool('mcp__notes__recall')]
const CONNECTED = [{ name: 'claude.ai Dazzer', scope: 'claudeai', state: 'connected' }]

/** Dazzer's recall when nothing applies, and when something does, as the words of its hook reply. */
const NOTHING = 'Dazzer recall, answer view.\nNo record came back for this.'
const FOUND = 'Dazzer recall, answer view.\n- The Juniper launch moved to Thursday.'
/** Dazzer's resume with no saved place, and with one. */
const NO_PLACE = "No saved session found — you're starting fresh. Checkpoint your progress as you go so you can resume later."
const PLACE = 'Restored your session (session "chat-7f3a").\n\nDrafting the Juniper brief.'
/** Corrections as Dazzer hands them over, and as the AI reads them. */
const HANDED = [{ key: 'pref.dates', name: 'Dates', summary: 'Write dates as 6 Dec 2026.' }]
const PRINTED = `${W.startCorrections}\n- Dates: Write dates as 6 Dec 2026.`

/** One answer of Dazzer's recall: a hook reply, with the mode it tells, or a call that fails or never answers. */
type Recalled = { words: string; speaking?: 'quiet' | 'full' } | 'refused' | 'late'
const hookReply = (said: { words: string; speaking?: string }) =>
  JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: said.words }, ...(said.speaking === undefined ? {} : { speaking: said.speaking }) })

type Call = { server: string; tool: string; args: Record<string, unknown> }
type World = { calls: Call[]; contexts: (readonly string[])[]; clock: MockClock; store: Map<string, unknown> }

/**
 * The world beneath the module: Dazzer's tools (or another server's alone), the computer's store, what
 * each recall answers by its count from 1, Dazzer's answer to the chat's load, and its resume.
 */
function world(
  on: On,
  setting: { recall?: (n: number) => Recalled; load?: Record<string, unknown>; resume?: string | ((args: Record<string, unknown>) => string); saved?: { text: string; isError?: boolean }; store?: Map<string, unknown>; tools?: ToolInfo[]; servers?: { name: string; scope: string; state: string }[] } = {},
): World {
  const w: World = { calls: [], contexts: [], clock: mock.clock(on, { now: Date.parse('2026-12-05T09:00:00Z') }), store: setting.store ?? new Map() }
  let recalls = 0
  on('tool.list', () => ({ value: setting.tools ?? DAZZER }))
  on('state.get', { plugin: 'engine', key: 'servers' }, () => ({ value: { value: setting.servers ?? CONNECTED, version: 1 } }))
  on('session.id', () => ({ value: CHAT }))
  on('session.version', () => ({ value: { version: '2.1.326', base: '2.1.326' } }))
  on('session.info', () => ({ value: { transcriptPath: '', configRoot: '/home/ana/.claude', platform: 'linux' } }))
  on('session.cwd', () => ({ value: '/work' }))
  on('fs.read', ($, e) => (e.path.endsWith('/.claude-plugin/plugin.json') ? { value: JSON.stringify({ name: 'dazzer', version: '1.1.1' }) } : { deny: `no file ${e.path}` }))
  on('fs.list', () => ({ value: [] }))
  on('store.get', ($, e) => ({ value: w.store.get(e.key) }))
  on('store.set', ($, e) => {
    w.store.set(e.key, JSON.parse(JSON.stringify(e.value)))
    return { value: undefined }
  })
  on('mcp.call', async ($, e) => {
    w.calls.push({ server: e.server, tool: e.tool, args: e.args })
    if (e.tool === 'computer_report') {
      const events = e.args.events as ReportEvent[]
      const results = events.map(one => ({ event_key: one.event_key, outcome: 'kept' }))
      const load = events.some(one => one.kind === 'chat_loaded') ? (setting.load ?? {}) : {}
      return { value: { content: [{ type: 'text', text: JSON.stringify({ results, ...load }) }], isError: false } }
    }
    if (e.tool === 'resume') return { value: { content: [{ type: 'text', text: (typeof setting.resume === 'function' ? setting.resume(e.args) : setting.resume) ?? NO_PLACE }], isError: false } }
    const recalled = setting.recall?.((recalls += 1)) ?? { words: FOUND }
    if (recalled === 'refused') return { deny: 'MCP server not connected' }
    // A recall that never answers: the module gives up on it at its own limit.
    if (recalled === 'late') await new Promise<void>(() => {})
    return { value: { content: [{ type: 'text', text: hookReply(recalled as { words: string; speaking?: string }) }], isError: false } }
  })
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('tool.call', () => ({ result: { success: true }, ...(setting.saved ?? { text: 'Saved as record 7, live now.' }) }))
  on('session.compact', () => ({ messages: [SUMMARY] }))
  on('prompt.submit', ($, e) => {
    w.contexts.push(e.context ?? [])
    unlisted.push(...offList(e.context))
    return { text: e.text, context: e.context }
  })
  return w
}

/** Lets what the module scheduled after a message run: a timer due now, and the calls it started. */
async function settle(w: World): Promise<void> {
  await w.clock.advance(1)
  for (let turn = 0; turn < 20; turn++) await new Promise<void>(resolve => setTimeout(resolve, 2))
}

const send = ($: Engine, text: string) => $.prompt.submit({ text, origin: { kind: 'composer' }, wait: false } as never)
/** What the module reported it added to each message. */
const added = (w: World) =>
  w.calls.filter(call => call.tool === 'computer_report').flatMap(call => (call.args.events as ReportEvent[]).filter(one => one.kind === 'chat_added' && one.source === 'module'))
/** A computer last told quiet, and one last told full. */
const toldQuiet = () => new Map<string, unknown>([['speaking', 'quiet']])
const toldFull = () => new Map<string, unknown>([['speaking', 'full']])

describe('the control adds no word for the AI', () => {
  const ADDED = 'quiet: Dazzer\'s control in the desktop app added words to a chat'
  const FOOT = { plugin: 'dazzer', component: 'SessionMode', surface: 'desktop', props: { modes: [] } }
  test('drawn in a chat on quiet, a message that has nothing to do with Dazzer gets nothing', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { recall: () => ({ words: NOTHING, speaking: 'quiet' }), store: toldQuiet(), load: { workspaces: { home: 412, list: [{ workspace_id: 412, name: 'Northwind' }], named_by: { workspace: ['recall'], workspace_id: [] } } } })
    const foot = (await $.ui.mount(FOOT as never)) as unknown as { drawn: () => Promise<unknown> }
    await settle(w)
    await settle(w)
    expect(JSON.stringify(await foot.drawn()), ADDED).toContain('Dazzer on · Northwind')
    await send($, 'Rename the variables in this file')
    await send($, 'And the functions')
    expect(w.contexts, ADDED).toEqual([[], []])
  })
})

describe('a failed recall on quiet adds nothing', () => {
  test('a computer last told quiet: the first message gets no line when its recall fails, and the failure is recorded', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { recall: () => 'refused', store: toldQuiet() })
    await send($, 'Rename the variables in this file')
    expect(w.contexts[0], FAILED_FIRST).toEqual([])
    await settle(w)
    expect(added(w)[0], `${WRONG}: the failure went unrecorded`).toMatchObject({ chars_added: 0, lines_added: 0, recall_failed: 1, recall_timed_out: 0, speaking: 'quiet' })
  })

  test("a computer never told: the memory's default, or the person's mode, from the answer to the chat's load decides", { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { recall: () => 'refused', load: { speaking_default: 'quiet' } })
    await send($, 'Rename the variables in this file')
    expect(w.contexts[0], FAILED_FIRST).toEqual([])
    expect(w.store.has('speaking'), `${WRONG}: a default was kept as the mode told`).toBe(false)
  })

  test("the person's mode in the answer to the chat's load is kept as told", { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { recall: () => 'refused', load: { speaking: 'quiet', speaking_default: 'full' } })
    await send($, 'Rename the variables in this file')
    expect(w.contexts[0], FAILED_FIRST).toEqual([])
    expect(w.store.get('speaking'), `${WRONG}: the mode told at the start was not kept`).toBe('quiet')
  })

  test('nothing told and nothing named: a failed recall is quiet', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { recall: () => 'refused' })
    await send($, 'Rename the variables in this file')
    expect(w.contexts[0], FAILED_FIRST).toEqual([])
  })

  test('a computer last told full keeps the fixed line when its recall fails', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { recall: () => 'refused', store: toldFull() })
    await send($, 'Rename the variables in this file')
    expect(w.contexts[0], `${WRONG}: full lost its fixed line`).toEqual([W.recallLine, THREAD])
  })

  test('a recall past its limit adds, on quiet, only that Dazzer is not answering, and is recorded as timed out', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { recall: () => 'late', store: toldQuiet() })
    const message = send($, 'Rename the variables in this file')
    await w.clock.advance(30_000)
    await message
    expect(w.contexts[0], `${WRONG}: a late recall added other text on quiet`).toEqual([W.silentLine])
    // Nothing goes to a silent Dazzer for five minutes, the count of this message included.
    await settle(w)
    expect(added(w), `${WRONG}: a silent Dazzer was sent a report`).toEqual([])
    await w.clock.advance(300_000)
    const next = send($, 'And this one')
    await w.clock.advance(30_000)
    await next
    await settle(w)
    expect(added(w)[0], `${WRONG}: the late recall went unrecorded`).toMatchObject({ chars_added: W.silentLine!.length, recall_failed: 0, recall_timed_out: 1, speaking: 'quiet' })
  })
})

describe('a reply that names no mode', () => {
  // A hook reply with no word of the mode, and one whose word is neither, tell the module nothing.
  for (const [said, speaking] of [['no mode', undefined], ['a mode the module does not know', 'hushed']] as const) {
    const unnamed = () => ({ words: NOTHING, ...(speaking === undefined ? {} : { speaking }) }) as Recalled

    test(`${said}, on a computer never told, in a memory naming none: quiet, and nothing is kept as told`, { options: NO_HOLD }, async ($, on) => {
      const w = world(on, { recall: unnamed })
      await send($, 'Rename the variables in this file')
      expect(w.contexts[0], UNNAMED).toEqual([])
      expect(w.store.has('speaking'), `${WRONG}: a mode nobody told was kept as told`).toBe(false)
      await settle(w)
      expect(added(w)[0], `${WRONG}: the message was not reported as quiet`).toMatchObject({ chars_added: 0, speaking: 'quiet' })
    })

    test(`${said}, on a computer last told quiet: quiet, whatever the memory's default`, { options: NO_HOLD }, async ($, on) => {
      const w = world(on, { recall: unnamed, store: toldQuiet(), load: { speaking_default: 'full' } })
      await send($, 'Rename the variables in this file')
      expect(w.contexts[0], UNNAMED).toEqual([])
      expect(w.store.get('speaking'), `${WRONG}: the mode told was lost`).toBe('quiet')
    })

    test(`${said}, on a computer last told full: full, whatever the memory's default`, { options: NO_HOLD }, async ($, on) => {
      const w = world(on, { recall: unnamed, store: toldFull(), load: { speaking_default: 'quiet' } })
      await send($, 'Rename the variables in this file')
      expect(w.contexts[0], `${WRONG}: a person told full was made quiet`).toEqual([NOTHING, THREAD])
    })

    for (const everyone of ['quiet', 'full'] as const) {
      test(`${said}, on a computer never told: the memory's default, ${everyone}`, { options: NO_HOLD }, async ($, on) => {
        const w = world(on, { recall: unnamed, load: { speaking_default: everyone } })
        await send($, 'Rename the variables in this file')
        expect(w.contexts[0], everyone === 'quiet' ? UNNAMED : `${WRONG}: the memory's default was not obeyed`).toEqual(everyone === 'quiet' ? [] : [NOTHING, THREAD])
      })
    }
  }

  test('a person told full gets full from that message on, though later replies name none', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { recall: n => ({ words: NOTHING, ...(n === 2 ? { speaking: 'full' as const } : {}) }) })
    for (const text of ['One', 'Two', 'Three']) await send($, text)
    expect(w.contexts[0], UNNAMED).toEqual([])
    expect(w.contexts.slice(1), `${WRONG}: a person told full did not get full`).toEqual([[NOTHING], [NOTHING]])
    expect(w.store.get('speaking'), `${WRONG}: the mode told was not kept`).toBe('full')
  })
})

describe('the mode each reply tells', () => {
  test('on quiet, a recall that found nothing adds nothing, and one that found something adds it', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { recall: n => ({ words: n === 1 ? NOTHING : FOUND, speaking: 'quiet' }) })
    await send($, 'Rename the variables in this file')
    await send($, 'When does the Juniper launch go out?')
    expect(w.contexts, WRONG).toEqual([[], [FOUND]])
  })

  test('is obeyed by the message it came with, in both directions, and kept on the computer', { options: NO_HOLD }, async ($, on) => {
    const modes = ['quiet', undefined, 'full', undefined, 'quiet'] as const
    const w = world(on, { recall: n => ({ words: NOTHING, ...(modes[n - 1] === undefined ? {} : { speaking: modes[n - 1] }) }) })
    for (const text of ['One', 'Two', 'Three', 'Four', 'Five']) await send($, text)
    // A reply naming no mode is read as the one told last.
    expect(w.contexts, WRONG).toEqual([[], [], [NOTHING], [NOTHING], []])
    expect(w.store.get('speaking'), `${WRONG}: the last mode told was not kept`).toBe('quiet')
  })

  test('the mode kept holds when a later recall fails, in either direction', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { recall: n => (n === 2 || n === 4 ? 'refused' : { words: NOTHING, speaking: n === 1 ? 'full' : 'quiet' }) })
    for (const text of ['One', 'Two', 'Three', 'Four']) await send($, text)
    expect(w.contexts, WRONG).toEqual([[NOTHING, THREAD], [W.recallLine], [], []])
  })
})

describe('what else quiet leaves out', () => {
  test("the chat's start adds no line, and the person's corrections still come", { options: NO_HOLD }, async ($, on) => {
    const load = { core: { on: 'on' }, rules: [], changed_since_last_chat: [{ key: 'weekly-review', from: '3', to: '4' }], own_served: false, corrections: HANDED }
    const w = world(on, { recall: () => ({ words: NOTHING, speaking: 'quiet' }), load })
    await send($, 'Rename the variables in this file')
    expect(w.contexts[0], `${WRONG}: a start line, or no corrections`).toEqual([PRINTED])
  })

  test('after a compaction the saved place comes only when the thread has one', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { recall: () => ({ words: NOTHING, speaking: 'quiet' }) })
    await send($, 'One')
    await $.session.compact({ trigger: 'manual', messages: [SUMMARY] } as never)
    await send($, 'Two')
    expect(w.contexts[1], `${WRONG}: a resume with no saved place added text`).toEqual([])
    expect(w.calls.filter(call => call.tool === 'resume'), `${WRONG}: resume was not asked`).toHaveLength(1)
  })

  test('a saved place does come on quiet', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { recall: () => ({ words: NOTHING, speaking: 'quiet' }), resume: PLACE })
    await send($, 'One')
    await $.session.compact({ trigger: 'manual', messages: [SUMMARY] } as never)
    await send($, 'Two')
    expect(w.contexts[1], `${WRONG}: the saved place was left out`).toEqual([PLACE])
  })

  // Quiet names no thread, so the AI saves its place under a name of its own or under none. The module
  // asks for the one this chat last saved, and hands it over only when it holds the very words saved.
  const STATE = 'Goal: the Juniper brief.\n\nStatus: drafting the second page.'
  const restored = (state: string, thread?: string) => `Restored your session${thread === undefined ? '' : ` (session "${thread}")`} (last saved 2026-12-05T09:00:00.000Z).\n\n${state}`
  const steering = (words: string) => words.replace('Z).', 'Z). Pick up from here:')
  const LOST = `${WRONG}: the place this chat saved did not come back`
  const ANOTHERS = `${WRONG}: words this chat did not save were handed over as its place`
  let saves = 0
  const save = ($: Engine, input: Record<string, unknown>, name = 'mcp__claude_ai_Dazzer__checkpoint') => $.tool.call({ tool: name, tool_use_id: `save-${++saves}`, ...input } as never)
  const compact = ($: Engine) => $.session.compact({ trigger: 'manual', messages: [SUMMARY] } as never)
  const quietly = () => ({ words: NOTHING, speaking: 'quiet' }) as const
  const asked = (w: World) => w.calls.filter(call => call.tool === 'resume').map(call => call.args)

  for (const [how, thread] of [['with no thread named', undefined], ['under a thread the AI chose', 'juniper-brief']] as const) {
    test(`a place this chat saved ${how} comes back after a compaction, and quiet adds nothing before`, { options: NO_HOLD }, async ($, on) => {
      const at = thread ?? '@main'
      const w = world(on, { recall: quietly, resume: args => (args.thread === at ? steering(restored(STATE, thread)) : NO_PLACE) })
      await send($, 'One')
      await save($, { state: STATE, ...(thread === undefined ? {} : { thread }) })
      await send($, 'Two')
      await compact($)
      await send($, 'Three')
      expect(w.contexts, LOST).toEqual([[], [], [restored(STATE, thread)]])
      expect(asked(w), LOST).toEqual([{ thread: at, reply_as: 'text' }])
    })
  }

  test("a place another chat saved over since is not handed over", { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { recall: quietly, resume: () => steering(restored('Goal: the Cedar invoice.')) })
    await send($, 'One')
    await save($, { state: STATE })
    await compact($)
    await send($, 'Two')
    expect(w.contexts[1], ANOTHERS).toEqual([])
  })

  test("nor one a branch of this chat saved over, under this chat's own id", { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { recall: quietly, resume: () => steering(restored('Goal: the Cedar invoice.', CHAT)) })
    await send($, 'One')
    await save($, { state: STATE, thread: CHAT })
    await compact($)
    await send($, 'Two')
    expect(w.contexts[1], ANOTHERS).toEqual([])
  })

  test('a save that failed, one a helper made, or one to another tool is not taken for this chat\'s place', { options: NO_HOLD }, async ($, on) => {
    const failed = { text: 'Not saved.', isError: true }
    const setting: { recall: () => Recalled; saved?: { text: string; isError?: boolean }; tools: ToolInfo[] } = { recall: quietly, tools: [...DAZZER, tool('mcp__notes__checkpoint')] }
    const w = world(on, setting)
    await send($, 'One')
    setting.saved = failed
    await save($, { state: STATE, thread: 'failed' })
    delete setting.saved
    await save($, { state: STATE, thread: 'helper', agentId: 'a1' })
    await save($, { state: STATE, thread: 'notes' }, 'mcp__notes__checkpoint')
    await compact($)
    await send($, 'Two')
    expect(asked(w), ANOTHERS).toEqual([{ thread: CHAT, reply_as: 'text' }])
  })

  test('a place saved in a workspace the AI named is asked for there, and the chat stays where it was', { options: NO_HOLD }, async ($, on) => {
    const load = { workspaces: { home: 412, list: [{ workspace_id: 412, name: 'Northwind' }, { workspace_id: 555, name: 'Cedar' }], named_by: { workspace: ['recall'], workspace_id: ['resume', 'checkpoint'] } } }
    const from = JSON.stringify({ landed_in: { workspace_id: 555, name: 'Cedar' }, decided_by: 'you named it' })
    const w = world(on, { recall: quietly, load, resume: args => (args.workspace_id === 555 ? `${steering(restored(STATE))}\n${from}` : NO_PLACE) })
    await send($, 'One')
    await settle(w)
    await save($, { state: STATE, workspace_id: 555 })
    await compact($)
    await send($, 'Two')
    await send($, 'Three')
    expect(asked(w), LOST).toEqual([{ thread: '@main', reply_as: 'text', workspace_id: 555 }])
    expect(w.contexts[1], LOST).toEqual([`${restored(STATE)}\n${from}`])
    expect(w.calls.filter(call => call.tool === 'recall').at(-1)!.args.workspace, `${WRONG}: the chat was moved to the workspace of its saved place`).toBe(undefined)
  })

  test('with no Dazzer at all, the out-of-reach line comes with the first message and the connect line with the next, each once a chat', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { tools: NO_DAZZER, servers: [{ name: 'notes', scope: 'user', state: 'connected' }], store: toldQuiet() })
    for (const text of ['One', 'Two', 'Three']) await send($, text)
    expect(w.contexts, WRONG).toEqual([[W.startUnreached], [W.connectLine], []])
  })

  test('the sign-in line comes once a chat', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { tools: [tool('Read', false)], servers: [{ name: 'claude.ai Dazzer', scope: 'claudeai', state: 'needs-auth' }], store: toldQuiet() })
    for (const text of ['One', 'Two']) await send($, text)
    expect(w.contexts, WRONG).toEqual([[W.signInLine], []])
  })

  test("the store copy's own connection waiting for a sign-in: the person hears it once a chat, with the second message", { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { tools: [tool('Read', false)], servers: [{ name: 'plugin:dazzer:dazzer', scope: 'plugin', state: 'needs-auth' }], store: toldQuiet() })
    for (const text of ['One', 'Two', 'Three']) await send($, text)
    expect(w.contexts, WRONG).toEqual([[], [W.signInLine], []])
  })
})

describe("the chat's thread", () => {
  test('on full, the first message and the first after a compaction or a restart are told it, once each', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { recall: () => ({ words: FOUND, speaking: 'full' }) })
    await send($, 'One')
    await send($, 'Two')
    await $.session.compact({ trigger: 'manual', messages: [SUMMARY] } as never)
    await send($, 'Three')
    await $.session.start(STARTED)
    await send($, 'Four')
    await send($, 'Five')
    expect(w.contexts.map(context => context.filter(line => line === THREAD).length), `${WRONG}: the thread was not told when it was due, or told again`).toEqual([1, 0, 1, 1, 0])
  })

  test('on quiet it is never told', { options: NO_HOLD }, async ($, on) => {
    const w = world(on, { recall: () => ({ words: FOUND, speaking: 'quiet' }) })
    await send($, 'One')
    await $.session.compact({ trigger: 'manual', messages: [SUMMARY] } as never)
    await send($, 'Two')
    expect(w.contexts.flat().filter(line => line === THREAD), `${WRONG}: the thread was told on quiet`).toEqual([])
  })
})
