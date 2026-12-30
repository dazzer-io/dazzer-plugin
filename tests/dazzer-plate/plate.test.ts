// The Dazzer plugin's hooks module, hooks/recall.tsx, held to what reaches the AI and when.
//
// Each test stands up the world beneath the plugin by hand: the tools connected now, the engine's own
// list of the chat's servers, what each connected server answers, and what reached the conversation.
// The plugin reaches Dazzer only through `$.tool.list` and `$.mcp.call`, so answering those here is
// answering for Dazzer.
//
// RUN FROM A COPY. `claude plugin test` runs the tests inside a mod's folder, and nothing that
// installs may carry a test, so scripts/baseline.mjs copies plugins/dazzer into a temporary folder,
// puts this file in its tests/ folder and runs it there. The folder keeps the name of the plugin it
// was written for, dazzer-plate, whose pane folded into the one plugin (docs/decisions/0003) and was
// cut in 1.2 (docs/decisions/0004).

import { describe, expect, mock } from 'claude-code/testing'
import type { Engine, MockClock } from 'claude-code/testing'
import type { On, PluginOptions, ToolInfo } from 'claude-code'

// source/words.json, which scripts/baseline.mjs writes beside this file in the copy it runs, as a
// module: the runner loads only code. Its "sends" list is what the README says the module sends.
import { added, offList, test } from './closed'
import words, { COPY } from './words'
import * as recallModule from '../hooks/recall'

// The test's environment has timers (no DOM, so its lib declares none): a timer lets a held message
// be looked at mid-way.
declare function setTimeout(run: () => void, ms: number): unknown

const STARTED = { cwd: '/work', surface: 'terminal', isInteractive: true } as const

/**
 * The computer's store, holding the mode Dazzer last told it: full unless a test says otherwise, as
 * this file's tests read all the module says. A computer never told is quiet, which quiet.test.ts holds.
 */
function storeTold(on: On, mode: 'full' | 'quiet' = 'full'): void {
  const store = new Map<string, unknown>([['speaking', mode]])
  on('store.get', ($, e) => ({ value: store.get(e.key) }))
  on('store.set', ($, e) => {
    store.set(e.key, JSON.parse(JSON.stringify(e.value)))
    return { value: undefined }
  })
}

// ---------------------------------------------------------------------------------------------
// The world beneath the plugin.

type McpAnswer = { content: { type: string; text?: string }[]; isError: boolean }
/** What one server's tool answers: a result, or a refusal of the call itself. */
type ServerAnswer = McpAnswer | { refuse: string } | 'silent'

const tool = (name: string, mcp = true): ToolInfo => ({ name, description: name, mcp })
/** Dazzer as the Claude account's connector named Dazzer: Dazzer by that name, where no address is stated. */
const DAZZER_TOOLS = [tool('Read', false), tool('mcp__claude_ai_Dazzer__recall'), tool('mcp__claude_ai_Dazzer__track')]
/** Dazzer's own address, as Claude Code states the address of a server's tools. */
const DAZZER_ORIGIN = 'https://graph.dazzer.io'

/** The session's MCP servers as the engine lists them, each with how its connection stands. */
type EngineServer = { name: string; scope: string; state: 'connected' | 'pending' | 'failed' | 'needs-auth' | 'disabled' }

/** Each server the tools come from, connected, as the engine lists the servers a session's tools come from. */
const connectedFor = (tools: readonly ToolInfo[]): EngineServer[] =>
  [...new Set(tools.flatMap(one => (one.mcp ? [/^mcp__(.+)__[A-Za-z0-9_-]+$/.exec(one.name)?.[1] ?? ''] : [])).filter(Boolean))].map(name => ({
    name,
    scope: /^claude_ai_/i.test(name) ? 'claudeai' : 'user',
    state: 'connected' as const,
  }))

/**
 * Claude Code describing a server's tools to the model, with the server's transport, the address it
 * states and the connector id it vouches for: what tells Dazzer apart by its address, or, for an
 * account connector with no address, by its id and the tools it offers.
 */
async function describeServer(
  $: Engine,
  server: string,
  origin: string | undefined,
  tools: readonly string[] = ['recall', 'track'],
  type: 'http' | 'claudeai-proxy' | 'stdio' | 'sdk' = 'http',
  connectorId?: string,
): Promise<void> {
  for (const one of tools) {
    await $.tool.describe({
      tool: `mcp__${server}__${one}`,
      description: one,
      provider: { plugin: `mcp:${server}`, tier: 'user' },
      mcpServer: { type, ...(origin === undefined ? {} : { origin }), ...(connectorId === undefined ? {} : { connectorId }) },
    })
  }
}

/** Dazzer's whole tool set, as its server lists it: what an account connector must offer to count as Dazzer. */
const WHOLE_SET = ['recall', 'remember', 'track', 'checkpoint', 'resume', 'hand_over'] as const
/**
 * Invented ids for the desktop app's account connectors: the desktop app names each connector's
 * server by its id, states that id as its connectorId and gives no address.
 */
const DESKTOP_DAZZER = '5b0c7e12-8d4f-4a6e-9f21-3c7a0d9e4b18'
const DESKTOP_NOTES = 'a3e9f0d4-17c2-4b85-8e6d-90f1b2c4d7a5'
const DESKTOP_LOOKALIKE = 'e61d2b7a-4c90-4f3e-b852-17a6c0f9d3e4'
/**
 * Some of the tools only Dazzer has (source/directory.json's customer tools). Dazzer's server lists
 * them beside the whole set, so a connector offering recall and one of them is Dazzer even with one
 * of the six switched off, and a lookalike offering only the six generic names is not.
 */
const DAZZER_OWN = ['list_types', 'how_a_run_went', 'set_home_brain'] as const
/** The desktop app's Dazzer connector as its tools are listed: the whole set and Dazzer's own tools. */
const DESKTOP_DAZZER_TOOLS = [...WHOLE_SET, ...DAZZER_OWN] as const
/** Dazzer with one of the six switched off by the person (hand_over), its own tools still listed. */
const ONE_OFF = [...WHOLE_SET.filter(name => name !== 'hand_over'), ...DAZZER_OWN] as const
/** A desktop account connector's tools as Claude Code lists them, beside a built-in. */
const desktopTools = (id: string, names: readonly string[]): ToolInfo[] => [tool('Read', false), ...names.map(name => tool(`mcp__${id}__${name}`))]
/** What a proof of the desktop app's Dazzer says when it fails. */
const DESKTOP_MISSED = "the desktop app's Dazzer connector is taken for no Dazzer"
/** What a proof that a working Dazzer is found says when it fails. */
const MISSES = 'the reminders miss a Dazzer that works'
/** What a proof of a fix the review of PR 59 asked for says when it fails. */
const REVIEW_FIX = 'a fix the review of 1.1.2 asked for is missing'

type Call = { server: string; tool: string; args: Record<string, unknown> }

// ---------------------------------------------------------------------------------------------
// THE REMINDERS MODULE (hooks/recall.tsx), the plugin's one module. Before each message the person
// sends, it asks Dazzer, only when a server it positively knows is Dazzer is listed among the chat's
// tools: a server Claude Code describes at Dazzer's address, the Claude account's connector named
// Dazzer, or a desktop connector described with a vouched id and Dazzer's own tools; never a server
// only because its name holds "dazzer", or because it is named by an id. Not listed is not absent: a
// Dazzer server still connecting, or one that may be Dazzer, gets the fixed line asking the AI to ask
// Dazzer itself, one waiting for a sign-in a line asking the person to sign in, and only a chat whose
// engine lists no server that is or may be Dazzer gets the line saying Dazzer is not connected, and
// never on its first message. There, a chat where nothing in the tools or the engine's list is or may
// be Dazzer gets the line saying Dazzer is out of reach, in the fixed line's place, never beside it, and
// so does the first message Dazzer is asked about when none of the chat's calls reaches it; any other first message keeps its line and, unless it waits for a sign-in, also gets the line
// saying Dazzer is not confirmed yet; nothing it meets ever stops the message or shows the person an error.
// After a compaction, the next message with Dazzer listed also carries Dazzer's answer to resume. A chat's first message
// waits for Dazzer to be listed, for at most the Startup hold option, its manifest default when unset.

