// Whether the person's own message says yes to an act that waits, read by word lists per language
// held here. Nothing here takes $ or on, and nothing here sends the words: the guard reports only the
// answer and the code of the list that judged it. The message itself goes on to recall, as any does.
//
// A NO WINS. Any word of refusal or negation in the message makes it a no, so "yes, but do not
// send it" and "אל תשלח" are no. A message holding no word of any list is unclear, which the guard
// treats as no: only a plain yes lets an act through.
//
// NOTHING BUT A YES IS A YES. A message is a yes only when each of its words is a yes word or a
// please word of the lists, whatever marks, emoji or punctuation sit around them: "yes", "Yes!",
// "yes please", "ok, go ahead". A message holding any other word ("ok what will it send", "yes when
// you're done", "sure, provided it doesnt send"), or a question mark, is unclear: a question, a
// condition or an instruction says yes to nothing the guard can tell.

export type Answer = { answer: 'yes' | 'no' | 'unclear'; language?: string }

/**
 * Each language's yes words, its no and negation words, and the words a yes may be typed with
 * (please, and the rest of a yes phrase such as go ahead or vas-y), written as the person types them.
 */
const LISTS: { language: string; yes: string[]; no: string[]; please: string[] }[] = [
  {
    language: 'en',
    yes: ['yes', 'yeah', 'yep', 'yup', 'sure', 'ok', 'okay', 'approve', 'approved', 'proceed', 'confirm', 'confirmed', 'go'],
    no: ['no', 'nope', 'nah', 'not', "don't", 'dont', 'never', 'stop', 'cancel', 'wait', "won't", "can't"],
    please: ['please', 'pls', 'ahead'],
  },
  {
    language: 'he',
    yes: ['כן', 'בטח', 'אוקיי', 'סבבה', 'בסדר', 'יאללה', 'מאשר', 'מאשרת', 'שלח', 'תשלח', 'קדימה'],
    no: ['לא', 'אל', 'אין', 'עצור', 'עצרי', 'ביטול', 'בטל', 'חכה', 'חכי'],
    please: ['בבקשה'],
  },
  {
    language: 'es',
    yes: ['sí', 'si', 'claro', 'vale', 'adelante', 'acuerdo', 'dale'],
    no: ['no', 'nunca', 'alto', 'cancela', 'cancelar', 'espera', 'jamás'],
    please: ['por', 'favor', 'de'],
  },
  {
    language: 'fr',
    yes: ['oui', 'ouais', "d'accord", 'daccord', 'allez', 'vas'],
    no: ['non', 'pas', 'jamais', 'annule', 'attends', 'arrête'],
    please: ['sil', 'vous', 'te', 'plait', 'y'],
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
    please: ['por', 'favor'],
  },
  {
    language: 'ar',
    yes: ['نعم', 'أجل', 'حسنا', 'موافق', 'تمام', 'أيوه'],
    no: ['لا', 'كلا', 'لن', 'توقف', 'إلغاء', 'انتظر'],
    please: ['من', 'فضلك'],
  },
]

/** A word as the lists compare it: marks folded away, apostrophes dropped, lower-cased. */
function folded(word: string): string {
  return word.normalize('NFKD').replace(/\p{M}/gu, '').replace(/['’]/g, '').toLowerCase()
}

const FOLDED = LISTS.map(list => ({ language: list.language, yes: new Set(list.yes.map(folded)), no: new Set(list.no.map(folded)), please: new Set(list.please.map(folded)) }))

/**
 * What may stand beside a yes: spaces, the marks of everyday writing and emoji. Every other mark makes
 * the message unclear, so a question mark of a script nobody listed is never read as a yes. A Greek
 * question mark folds to a semicolon, which is not here; an emoji that asks is left out by name.
 */
const EVERYDAY = /[\s.,!:"“”„‘‚«»()*_~\-–—‐‑،。、।]|[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]|(?![❓❔])\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}/gu
/** What the person's message answers, and which language's list judged it; never the words. */
export function answerOf(text: string): Answer {
  const plain = text.normalize('NFKD').replace(/\p{M}/gu, '').replace(/['’]/g, '').toLowerCase()
  const words = plain.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  const marks = plain.replace(/[\p{L}\p{N}]+/gu, '').replace(EVERYDAY, '')
  for (const list of FOLDED) if (words.some(word => list.no.has(word))) return { answer: 'no', language: list.language }
  if (marks !== '' || !words.every(word => FOLDED.some(list => list.yes.has(word) || list.please.has(word)))) return { answer: 'unclear' }
  const yes = FOLDED.find(list => words.some(word => list.yes.has(word)))
  return yes === undefined ? { answer: 'unclear' } : { answer: 'yes', language: yes.language }
}
