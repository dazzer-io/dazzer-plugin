// Whether the person's own message says yes to an act that waits (hooks/answer.ts).
//
// RUN FROM A COPY, as plate.test.ts says: scripts/baseline.mjs puts this file in the tests/ folder
// of a copy of plugins/dazzer, so the plugin's own hooks are one folder up. Every message here is
// made up.

import { describe, expect, test } from 'claude-code/testing'

import { answerOf } from '../hooks/answer'

/** What this file says when a message is read as another answer than it gives. */
const WRONG = 'answer: a message is read as another answer than it gives'
/** What this file says when a question or a condition lets an act through. */
const NOT_YES = 'answer: a question or a condition was read as a yes'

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
      ['ok, go ahead', 'en'],
    ] as const) {
      expect(answerOf(text), `${WRONG}: ${text}`).toEqual({ answer: 'yes', language })
    }
  })

  test('a question or a condition is never a yes', () => {
    for (const text of [
      'ok, what does it do first?',
      'pode explicar o que vai rodar?',
      '¿vale',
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
