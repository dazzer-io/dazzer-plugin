// The one reading of a prompt's origin, and its three uses, each deciding apart (hooks/prompt-origin.ts).
//
// RUN FROM A COPY, as plate.test.ts says: scripts/baseline.mjs puts this file in the tests/ folder
// of a copy of plugins/dazzer, so the plugin's own hooks are one folder up.

import { describe, expect } from 'claude-code/testing'

import { answersAQuestion, originOf, recallSkips, typedOpenOf } from '../hooks/prompt-origin'
import { test } from './limit'

/** Every origin Claude Code 2.1.326's type file names (PromptOrigin), with whose it is. */
const ORIGINS: [kind: string, from: 'person' | 'plugin' | 'notice' | 'other'][] = [
  ['composer', 'person'],
  ['bridge', 'person'],
  ['sdk', 'other'],
  ['task-notification', 'notice'],
  ['scheduled-trigger', 'other'],
  ['peer', 'notice'],
  ['peer-send-message', 'notice'],
  ['projects-relay', 'other'],
  ['channel', 'other'],
  ['coordinator', 'other'],
  ['observer', 'notice'],
  ['observer-activity', 'notice'],
  ['auto-continuation', 'notice'],
  ['unclassified', 'other'],
  ['slack-ping', 'other'],
  ['plugin', 'plugin'],
]

const MISREAD = "a prompt's origin is read as another's, so recall, an answer or a typed open is decided on the wrong prompt"

/** What the proof says when recall does not leave a prompt no person wrote alone. */
const NOTICED = 'recall was asked for a notice no person wrote'
/** The origins of Claude Code's own notices and of a message another chat sends, named here apart from the module's list. */
const NOTICES = ['task-notification', 'observer', 'observer-activity', 'auto-continuation', 'peer', 'peer-send-message']
/** Recall's rule: commands, hidden prompts, a plugin's prompts, Claude Code's own notices and another chat's messages. */
const recallLeaves = (e: { command?: unknown; isMeta?: boolean; origin?: { kind?: string } }) =>
  e.command !== undefined || e.isMeta === true || e.origin?.kind === 'plugin' || NOTICES.includes(e.origin?.kind ?? '')

describe("a prompt's origin", () => {
  test('every origin of the type file is the person, a plugin, a notice or other', () => {
    for (const [kind, from] of ORIGINS) expect(originOf({ origin: { kind } }), `${MISREAD}: ${kind}`).toEqual({ from, command: null, meta: false })
  })

  test('no origin at all is other, never the person', () => {
    expect(originOf({}), MISREAD).toEqual({ from: 'other', command: null, meta: false })
  })

  test('a command and isMeta are read as stamped', () => {
    expect(originOf({ origin: { kind: 'composer' }, command: { name: 'dazzer:using-dazzer' }, isMeta: true }), MISREAD).toEqual({
      from: 'person',
      command: 'dazzer:using-dazzer',
      meta: true,
    })
  })

  test("recall leaves Claude Code's own notices and another chat's messages alone, hidden or not", () => {
    for (const kind of NOTICES) {
      expect(recallSkips(originOf({ origin: { kind } })), `${NOTICED}: ${kind}`).toBe(true)
      expect(recallSkips(originOf({ origin: { kind }, isMeta: true })), `${NOTICED}: ${kind}, hidden`).toBe(true)
    }
  })

  test('recall is still asked for every other origin: a message typed in the desktop app arrives as sdk or with none', () => {
    const asked = ORIGINS.map(([kind]) => kind).filter(kind => kind !== 'plugin' && !NOTICES.includes(kind))
    expect(asked, MISREAD).toContain('sdk')
    for (const kind of asked) expect(recallSkips(originOf({ origin: { kind } })), `${MISREAD}: recall skips ${kind}`).toBe(false)
    expect(recallSkips(originOf({})), `${MISREAD}: recall skips a prompt with no origin`).toBe(false)
  })

  test("recall's skip is its rule for every origin, command and hidden prompt, the plate's own prompts included", () => {
    const prompts = [
      ...ORIGINS.map(([kind]) => ({ origin: { kind } })),
      ...ORIGINS.map(([kind]) => ({ origin: { kind }, command: { name: 'plate' } })),
      ...ORIGINS.map(([kind]) => ({ origin: { kind }, isMeta: true })),
      // The plate pane's question, submitted as the person's own words.
      { origin: { kind: 'plugin', name: 'dazzer', asUser: true } },
      {},
    ]
    for (const e of prompts) expect(recallSkips(originOf(e)), `${MISREAD}: recall's skip is wrong for ${JSON.stringify(e)}`).toBe(recallLeaves(e))
  })

  test("a person's command is a typed open of the skill it names, with or without the plugin's prefix, and never an answer", () => {
    for (const name of ['using-dazzer', 'dazzer:using-dazzer']) {
      const o = originOf({ origin: { kind: 'composer' }, command: { name } })
      expect(typedOpenOf(o, 'using-dazzer'), `${MISREAD}: /${name} is not a typed open`).toBe(true)
      expect(typedOpenOf(o, 'dazzer:using-dazzer'), `${MISREAD}: /${name} is not a typed open of dazzer:using-dazzer`).toBe(true)
      expect(typedOpenOf(o, 'keeping-your-place'), `${MISREAD}: /${name} opens another skill`).toBe(false)
      expect(answersAQuestion(o), `${MISREAD}: /${name} is read as an answer`).toBe(false)
    }
  })

  test("only the person's own unhidden words answer a question", () => {
    expect(answersAQuestion(originOf({ origin: { kind: 'composer' } })), MISREAD).toBe(true)
    expect(answersAQuestion(originOf({ origin: { kind: 'bridge' } })), MISREAD).toBe(true)
    expect(answersAQuestion(originOf({ origin: { kind: 'composer' }, isMeta: true })), MISREAD).toBe(false)
    expect(answersAQuestion(originOf({ origin: { kind: 'plugin', name: 'other', asUser: true } })), MISREAD).toBe(false)
    expect(answersAQuestion(originOf({})), MISREAD).toBe(false)
    for (const [kind, from] of ORIGINS) if (from !== 'person') expect(answersAQuestion(originOf({ origin: { kind } })), `${MISREAD}: ${kind}`).toBe(false)
  })

  test("a command a plugin submits, or a hidden one, is never a typed open", () => {
    const skill = 'using-dazzer'
    expect(typedOpenOf(originOf({ origin: { kind: 'plugin', name: 'other', asUser: true }, command: { name: skill } }), skill), MISREAD).toBe(false)
    expect(typedOpenOf(originOf({ origin: { kind: 'composer' }, command: { name: skill }, isMeta: true }), skill), MISREAD).toBe(false)
    expect(typedOpenOf(originOf({ origin: { kind: 'sdk' }, command: { name: skill } }), skill), MISREAD).toBe(false)
    expect(typedOpenOf(originOf({ origin: { kind: 'composer' } }), skill), MISREAD).toBe(false)
  })
})
