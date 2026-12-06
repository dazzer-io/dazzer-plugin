// Whether the person's own message says yes to an act that waits, read by word lists per language
// held here. Nothing here takes $ or on, and the words read never leave the computer: only the
// answer and the code of the list that judged it are reported.
//
// A NO WINS. Any word of refusal or negation in the message makes it a no, so "yes, but do not
// send it" and "אל תשלח" are no. A message holding no word of any list is unclear, which the guard
// treats as no: only a plain yes lets an act through.
//
// A QUESTION OR A CONDITION IS NO YES. "ok, what does it do first?" and "si hace falta enviar algo,
// avísame primero" hold a yes word but say yes to nothing: a message holding a question mark, or an
// if-word with words after it in its clause, is unclear. The if-words are read before marks are
// folded, so Spanish "si" is a condition and "sí" a yes; "si" alone in its clause is still a yes.

export type Answer = { answer: 'yes' | 'no' | 'unclear'; language?: string }

/** Each language's yes words, and its no and negation words, written as the person types them. */
const LISTS: { language: string; yes: string[]; no: string[] }[] = [
  {
    language: 'en',
    yes: ['yes', 'yeah', 'yep', 'yup', 'sure', 'ok', 'okay', 'approve', 'approved', 'proceed', 'confirm', 'confirmed', 'go'],
    no: ['no', 'nope', 'nah', 'not', "don't", 'dont', 'never', 'stop', 'cancel', 'wait', "won't", "can't"],
  },
  {
    language: 'he',
    yes: ['כן', 'בטח', 'אוקיי', 'סבבה', 'בסדר', 'יאללה', 'מאשר', 'מאשרת', 'שלח', 'תשלח', 'קדימה'],
    no: ['לא', 'אל', 'אין', 'עצור', 'עצרי', 'ביטול', 'בטל', 'חכה', 'חכי'],
  },
  {
    language: 'es',
    yes: ['sí', 'si', 'claro', 'vale', 'adelante', 'acuerdo', 'dale'],
    no: ['no', 'nunca', 'alto', 'cancela', 'cancelar', 'espera', 'jamás'],
  },
  {
    language: 'fr',
    yes: ['oui', 'ouais', "d'accord", 'daccord', 'allez', 'vas'],
    no: ['non', 'pas', 'jamais', 'annule', 'attends', 'arrête'],
  },
  {
    language: 'de',
    yes: ['ja', 'jawohl', 'klar', 'genau', 'mach'],
    no: ['nein', 'nicht', 'kein', 'keine', 'nie', 'stopp', 'abbrechen', 'warte'],
  },
  {
    language: 'pt',
    yes: ['sim', 'pode', 'beleza', 'certo'],
    no: ['não', 'nao', 'nunca', 'pare', 'cancele', 'espere'],
  },
  {
    language: 'ar',
    yes: ['نعم', 'أجل', 'حسنا', 'موافق', 'تمام', 'أيوه'],
    no: ['لا', 'كلا', 'لن', 'توقف', 'إلغاء', 'انتظر'],
  },
]

/** A word as the lists compare it: marks folded away, apostrophes dropped, lower-cased. */
function folded(word: string): string {
  return word.normalize('NFKD').replace(/\p{M}/gu, '').replace(/['’]/g, '').toLowerCase()
}

const FOLDED = LISTS.map(list => ({ language: list.language, yes: new Set(list.yes.map(folded)), no: new Set(list.no.map(folded)) }))

/** Question marks in the scripts the lists cover: Latin, the Spanish opening one, Arabic, full-width. */
const QUESTION = /[?¿؟？]/u
/** The if-words of the languages the lists cover, as typed: en, he, es and fr, pt, de, ar. */
const IF_WORDS = new Set(['if', 'unless', 'אם', 'si', 'se', 'caso', 'wenn', 'falls', 'als', 'إذا', 'اذا', 'لو', 'إن'])

/** Whether the message states a condition: an if-word with a word after it in the same clause. */
function conditional(text: string): boolean {
  return text
    .normalize('NFC')
    .toLowerCase()
    .split(/[,;:.!\n،؛]+/u)
    .some(clause => {
      const words = clause.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean)
      return words.some((word, at) => IF_WORDS.has(word) && at < words.length - 1)
    })
}

/** What the person's message answers, and which language's list judged it; never the words. */
export function answerOf(text: string): Answer {
  const words = text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/['’]/g, '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
  for (const list of FOLDED) if (words.some(word => list.no.has(word))) return { answer: 'no', language: list.language }
  if (QUESTION.test(text) || conditional(text)) return { answer: 'unclear' }
  for (const list of FOLDED) if (words.some(word => list.yes.has(word))) return { answer: 'yes', language: list.language }
  return { answer: 'unclear' }
}