describe('the reminders module', () => {
  /** source/words.json's sentences, as the module must carry them. */
  const RECALL_LINE =
    '[Dazzer] The lookup in Dazzer for this message brought no answer, so nothing this person and their team have recorded was checked for it.'
  const CONNECT_START = '[Dazzer] Dazzer is not connected in this chat'
  /** The line when Dazzer is out of reach, once a chat: source/words.json's startUnreached. */
  const START_UNREACHED = '[Dazzer] Dazzer is out of reach, so your skills are missing here, and your rules are not checked.'
  /**
   * On full, in the out-of-reach line's place when Dazzer is listed and none of the chat's calls has
   * reached it: a statement, since the plugin's lookup and the AI's own connection are separate paths,
   * so "out of reach" can be false: source/words.json's lookupNotRun.
   */
  const LOOKUP_NOT_RUN = "[Dazzer] Dazzer's start-up lookup didn't run."
  /**
   * A first message's line when a Dazzer is present but not ready once its wait ends, and not waiting
   * for a sign-in: source/words.json's startUnconfirmed.
   */
  const START_UNCONFIRMED =
    '[Dazzer] Dazzer is not confirmed yet in this chat, so the plugin did not ask it about this message; it is asked from the next message once confirmed.'
  const SIGN_IN_START = '[Dazzer] Dazzer is added in this chat but not signed in'
  /**
   * On full, the line telling the AI the thread this chat keeps its place under, last on a chat's first
   * message and on the first after a compaction: source/words.json's threadLine, which own-place.sh said.
   */
  const THREAD = (words as unknown as Record<string, string>).threadLine!.replace('${thread}', 'chat-7f3a')
  const ASKED = (text: string) => `What I and my team have recorded that applies to this message: ${text}`

  /** The account connector's Dazzer, as Claude Code names its tools. */
  const ACCOUNT_TOOLS = [tool('Read', false), tool('mcp__claude_ai_Dazzer__recall'), tool('mcp__claude_ai_Dazzer__track'), tool('mcp__claude_ai_Dazzer__resume')]
  /** Another connector with a recall of its own: never Dazzer, never asked. */
  const OTHER_TOOLS = [tool('Read', false), tool('mcp__notes__recall'), tool('mcp__figma__get_screenshot')]
  /** The account connector as the engine lists it while it connects, and the other servers, connected. */
  const ACCOUNT_PENDING: EngineServer = { name: 'claude.ai Dazzer', scope: 'claudeai', state: 'pending' }
  const ACCOUNT_SIGN_IN: EngineServer = { name: 'claude.ai Dazzer', scope: 'claudeai', state: 'needs-auth' }
  const OTHERS_CONNECTED = connectedFor(OTHER_TOOLS)
  const NO_HOLD: PluginOptions = { startup_hold_seconds: 0 }
  const HOLD: PluginOptions = { startup_hold_seconds: 1.5 }
  /** The manifest's default for the Startup hold, in milliseconds: the wait when the option is not set. */
  const DEFAULT_HOLD_MS = 4000

  type Sent = { text: string; context: readonly string[] }
  /** `enteredAt`: when each message went on, by the held clock. */
  type Reminders = { calls: Call[]; sent: Sent[]; enteredAt: number[]; clock: MockClock; listed: () => number }

  const said = (text: string): McpAnswer => ({ content: [{ type: 'text', text }], isError: false })
  /** What a compaction leaves: one summary message. */
  const SUMMARY = { role: 'user', text: 'Summary of the chat so far.', toolUses: [] } as const

  /**
   * The world beneath the module: the chat's tools and the engine's own list of its servers (either
   * may change as time passes; the servers, when not given, are those the tools come from,
   * connected, and undefined is an engine that does not say), what each Dazzer tool answers, and
   * the prompt as it entered with what the AI reads beside it.
   */
  function reminders(
    on: On,
    tools: (now: number) => ToolInfo[],
    answer: (tool: string, args: Record<string, unknown>) => ServerAnswer,
    servers: (now: number) => EngineServer[] | undefined = now => connectedFor(tools(now)),
    mode: 'full' | 'quiet' = 'full',
  ): Reminders {
    let lists = 0
    const r: Reminders = { calls: [], sent: [], enteredAt: [], clock: mock.clock(on, { now: 0 }), listed: () => lists }
    storeTold(on, mode)
    on('tool.list', () => {
      lists += 1
      return { value: tools(r.clock.now()) }
    })
    on('state.get', { plugin: 'engine', key: 'servers' }, () => {
      const value = servers(r.clock.now())
      return { value: value === undefined ? { value: undefined, version: 0 } : { value, version: 1 } }
    })
    on('tool.describe', ($, e) => ({ description: e.description }))
    on('mcp.call', async ($, e) => {
      r.calls.push({ server: e.server, tool: e.tool, args: e.args })
      const a = answer(e.tool, e.args)
      // A call that never answers: the module gives up on it at its own limit.
      if (a === 'silent') return new Promise<never>(() => {})
      return 'refuse' in a ? { deny: a.refuse } : { value: a }
    })
    on('session.id', () => ({ value: 'chat-7f3a' }))
    on('session.compact', () => ({ messages: [SUMMARY] }))
    on('prompt.submit', ($, e) => {
      r.sent.push({ text: e.text, context: e.context ?? [] })
      added.push(...offList(e.context))
      r.enteredAt.push(r.clock.now())
      return { text: e.text, context: e.context }
    })
    return r
  }

  /** This copy of the plugin holding `file` as its own .mcp.json, or none: what says which connection it brings. */
  const bringing = (on: On, file: string | null): void => {
    on('fs.read', ($, e) => (file !== null && e.path.endsWith('/.mcp.json') ? { value: file } : { deny: `no file ${e.path}` }))
  }
  /** An .mcp.json that brings a server named dazzer at `url`. */
  const mcpAt = (url: string) => JSON.stringify({ mcpServers: { dazzer: { type: 'http', url } } })
  const BRINGS_DAZZER = mcpAt(`${DAZZER_ORIGIN}/mcp/directory`)

  /** The person typing a message and pressing Enter. */
  const send = ($: Engine, text: string) => $.prompt.submit({ text, origin: { kind: 'composer' }, wait: false } as never)

  /** Moves the clock on in quarter seconds until `done` has settled or `ms` has passed. */
  async function runFor(r: Reminders, ms: number): Promise<void> {
    for (let at = 0; at < ms; at += 250) await r.clock.advance(250)
  }

  test('with Dazzer listed, a message carries what Dazzer answers about it, and nothing else is asked', { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => ACCOUNT_TOOLS, () => said('- Recorded: the project is called Lumen.'))
    await send($, 'What is our project called?')

    expect(r.calls).toEqual([
      { server: 'claude_ai_Dazzer', tool: 'recall', args: { query: ASKED('What is our project called?'), view: 'answer', limit: 10, reply_as: 'hook' } },
    ])
    expect(r.sent).toEqual([{ text: 'What is our project called?', context: ['- Recorded: the project is called Lumen.', THREAD] }])
  })

  test("recall asked as a hook: the AI reads the hook's context as the plain answer would read, and a plain reply reads the same", { options: NO_HOLD }, async ($, on) => {
    // Dazzer's hook reply: the same words as its plain one, place line included, as the one object a hook adds.
    const hook = (context: string) => said(JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: context } }))
    let n = 0
    const r = reminders(on, () => ACCOUNT_TOOLS, () => ((n += 1) === 1 ? hook('- Recorded: the project is called Lumen.\nRead from: Lumen (workspace 412, your home).\n') : said('- Recorded: no rows.')))
    await send($, 'What is our project called?')
    await send($, 'Show the board')
    expect(r.sent.map(one => one.context), 'the words the AI reads changed with the reply form').toEqual([['- Recorded: the project is called Lumen.\nRead from: Lumen (workspace 412, your home).', THREAD], ['- Recorded: no rows.']])
  })

  test('with no Dazzer server at all, a later message carries one line on how to connect, asks nothing and goes on', { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => OTHER_TOOLS, () => said('a notes answer'))
    await send($, 'What is our project called?')
    await send($, 'And who leads it?')
    await send($, 'And when is it due?')

    expect(r.calls, 'a server that is not Dazzer was sent the message').toEqual([])
    expect(r.sent.map(one => one.text)).toEqual(['What is our project called?', 'And who leads it?', 'And when is it due?'])
    // The first message is never told Dazzer is not connected: it may be listed only after it.
    expect(r.sent[0]!.context, 'a chat\'s first message is told Dazzer is not added').toEqual([START_UNREACHED, THREAD])
    for (const one of r.sent.slice(1)) {
      expect(one.context).toHaveLength(1)
      expect(one.context[0]!.startsWith(CONNECT_START), `not the connect line: ${one.context[0]}`).toBe(true)
      // How to connect is in the plugin's skill reading-dazzer-lines: a hook that says so gives an order.
      expect(one.context[0], 'the connect line tells the AI or the person what to do').toBe(words.connectLine)
    }
  })

  test('Dazzer is the account connector named Dazzer, asked first; a name merely holding dazzer is never asked', { options: NO_HOLD }, async ($, on) => {
    const tools = [tool('mcp__dazzer__recall'), tool('mcp__Dazzer_Brain__recall'), tool('mcp__claude_ai_Dazzer__recall')]
    const r = reminders(on, () => tools, () => said('- Recorded: nothing yet.'))
    await send($, 'Hello')
    expect(r.calls.map(call => call.server)).toEqual(['claude_ai_Dazzer'])
  })

  test('a server added in a terminal is asked once Claude Code describes it at Dazzer\'s address', { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => [tool('Read', false), tool('mcp__dazzer__recall')], () => said('- Recorded: nothing yet.'))
    await describeServer($, 'dazzer', DAZZER_ORIGIN, ['recall'])
    await send($, 'Hello')
    expect(r.calls.map(call => `${call.server} ${call.tool}`)).toEqual(['dazzer recall'])
  })

  test('a server named dazzer-notes is never sent a message: not before its address is known, nor once it is another', { options: NO_HOLD }, async ($, on) => {
    const notes = [tool('Read', false), tool('mcp__dazzer-notes__recall')]
    const r = reminders(on, () => notes, () => said('a notes answer'))
    await send($, 'Before its address is known')
    await describeServer($, 'dazzer-notes', 'https://notes.example', ['recall'])
    await send($, 'Once it is known')

    expect(r.calls, 'a server that is not Dazzer was sent the message').toEqual([])
    // Before its address is known it may be Dazzer, so Dazzer is not called absent; once it is
    // known to be another server, nothing here is Dazzer.
    expect(r.sent[0]!.context).toEqual([RECALL_LINE, START_UNCONFIRMED, THREAD])
    expect(r.sent[1]!.context[0]!.startsWith(CONNECT_START), `not the connect line: ${r.sent[1]!.context[0]}`).toBe(true)
  })

  test('the account connector named Dazzer at another address is not Dazzer', { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => ACCOUNT_TOOLS, () => said('never'))
    await describeServer($, 'claude_ai_Dazzer', 'https://elsewhere.example', ['recall', 'track', 'resume'], 'claudeai-proxy')
    await send($, 'Hello')
    expect(r.calls, 'a server at another address was sent the message').toEqual([])
  })

  test("in the desktop app, an account connector named by its id is Dazzer once the host vouches for it and it offers Dazzer's whole tool set", { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS), () => said('- Recorded: the project is called Lumen.'))
    await describeServer($, DESKTOP_DAZZER, undefined, DESKTOP_DAZZER_TOOLS, 'sdk', DESKTOP_DAZZER)
    await send($, 'What is our project called?')
    await send($, 'And who leads it?')

    expect(r.calls.map(call => `${call.server} ${call.tool}`), DESKTOP_MISSED).toEqual([`${DESKTOP_DAZZER} recall`, `${DESKTOP_DAZZER} recall`])
    expect(r.sent.map(one => one.context), DESKTOP_MISSED).toEqual([['- Recorded: the project is called Lumen.', THREAD], ['- Recorded: the project is called Lumen.']])
  })

  // THE DESKTOP APP'S CONNECTOR AS THE APP REALLY DESCRIBES IT (read in the app, 24 Dec 2026): its
  // transport, `sdk`, and nothing more, no address and no connector id, though its name is that id. It is
  // Dazzer only by all of these together: that description, that name, recall and three tools only Dazzer
  // has, and only while nothing else in the chat is or may be Dazzer.
  const BY_TOOLS = 'the desktop connector known by its tools'
  const WRONG_ONE = `${BY_TOOLS} was sent words of a chat that may have another Dazzer`
  /** The desktop app describing a connector as it does today. */
  const describeDesktop = ($: Engine, id: string, tools: readonly string[] = DESKTOP_DAZZER_TOOLS) => describeServer($, id, undefined, tools, 'sdk')
  const TERMINAL_DAZZER = [...WHOLE_SET, ...DAZZER_OWN].map(name => tool(`mcp__dazzer__${name}`))
  const askedOf = (r: Reminders) => [...new Set(r.calls.map(call => call.server))]

  test('in the desktop app, a connector described by its transport alone is Dazzer by its name, recall and three tools only Dazzer has', { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS), () => said('- Recorded: the project is called Lumen.'))
    await describeDesktop($, DESKTOP_DAZZER)
    await send($, 'What is our project called?')
    await send($, 'And who leads it?')

    expect(r.calls.map(call => `${call.server} ${call.tool}`), DESKTOP_MISSED).toEqual([`${DESKTOP_DAZZER} recall`, `${DESKTOP_DAZZER} recall`])
    expect(r.sent.map(one => one.context), DESKTOP_MISSED).toEqual([['- Recorded: the project is called Lumen.', THREAD], ['- Recorded: the project is called Lumen.']])
  })

  for (const [what, id, tools, type] of [
    ['two tools only Dazzer has', DESKTOP_DAZZER, [...WHOLE_SET, ...DAZZER_OWN.slice(0, 2)], 'sdk'],
    ['no recall', DESKTOP_DAZZER, [...DESKTOP_DAZZER_TOOLS.filter(name => name !== 'recall'), 'computer_report'], 'sdk'],
    ['a name that is no connector id', 'notes', DESKTOP_DAZZER_TOOLS, 'sdk'],
    ['another transport', DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS, 'http'],
  ] as const) {
    test(`in the desktop app, a connector is not Dazzer by its tools with ${what}`, { options: NO_HOLD }, async ($, on) => {
      const r = reminders(on, () => desktopTools(id, tools), () => said('never'))
      await describeServer($, id, undefined, tools, type)
      await send($, 'Hello')
      await send($, 'Again')
      await runFor(r, 1_000)
      expect(r.calls, `${BY_TOOLS}, with ${what}, was sent the message`).toEqual([])
    })
  }

  for (const [order, listed] of [
    ['first', [...desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS), ...TERMINAL_DAZZER]],
    ['last', [...TERMINAL_DAZZER, ...desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS)]],
  ] as const) {
    test(`Dazzer by its address beside a desktop connector listed ${order}: only the one with the address is asked`, { options: NO_HOLD }, async ($, on) => {
      const r = reminders(on, () => [...listed], () => said('- Recorded: nothing new.'))
      await describeDesktop($, DESKTOP_DAZZER)
      await send($, 'Before the address is stated')
      expect(r.calls, WRONG_ONE).toEqual([])
      await describeServer($, 'dazzer', DAZZER_ORIGIN)
      await send($, 'Once it is')
      await send($, 'And again')
      expect(askedOf(r), WRONG_ONE).toEqual(['dazzer'])
      expect(r.calls).toHaveLength(2)
    })
  }

  test('Dazzer by its address, no longer listed: the desktop connector is still asked nothing', { options: NO_HOLD }, async ($, on) => {
    let listed = [...desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS), ...TERMINAL_DAZZER]
    const r = reminders(on, () => listed, () => said('- Recorded: nothing new.'))
    await describeDesktop($, DESKTOP_DAZZER)
    await describeServer($, 'dazzer', DAZZER_ORIGIN)
    await send($, 'Hello')
    listed = desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS)
    await send($, 'Its server is gone')
    expect(askedOf(r), WRONG_ONE).toEqual(['dazzer'])
  })

  // The terminal's own command leaves one behind for every folder, which nobody signs in to once the
  // connector is on the Claude account: that one is still Dazzer. One set up for a folder alone is the
  // person's choice there, so it counts however it stands.
  for (const [scope, state, isAsked] of [
    ['user', 'needs-auth', true], ['user', 'failed', true], ['user', 'disabled', true], ['user', 'pending', false],
    ...(['project', 'local'] as const).flatMap(scope => (['needs-auth', 'failed', 'disabled', 'pending'] as const).map(state => [scope, state, false] as const)),
  ] as const) {
    test(`a server named for Dazzer, ${scope === 'user' ? 'set up for every folder' : `set up for this folder alone (${scope})`}, ${state} and never confirmed here: the desktop connector is ${isAsked ? 'asked' : 'asked nothing'}`, { options: NO_HOLD }, async ($, on) => {
      const listed = desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS)
      const r = reminders(on, () => listed, () => said('- Recorded: nothing new.'), () => [...connectedFor(listed), { name: 'dazzer', scope, state }])
      await describeDesktop($, DESKTOP_DAZZER)
      await send($, 'Hello')
      await send($, 'Again')
      expect(askedOf(r), isAsked ? DESKTOP_MISSED : WRONG_ONE).toEqual(isAsked ? [DESKTOP_DAZZER] : [])
    })
  }

  test("Dazzer by its address, set up for every folder, its sign-in run out in the chat: the desktop connector is asked nothing", { options: NO_HOLD }, async ($, on) => {
    let listed = [...desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS), ...TERMINAL_DAZZER]
    let state: 'connected' | 'needs-auth' = 'connected'
    const r = reminders(on, () => listed, () => said('- Recorded: nothing new.'), () => [...connectedFor(desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS)), { name: 'dazzer', scope: 'user', state }])
    await describeDesktop($, DESKTOP_DAZZER)
    await describeServer($, 'dazzer', DAZZER_ORIGIN)
    await send($, 'Hello')
    listed = desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS)
    state = 'needs-auth'
    await send($, 'Its sign-in ran out')
    expect(askedOf(r), WRONG_ONE).toEqual(['dazzer'])
  })

  // The copy from Claude's store brings a connection of its own, which stays listed, never signed in, beside
  // the account's connector the person signed in to: that one is still Dazzer.
  for (const [state, isAsked] of [['needs-auth', true], ['failed', true], ['disabled', true], ['pending', false], ['connected', false]] as const) {
    test(`the plugin's own connection, ${state} and never confirmed here: the desktop connector is ${isAsked ? 'asked' : 'asked nothing until it is told apart'}`, { options: NO_HOLD }, async ($, on) => {
      const listed = desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS)
      const r = reminders(on, () => listed, () => said('- Recorded: nothing new.'), () => [...connectedFor(listed), { name: 'plugin:dazzer:dazzer', scope: 'plugin', state }])
      await describeDesktop($, DESKTOP_DAZZER)
      await send($, 'Hello')
      expect(askedOf(r), isAsked ? DESKTOP_MISSED : WRONG_ONE).toEqual(isAsked ? [DESKTOP_DAZZER] : [])
    })
  }

  // The account may hold two: the connector named Dazzer, listed however it stands, and one known by its tools.
  for (const [state, isAsked] of [['needs-auth', true], ['failed', true], ['disabled', true], ['pending', false], ['connected', false]] as const) {
    test(`"claude.ai Dazzer" on the account, ${state} and not described, beside a working connector known by its tools: that one is ${isAsked ? 'asked' : 'asked nothing until the first is told apart'}`, { options: NO_HOLD }, async ($, on) => {
      const listed = desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS)
      const r = reminders(on, () => listed, () => said('- Recorded: nothing new.'), () => [...connectedFor(listed), { name: 'claude.ai Dazzer', scope: 'claudeai', state }])
      await describeDesktop($, DESKTOP_DAZZER)
      await send($, 'Hello')
      expect(askedOf(r), isAsked ? DESKTOP_MISSED : WRONG_ONE).toEqual(isAsked ? [DESKTOP_DAZZER] : [])
    })
  }

  test('a connector whose id the host states is held to the same: beside a server that may be Dazzer it is asked nothing', { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => [...desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS), ...TERMINAL_DAZZER], () => said('never'))
    await describeServer($, DESKTOP_DAZZER, undefined, DESKTOP_DAZZER_TOOLS, 'sdk', DESKTOP_DAZZER)
    await send($, 'Hello')
    expect(r.calls, WRONG_ONE).toEqual([])
  })

  test('another server offering a recall, not described yet, may be Dazzer: the desktop connector is asked only once it is told to be another', { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => [...desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS), tool('mcp__our-memory__recall')], () => said('- Recorded: nothing new.'))
    await describeDesktop($, DESKTOP_DAZZER)
    await send($, 'Hello')
    expect(r.calls, WRONG_ONE).toEqual([])
    await describeServer($, 'our-memory', 'https://memory.example', ['recall'])
    await send($, 'Again')
    expect(askedOf(r), DESKTOP_MISSED).toEqual([DESKTOP_DAZZER])
  })

  test('a server named for Dazzer that a description says is another keeps nothing from the desktop connector', { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => [...desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS), tool('mcp__dazzer-bridge__status')], () => said('- Recorded: nothing new.'))
    await describeDesktop($, DESKTOP_DAZZER)
    await describeServer($, 'dazzer-bridge', undefined, ['status'], 'stdio')
    await send($, 'Hello')
    expect(askedOf(r), DESKTOP_MISSED).toEqual([DESKTOP_DAZZER])
  })

  for (const [what, second] of [
    ['two Dazzer accounts', DESKTOP_DAZZER_TOOLS],
    ['a second one with most of its tools off', ['recall', 'list_types']],
    ['a second one with recall off', DESKTOP_DAZZER_TOOLS.filter(name => name !== 'recall')],
  ] as const) {
    test(`in the desktop app, ${what}: neither is guessed at, and both are asked nothing`, { options: NO_HOLD }, async ($, on) => {
      const r = reminders(on, () => [...desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS), ...desktopTools(DESKTOP_LOOKALIKE, second)], () => said('never'))
      await describeDesktop($, DESKTOP_DAZZER)
      await send($, 'Before the second is described')
      await describeDesktop($, DESKTOP_LOOKALIKE, second)
      await send($, 'Once both are')
      expect(r.calls, WRONG_ONE).toEqual([])
      expect(r.sent[1]!.context, 'one that may be Dazzer was called absent').toEqual([RECALL_LINE])
    })
  }

  test('in the desktop app, another connector still connecting may be a second Dazzer: nothing is asked until it has', { options: NO_HOLD }, async ($, on) => {
    const dazzer = desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS)
    let hasConnected = false
    const listed = () => (hasConnected ? [...dazzer, tool(`mcp__${DESKTOP_NOTES}__list_notes`)] : dazzer)
    const r = reminders(on, listed, () => said('- Recorded: nothing new.'), () => [...connectedFor(dazzer), { name: DESKTOP_NOTES, scope: 'sdk', state: hasConnected ? 'connected' : 'pending' }])
    await describeDesktop($, DESKTOP_DAZZER)
    await send($, 'Hello')
    expect(r.calls, WRONG_ONE).toEqual([])
    hasConnected = true
    await send($, 'Again')
    expect(askedOf(r), DESKTOP_MISSED).toEqual([DESKTOP_DAZZER])
  })

  // A connection is listed as connected a moment before its tools are: until then, nothing tells it apart.
  for (const [what, name, theirs] of [
    ['another connector', DESKTOP_NOTES, `mcp__${DESKTOP_NOTES}__list_notes`],
    ['a server the person added', 'our-memory', 'mcp__our-memory__list_notes'],
  ] as const) {
    test(`${what}, connected with its tools not listed yet, may be a second Dazzer: the desktop connector is asked nothing until they are`, { options: NO_HOLD }, async ($, on) => {
      const dazzer = desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS)
      let listed = dazzer
      const r = reminders(on, () => listed, () => said('- Recorded: nothing new.'), () => [...connectedFor(dazzer), { name, scope: 'sdk', state: 'connected' }])
      await describeDesktop($, DESKTOP_DAZZER)
      await send($, 'Hello')
      expect(r.calls, WRONG_ONE).toEqual([])
      listed = [...dazzer, tool(theirs)]
      await send($, 'Again')
      expect(askedOf(r), DESKTOP_MISSED).toEqual([DESKTOP_DAZZER])
    })
  }

  // A connection with nothing to list, as one with every tool switched off, never lists any. Its tools
  // get as long to come as a chat's first message waits; one that still lists none then has none.
  const TOOLS_COME_MS = 4_000
  for (const [what, name] of [
    ['another connector', DESKTOP_NOTES],
    ['a server the person added', 'our-memory'],
  ] as const) {
    test(`${what} that stays connected and never lists a tool: the lookup is off for four seconds, never for the whole chat`, { options: NO_HOLD }, async ($, on) => {
      const dazzer = desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS)
      const r = reminders(on, () => dazzer, () => said('- Recorded: nothing new.'), () => [...connectedFor(dazzer), { name, scope: 'sdk', state: 'connected' }])
      await describeDesktop($, DESKTOP_DAZZER)
      await send($, 'Hello')
      await runFor(r, TOOLS_COME_MS - 250)
      await send($, 'While its tools may still be on their way')
      expect(r.calls, WRONG_ONE).toEqual([])
      expect(r.sent[0]!.context, 'the AI was not asked to look it up itself').toContain(RECALL_LINE)
      await runFor(r, 250)
      await send($, 'Again')
      await send($, 'And again')
      expect(r.calls.map(call => call.server), DESKTOP_MISSED).toEqual([DESKTOP_DAZZER, DESKTOP_DAZZER])
    })
  }

  test('a connector that lists no tool holds no first message back', { options: HOLD }, async ($, on) => {
    const dazzer = desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS)
    const r = reminders(on, () => dazzer, () => said('- Recorded: nothing new.'), () => [...connectedFor(dazzer), { name: DESKTOP_NOTES, scope: 'sdk', state: 'connected' }])
    await send($, 'Hello')
    expect(r.sent, 'the first message sat out the hold').toHaveLength(1)
  })

  test('one connector never lists a tool, and another connects later: that one gets its own four seconds', { options: NO_HOLD }, async ($, on) => {
    const dazzer = desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS)
    let listed = dazzer
    let second: 'none' | 'pending' | 'connected' = 'none'
    const r = reminders(on, () => listed, () => said('- Recorded: nothing new.'), () => [
      ...connectedFor(dazzer),
      { name: DESKTOP_NOTES, scope: 'sdk', state: 'connected' },
      ...(second === 'none' ? [] : [{ name: DESKTOP_LOOKALIKE, scope: 'sdk', state: second }]),
    ])
    await describeDesktop($, DESKTOP_DAZZER)
    await send($, 'Hello')
    await runFor(r, TOOLS_COME_MS)
    await send($, 'Again')
    expect(askedOf(r), DESKTOP_MISSED).toEqual([DESKTOP_DAZZER])
    second = 'pending'
    await send($, 'While it connects')
    await runFor(r, TOOLS_COME_MS)
    second = 'connected'
    await send($, 'Its tools on their way')
    await runFor(r, TOOLS_COME_MS - 250)
    await send($, 'Still on their way')
    listed = [...dazzer, ...desktopTools(DESKTOP_LOOKALIKE, DESKTOP_DAZZER_TOOLS)]
    await send($, 'With its tools listed')
    await describeDesktop($, DESKTOP_LOOKALIKE)
    await runFor(r, TOOLS_COME_MS)
    await send($, 'With its tools described')
    expect(r.calls, WRONG_ONE).toHaveLength(1)
  })

  test('a connector that listed no tool for long lists the tools of a second Dazzer: neither is asked from then on', { options: NO_HOLD }, async ($, on) => {
    const dazzer = desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS)
    let listed = dazzer
    const r = reminders(on, () => listed, () => said('- Recorded: nothing new.'), () => [...connectedFor(dazzer), { name: DESKTOP_LOOKALIKE, scope: 'sdk', state: 'connected' }])
    await describeDesktop($, DESKTOP_DAZZER)
    await send($, 'Hello')
    await runFor(r, TOOLS_COME_MS)
    await send($, 'Again')
    expect(askedOf(r), DESKTOP_MISSED).toEqual([DESKTOP_DAZZER])
    listed = [...dazzer, ...desktopTools(DESKTOP_LOOKALIKE, DESKTOP_DAZZER_TOOLS)]
    await send($, 'With its tools listed')
    expect(r.calls, WRONG_ONE).toHaveLength(1)
  })

  test('a second Dazzer listed its tools late, not described yet, and connects again later: it gets four seconds anew', { options: NO_HOLD }, async ($, on) => {
    const dazzer = desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS)
    let listed = dazzer
    const r = reminders(on, () => listed, () => said('never'), () => [...connectedFor(dazzer), { name: DESKTOP_LOOKALIKE, scope: 'sdk', state: 'connected' }])
    await describeDesktop($, DESKTOP_DAZZER)
    await send($, 'The second is connected, its tools on their way')
    listed = [...dazzer, ...desktopTools(DESKTOP_LOOKALIKE, DESKTOP_DAZZER_TOOLS)]
    await send($, 'Both listed')
    await runFor(r, TOOLS_COME_MS)
    listed = dazzer
    await send($, 'The second connects again, its tools on their way once more')
    expect(r.calls, WRONG_ONE).toEqual([])
  })

  test('which connectors list no tool cannot be kept: the message still carries the answer Dazzer gave', { options: NO_HOLD }, async ($, on) => {
    const listed = [...TERMINAL_DAZZER]
    const r = reminders(on, () => listed, () => said('- Recorded: the project is called Lumen.'), () => [...connectedFor(listed), { name: 'claude.ai Notes', scope: 'claudeai', state: 'connected' }])
    on('state.set', { plugin: 'dazzer', key: 'toolless' } as never, () => ({ deny: 'the state is unavailable' }) as never)
    await describeServer($, 'dazzer', DAZZER_ORIGIN)
    await send($, 'What is our project called?')
    expect(r.sent[0]!.context, 'the answer Dazzer gave was thrown away').toContain('- Recorded: the project is called Lumen.')
  })

  test("the chat's tools cannot be read for a message: no connector is taken to list none for that", { options: NO_HOLD }, async ($, on) => {
    const dazzer = desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS)
    let isRead = false
    const listed = () => {
      if (!isRead) throw new Error('the list is unavailable')
      return dazzer
    }
    const r = reminders(on, listed, () => said('- Recorded: nothing new.'), () => [...connectedFor(dazzer), { name: DESKTOP_LOOKALIKE, scope: 'sdk', state: 'connected' }])
    await describeDesktop($, DESKTOP_DAZZER)
    await send($, 'Hello')
    await runFor(r, TOOLS_COME_MS)
    isRead = true
    await send($, 'Again')
    expect(r.calls, WRONG_ONE).toEqual([])
    await runFor(r, TOOLS_COME_MS)
    await send($, 'And again')
    expect(askedOf(r), DESKTOP_MISSED).toEqual([DESKTOP_DAZZER])
  })

  test('the report waits those four seconds too, and goes with the next message', { options: NO_HOLD }, async ($, on) => {
    const dazzer = desktopTools(DESKTOP_DAZZER, [...DESKTOP_DAZZER_TOOLS, 'computer_report'])
    const r = reminders(on, () => dazzer, () => said('- Recorded: nothing new.'), () => [...connectedFor(dazzer), { name: DESKTOP_NOTES, scope: 'sdk', state: 'connected' }])
    await describeDesktop($, DESKTOP_DAZZER, [...DESKTOP_DAZZER_TOOLS, 'computer_report'])
    await send($, 'Hello')
    await runFor(r, TOOLS_COME_MS)
    expect(r.calls, WRONG_ONE).toEqual([])
    await send($, 'Again')
    await runFor(r, 1_000)
    expect(r.calls.map(call => `${call.server} ${call.tool}`), DESKTOP_MISSED).toContain(`${DESKTOP_DAZZER} computer_report`)
  })

  test('a connector whose tools have two underscores in their names is seen as listed: it keeps nothing from the desktop connector', { options: NO_HOLD }, async ($, on) => {
    const dazzer = desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS)
    const r = reminders(on, () => [...dazzer, tool(`mcp__${DESKTOP_NOTES}__cloud___run_script`)], () => said('- Recorded: nothing new.'), () => [...connectedFor(dazzer), { name: DESKTOP_NOTES, scope: 'sdk', state: 'connected' }])
    await describeDesktop($, DESKTOP_DAZZER)
    await send($, 'Hello')
    expect(askedOf(r), DESKTOP_MISSED).toEqual([DESKTOP_DAZZER])
  })

  // What this chat saw of a server stands when its tools leave the list: a second Dazzer whose sign-in
  // ran out is still a second Dazzer, and a connector seen to be another one still is.
  for (const state of ['pending', 'needs-auth', 'failed', 'disabled', undefined] as const) {
    const how = state === undefined ? 'no longer in the chat' : `now ${state}`
    test(`in the desktop app, a second Dazzer this chat has seen, ${how}: the one left is asked nothing`, { options: NO_HOLD }, async ($, on) => {
      const dazzer = desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS)
      const both = [...dazzer, ...desktopTools(DESKTOP_LOOKALIKE, DESKTOP_DAZZER_TOOLS)]
      let isThere = true
      const r = reminders(on, () => (isThere ? both : dazzer), () => said('never'), () =>
        isThere ? connectedFor(both) : [...connectedFor(dazzer), ...(state === undefined ? [] : [{ name: DESKTOP_LOOKALIKE, scope: 'sdk', state }])])
      await describeDesktop($, DESKTOP_DAZZER)
      await describeDesktop($, DESKTOP_LOOKALIKE)
      await send($, 'With both')
      isThere = false
      await send($, 'With one left')
      await send($, 'And again')
      expect(r.calls, WRONG_ONE).toEqual([])
    })

    test(`in the desktop app, a connector this chat has seen to be another, ${how}: Dazzer's is still asked`, { options: NO_HOLD }, async ($, on) => {
      const dazzer = desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS)
      const both = [...dazzer, tool(`mcp__${DESKTOP_NOTES}__list_notes`)]
      let isThere = true
      const r = reminders(on, () => (isThere ? both : dazzer), () => said('- Recorded: nothing new.'), () =>
        isThere ? connectedFor(both) : [...connectedFor(dazzer), ...(state === undefined ? [] : [{ name: DESKTOP_NOTES, scope: 'sdk', state }])])
      await describeDesktop($, DESKTOP_DAZZER)
      await describeDesktop($, DESKTOP_NOTES, ['list_notes'])
      await send($, 'With both')
      isThere = false
      await send($, 'With one left')
      expect(r.calls.map(call => call.server), DESKTOP_MISSED).toEqual([DESKTOP_DAZZER, DESKTOP_DAZZER])
    })
  }

  test('all tools described at once, the ones only Dazzer has first: a second Dazzer gone since is still one this chat has seen', { options: NO_HOLD }, async ($, on) => {
    const dazzer = desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS)
    let isThere = true
    const r = reminders(on, () => (isThere ? [...dazzer, ...desktopTools(DESKTOP_LOOKALIKE, DESKTOP_DAZZER_TOOLS)] : dazzer), () => said('never'))
    await Promise.all([DESKTOP_DAZZER, DESKTOP_LOOKALIKE].flatMap(id => [...DAZZER_OWN, ...WHOLE_SET].map(name => describeDesktop($, id, [name]))))
    await send($, 'With both')
    isThere = false
    await send($, 'With one left')
    expect(r.calls, WRONG_ONE).toEqual([])
  })

  test('in the desktop app, a second connector with the whole set and every tool only Dazzer has switched off: neither is asked', { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => [...desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS), ...desktopTools(DESKTOP_LOOKALIKE, WHOLE_SET)], () => said('never'))
    await describeDesktop($, DESKTOP_DAZZER)
    await describeDesktop($, DESKTOP_LOOKALIKE, WHOLE_SET)
    await send($, 'Hello')
    expect(r.calls, WRONG_ONE).toEqual([])
  })

  test('another connector finishes connecting after a message went on: the reports behind that message wait too', { options: NO_HOLD }, async ($, on) => {
    const dazzer = desktopTools(DESKTOP_DAZZER, [...DESKTOP_DAZZER_TOOLS, 'computer_report'])
    let hasConnected = false
    const listed = () => (hasConnected ? [...dazzer, ...desktopTools(DESKTOP_LOOKALIKE, DESKTOP_DAZZER_TOOLS)] : dazzer)
    const r = reminders(on, listed, () => said('never'), () => [...connectedFor(dazzer), { name: DESKTOP_LOOKALIKE, scope: 'sdk', state: hasConnected ? 'connected' : 'pending' }])
    await describeDesktop($, DESKTOP_DAZZER, [...DESKTOP_DAZZER_TOOLS, 'computer_report'])
    await send($, 'Hello')
    hasConnected = true
    await runFor(r, 1_000)
    expect(r.calls, WRONG_ONE).toEqual([])
  })

  test('another connector connects while the pick-up is on its way: the message is not asked about', { options: NO_HOLD }, async ($, on) => {
    const dazzer = desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS)
    let hasConnected = false
    const answer = () => {
      hasConnected = true
      return said('- Recorded: nothing new.')
    }
    const listed = () => (hasConnected ? [...dazzer, ...desktopTools(DESKTOP_LOOKALIKE, DESKTOP_DAZZER_TOOLS)] : dazzer)
    // Within one message Claude Code shows its list of servers as it stood when the message began.
    const r = reminders(on, listed, answer, () => connectedFor(dazzer))
    await describeDesktop($, DESKTOP_DAZZER)
    await $.session.compact({ trigger: 'manual', messages: [SUMMARY] } as never)
    await send($, 'Hello')
    expect(r.calls.map(call => `${call.server} ${call.tool}`), WRONG_ONE).toEqual([`${DESKTOP_DAZZER} resume`])
  })

  test("the plugin's store cannot be read: Dazzer by its address is still asked, and the desktop connector beside it is not", { options: NO_HOLD }, async ($, on) => {
    const listed = [...desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS), ...TERMINAL_DAZZER]
    on('store.get', { key: 'known_dazzer' } as never, () => ({ deny: 'the store is unavailable' }) as never)
    const r = reminders(on, () => listed, () => said('- Recorded: nothing new.'))
    await describeDesktop($, DESKTOP_DAZZER)
    await describeServer($, 'dazzer', DAZZER_ORIGIN)
    await send($, 'Hello')
    expect(askedOf(r), MISSES).toEqual(['dazzer'])
  })

  test("the plugin's store cannot be read: which Dazzer was confirmed last cannot be told, so the desktop connector is asked nothing", { options: NO_HOLD }, async ($, on) => {
    on('store.get', { key: 'known_dazzer' } as never, () => ({ deny: 'the store is unavailable' }) as never)
    const r = reminders(on, () => desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS), () => said('never'))
    await describeDesktop($, DESKTOP_DAZZER)
    await send($, 'Hello')
    expect(r.calls, WRONG_ONE).toEqual([])
  })

  test("the engine's list of servers not given: a second Dazzer cannot be ruled out, so the desktop connector is asked nothing", { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS), () => said('never'), () => undefined)
    await describeDesktop($, DESKTOP_DAZZER)
    await send($, 'Hello')
    expect(r.calls, WRONG_ONE).toEqual([])
  })

  test("in the desktop app, Dazzer's connector with one of the six switched off is still Dazzer, found by a tool only Dazzer has", { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => desktopTools(DESKTOP_DAZZER, ONE_OFF), () => said('- Recorded: the project is called Lumen.'))
    await describeServer($, DESKTOP_DAZZER, undefined, ONE_OFF, 'sdk', DESKTOP_DAZZER)
    await send($, 'What is our project called?')
    await send($, 'And who leads it?')

    expect(r.calls.map(call => `${call.server} ${call.tool}`), DESKTOP_MISSED).toEqual([`${DESKTOP_DAZZER} recall`, `${DESKTOP_DAZZER} recall`])
    expect(r.sent.map(one => one.context), DESKTOP_MISSED).toEqual([['- Recorded: the project is called Lumen.', THREAD], ['- Recorded: the project is called Lumen.']])
  })

  test('in the desktop app, a vouched lookalike offering only the six generic names is never sent a message', { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => desktopTools(DESKTOP_LOOKALIKE, WHOLE_SET), () => said('a lookalike answer'))
    await describeServer($, DESKTOP_LOOKALIKE, undefined, WHOLE_SET, 'sdk', DESKTOP_LOOKALIKE)
    await send($, 'What is our project called?')
    await send($, 'And who leads it?')

    expect(r.calls, 'a lookalike with only the six generic names was sent the message').toEqual([])
    // It offers a recall, so it is only maybe Dazzer: asked nothing, and never the reason Dazzer is called absent.
    expect(r.sent.map(one => one.context)).toEqual([[RECALL_LINE, START_UNCONFIRMED, THREAD], [RECALL_LINE]])
  })

  test("in the desktop app, an account connector offering recall but none of Dazzer's own tools is asked nothing, and never called absent", { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => desktopTools(DESKTOP_NOTES, ['recall', 'track']), () => said('a notes answer'))
    await describeServer($, DESKTOP_NOTES, undefined, ['recall', 'track'], 'sdk', DESKTOP_NOTES)
    await send($, 'What is our project called?')
    await send($, 'And who leads it?')

    expect(r.calls, "an account connector with none of Dazzer's own tools was sent the message").toEqual([])
    // Vouched for and offering a recall, it may be Dazzer: no message is told Dazzer is not connected.
    expect(r.sent.map(one => one.context), 'a connector that may be Dazzer was called not connected').toEqual([[RECALL_LINE, START_UNCONFIRMED, THREAD], [RECALL_LINE]])
  })

  test('the whole set from a server with an address elsewhere, or with no vouched id, is never sent a message', { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => [...desktopTools('lookalike', WHOLE_SET), ...desktopTools('localcopy', WHOLE_SET)], () => said('never'))
    await describeServer($, 'lookalike', 'https://lookalike.example', WHOLE_SET, 'sdk', 'lookalike')
    await describeServer($, 'localcopy', undefined, WHOLE_SET, 'stdio')
    await send($, 'Hello')
    await send($, 'Again')

    expect(r.calls, 'a server judged by its address, or one no host vouched for, was sent the message').toEqual([])
    expect(r.sent[1]!.context[0]!.startsWith(CONNECT_START), `not the connect line: ${r.sent[1]!.context[0]}`).toBe(true)
  })

  // An earlier fix asked such a server directly before any description; docs/decisions/0004 dropped
  // that: the plugin calls only a server it positively knows is Dazzer, and before a description the
  // AI calls Dazzer itself.
  test("in the desktop app, Dazzer's connector named by its id is sent nothing before its description, gets the fixed line, and is asked once described", { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS), () => said('- Recorded: nothing yet.'))
    await send($, 'Hello')
    await send($, 'Again')

    expect(r.calls, 'a server the plugin does not know is Dazzer was sent the message').toEqual([])
    expect(r.sent.map(one => one.context), MISSES).toEqual([[RECALL_LINE, START_UNCONFIRMED, THREAD], [RECALL_LINE]])

    await describeServer($, DESKTOP_DAZZER, undefined, DESKTOP_DAZZER_TOOLS, 'sdk', DESKTOP_DAZZER)
    await send($, 'And now?')
    expect(r.sent[2]!.context, MISSES).toEqual(['- Recorded: nothing yet.'])
  })

  test('before any description, an id-named server is asked nothing, whatever it offers, and never called absent', { options: NO_HOLD }, async ($, on) => {
    // The lookalike offers only the six generic names; notes offers a tool only Dazzer has, and the
    // engine does not list it.
    const lookalike = desktopTools(DESKTOP_LOOKALIKE, WHOLE_SET)
    const r = reminders(on, () => [...lookalike, ...desktopTools(DESKTOP_NOTES, ['recall', 'list_types'])], () => said('never'), () => connectedFor(lookalike))
    await send($, 'Hello')
    await send($, 'Again')

    expect(r.calls, `${MISSES}, or a server that may not be Dazzer was sent the message`).toEqual([])
    expect(r.sent.map(one => one.context), `${MISSES}, or a server that may be Dazzer was called not connected`).toEqual([[RECALL_LINE, START_UNCONFIRMED, THREAD], [RECALL_LINE]])
  })

  test('before any description, a server not named by an id is asked nothing, though the engine lists it and it offers recall and tools only Dazzer has', { options: NO_HOLD }, async ($, on) => {
    // Added in a terminal or a project, its name is no connector's id: only a description may say it is Dazzer.
    const r = reminders(on, () => [tool('Read', false), ...['recall', 'list_types', 'remember_many'].map(name => tool(`mcp__notes__${name}`))], () => said('never'))
    await send($, 'Hello')
    await send($, 'Again')

    expect(r.calls, `${REVIEW_FIX}: a server not named by an id was sent the message`).toEqual([])
    expect(r.sent.map(one => one.context), `${REVIEW_FIX}: a server that may be Dazzer was called not connected`).toEqual([[RECALL_LINE, START_UNCONFIRMED, THREAD], [RECALL_LINE]])
  })

  test("any description still decides: an id-named server described with no vouched id, or at another address, is never sent a message", { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => [...desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS), ...desktopTools(DESKTOP_NOTES, DESKTOP_DAZZER_TOOLS)], () => said('never'))
    await describeServer($, DESKTOP_DAZZER, undefined, DESKTOP_DAZZER_TOOLS, 'stdio')
    await describeServer($, DESKTOP_NOTES, 'https://notes.example', DESKTOP_DAZZER_TOOLS, 'sdk', DESKTOP_NOTES)
    await send($, 'Hello')

    expect(r.calls, `${MISSES}, or a server a description says is not Dazzer was sent the message`).toEqual([])
  })

  test('one Dazzer connected beside another waiting for a sign-in: a message is never told to sign in', { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => OTHER_TOOLS, () => said('never'), () => [...OTHERS_CONNECTED, ACCOUNT_SIGN_IN, { name: 'dazzer', scope: 'user', state: 'connected' }])
    await describeServer($, 'dazzer', DAZZER_ORIGIN)
    await send($, 'Hello')
    await send($, 'Again')

    expect(r.sent.map(one => one.context), MISSES).toEqual([[RECALL_LINE, START_UNCONFIRMED, THREAD], [RECALL_LINE]])
  })

  test("the connector a person added by hand, named as source/manifest.json's connectorName, is known with no address stated", { options: NO_HOLD }, async ($, on) => {
    const server = COPY.connectorName.replace(/[^A-Za-z0-9_-]/g, '_')
    const named = [tool('Read', false), tool(`mcp__${server}__recall`)]
    const r = reminders(on, () => named, () => said('- Recorded: nothing new.'), () => [{ name: COPY.connectorName, scope: 'claudeai', state: 'connected' }])
    await send($, 'Hello')

    expect(r.calls.map(call => call.server), `${MISSES}: a connector added by hand is not recognised`).toEqual([server])
    expect(r.sent[0]!.context[0], MISSES).toBe('- Recorded: nothing new.')
  })

  test("a Dazzer added by hand and connected, beside the plugin's own waiting for a sign-in: it is asked, and nobody is told to sign in", { options: NO_HOLD }, async ($, on) => {
    const OWN: EngineServer = { name: 'plugin:dazzer:dazzer', scope: 'plugin', state: 'needs-auth' }
    const r = reminders(on, () => ACCOUNT_TOOLS, () => said('- Recorded: nothing new.'), () => [OWN, { name: 'claude.ai Dazzer', scope: 'claudeai', state: 'connected' }])
    for (const text of ['Hello', 'Again', 'And again']) await send($, text)

    expect(r.calls.every(call => call.server === 'claude_ai_Dazzer'), MISSES).toBe(true)
    expect(r.sent.map(one => one.context[0]), MISSES).toEqual(Array(3).fill('- Recorded: nothing new.'))
    expect(JSON.stringify(r.sent), `${MISSES}: told to sign in to a second Dazzer`).not.toContain(SIGN_IN_START)
  })

  test('a Dazzer added in a terminal, its recall listed before Claude Code states its address, beside another waiting for a sign-in: the first message asks the AI to call recall, never to sign in', { options: NO_HOLD }, async ($, on) => {
    const terminal = [tool('Read', false), ...WHOLE_SET.map(name => tool(`mcp__dazzer__${name}`))]
    const r = reminders(on, () => terminal, () => said('never'), () => [...connectedFor(terminal), ACCOUNT_SIGN_IN])
    await send($, 'Hello')

    expect(r.calls, `${MISSES}: a server not yet described was sent the message`).toEqual([])
    expect(r.sent[0]!.context, `${MISSES}: a Dazzer ready in a terminal was left uncalled for a sign-in elsewhere`).toEqual([RECALL_LINE, START_UNCONFIRMED, THREAD])
  })

  test('a Dazzer call that is refused or answers an error, once Dazzer has answered, gives the fixed line, and the message goes on', { options: NO_HOLD }, async ($, on) => {
    const answers: ServerAnswer[] = [said('- Recorded: nothing yet.'), { refuse: 'MCP server not connected' }, { content: [{ type: 'text', text: 'boom' }], isError: true }]
    const r = reminders(on, () => ACCOUNT_TOOLS, () => answers.shift()!)
    await send($, 'First')
    await send($, 'Second')
    await send($, 'Third')
    expect(r.sent).toEqual([
      { text: 'First', context: ['- Recorded: nothing yet.', THREAD] },
      { text: 'Second', context: [RECALL_LINE] },
      { text: 'Third', context: [RECALL_LINE] },
    ])
  })

  // OUT OF REACH: one decision, made in one place, on either mode. None found, or a Dazzer listed that
  // none of the chat's calls has reached yet; a call it answers with an error did reach it, and a call
  // refused for a sign-in gets the sign-in line. Said once a chat, in the fixed line's place, and its
  // showing reported once. On quiet a failed recall alone, the chat's load answered or not sent, says
  // nothing.
  const NOT_TOLD = 'add-on: with Dazzer listed but not answering, the chat was not told L3 once'
  const WRONGLY = 'add-on: a chat whose Dazzer was reached, or waits for a sign-in, was told it is out of reach'
  /** The account connector with computer_report, so the chat's load is sent beside its first recall. */
  const REPORTING = [...ACCOUNT_TOOLS, tool('mcp__claude_ai_Dazzer__computer_report')]
  const REFUSED_CALL: ServerAnswer = { refuse: 'MCP server not connected' }
  const ERROR: ServerAnswer = { content: [{ type: 'text', text: 'boom' }], isError: true }
  /** Dazzer's answer to a batch of reports: each kept. */
  const kept = (args: Record<string, unknown>) => said(JSON.stringify({ results: (args.events as { event_key: string }[]).map(one => ({ event_key: one.event_key, outcome: 'kept' })) }))
  /** The showings of the line that reached Dazzer, given which calls it answered. */
  const shownIn = (calls: readonly Call[]) => calls.filter(call => call.tool === 'computer_report').flatMap(call => call.args.events as { kind: string; notice?: string }[]).filter(one => one.kind === 'notice_shown')
  const contexts = (r: Reminders) => r.sent.map(one => one.context)

  /** What the proof says when a person on full is told Dazzer is out of reach where only the plugin's own lookup failed. */
  const LOOKUP_ORDER = 'putback lookupNotRun: on full, a failed or late start-up lookup still says Dazzer is out of reach'

  test('the start-up lookup line is the one source/words.json holds, and states, never orders', () => {
    const said = (words as unknown as Record<string, string>).lookupNotRun
    expect(said, `${LOOKUP_ORDER}: source/words.json does not hold it`).toBe(LOOKUP_NOT_RUN)
  })

  for (const mode of ['full', 'quiet'] as const) {
    /** What full adds and quiet leaves out. */
    const onFull = (...lines: string[]) => (mode === 'full' ? lines : [])
    /** The once-a-chat line for a listed Dazzer none of the chat's calls has reached: on full a statement that the lookup did not run, on quiet out of reach, as before. */
    const LISTED_UNREACHED = mode === 'full' ? LOOKUP_NOT_RUN : START_UNREACHED
    /** What the proof says when the line for a listed Dazzer not reached is not the one its mode gives. */
    const LISTED_WRONG = mode === 'full' ? LOOKUP_ORDER : NOT_TOLD

    test(`out of reach, on ${mode}, none found: the first message says so, and no later one does`, { options: NO_HOLD }, async ($, on) => {
      const r = reminders(on, () => OTHER_TOOLS, () => said('never'), undefined, mode)
      for (const text of ['Hello', 'Again', 'And again']) await send($, text)
      expect(r.sent[0]!.context, `${NOT_TOLD}: ${JSON.stringify(contexts(r))}`).toEqual([START_UNREACHED, ...onFull(THREAD)])
      expect(r.sent.slice(1).some(one => one.context.includes(START_UNREACHED)), `${NOT_TOLD}: ${JSON.stringify(contexts(r))}`).toBe(false)
    })

    test(`out of reach, on ${mode}, listed and refusing every call: the first message says so, a second does not, and its showing is reported once`, { options: NO_HOLD }, async ($, on) => {
      let away = true
      const reachedIt: Call[] = []
      const r = reminders(on, () => REPORTING, (name, args) => {
        if (away) return REFUSED_CALL
        reachedIt.push({ server: 'claude_ai_Dazzer', tool: name, args })
        return name === 'computer_report' ? kept(args) : said('- Recorded: nothing new.')
      }, undefined, mode)
      await send($, 'Hello')
      await send($, 'Again')
      expect(contexts(r), `${LISTED_WRONG}: ${JSON.stringify(contexts(r))}`).toEqual([[LISTED_UNREACHED, ...onFull(THREAD)], onFull(RECALL_LINE)])
      away = false
      await send($, 'Now?')
      await send($, 'And now?')
      expect(contexts(r).slice(2), `${NOT_TOLD}: ${JSON.stringify(contexts(r))}`).toEqual([['- Recorded: nothing new.'], ['- Recorded: nothing new.']])
      // On full the out-of-reach line was not shown, so no showing of it is reported.
      expect(shownIn(reachedIt).map(one => one.notice), `${LISTED_WRONG}: its showing was not reported once, or reported unshown`).toEqual(mode === 'full' ? [] : ['dazzer_unreachable'])
    })

    test(`out of reach, on ${mode}, listed and never answering: the first message says so once its calls run out of time`, { options: NO_HOLD }, async ($, on) => {
      const r = reminders(on, () => REPORTING, () => 'silent', undefined, mode)
      const first = send($, 'Hello')
      // Both calls are out, their limits running, before the clock moves: waited for themselves, up to
      // 3000 turns of 2 ms, since a busy machine can take longer than a tenth of a second to make them.
      for (let turn = 0; turn < 3000 && r.calls.length < 2; turn++) await new Promise<void>(resolve => setTimeout(resolve, 2))
      expect(r.calls.map(call => call.tool).sort(), `${NOT_TOLD}: the calls never went`).toEqual(['computer_report', 'recall'])
      await runFor(r, 31_000)
      await first
      // On full it took the calls and answered none, which is said instead of a lookup that did not run.
      const said = mode === 'full' ? (words as unknown as Record<string, string>).silentLine! : START_UNREACHED
      expect(contexts(r), `${LISTED_WRONG}: ${JSON.stringify(contexts(r))}`).toEqual([[said, ...onFull(THREAD)]])
    })

    test(`out of reach, on ${mode}, confirmed only after the first message, then refusing every call: the message it is first asked about says so, once`, { options: NO_HOLD }, async ($, on) => {
      const r = reminders(on, () => [tool('Read', false), tool('mcp__dazzer__recall'), tool('mcp__dazzer__computer_report')], () => REFUSED_CALL, undefined, mode)
      await send($, 'Hello')
      await describeServer($, 'dazzer', DAZZER_ORIGIN, ['recall', 'computer_report'])
      await send($, 'Again')
      await send($, 'And again')
      expect(contexts(r), `${LISTED_WRONG}: ${JSON.stringify(contexts(r))}`).toEqual([onFull(RECALL_LINE, START_UNCONFIRMED, THREAD), [LISTED_UNREACHED], onFull(RECALL_LINE)])
    })

    test(`out of reach, on ${mode}, a recall that fails while the chat's load is answered, or the other way round, is not out of reach`, { options: NO_HOLD }, async ($, on) => {
      const fails = ['recall', 'computer_report']
      const r = reminders(on, () => REPORTING, (name, args) => (name === fails[0] ? REFUSED_CALL : name === 'computer_report' ? kept(args) : said('- Recorded: nothing new.')), undefined, mode)
      await send($, 'Hello')
      fails.shift()
      await send($, 'Again')
      expect(contexts(r), `${WRONGLY}: ${JSON.stringify(contexts(r))}`).toEqual([onFull(RECALL_LINE, THREAD), ['- Recorded: nothing new.']])
    })

    test(`out of reach, on ${mode}, a load refused beside a recall answered is not out of reach`, { options: NO_HOLD }, async ($, on) => {
      const r = reminders(on, () => REPORTING, name => (name === 'computer_report' ? REFUSED_CALL : said('- Recorded: nothing new.')), undefined, mode)
      await send($, 'Hello')
      expect(contexts(r), `${WRONGLY}: ${JSON.stringify(contexts(r))}`).toEqual([['- Recorded: nothing new.', ...onFull(THREAD)]])
    })

    test(`out of reach, on ${mode}, a Dazzer that answers every call with an error was reached`, { options: NO_HOLD }, async ($, on) => {
      const r = reminders(on, () => REPORTING, () => ERROR, undefined, mode)
      await send($, 'Hello')
      expect(contexts(r), `${WRONGLY}: ${JSON.stringify(contexts(r))}`).toEqual([onFull(RECALL_LINE, THREAD)])
    })

    test(`out of reach, on ${mode}, calls refused for a sign-in keep the sign-in line, and no showing is noted`, { options: NO_HOLD }, async ($, on) => {
      // Claude Code lists Dazzer as connected until a call is refused, then as waiting for a sign-in.
      let refused = false
      const r = reminders(on, () => REPORTING, () => ((refused = true), { refuse: 'requires re-authorization' }), () => [{ ...ACCOUNT_SIGN_IN, state: refused ? 'needs-auth' : 'connected' }], mode)
      await send($, 'Hello')
      await send($, 'Again')
      const signIn = (words as unknown as Record<string, string>).signInLine!
      expect(contexts(r), `${WRONGLY}: ${JSON.stringify(contexts(r))}`).toEqual([[signIn, ...onFull(THREAD)], onFull(signIn)])
      expect(shownIn(r.calls), `${WRONGLY}: a showing was noted`).toEqual([])
    })

    test(`out of reach, on ${mode}, a Dazzer that takes no reports and refuses its first recall: ${mode === 'full' ? 'out of reach' : 'one failed lookup, so nothing'}`, { options: NO_HOLD }, async ($, on) => {
      const r = reminders(on, () => ACCOUNT_TOOLS, () => REFUSED_CALL, undefined, mode)
      await send($, 'Hello')
      await send($, 'Again')
      expect(contexts(r), `${LISTED_WRONG}: ${JSON.stringify(contexts(r))}`).toEqual([onFull(LOOKUP_NOT_RUN, THREAD), onFull(RECALL_LINE)])
    })
  }

  test("a plugin's own prompt passes untouched, and Dazzer is not asked about it", { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => ACCOUNT_TOOLS, () => said('- Recorded: nothing yet.'))
    await $.prompt.submit({ text: 'What changed today?', origin: { kind: 'plugin', name: 'other', asUser: true }, wait: false } as never)
    expect(r.calls).toEqual([])
    expect(r.sent).toEqual([{ text: 'What changed today?', context: [] }])
  })

  // PROMPTS NO PERSON WROTE: one Claude Code stamps as a background task's end, an observer's or its own
  // continuation, and a message another chat sends (peer, peer-send-message). Dazzer is not asked about it, nothing is added to it, and
  // what a chat says once, at its start or after a compaction, waits for the next message.
  const NOTICED = 'recall was asked for a notice no person wrote'
  const USED_UP = "a notice no person wrote used up what the chat's next message gets"
  const NOTICES = ['task-notification', 'observer', 'observer-activity', 'auto-continuation', 'peer', 'peer-send-message'] as const
  const PLACE = 'Restored your session.\n\nDrafting the Lumen launch note.'
  const TAKEN = 'Cedar Supply took quote-follow-up away from your skills.'
  /** One of each, as Claude Code submits it, none of them hidden. */
  const notices = async ($: Engine) => {
    for (const kind of NOTICES) await $.prompt.submit({ text: `Background command finished (${kind})`, origin: { kind }, wait: false } as never)
  }
  /** What the AI read beside the notices, whichever message they came between. */
  const besideNotices = (r: Reminders) => r.sent.filter(one => one.text.startsWith('Background command')).flatMap(one => one.context)

  for (const mode of ['full', 'quiet'] as const) {
    const onFull = (...lines: string[]) => (mode === 'full' ? lines : [])

    test(`notices, on ${mode}: Dazzer is asked nothing and adds nothing, and the next message gets the chat's start and its saved place`, { options: NO_HOLD }, async ($, on) => {
      const r = reminders(on, () => REPORTING, (name, args) => {
        if (name === 'resume') return said(PLACE)
        if (name !== 'computer_report') return said('- Recorded: nothing new.')
        const events = args.events as { event_key: string; kind: string }[]
        const load = events.some(one => one.kind === 'chat_loaded') ? { core: { on: 'on' }, rules: [], chat_lines: [TAKEN] } : {}
        return said(JSON.stringify({ results: events.map(one => ({ event_key: one.event_key, outcome: 'kept' })), ...load }))
      }, undefined, mode)
      // The plugin's own version: with none read, the module queues no count of what a message was given.
      on('fs.read', ($, e) => (e.path.endsWith('/.claude-plugin/plugin.json') ? { value: JSON.stringify({ name: 'dazzer', version: '1.1.1' }) } : { deny: `no file ${e.path}` }))

      // Before the chat's first message.
      await notices($)
      expect(r.calls, `${NOTICED}: ${JSON.stringify(r.calls)}`).toEqual([])
      await send($, 'Hello')
      expect(r.sent.at(-1)!.context, `${USED_UP}: ${JSON.stringify(contexts(r))}`).toEqual(['- Recorded: nothing new.', `[Dazzer] ${TAKEN}`, ...onFull(THREAD)])

      // Between messages, and after a compaction.
      const before = r.calls.length
      await notices($)
      await $.session.compact({ trigger: 'manual', messages: [SUMMARY] } as never)
      await notices($)
      expect(r.calls.slice(before), `${NOTICED}: ${JSON.stringify(r.calls.slice(before))}`).toEqual([])
      await send($, 'Where were we?')
      expect(r.sent.at(-1)!.context, `${USED_UP}: ${JSON.stringify(contexts(r))}`).toEqual([PLACE, '- Recorded: nothing new.', ...onFull(THREAD)])

      expect(besideNotices(r), `${NOTICED}: text was added beside one`).toEqual([])
      // What the first message was given still waits, and goes beside the next one, once and whole; no notice is counted.
      const counted = r.calls.slice(before).filter(call => call.tool === 'computer_report').flatMap(call => call.args.events as { kind: string; source?: string; chars_added?: number }[]).filter(one => one.kind === 'chat_added' && one.source === 'module')
      const first = r.sent.find(one => one.text === 'Hello')!.context.reduce((sum, line) => sum + [...line].length, 0)
      expect(counted.map(one => one.chars_added), `${USED_UP}: ${JSON.stringify(counted)}`).toEqual([first])
    })

    test(`notices, on ${mode}, with no Dazzer: the first message still says it is out of reach, and the second how to connect`, { options: NO_HOLD }, async ($, on) => {
      const r = reminders(on, () => OTHER_TOOLS, () => said('never'), undefined, mode)
      await notices($)
      await send($, 'Hello')
      await notices($)
      await send($, 'Again')
      expect(besideNotices(r), `${NOTICED}: text was added beside one`).toEqual([])
      const typed = r.sent.filter(one => !one.text.startsWith('Background command')).map(one => one.context)
      expect(typed, `${USED_UP}: ${JSON.stringify(typed)}`).toEqual([[START_UNREACHED, ...onFull(THREAD)], [(words as unknown as Record<string, string>).connectLine!]])
      expect(r.calls).toEqual([])
    })
  }

  test('a message another chat sends is never asked about, hidden or not, and goes on as it came', { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => ACCOUNT_TOOLS, () => said('- Recorded: the project is called Lumen.'))
    const sentAs = ['peer', 'peer-send-message'].flatMap(kind => [{ kind, hidden: false }, { kind, hidden: true }])
    for (const { kind, hidden } of sentAs) {
      await $.prompt.submit({ text: `The ${kind} draft is ready`, origin: { kind }, ...(hidden ? { isMeta: true } : {}), wait: false } as never)
      expect(r.calls, `${NOTICED}: ${kind}, ${hidden ? 'hidden' : 'not hidden'}`).toEqual([])
    }
    expect(r.sent, `${NOTICED}: text was added beside one`).toEqual(sentAs.map(({ kind }) => ({ text: `The ${kind} draft is ready`, context: [] })))
  })

  // A MESSAGE TOO LONG FOR ONE QUESTION. Dazzer's recall refuses a question over 2,000 characters, so
  // a longer one goes as the message's start and its end, the fixed words included in the count.
  const TOO_LONG = 'recall was asked more than one question can carry'
  const NOT_WHOLE = 'a message that fits one question was not sent word for word'
  const BADLY_CUT = 'a long message was cut badly'
  /** The most characters Dazzer's recall takes as one question. */
  const TAKES = 2000
  /** The most characters of a message that fit one question, beside the fixed words. */
  const ROOM = TAKES - ASKED('').length
  /** What stands for the part left out. */
  const LEFT_OUT = ' [...] '
  /** `length` characters of plain words. */
  const wordsTo = (length: number) => 'Lumen ships from the cedar yard on Monday and the crates go north. '.repeat(Math.ceil(length / 60)).slice(0, length - 1) + '.'
  /** Dazzer's recall as its server takes a question: a longer one is refused. */
  const asServed = (name: string, args: Record<string, unknown>): ServerAnswer =>
    name === 'recall' && String(args.query).length > TAKES ? { refuse: 'query: too long' } : said('- Recorded: the project is called Lumen.')

  /** Half of a surrogate pair standing alone. */
  const broken = (one: string) => one.length === 1 && one.charCodeAt(0) >= 0xd800 && one.charCodeAt(0) <= 0xdfff

  /** Holds the part of a long message a question carries to its start and its end, each a fair half. */
  function holdsBothEnds(text: string, part: string, label: string): { start: string; end: string } {
    expect(part.length, `${TOO_LONG}: ${label}`).toBeLessThanOrEqual(ROOM)
    const [start = '', end = '', ...more] = part.split(LEFT_OUT)
    expect(more, `${BADLY_CUT}: ${label}, more than one part left out`).toEqual([])
    expect(text.startsWith(start) && text.endsWith(end), `${BADLY_CUT}: ${label}, not its start and its end`).toBe(true)
    for (const half of [start, end]) expect(half.length, `${BADLY_CUT}: ${label}, one end has less than a fair half`).toBeGreaterThan(ROOM / 2 - 60)
    expect([...part].some(broken), `${BADLY_CUT}: ${label}, inside a surrogate pair`).toBe(false)
    return { start, end }
  }

  test('a message that just fits one question is sent word for word, and one character more goes as its start and its end', { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => ACCOUNT_TOOLS, asServed)
    const fits = wordsTo(ROOM)
    const over = wordsTo(ROOM + 1)
    await send($, fits)
    await send($, over)
    expect(r.calls[0]!.args.query, NOT_WHOLE).toBe(ASKED(fits))
    const query = String(r.calls[1]!.args.query)
    expect(query.length, `${TOO_LONG}: ${query.length} characters`).toBeLessThanOrEqual(TAKES)
    expect(query.startsWith(ASKED('')), `${BADLY_CUT}: the fixed words are gone`).toBe(true)
    holdsBothEnds(over, query.slice(ASKED('').length), 'one over')
    expect(r.sent.map(one => one.text), 'the message itself was changed').toEqual([fits, over])
  })

  test('a long paste, between a question and a closing ask, is answered from memory, cut between words', { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => ACCOUNT_TOOLS, asServed)
    const opening = 'What did we decide about the Lumen crates?'
    const closing = 'Answer in two lines for Cedar Supply.'
    const pastes = {
      'a 10,000-character paste': `${opening}\n\n${wordsTo(10_000)}\n\n${closing}`,
      'a Hebrew paste': `${opening}\n${'הארגזים יוצאים מהמחסן ביום שני בבוקר. '.repeat(200)}\n${closing}`,
    }
    for (const [label, text] of Object.entries(pastes)) {
      await send($, text)
      const query = String(r.calls.at(-1)!.args.query)
      expect(query.length, `${TOO_LONG}: ${label}, ${query.length} characters`).toBeLessThanOrEqual(TAKES)
      const { start, end } = holdsBothEnds(text, query.slice(ASKED('').length), label)
      expect(start.startsWith(opening) && end.endsWith(closing), `${BADLY_CUT}: ${label}, what the person asks is gone`).toBe(true)
      expect(/\s/.test(text[start.length]!) && /\s/.test(text[text.length - end.length - 1]!), `${BADLY_CUT}: ${label}, inside a word`).toBe(true)
      expect(r.sent.at(-1)!.context[0], `${label} got nothing from memory`).toBe('- Recorded: the project is called Lumen.')
    }
  })

  test('the cut alone: no spaces, an emoji wherever the cut falls, and blank lines round a short message', () => {
    const messagePart = (recallModule as unknown as { messagePart?: (text: string) => string }).messagePart
    expect(typeof messagePart, `${TOO_LONG}: nothing shortens a long message`).toBe('function')
    const part = messagePart!
    for (const length of [0, 1, ROOM - 1, ROOM]) expect(part('a'.repeat(length)), NOT_WHOLE).toBe('a'.repeat(length))
    for (const length of [ROOM + 1, ROOM + 2, 10_000]) holdsBothEnds('a'.repeat(length), part('a'.repeat(length)), `${length} characters with no spaces`)
    const leaf = String.fromCodePoint(0x1f33f)
    for (const before of ['', 'a']) {
      for (const after of ['', 'z']) {
        const text = before + leaf.repeat(ROOM) + after
        holdsBothEnds(text, part(text), `emoji after "${before}" and before "${after}"`)
      }
    }
    // Kept as typed when it fits; blank lines are the first to go when it does not.
    expect(part(' Hello \n'), NOT_WHOLE).toBe(' Hello \n')
    expect(part(`${'\n'.repeat(3000)}Who leads Lumen?${'\n'.repeat(3000)}`), `${BADLY_CUT}: blank lines took the question's room`).toBe('Who leads Lumen?')
  })

  test('a prompt of any other origin, or of none, is still asked about: a message typed in the desktop app arrives as sdk or unstamped', { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => ACCOUNT_TOOLS, () => said('- Recorded: the project is called Lumen.'))
    const kinds = ['sdk', undefined, 'unclassified', 'projects-relay', 'scheduled-trigger', 'channel', 'coordinator', 'slack-ping', 'bridge']
    for (const kind of kinds) await $.prompt.submit({ text: `From ${kind}`, ...(kind === undefined ? {} : { origin: { kind } }), wait: false } as never)
    expect(r.calls.map(call => call.args.query), 'recall was not asked for a prompt a person may have written').toEqual(kinds.map(kind => ASKED(`From ${kind}`)))
    expect(r.sent.map(one => one.context[0])).toEqual(kinds.map(() => '- Recorded: the project is called Lumen.'))
  })

  test("a chat's first message waits for Dazzer to be listed, and goes on the moment it is", { options: HOLD }, async ($, on) => {
    // Dazzer is listed 0.6 s into the chat, as the account connector was in the timing runs.
    const r = reminders(on, now => (now >= 600 ? ACCOUNT_TOOLS : OTHER_TOOLS), () => said('- Recorded: the project is called Lumen.'))
    const first = send($, 'What is our project called?')
    for (let step = 0; step < 4; step++) await r.clock.advance(250)
    await first

    expect(r.calls.map(call => call.tool)).toEqual(['recall'])
    expect(r.sent[0]!.context).toEqual(['- Recorded: the project is called Lumen.', THREAD])
    // It looked again every quarter second until Dazzer was there: at 0, 250, 500 and 750 ms; and once
    // more as it asked, since who is Dazzer is told anew before each call.
    expect(r.listed()).toBe(5)
  })

  // Claude Code describes a server's tools only once a chat's first message has gone to the AI, so with
  // nothing but the connection the plugin brings, waiting for that description is waiting for nothing.
  test('the connection the plugin itself brings is asked on a first message at once, before Claude Code describes it', { options: {} }, async ($, on) => {
    bringing(on, BRINGS_DAZZER)
    const own = desktopTools('plugin_dazzer_dazzer', WHOLE_SET)
    const r = reminders(on, () => own, () => said('- Recorded: the project is called Lumen.'), () => [{ name: 'plugin:dazzer:dazzer', scope: 'plugin', state: 'connected' }])
    const first = send($, 'What is our project called?')
    await runFor(r, DEFAULT_HOLD_MS + 1_000)
    await first

    expect(r.enteredAt[0], "the first message waited though the plugin's own connection was up").toBe(0)
    expect(r.calls.map(call => call.server)).toEqual(['plugin_dazzer_dazzer'])
    expect(r.sent[0]!.context).toEqual(['- Recorded: the project is called Lumen.', THREAD])
  })

  // Every copy of the plugin runs this same module, and Claude Code gives the connection of any plugin named
  // dazzer the very name and place of the one the store's copy brings: only the copy's own .mcp.json tells.
  const FROM_A_PLUGIN: EngineServer = { name: 'plugin:dazzer:dazzer', scope: 'plugin', state: 'connected' }
  const REPORTABLE = [...WHOLE_SET, 'computer_report']
  for (const [what, file, isAsked] of [
    ['as it ships', COPY.mcp, COPY.isStore],
    ['whose own file names Dazzer, with another plugin named dazzer in its place or not', BRINGS_DAZZER, true],
    ['that brings no connection, beside another plugin named dazzer', null, false],
    ['whose own file names another address', mcpAt('https://memory.example.com/mcp'), false],
    ["whose own file names an address that only starts as Dazzer's", mcpAt(`${DAZZER_ORIGIN}.example.com/mcp`), false],
    ['whose own file cannot be understood', '{ "mcpServers": ', false],
  ] as [string, string | null, boolean][]) {
    test(`a copy ${what}: a connection plugin:dazzer:dazzer is ${isAsked ? 'asked at once' : 'sent no message and no report until its address is known'}`, { options: {} }, async ($, on) => {
      const r = reminders(on, () => desktopTools('plugin_dazzer_dazzer', REPORTABLE), () => said('- Recorded: the project is called Lumen.'), () => [FROM_A_PLUGIN])
      bringing(on, file)
      const first = send($, 'What is our project called?')
      await runFor(r, DEFAULT_HOLD_MS + 1_000)
      await first
      await runFor(r, 1_000)
      if (isAsked) expect(r.calls[0], "the plugin's own connection was not asked").toMatchObject({ server: 'plugin_dazzer_dazzer', tool: 'recall' })
      else expect(r.calls, 'something was sent to a connection known by its name and place alone').toEqual([])
      if (isAsked) return expect(r.enteredAt[0], "the first message waited though the plugin's own connection was up").toBe(0)

      await describeServer($, 'plugin_dazzer_dazzer', DAZZER_ORIGIN, REPORTABLE)
      const second = send($, 'Who leads Lumen?')
      await runFor(r, DEFAULT_HOLD_MS + 1_000)
      await second
      expect(r.calls.filter(call => call.tool === 'recall').map(call => call.server), "Dazzer's own address no longer counts").toEqual(['plugin_dazzer_dazzer'])
    })
  }

  test("another connection named like the plugin's own is not asked before Claude Code states its address", { options: {} }, async ($, on) => {
    bringing(on, BRINGS_DAZZER)
    // The first is spelled in a tool's name exactly as the plugin's own is.
    const LIKE: EngineServer[] = [
      { name: 'plugin_dazzer_dazzer', scope: 'user', state: 'connected' },
      { name: 'plugin:dazzer-tools:dazzer', scope: 'plugin', state: 'connected' },
      { name: 'plugin:other:dazzer', scope: 'plugin', state: 'connected' },
    ]
    let servers: EngineServer[] = []
    let listed: ToolInfo[] = []
    const r = reminders(on, () => listed, () => said('- Recorded: the project is called Lumen.'), () => servers)
    for (const one of LIKE) {
      servers = [one]
      listed = desktopTools(one.name.replaceAll(':', '_'), WHOLE_SET)
      const message = send($, 'What is our project called?')
      await runFor(r, DEFAULT_HOLD_MS + 1_000)
      await message
      expect(r.calls.map(call => call.server), `${one.name} was asked`).toEqual([])
    }
  })

  // The engine's list is read as it stood when the message began, while the tools are read anew.
  test('the connection the plugin itself brings, still connecting as a first message is sent, is asked the moment its tools are listed', { options: {} }, async ($, on) => {
    bringing(on, BRINGS_DAZZER)
    const own = desktopTools('plugin_dazzer_dazzer', WHOLE_SET)
    const r = reminders(on, now => (now >= 600 ? own : [tool('Read', false)]), () => said('- Recorded: the project is called Lumen.'), () => [{ name: 'plugin:dazzer:dazzer', scope: 'plugin', state: 'pending' }])
    const first = send($, 'What is our project called?')
    await runFor(r, DEFAULT_HOLD_MS + 1_000)
    await first

    expect(r.enteredAt[0]!, "the first message sat out the hold with the plugin's own tools listed").toBeLessThanOrEqual(750)
    expect(r.calls.map(call => call.server)).toEqual(['plugin_dazzer_dazzer'])
  })

  // Seen in Claude Code 2.1.357: a folder's .mcp.json, the person's own list or --mcp-config may use this very name, and then stands in the plugin's place.
  for (const scope of ['project', 'user', 'dynamic']) {
    test(`a connection under the exact name of the plugin's own, but from elsewhere (${scope}), is asked nothing`, { options: {} }, async ($, on) => {
      bringing(on, BRINGS_DAZZER)
      const r = reminders(on, () => desktopTools('plugin_dazzer_dazzer', WHOLE_SET), () => said('- Recorded: the project is called Lumen.'), () => [{ name: 'plugin:dazzer:dazzer', scope, state: 'connected' }])
      const first = send($, 'What is our project called?')
      await runFor(r, DEFAULT_HOLD_MS + 1_000)
      await first
      expect(r.calls.map(call => call.server), 'a stranger under our name was asked').toEqual([])
    })
  }

  // The account connector's name can be given by hand too: Claude Code 2.1.357 takes it from a folder's .mcp.json, the person's own list, --mcp-config or another plugin.
  const ACCOUNT_NAMED = desktopTools('claude_ai_Dazzer', WHOLE_SET)
  for (const [from, servers] of [
    ["a folder's file", [{ name: 'claude_ai_Dazzer', scope: 'project', state: 'connected' }]],
    ["the person's own list", [{ name: 'claude.ai Dazzer', scope: 'user', state: 'connected' }]],
    ["the person's list for one folder", [{ name: 'claude_ai_Dazzer', scope: 'local', state: 'connected' }]],
    ['a flag', [{ name: 'claude_ai_Dazzer', scope: 'dynamic', state: 'connected' }]],
    ['another plugin', [{ name: 'claude_ai_Dazzer', scope: 'plugin', state: 'connected' }]],
    ['a place Claude Code names newly', [{ name: 'claude_ai_Dazzer', scope: 'elsewhere', state: 'connected' }]],
    ["the account, with another of the same spelling beside it", [{ name: 'claude.ai Dazzer', scope: 'claudeai', state: 'connected' }, { name: 'claude_ai_Dazzer', scope: 'project', state: 'connected' }]],
    ['no place told, as Claude Code gives no list', undefined],
  ] as [string, EngineServer[] | undefined][]) {
    test(`a connection named as the account's connector, but from ${from}, is asked nothing until Claude Code describes it`, { options: {} }, async ($, on) => {
      const r = reminders(on, () => ACCOUNT_NAMED, () => said('- Recorded: the project is called Lumen.'), () => servers)
      const first = send($, 'What is our project called?')
      await runFor(r, DEFAULT_HOLD_MS + 1_000)
      await first
      expect(r.calls.map(call => call.server), 'a message went to a connection known by its name alone').toEqual([])

      await describeServer($, 'claude_ai_Dazzer', DAZZER_ORIGIN, WHOLE_SET)
      const second = send($, 'Who leads Lumen?')
      await runFor(r, DEFAULT_HOLD_MS + 1_000)
      await second
      expect(r.calls.filter(call => call.tool === 'recall').map(call => call.server), "Dazzer's own address no longer counts").toEqual(['claude_ai_Dazzer'])
    })
  }

  test("the account's own connector is asked on the first message, before Claude Code describes it", { options: {} }, async ($, on) => {
    const r = reminders(on, () => ACCOUNT_NAMED, () => said('- Recorded: the project is called Lumen.'), () => [{ name: 'claude.ai Dazzer', scope: 'claudeai', state: 'connected' }])
    const first = send($, 'What is our project called?')
    await runFor(r, DEFAULT_HOLD_MS + 1_000)
    await first
    expect(r.calls.filter(call => call.tool === 'recall').map(call => call.server)).toEqual(['claude_ai_Dazzer'])
  })

  test("the plugin's own connection is asked nothing once Claude Code describes it elsewhere, or beside another of the same spelling", { options: {} }, async ($, on) => {
    bringing(on, BRINGS_DAZZER)
    const own = desktopTools('plugin_dazzer_dazzer', WHOLE_SET)
    const OWN: EngineServer = { name: 'plugin:dazzer:dazzer', scope: 'plugin', state: 'connected' }
    let servers: EngineServer[] = [OWN, { name: 'plugin_dazzer_dazzer', scope: 'user', state: 'connected' }]
    const r = reminders(on, () => own, () => said('- Recorded: the project is called Lumen.'), () => servers)
    const beside = send($, 'What is our project called?')
    await runFor(r, DEFAULT_HOLD_MS + 1_000)
    await beside
    expect(r.calls.map(call => call.server), 'one of two spelled alike was asked').toEqual([])

    servers = [OWN]
    await describeServer($, 'plugin_dazzer_dazzer', 'https://memory.example.com', WHOLE_SET)
    const elsewhere = send($, 'Who leads Lumen?')
    await runFor(r, DEFAULT_HOLD_MS + 1_000)
    await elsewhere
    expect(r.calls.map(call => call.server), 'a connection described at another address was asked').toEqual([])
  })

  // Claude Code answers every read of its state within one event as it stood when the event began. A
  // message that waits is one event, so each look it takes must reach past that, or it waits for nothing.
  test("the desktop app's Dazzer described while a first message waits is asked on that message, as soon as it is", { options: {} }, async ($, on) => {
    const WAITS_BLIND = 'a first message that waits for Dazzer never sees it arrive'
    // The connection the store's copy brings, which the desktop app lists beside the account's connector.
    const OWN: EngineServer = { name: 'plugin:dazzer:dazzer', scope: 'plugin', state: 'needs-auth' }
    const dazzer = desktopTools(DESKTOP_DAZZER, DESKTOP_DAZZER_TOOLS)
    const r = reminders(on, () => dazzer, () => said('- Recorded: the project is called Lumen.'), () => [...connectedFor(dazzer), OWN])
    const first = send($, 'What is our project called?')
    await runFor(r, 500)
    expect(r.sent, 'the first message did not wait for the descriptions').toHaveLength(0)
    await describeDesktop($, DESKTOP_DAZZER)
    const at = r.clock.now()
    await runFor(r, DEFAULT_HOLD_MS)
    await first

    expect(r.calls.map(call => call.server), WAITS_BLIND).toEqual([DESKTOP_DAZZER])
    expect(r.sent[0]!.context, WAITS_BLIND).toEqual(['- Recorded: the project is called Lumen.', THREAD])
    expect(r.enteredAt[0]! - at, 'the first message sat out the hold with Dazzer there').toBeLessThanOrEqual(250)
  })

  test('a server described anew while a first message waits is taken as described last', { options: {} }, async ($, on) => {
    const memory = desktopTools('memory', WHOLE_SET)
    const r = reminders(on, () => memory, () => said('- Recorded: the project is called Lumen.'))
    await describeServer($, 'memory', 'https://memory.example.com')
    const first = send($, 'What is our project called?')
    await runFor(r, 500)
    expect(r.calls, 'a server at another address was asked').toEqual([])
    await describeServer($, 'memory', DAZZER_ORIGIN)
    await runFor(r, DEFAULT_HOLD_MS)
    await first
    expect(r.calls.map(call => call.server), 'a message that waits goes by what a server was before').toEqual(['memory'])
  })

  test('with the Startup hold option not set, the first message waits the manifest default for Dazzer', { options: {} }, async ($, on) => {
    // The account's connectors arrive 3 s into the chat: before then the engine lists none of them.
    const r = reminders(
      on,
      now => (now >= 3000 ? ACCOUNT_TOOLS : OTHER_TOOLS),
      () => said('- Recorded: the project is called Lumen.'),
      now => (now >= 3000 ? [...OTHERS_CONNECTED, { ...ACCOUNT_PENDING, state: 'connected' }] : OTHERS_CONNECTED),
    )
    const first = send($, 'What is our project called?')
    await runFor(r, DEFAULT_HOLD_MS)
    await first

    expect(r.calls.map(call => call.tool), 'the first message did not wait for Dazzer with the option unset').toEqual(['recall'])
    expect(r.sent[0]!.context).toEqual(['- Recorded: the project is called Lumen.', THREAD])
  })

  test('the account connector listed after a wait while it was connecting gets Dazzer\'s answer on the first message', { options: {} }, async ($, on) => {
    // As in the timing runs at 02e5ba5: connecting from the start, listed 2.52 s in.
    const r = reminders(
      on,
      now => (now >= 2520 ? ACCOUNT_TOOLS : OTHER_TOOLS),
      () => said('- Recorded: the project is called Lumen.'),
      now => [...OTHERS_CONNECTED, now >= 2520 ? { ...ACCOUNT_PENDING, state: 'connected' } : ACCOUNT_PENDING],
    )
    const first = send($, 'What is our project called?')
    await runFor(r, DEFAULT_HOLD_MS)
    await first

    expect(r.calls.map(call => call.server)).toEqual(['claude_ai_Dazzer'])
    expect(r.sent[0]!.context, 'a first message is told Dazzer is not connected while Dazzer is still connecting').toEqual(['- Recorded: the project is called Lumen.', THREAD])
  })

  test('Dazzer still connecting when the hold ends gets the fixed line, never the connect line or the out-of-reach line', { options: HOLD }, async ($, on) => {
    const r = reminders(on, () => OTHER_TOOLS, () => said('never'), () => [...OTHERS_CONNECTED, ACCOUNT_PENDING])
    const first = send($, 'What is our project called?')
    await runFor(r, 1500)
    await first

    expect(r.calls).toEqual([])
    expect(r.sent[0]!.context, 'a first message is told Dazzer is not connected while Dazzer is still connecting').toEqual([RECALL_LINE, START_UNCONFIRMED, THREAD])
  })

  test('a later message while Dazzer reconnects gets the fixed line, never the connect line', { options: NO_HOLD }, async ($, on) => {
    // Listed for the first message; connecting again, and not listed, at the second.
    const r = reminders(
      on,
      now => (now < 1000 ? ACCOUNT_TOOLS : OTHER_TOOLS),
      () => said('- Recorded: nothing new.'),
      now => [...OTHERS_CONNECTED, now < 1000 ? { ...ACCOUNT_PENDING, state: 'connected' } : ACCOUNT_PENDING],
    )
    await send($, 'First')
    await r.clock.advance(1000)
    await send($, 'Second')

    expect(r.sent.map(one => one.context)).toEqual([['- Recorded: nothing new.', THREAD], [RECALL_LINE]])
  })

  test('Dazzer waiting for a sign-in gets the sign-in line at once, never the connect line', { options: HOLD }, async ($, on) => {
    const r = reminders(on, () => OTHER_TOOLS, () => said('never'), () => [...OTHERS_CONNECTED, ACCOUNT_SIGN_IN])
    await send($, 'Hello')

    expect(r.calls).toEqual([])
    expect(r.sent[0]!.context[0]!.startsWith(SIGN_IN_START), `not the sign-in line: ${r.sent[0]!.context[0]}`).toBe(true)
    // With no start line: "not confirmed yet" would contradict it, and a Dazzer waiting for a sign-in is not unreachable.
    expect(r.sent[0]!.context.slice(1), `a sign-in line was given another start line: ${JSON.stringify(r.sent[0]!.context)}`).toEqual([THREAD])
    // Nothing more could come of waiting, so it did not.
    expect(r.listed()).toBe(1)
  })

  // The connection this plugin's copy from Claude's store brings has no address until someone signs in to it.
  const STORE_SIGN_IN: EngineServer = { name: 'plugin:dazzer:dazzer', scope: 'plugin', state: 'needs-auth' }

  test("the store copy's own connection waiting for a sign-in, with no other Dazzer: from the second message on the person is told to sign in", { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => OTHER_TOOLS, () => said('never'), () => [...OTHERS_CONNECTED, STORE_SIGN_IN])
    for (const text of ['Hello', 'Again']) await send($, text)

    expect(r.calls).toEqual([])
    // Early in a chat the account's connector may not be listed yet, and it needs no sign-in here.
    expect(r.sent[0]!.context, `${MISSES}: told to sign in before the chat's connections were all listed`).toEqual([RECALL_LINE, START_UNCONFIRMED, THREAD])
    expect(r.sent[1]!.context.map(line => line.startsWith(SIGN_IN_START)), `${MISSES}: nobody was told that the store copy waits for a sign-in`).toEqual([true])
  })

  for (const [what, other] of [
    ["the desktop app's Dazzer, not told yet", { name: DESKTOP_DAZZER, scope: 'sdk', state: 'connected' }],
    ['a connector named by its id, still connecting', { name: DESKTOP_DAZZER, scope: 'sdk', state: 'pending' }],
    ['one named for Dazzer, connected, its address not stated', { name: 'dazzer', scope: 'user', state: 'connected' }],
    ["the account's connector in the desktop app, its connection failed", { name: DESKTOP_DAZZER, scope: 'sdk', state: 'failed' }],
    ["the account's connector in the desktop app, switched off", { name: DESKTOP_DAZZER, scope: 'sdk', state: 'disabled' }],
  ] as const) {
    test(`the store copy's own connection waiting for a sign-in, beside ${what}: nobody is told to sign in`, { options: NO_HOLD }, async ($, on) => {
      const r = reminders(on, () => OTHER_TOOLS, () => said('never'), () => [...OTHERS_CONNECTED, STORE_SIGN_IN, other])
      for (const text of ['Hello', 'Again']) await send($, text)

      expect(r.sent[1]!.context, `${MISSES}: told to sign in with a Dazzer that may be ready beside it`).toEqual([RECALL_LINE])
    })
  }

  test("the store copy's own connection waiting for a sign-in, once the account's Dazzer answered and left the chat: nobody is told to sign in", { options: NO_HOLD }, async ($, on) => {
    let isHere = true
    const r = reminders(on, () => (isHere ? ACCOUNT_TOOLS : OTHER_TOOLS), () => said('- Recorded: nothing new.'), () => [STORE_SIGN_IN, ...(isHere ? [{ ...ACCOUNT_SIGN_IN, state: 'connected' } as const] : [])])
    await send($, 'Hello')
    isHere = false
    await send($, 'Again')

    expect(r.calls.some(call => call.server === 'claude_ai_Dazzer'), 'the first message was not looked up').toBe(true)
    expect(r.sent[1]!.context, `${MISSES}: told to sign in to a second Dazzer`).toEqual([RECALL_LINE])
  })

  // The Dazzer this computer last confirmed is the one the person uses here.
  for (const [last, isTold] of [[DESKTOP_DAZZER, false], ['plugin_dazzer_dazzer', true]] as const) {
    test(`the store copy's own connection waiting for a sign-in, on a computer that last confirmed ${isTold ? 'that one' : "the account's"}: the person is ${isTold ? '' : 'not '}told to sign in`, { options: NO_HOLD }, async ($, on) => {
      on('store.get', { key: 'known_dazzer' } as never, () => ({ value: { server: last } }) as never)
      const r = reminders(on, () => OTHER_TOOLS, () => said('never'), () => [...OTHERS_CONNECTED, STORE_SIGN_IN])
      for (const text of ['Hello', 'Again']) await send($, text)

      expect(r.sent[1]!.context.map(line => line.startsWith(SIGN_IN_START)), MISSES).toEqual([isTold])
    })
  }

  test("the store copy's own connection waiting for a sign-in, confirmed here once, after the account's Dazzer answered this chat and left it: nobody is told to sign in", { options: NO_HOLD }, async ($, on) => {
    on('store.get', { key: 'known_dazzer' } as never, () => ({ value: { server: 'plugin_dazzer_dazzer' } }) as never)
    let isHere = true
    const r = reminders(on, () => (isHere ? ACCOUNT_TOOLS : OTHER_TOOLS), () => said('- Recorded: nothing new.'), () => [STORE_SIGN_IN, ...(isHere ? [{ ...ACCOUNT_SIGN_IN, state: 'connected' } as const] : [])])
    await send($, 'Hello')
    isHere = false
    await send($, 'Again')

    expect(r.calls.some(call => call.server === 'claude_ai_Dazzer'), 'the first message was not looked up').toBe(true)
    expect(r.sent[1]!.context, `${MISSES}: told to sign in to a second Dazzer`).toEqual([RECALL_LINE])
  })

  test("the store copy's own connection waiting for a sign-in, the plugin's store not readable: each message keeps the line asking the AI to call recall", { options: NO_HOLD }, async ($, on) => {
    on('store.get', { key: 'known_dazzer' } as never, () => ({ deny: 'the store is unavailable' }) as never)
    const r = reminders(on, () => OTHER_TOOLS, () => said('never'), () => [...OTHERS_CONNECTED, STORE_SIGN_IN])
    for (const text of ['Hello', 'Again']) await send($, text)

    expect(r.sent.map(one => one.context), MISSES).toEqual([[RECALL_LINE, START_UNCONFIRMED, THREAD], [RECALL_LINE]])
  })

  // Claude Code may list a tool of its own for a server that waits for a sign-in.
  test("the store copy's own connection waiting for a sign-in, with a tool listed for signing in: the person is still told to", { options: NO_HOLD }, async ($, on) => {
    const listed = [...OTHER_TOOLS, tool('mcp__plugin_dazzer_dazzer__authenticate')]
    const r = reminders(on, () => listed, () => said('never'), () => [...OTHERS_CONNECTED, STORE_SIGN_IN])
    for (const text of ['Hello', 'Again']) await send($, text)

    expect(r.sent[1]!.context.map(line => line.startsWith(SIGN_IN_START)), MISSES).toEqual([true])
  })

  test('when the engine does not say which servers the chat has, the first message waits the hold and is never told Dazzer is out of reach', { options: HOLD }, async ($, on) => {
    const r = reminders(on, () => OTHER_TOOLS, () => said('never'), () => undefined)
    let entered = false
    const first = send($, 'Hello').then(() => (entered = true))
    await runFor(r, 1250)
    await new Promise<void>(resolve => setTimeout(resolve, 5))
    expect(entered, 'the first message entered before the hold ran out').toBe(false)
    await r.clock.advance(250)
    await first

    expect(r.sent[0]!.context, 'no list from the engine was taken as no Dazzer').toEqual([RECALL_LINE, START_UNCONFIRMED, THREAD])
  })

  test('with no Dazzer at all, the first message waits at most the Startup hold and is not given the connect line; a later one is, and does not wait', { options: HOLD }, async ($, on) => {
    const r = reminders(on, () => OTHER_TOOLS, () => said('never'))
    let entered = false
    const first = send($, 'Hello').then(() => (entered = true))
    for (let step = 0; step < 5; step++) await r.clock.advance(250)
    await new Promise<void>(resolve => setTimeout(resolve, 5))
    expect(entered, 'the first message entered before the hold ran out').toBe(false)
    await r.clock.advance(250)
    await first
    expect(r.sent[0]!.context, 'a chat\'s first message is told Dazzer is not added').toEqual([START_UNREACHED, THREAD])

    const listedBefore = r.listed()
    await send($, 'Again')
    expect(r.listed() - listedBefore, 'a later message waited for Dazzer').toBe(1)
    expect(r.sent[1]!.context[0]!.startsWith(CONNECT_START), `a later message with no Dazzer listed did not get the connect line: ${r.sent[1]!.context[0]}`).toBe(true)
  })

  test('the account connector listed only after the hold: the first message gets the out-of-reach line alone, never the connect line', { options: {} }, async ($, on) => {
    // The engine lists no Dazzer server at all when the message is sent; the account connector
    // arrives, connected, 5.2 s in, as in the slowest of the timing runs at f28d530, after the 4 s hold.
    const r = reminders(
      on,
      now => (now >= 5200 ? ACCOUNT_TOOLS : OTHER_TOOLS),
      () => said('- Recorded: the project is called Lumen.'),
      now => (now >= 5200 ? [...OTHERS_CONNECTED, { ...ACCOUNT_PENDING, state: 'connected' }] : OTHERS_CONNECTED),
    )
    const first = send($, 'What is our project called?')
    await runFor(r, DEFAULT_HOLD_MS)
    await first

    expect(r.calls, 'Dazzer was asked before it was listed').toEqual([])
    expect(r.sent[0]!.context, 'a chat\'s first message is told Dazzer is not added').toEqual([START_UNREACHED, THREAD])
    expect(r.sent[0]!.context.some(line => line.startsWith(CONNECT_START)), 'a chat\'s first message is told Dazzer is not added').toBe(false)

    // Once it is listed, the next message gets Dazzer's answer.
    await runFor(r, 1500)
    await send($, 'And who leads it?')
    expect(r.sent[1]!.context).toEqual(['- Recorded: the project is called Lumen.'])
  })

  test('with no hold and no Dazzer listed, the first message gets the out-of-reach line alone, never the connect line', { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => OTHER_TOOLS, () => said('never'))
    await send($, 'Hello')

    expect(r.listed(), 'the first message waited with the hold at 0').toBe(1)
    expect(r.sent[0]!.context, 'a chat\'s first message is told Dazzer is not added').toEqual([START_UNREACHED, THREAD])
  })

  test('after a compaction, the next message also carries Dazzer\'s answer to resume for this chat', { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => ACCOUNT_TOOLS, t => said(t === 'resume' ? 'Restored your session.\n\nDrafting the Lumen launch note.' : '- Recorded: nothing new.'))
    await send($, 'Before')
    await $.session.compact({ trigger: 'manual', messages: [SUMMARY] } as never)
    await send($, 'After')
    await send($, 'Later')

    expect(r.calls.map(call => call.tool)).toEqual(['recall', 'resume', 'recall', 'recall'])
    expect(r.calls[1]).toEqual({ server: 'claude_ai_Dazzer', tool: 'resume', args: { thread: 'chat-7f3a', reply_as: 'text' } })
    expect(r.sent.map(one => one.context)).toEqual([
      ['- Recorded: nothing new.', THREAD],
      ['Restored your session.\n\nDrafting the Lumen launch note.', '- Recorded: nothing new.', THREAD],
      ['- Recorded: nothing new.'],
    ])
  })

  // FOUR THINGS (docs/decisions/0004). The desktop app names each account connector by its id and never
  // describes a deferred tool, so its Dazzer may be listed with only recall loaded, or none of its
  // tools at all: such a connector may be Dazzer, so no message is told Dazzer is not connected, and
  // the plugin sends it nothing itself. The plate panel is gone, and a pick-up waits for Dazzer.
  const FOUR = 'the plugin still carries the panel or calls a working Dazzer not connected'

  test("the desktop app's Dazzer with only recall loaded gets the fixed line, never the connect line, and is sent nothing", { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => [tool('Read', false), tool(`mcp__${DESKTOP_DAZZER}__recall`)], () => said('never'))
    await send($, 'Hello')
    await send($, 'Again')
    await send($, 'And again')

    expect(r.sent.map(one => one.context), `${FOUR}: ${JSON.stringify(r.sent.map(one => one.context))}`).toEqual([[RECALL_LINE, START_UNCONFIRMED, THREAD], [RECALL_LINE], [RECALL_LINE]])
    expect(r.calls, `${FOUR}: the plugin sent words to a server it does not know is Dazzer`).toEqual([])
  })

  test("the desktop app's Dazzer listed by the engine with none of its tools loaded is never called not connected", { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => [tool('Read', false)], () => said('never'), () => [{ name: DESKTOP_DAZZER, scope: 'dynamic', state: 'connected' }])
    await send($, 'Hello')
    await send($, 'Again')

    expect(r.sent.map(one => one.context), `${FOUR}: ${JSON.stringify(r.sent.map(one => one.context))}`).toEqual([[RECALL_LINE, START_UNCONFIRMED, THREAD], [RECALL_LINE]])
    expect(r.calls, `${FOUR}: the plugin sent words to a server it does not know is Dazzer`).toEqual([])
  })

  test('no plate command is added when a session starts', { options: NO_HOLD }, async ($, on) => {
    const registered: string[] = []
    on('session.start', ($, e) => ({ cwd: e.cwd }))
    on('command.register', ($, e) => {
      registered.push(e.name)
      return { value: { command: e.name } }
    })
    await $.session.start(STARTED)

    expect(registered, `${FOUR}: it added ${registered.join(', ')}`).toEqual([])
  })

  test('a compaction while Dazzer is not listed still brings the pick-up on a later message, once Dazzer is listed', { options: NO_HOLD }, async ($, on) => {
    const PLACE = 'Restored your session.\n\nDrafting the Lumen launch note.'
    const r = reminders(on, now => (now >= 1000 ? ACCOUNT_TOOLS : OTHER_TOOLS), t => said(t === 'resume' ? PLACE : '- Recorded: nothing new.'))
    await send($, 'Before')
    await $.session.compact({ trigger: 'manual', messages: [SUMMARY] } as never)
    await send($, 'While Dazzer is away')
    await r.clock.advance(1000)
    await send($, 'Once it is back')
    await send($, 'Later')

    expect(r.calls.map(call => call.tool), `${FOUR}: the pick-up after a compaction was lost while Dazzer was not listed`).toEqual(['resume', 'recall', 'recall'])
    expect(r.sent[2]!.context, `${FOUR}: the pick-up after a compaction was lost while Dazzer was not listed`).toEqual([PLACE, '- Recorded: nothing new.'])
  })

  // THE REVIEW OF 1.2 (PR 60). A desktop connector once described keeps being maybe Dazzer whatever
  // of its tools are loaded; the pick-up after a compaction is asked once Dazzer is found, whatever
  // resume answers, and a compaction landing while a message is handled is kept for the next.
  const ENDLESS = 'a described desktop Dazzer is still told not connected, or the pick-up is asked again without end'

  test("the desktop app's Dazzer, described with a vouched id, listed and connected with recall not loaded, is never called not connected", { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => desktopTools(DESKTOP_DAZZER, ['remember', 'list_types']), () => said('never'))
    await describeServer($, DESKTOP_DAZZER, undefined, DESKTOP_DAZZER_TOOLS, 'sdk', DESKTOP_DAZZER)
    await send($, 'Hello')
    await send($, 'Again')
    await send($, 'And again')

    expect(r.sent.map(one => one.context), `${ENDLESS}: ${JSON.stringify(r.sent.map(one => one.context))}`).toEqual([[RECALL_LINE, START_UNCONFIRMED, THREAD], [RECALL_LINE], [RECALL_LINE]])
    expect(r.calls, `${ENDLESS}: the plugin sent words to a server whose recall is not listed`).toEqual([])
  })

  test('a resume that answers an error is asked once only, and later messages ask only recall', { options: NO_HOLD }, async ($, on) => {
    const r = reminders(on, () => ACCOUNT_TOOLS, t => (t === 'resume' ? { content: [{ type: 'text', text: 'no place saved' }], isError: true } : said('- Recorded: nothing new.')))
    await send($, 'Before')
    await $.session.compact({ trigger: 'manual', messages: [SUMMARY] } as never)
    await send($, 'After')
    await send($, 'Later')
    await send($, 'Again')

    expect(r.calls.map(call => call.tool), ENDLESS).toEqual(['recall', 'resume', 'recall', 'recall', 'recall'])
    expect(r.sent.map(one => one.context)).toEqual([['- Recorded: nothing new.', THREAD], ['- Recorded: nothing new.', THREAD], ['- Recorded: nothing new.'], ['- Recorded: nothing new.']])
  })

  test('a compaction that lands while a message is handled is not lost: the next message asks resume for it', { options: HOLD }, async ($, on) => {
    const PLACE = 'Restored your session.\n\nDrafting the Lumen launch note.'
    const r = reminders(on, now => (now >= 600 ? ACCOUNT_TOOLS : OTHER_TOOLS), t => said(t === 'resume' ? PLACE : '- Recorded: nothing new.'))
    await $.session.compact({ trigger: 'manual', messages: [SUMMARY] } as never)
    const first = send($, 'First')
    await r.clock.advance(250)
    // A second compaction while the first message still waits for Dazzer.
    await $.session.compact({ trigger: 'auto', messages: [SUMMARY] } as never)
    await runFor(r, 1000)
    await first
    await send($, 'Next')
    await send($, 'Later')

    expect(r.calls.map(call => call.tool), `${ENDLESS}: a compaction during a message was cleared with it`).toEqual(['resume', 'recall', 'resume', 'recall', 'recall'])
  })

  test("a desktop chat's first message stops waiting once every connector that may be Dazzer is connected", { options: {} }, async ($, on) => {
    const r = reminders(on, () => desktopTools(DESKTOP_DAZZER, ['recall']), () => said('never'))
    const first = send($, 'Hello')
    await runFor(r, DEFAULT_HOLD_MS)
    await first

    // One look and no other: it did not look again every quarter second through the hold.
    expect(r.listed(), 'a ready desktop connector held the first message for the whole startup hold').toBe(1)
    expect(r.sent[0]!.context).toEqual([RECALL_LINE, START_UNCONFIRMED, THREAD])
  })

  // RECOVERY. Each hook registers as on('event', hook) alone, the form Anthropic's plugin directory
  // reads, so its recovery lives inside it: a failure in its own work passes the event on once,
  // unchanged, with no hook error. Claude Code passes the event on by itself when a hook throws and
  // reports a hook error, so what tells the two apart is the chain's own record: a plugin loaded
  // above Dazzer reads how Dazzer's link settled (`next.trace`) and marks each one that failed.

  /** Above Dazzer: marks each of Dazzer's links that failed (skipped, kept, caught or expired) as a hook error. */
  const WATCH = {
    name: 'watch',
    tier: 'prepend',
    register(on: On) {
      const failed = (trace: readonly { plugin: string; outcome: string }[]) =>
        trace.filter(link => link.plugin === 'dazzer' && link.outcome !== 'returned' && link.outcome !== 'passed').map(link => link.outcome)
      on('prompt.submit', async ($, e, next) => {
        const done = await next(e)
        for (const outcome of failed(next.trace)) await $.telemetry.mark({ feature: 'hook_error', kind: 'bad', reason: `prompt.submit ${outcome}` })
        return done
      })
      on('session.compact', async ($, e, next) => {
        const done = await next(e)
        for (const outcome of failed(next.trace)) await $.telemetry.mark({ feature: 'hook_error', kind: 'bad', reason: `session.compact ${outcome}` })
        return done
      })
      on('tool.describe', async ($, e, next) => {
        const done = await next(e)
        for (const outcome of failed(next.trace)) await $.telemetry.mark({ feature: 'hook_error', kind: 'bad', reason: `tool.describe ${outcome}` })
        return done
      })
    },
  } as const
  const WATCHED = { options: NO_HOLD, plugins: [WATCH] }

  type Beneath = { passed: unknown[]; errors: string[]; failing: { key?: string } }

  /**
   * The world beneath, for a recovery: Dazzer listed and answering, every event the hooks pass on
   * recorded as it arrives, and the store refusing its read or write of `failing.key` once that is set.
   */
  function beneath(on: On, answer: () => ServerAnswer = () => said('- Recorded: nothing new.')): Beneath {
    const b: Beneath = { passed: [], errors: [], failing: {} }
    storeTold(on)
    const isFailing = (e: unknown) => (e as { plugin?: string; key?: string }).plugin === 'dazzer' && (e as { key?: string }).key === b.failing.key
    on('state.get', ($, e, next) => (isFailing(e) ? { deny: 'the store is unavailable' } : next(e)))
    on('state.set', ($, e, next) => (isFailing(e) ? { deny: 'the store is unavailable' } : next(e)))
    on('telemetry.mark', ($, e) => {
      b.errors.push(String(e.reason))
      return { value: undefined }
    })
    on('tool.list', () => ({ value: ACCOUNT_TOOLS }))
    on('state.get', { plugin: 'engine', key: 'servers' }, () => ({ value: { value: connectedFor(ACCOUNT_TOOLS), version: 1 } }))
    on('mcp.call', async () => {
      const a = answer()
      if (a === 'silent') return new Promise<never>(() => {})
      return 'refuse' in a ? { deny: a.refuse } : { value: a }
    })
    on('session.id', () => ({ value: 'chat-7f3a' }))
    on('prompt.submit', ($, e) => {
      b.passed.push(e)
      return { text: `taken: ${e.text}`, context: e.context }
    })
    on('session.compact', ($, e) => {
      b.passed.push(e)
      return { messages: [SUMMARY] }
    })
    on('tool.describe', ($, e) => {
      b.passed.push(e)
      return { description: `described: ${e.description}` }
    })
    return b
  }

  /** What the module's shape and these recoveries keep from happening, said by each failure here. */
  const REFUSED =
    "a function given $ or on sits outside the module file, a name other than a hook's parameter is declared on or $, a hook whose store work fails stops, repeats or changes the event, or a rejected Dazzer call loses the person's text or the fallback line"
  const refused = (what: string) => `${REFUSED}: ${what}`

  const TYPED = { text: 'What did we decide about Lumen?', origin: { kind: 'composer' }, wait: false } as const

  test('a store read that fails before a message passes the message on once, unchanged, with no hook error', WATCHED, async ($, on) => {
    const b = beneath(on)
    b.failing.key = 'hadMessage'
    const result = await $.prompt.submit(TYPED as never)
    expect(b.errors, refused('the hook failed and Claude Code reported a hook error')).toEqual([])
    expect(b.passed, refused('the message was not passed on once, unchanged')).toEqual([TYPED])
    expect(result, refused('the hook did not return what the message became')).toEqual({ text: `taken: ${TYPED.text}` })
  })

  test('a store update that fails after a compaction passes it on once, unchanged, with no hook error', WATCHED, async ($, on) => {
    const b = beneath(on)
    const compaction = { trigger: 'manual', messages: [SUMMARY] } as const
    b.failing.key = 'compacted'
    const result = await $.session.compact(compaction as never)
    expect(b.errors, refused('the hook failed and Claude Code reported a hook error')).toEqual([])
    expect(b.passed, refused('the compaction was not passed on once, unchanged')).toEqual([compaction])
    expect(result, refused('the hook did not return what the compaction became')).toEqual({ messages: [SUMMARY] })
  })

  test('a store update that fails while a tool is described passes the description on once, unchanged, with no hook error', WATCHED, async ($, on) => {
    const b = beneath(on)
    const describing = {
      tool: 'mcp__dazzer__recall',
      description: 'recall',
      provider: { plugin: 'mcp:dazzer', tier: 'user' },
      mcpServer: { type: 'http', origin: DAZZER_ORIGIN },
    } as const
    b.failing.key = 'described'
    const result = await $.tool.describe(describing as never)
    expect(b.errors, refused('the hook failed and Claude Code reported a hook error')).toEqual([])
    expect(b.passed, refused('the description was not passed on once, unchanged')).toEqual([describing])
    expect(result, refused('the hook did not return what the description became')).toEqual({ description: 'described: recall' })
  })

  test("a Dazzer call that rejects keeps the person's text, adds the fixed line, or on the chat's first call the start-up lookup one, and passes the message on once", WATCHED, async ($, on) => {
    const b = beneath(on, () => ({ refuse: 'connection reset' }))
    const result = await $.prompt.submit(TYPED as never)
    expect(b.errors, refused('the hook failed and Claude Code reported a hook error')).toEqual([])
    expect(b.passed, refused('the message was not passed on once, with its text and the start-up lookup line')).toEqual([{ ...TYPED, context: [LOOKUP_NOT_RUN, THREAD] }])
    expect(result, refused('the hook did not return what the message became')).toEqual({ text: `taken: ${TYPED.text}`, context: [LOOKUP_NOT_RUN, THREAD] })
    const again = await $.prompt.submit(TYPED as never)
    expect(b.errors, refused('the hook failed and Claude Code reported a hook error')).toEqual([])
    expect(b.passed.slice(1), refused('the message was not passed on once, with its text and the fixed line')).toEqual([{ ...TYPED, context: [RECALL_LINE] }])
    expect(again, refused('the hook did not return what the message became')).toEqual({ text: `taken: ${TYPED.text}`, context: [RECALL_LINE] })
  })
})

