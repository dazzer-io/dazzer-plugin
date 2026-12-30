// Whether the person's own message says yes to an act that waits (hooks/answer.ts).
//
// RUN FROM A COPY, as plate.test.ts says: scripts/baseline.mjs puts this file in the tests/ folder
// of a copy of plugins/dazzer, so the plugin's own hooks are one folder up. Every message here is
// made up.

import { describe, expect } from 'claude-code/testing'

import { answerOf } from '../hooks/answer'
import { test } from './limit'

/** What this file says when a message is read as another answer than it gives. */
const WRONG = 'answer: a message is read as another answer than it gives'
/** What this file says when a question or a condition lets an act through. */
const NOT_YES = 'answer: a question or a condition was read as a yes'
/** What this file says when a reply holding more than a yes lets an act through. */
const MORE = 'answer: a reply holding more than a yes was read as one'

describe('the answer lists', () => {
  test('a no wins, in every language', () => {
    for (const [text, answer, language] of [
      ['yes', 'yes', 'en'],
      ['yes, but do not send it', 'no', 'en'],
      ['sí', 'yes', 'es'],
      ['oui', 'yes', 'fr'],
      ['nein', 'no', 'de'],
      ['sim', 'yes', 'pt'],
      ['نعم', 'yes', 'ar'],
      ['כן', 'yes', 'he'],
    ] as const) {
      expect(answerOf(text), `${WRONG}: ${text}`).toEqual({ answer, language })
    }
    expect(answerOf('hmm'), WRONG).toEqual({ answer: 'unclear' })
  })

  test('a plain yes is a yes', () => {
    for (const [text, language] of [
      ['yes', 'en'],
      ['sí', 'es'],
      ['ja', 'de'],
      ['si', 'es'],
      ['Yes!', 'en'],
      ['ok', 'en'],
      ['yes please', 'en'],
      ['ok, go ahead', 'en'],
      ['sí, por favor 👍', 'es'],
      ["d'accord", 'fr'],
      ['כן בבקשה', 'he'],
      ['"Yes" - go ahead...', 'en'],
      ['**yes** 👍🏽', 'en'],
      ['¡Sí!', 'es'],
      ['¡Dale, por favor!', 'es'],
      ['`yes`', 'en'],
      ['ok', 'en'],
      ['ok בבקשה', 'he'],
      ['ok, bitte ✅', 'de'],
      ['vas-y', 'fr'],
      ['oui, s’il vous plaît', 'fr'],
      ['allez-y', 'fr'],
      ['ok, go ahead', 'en'],
      ['yes, confirm', 'en'],
      ["d'accord, s'il te plaît", 'fr'],
      ['de acuerdo', 'es'],
      ['yes ❤️', 'en'],
      ['\u200Fכן, בבקשה.', 'he'],
      ['نعم، من فضلك', 'ar'],
    ] as const) {
      expect(answerOf(text), `${WRONG}: ${text}`).toEqual({ answer: 'yes', language })
    }
  })

  test('a yes with anything more is no yes', () => {
    for (const text of [
      'ok what will it send',
      "yes when you're done",
      'sure, provided it doesnt send',
      'pode explicar primeiro',
      'ok, what does it do first?',
      'yes and also delete the old ones',
    ]) {
      expect(answerOf(text), `${MORE}: ${text}`).toEqual({ answer: 'unclear' })
    }
  })

  test('a question or a condition is never a yes', () => {
    for (const text of [
      'ok, what does it do first?',
      'pode explicar o que vai rodar?',
      '¿vale',
      'yes\uFE56',
      'yes\u2048',
      'yes \u2753',
      'yes\u037E',
      'yes\uA60F',
      'yes\uA6F7',
      'yes\u1945',
      'yes\u2E54',
      'yes\u{1E95F}',
      'yes %',
      'ok 👎',
      'yes ❌',
      'yes 🛑',
      'ok 🤔',
      'si vas, dale',
      'yes, vous',
      'oui, vous',
      'sí, de',
      'ahead yes',
      '\u202Eyes',
      'y\u0336e\u0336s\u0336',
      'si vous y allez',
      'please confirm',
      'confirm please',
      'please approve',
      'approve, please',
      'please, go ahead and confirm',
      'pls confirm',
      '~~yes~~',
      'si hace falta enviar algo, avísame primero',
      'yes if it only reads',
      'ok. If it sends, tell me',
      'ja, wenn es nur liest',
      'mach, falls es nichts schickt',
      "oui si c'est rapide",
      'se precisar, pode',
      'כן אם זה רק קורא',
      'نعم إذا كان للقراءة فقط',
    ]) {
      expect(answerOf(text).answer, `${NOT_YES}: ${text}`).not.toBe('yes')
    }
  })
})
