// Whether the person's own message says yes to an act that waits, read by word lists per language
// held here. Nothing here takes $ or on, and nothing here sends the words: the guard reports only the
// answer and the code of the list that judged it. The message itself goes on to recall, as any does.
//
// A NO WINS. Any word of refusal or negation in the message makes it a no, so "yes, but do not
// send it" and "אל תשלח" are no. A message holding no word of any list is unclear, which the guard
// treats as no: only a plain yes lets an act through.
//
// NOTHING BUT A YES IS A YES. A message is a yes only when one language's list reads all of it: a yes,
// and beside it nothing but more of them, a please, the marks of everyday writing and emoji that
// agree. "yes", "¡Sí!", "yes please" and "ok, go ahead 👍" are; ok, yes and please go with every
// language. Anything else ("ok what will it send", "yes when you're done", "si vas, dale", "ok 🤔"),
// a question mark too, is unclear: a question, a condition or an instruction says yes to nothing the
// guard can tell.

export type Answer = { answer: 'yes' | 'no' | 'unclear'; language?: string }

/**
 * Each language's yeses, its no and negation words, and its pleases, written as the person types
 * them. A yes or a please of several words counts only whole: "go ahead", never "ahead".
 */
const LISTS: { language: string; yes: string[]; no: string[]; please: string[] }[] = [
  {
    language: 'en',
    yes: ['yes', 'yeah', 'yep', 'yup', 'sure', 'ok', 'okay', 'approve', 'approved', 'proceed', 'confirm', 'confirmed', 'go', 'go ahead'],
    no: ['no', 'nope', 'nah', 'not', "don't", 'dont', 'never', 'stop', 'cancel', 'wait', "won't", "can't"],
    please: ['please', 'pls'],
  },
  {
    language: 'he',
    yes: ['כן', 'בטח', 'אוקיי', 'סבבה', 'בסדר', 'יאללה', 'מאשר', 'מאשרת', 'שלח', 'תשלח', 'קדימה'],
    no: ['לא', 'אל', 'אין', 'עצור', 'עצרי', 'ביטול', 'בטל', 'חכה', 'חכי'],
    please: ['בבקשה'],
  },
  {
    language: 'es',
    yes: ['sí', 'si', 'claro', 'vale', 'adelante', 'acuerdo', 'de acuerdo', 'dale'],
    no: ['no', 'nunca', 'alto', 'cancela', 'cancelar', 'espera', 'jamás'],
    please: ['por favor'],
  },
  {
    language: 'fr',
    yes: ['oui', 'ouais', "d'accord", 'allez', 'allez-y', 'vas', 'vas-y'],
    no: ['non', 'pas', 'jamais', 'annule', 'attends', 'arrête'],
    please: ["s'il vous plaît", "s'il te plaît"],
  },
  {
    language: 'de',
    yes: ['ja', 'jawohl', 'klar', 'genau', 'mach'],
    no: ['nein', 'nicht', 'kein', 'keine', 'nie', 'stopp', 'abbrechen', 'warte'],
    please: ['bitte'],
  },
  {
    language: 'pt',
    yes: ['sim', 'pode', 'beleza', 'certo'],
    no: ['não', 'nao', 'nunca', 'pare', 'cancele', 'espere'],
    please: ['por favor'],
  },
  {
    language: 'ar',
    yes: ['نعم', 'أجل', 'حسنا', 'موافق', 'تمام', 'أيوه'],
    no: ['لا', 'كلا', 'لن', 'توقف', 'إلغاء', 'انتظر'],
    please: ['من فضلك'],
  },
]

/** A word as the lists compare it: marks folded away, apostrophes dropped, lower-cased. */
function folded(word: string): string {
  return word.normalize('NFKD').replace(/\p{M}/gu, '').replace(/['’]/g, '').toLowerCase()
}

/** What goes with every language's yes. */
const SHARED = { yes: ['ok', 'okay', 'yes'], please: ['please'] }
/** Whether the message asks for a yes: a please beside "confirm" or "approve", in any order, is a request and no answer. */
const asksForOne = (words: readonly string[]) => words.some(word => word === 'please' || word === 'pls') && words.some(word => word === 'confirm' || word === 'approve')

/** A list's phrases as words, the longest first, so "go ahead" is read before "go". */
const phrases = (list: readonly string[]): string[][] => list.map(one => folded(one).split(/[^\p{L}\p{N}]+/u)).sort((a, b) => b.length - a.length)

const FOLDED = LISTS.map(list => ({ language: list.language, yes: phrases([...list.yes, ...SHARED.yes]), no: new Set(list.no.map(folded)), please: phrases([...list.please, ...SHARED.please]) }))

/** Whether one language's list reads every word, with a yes among them. */
function readsAsYes(words: readonly string[], list: (typeof FOLDED)[number]): boolean {
  let hasYes = false
  for (let at = 0; at < words.length; ) {
    const starts = (one: readonly string[]) => one.every((word, n) => words[at + n] === word)
    const yes = list.yes.find(starts)
    const phrase = yes ?? list.please.find(starts)
    if (phrase === undefined) return false
    hasYes ||= yes !== undefined
    at += phrase.length
  }
  return hasYes
}

/**
 * What may stand beside a yes: spaces, the marks of everyday writing, the unseen marks a keyboard adds
 * for the direction of the text, and emoji that agree. Every other mark makes the message unclear, so
 * a question mark of a script nobody listed, or an emoji that refuses or doubts, is never read as a
 * yes. A Greek question mark folds to a semicolon, which is not here.
 */
const EVERYDAY = /[\s.,!¡:"“”„‘‚«»()*_`\-–—‐‑،。、।]|[\u200B-\u200F\u202A-\u202C\u2060\u2066-\u2069\uFEFF]|[👍👌✅✔☑🙏🙂😊😀😃😄😁😉😎🥳🎉🚀💯🔥👏🙌💪🤝🫡✨⭐❤♥🧡💛💚💙💜🤍]|\p{Emoji_Modifier}/gu
/** Marks drawn through or around a letter: a yes struck out is no yes. */
const STRUCK = /[\u0334-\u0338\u20D0-\u20FF]/u

/** What the person's message answers, and which language's list judged it; never the words. */
export function answerOf(text: string): Answer {
  const plain = folded(text)
  const words = plain.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  for (const list of FOLDED) if (words.some(word => list.no.has(word))) return { answer: 'no', language: list.language }
  const marks = plain.replace(/[\p{L}\p{N}]+/gu, '').replace(EVERYDAY, '')
  if (marks !== '' || STRUCK.test(text) || asksForOne(words)) return { answer: 'unclear' }
  const yes = FOLDED.find(list => readsAsYes(words, list))
  return yes === undefined ? { answer: 'unclear' } : { answer: 'yes', language: yes.language }
}