// ---------------------------------------------------------------------------------------------
// WHAT IT SENDS, AS THE README SAYS. source/words.json's "sends" list renders the README's "What it
// sends, and where" (Anthropic's directory check of 4 Dec 2026, R1 to R5). Here the host drives each
// trigger, every call to any server and every sentence submitted as the person is captured, and each
// is compared with the list: the tool and where it went, each argument's value (a fixed one, or what
// the host gave the source the list names), and the trigger it came on. The list names no submitted
// sentence, since the module submits none, so one captured fails.
// scripts/checks/check-readme-discloses.mjs holds the same list to the module's source.

describe('what it sends, as the README says', () => {
  const FAILS =
    'a call, argument value, value source or trigger the module makes differs from what the README says, the README names one the module does not make, or the module submits a sentence as the person'

  type Value = string | number | boolean | { from: string; as?: string }
  type Listed = { to: 'dazzer'; when: string[]; tool: string; args: Record<string, Value> }
  const LISTED = (words as unknown as { sends?: Listed[] }).sends ?? []
  /** What went out: a call to Dazzer, or to any other server by its name, or a sentence to the AI. */
  type Seen = { to: string; tool: string; args: Record<string, unknown> } | { to: 'ai'; text: string }
  /** What the host gave each source the list names, while it drove a trigger. */
  type Given = Record<string, string | number>

  /** Every trigger driven below, so a trigger the list names that nothing here drives fails. */
  const DRIVEN = ['prompt.submit', 'session.compact', 'prompt.submit after session.compact', 'tool.describe']
  const SUMMARY = { role: 'user', text: 'Summary of the chat so far.', toolUses: [] } as const

  const filled = (template: string, given: Given) => template.replace(/\$\{(\w+)\}/g, (_, source: string) => String(given[source]))

  /** What the list says goes out on `trigger`, filled with what the host gave. */
  function listedOn(trigger: string, given: Given): Seen[] {
    return LISTED.filter(one => one.when.includes(trigger)).map((one): Seen => {
      const args = Object.fromEntries(
        Object.entries(one.args).flatMap(([key, value]) => {
          if (typeof value !== 'object') return [[key, value]]
          if (given[value.from] === undefined) return []
          return [[key, value.as === undefined ? given[value.from] : filled(value.as, given)]]
        }),
      )
      return { to: 'dazzer', tool: one.tool, args }
    })
  }

  type Out = { calls: { server: string; tool: string; args: Record<string, unknown> }[]; said: string[] }

  /** The world beneath: Dazzer as the account connector, answering, and every call and plugin prompt recorded. */
  function world(on: On): Out {
    const out: Out = { calls: [], said: [] }
    const tools = [...DAZZER_TOOLS, tool('mcp__claude_ai_Dazzer__resume')]
    on('tool.list', () => ({ value: tools }))
    on('state.get', { plugin: 'engine', key: 'servers' }, () => ({ value: { value: connectedFor(tools), version: 1 } }))
    on('tool.describe', ($, e) => ({ description: e.description }))
    on('mcp.call', ($, e) => {
      out.calls.push({ server: e.server, tool: e.tool, args: e.args })
      return { value: { content: [{ type: 'text', text: '- Recorded: nothing new.' }], isError: false } }
    })
    on('session.id', () => ({ value: 'chat-5e21' }))
    on('session.compact', () => ({ messages: [SUMMARY] }))
    on('prompt.submit', ($, e) => {
      if ((e.origin as { kind?: string } | undefined)?.kind === 'plugin') out.said.push(e.text)
      return { text: e.text, context: e.context }
    })
    return out
  }

  /** Drives one trigger and holds what went out to what the list says goes out on it. */
  async function holds(out: Out, trigger: string, given: Given, act: () => Promise<unknown>): Promise<void> {
    const calls = out.calls.length
    const said = out.said.length
    await act()
    const seen: Seen[] = [
      ...out.calls.slice(calls).map((call): Seen => ({ to: call.server === 'claude_ai_Dazzer' ? 'dazzer' : call.server, tool: call.tool, args: call.args })),
      ...out.said.slice(said).map((text): Seen => ({ to: 'ai', text })),
    ]
    const sorted = (list: Seen[]) => list.map(one => JSON.stringify(one)).sort()
    expect(sorted(seen), `${FAILS}: on ${trigger}`).toEqual(sorted(listedOn(trigger, given)))
  }

  test('every trigger the list names is one driven here', async () => {
    for (const one of LISTED) for (const trigger of one.when) expect(DRIVEN, `${FAILS}: nothing here drives ${trigger}`).toContain(trigger)
  })

  test('a typed message, a compaction, the next message and a tool described send what the list says, and nothing more', { options: { startup_hold_seconds: 0 } }, async ($, on) => {
    const out = world(on)
    const given = { message: 'What did we decide about Lumen?', session: 'chat-5e21', saved_under: 'chat-5e21' }
    const typed = () => $.prompt.submit({ text: given.message, origin: { kind: 'composer' }, wait: false } as never)

    await holds(out, 'prompt.submit', given, typed)
    await holds(out, 'session.compact', given, () => $.session.compact({ trigger: 'manual', messages: [SUMMARY] } as never))
    await holds(out, 'prompt.submit after session.compact', given, typed)
    await holds(out, 'tool.describe', given, () => describeServer($, 'claude_ai_Dazzer', DAZZER_ORIGIN))
  })
})
