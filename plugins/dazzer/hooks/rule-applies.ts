// The one reader of a rule's matcher on the computer: what a rule catches is data, a matcher in
// its row in Dazzer's record, and this decides whether it catches one act. Nothing here names a
// rule. Dazzer's server holds the same kinds as a schema in its guardrail matcher; a
// kind added there is added here in the same release, the plugin's first, and a kind this reader
// does not know answers `unknown`, which the guard asks on, so a newer rule never passes silently.
//
// The kinds: {"acts": [<kind>...]} with the modifier "first_per_server": true; {"mentions_any":
// [<name>...]}; {"all_of": [m...]}; {"any_of": [m...]}; {"always": true}. all_of and any_of read
// `unknown` the way three-valued logic does: one part that does not apply settles an all_of, one
// that applies settles an any_of, and otherwise an unknown part leaves the whole unknown.

/** One act as a matcher reads it: its kind, the server it goes to, and the words of its input. */
export type MatchedAct = { kind: string; server?: string; text: string }
/** What this chat holds: the servers the person said yes to reading. */
export type MatchedChat = { yesServers: readonly string[] }
export type Applies = 'applies' | 'does_not' | 'unknown'

/** The kinds this reader knows, pinned by its test beside Dazzer's list. */
export const MATCHER_KINDS = ['acts', 'mentions_any', 'all_of', 'any_of', 'always'] as const

/** The Hebrew letters of the old Windows encoding (one byte, E0 to FA), as they are written today. */
const OLD_HEBREW_FROM = 0xe0
const OLD_HEBREW_TO = 0xfa

/** Percent signs decoded once: UTF-8 when the bytes are, else Hebrew in the old Windows encoding, else each byte as itself. */
function decodedOnce(text: string): string {
  if (!/%[0-9A-Fa-f]{2}/.test(text)) return text
  try {
    return decodeURIComponent(text)
  } catch {
    return text.replace(/%([0-9A-Fa-f]{2})/g, (_, hex: string) => {
      const byte = parseInt(hex, 16)
      return String.fromCodePoint(byte >= OLD_HEBREW_FROM && byte <= OLD_HEBREW_TO ? 0x5d0 + byte - OLD_HEBREW_FROM : byte)
    })
  }
}

/** Marks folded away (niqqud, accents), lower-cased. */
const foldMarks = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()

/** Every reading of a text a name is looked for in: as it stands, decoded up to three times, and each split where a word turns to a capital. */
function readingsOf(text: string): string[] {
  const readings = [text]
  let current = text
  for (let n = 0; n < 3; n++) {
    const decoded = decodedOnce(current)
    if (decoded === current) break
    readings.push(decoded)
    current = decoded
  }
  return readings.flatMap(one => [foldMarks(one), foldMarks(one.replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1 $2'))])
}

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Whether the text mentions the name: a name in Latin letters as a whole word or phrase, its words
 * in order with any signs or none between them; a name in any other script wherever it is written.
 * A name that cannot be looked for (not a string, or nothing left once folded) counts as found.
 */
function mentions(text: string, name: unknown): boolean {
  if (typeof name !== 'string') return true
  const words = foldMarks(name).split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  if (words.length === 0) return true
  const body = words.map(escaped).join('[^\\p{L}\\p{N}]*')
  const latin = words.every(word => !/[^a-z0-9]/.test(word))
  const pattern = new RegExp(latin ? `(?<![a-z0-9])${body}(?![a-z0-9])` : body, 'u')
  return readingsOf(text).some(reading => pattern.test(reading))
}

/** Whether a rule's matcher catches the act: applies, does not, or unknown for a matcher this reader cannot read. */
export function ruleApplies(matcher: unknown, act: MatchedAct, chat: MatchedChat): Applies {
  if (matcher === null || typeof matcher !== 'object' || Array.isArray(matcher)) return 'unknown'
  const keys = Object.keys(matcher)
  const m = matcher as Record<string, unknown>
  if (keys.length === 1 && keys[0] === 'always') return m.always === true ? 'applies' : 'unknown'
  if (keys.includes('acts') && keys.every(key => key === 'acts' || key === 'first_per_server')) {
    if (!Array.isArray(m.acts) || !m.acts.every(kind => typeof kind === 'string')) return 'unknown'
    if (m.first_per_server !== undefined && typeof m.first_per_server !== 'boolean') return 'unknown'
    if (!m.acts.includes(act.kind)) return 'does_not'
    // A yes to a read frees the reads of that connection, and nothing else a rule names beside them.
    const answered = m.first_per_server === true && act.kind === 'read_other_tool' && act.server !== undefined && chat.yesServers.includes(act.server)
    return answered ? 'does_not' : 'applies'
  }
  if (keys.length === 1 && keys[0] === 'mentions_any') {
    if (!Array.isArray(m.mentions_any)) return 'unknown'
    return m.mentions_any.some(name => mentions(act.text, name)) ? 'applies' : 'does_not'
  }
  if (keys.length === 1 && (keys[0] === 'all_of' || keys[0] === 'any_of')) {
    const parts = m[keys[0]]
    if (!Array.isArray(parts) || parts.length === 0) return 'unknown'
    const answers = parts.map(part => ruleApplies(part, act, chat))
    const settles = keys[0] === 'all_of' ? 'does_not' : 'applies'
    if (answers.includes(settles)) return settles
    if (answers.includes('unknown')) return 'unknown'
    return keys[0] === 'all_of' ? 'applies' : 'does_not'
  }
  return 'unknown'
}
