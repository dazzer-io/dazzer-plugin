// What a hook takes from Dazzer's own answers: the person's records and the facts about them. Dazzer
// writes guidance for the AI beside them ("Recall the same words without..."), and Anthropic's plugin
// directory refuses a hook that adds steering text (1.5.1, 25 Dec 2026), so only a line in a shape
// Dazzer gives a record or a fact goes on, and a line in any other shape does not. Dazzer writes each
// record as one line. What a record itself says is the person's own and is not read for its meaning.
// What to do with these lines is in the plugin's skill reading-dazzer-lines.

/** The question Dazzer puts beside a company it could not place, inside the record's line, as Dazzer writes it. */
const ASKS = 'Dazzer asks: a tool we use or a company we work with? One remember in its own space, relating to it as "used_as_tool" or "worked_with", says; forget undoes it'
/** What Dazzer says when it held records back, the fact before its advice. */
const MORE = 'More records matched than this reply carries.'
/** What Dazzer adds to the line on where it read, or where a saved place came from, when it had to choose the memory itself. */
const ANOTHER = '; pass workspace_id for another'
/** Dazzer's last line under a saved place: the workspace it came from. */
const CAME_FROM = /^\{"(?:landed_in|acted_across|where_it_acted)":/

/** The shapes a line of a recall's answer that is a fact comes in: the header, a heading over records, a record, none found, and where it was read. */
const FACTS = [
  /^Dazzer recall, [a-z_-]+ view(: [a-z_ -]{1,60})?\.$/,
  /^[a-z][a-z_-]*:$/,
  /^- \S/,
  /^No record came back for this\.$/,
  /^Read from: (.+ \(workspace \d+, .+\)|every brain|every customer|not recorded)\.$/,
]

/** A record's line without the question Dazzer puts in it. */
function withoutAsk(line: string): string {
  if (!line.includes(ASKS)) return line
  return line.replace(`; ${ASKS}`, '').replace(`${ASKS}; `, '').replace(` (${ASKS})`, '').replace(ASKS, '').trimEnd()
}

/** A recall's answer as the AI is given it: its facts, one a line; empty when it holds none. */
export function recallFacts(words: string): string {
  return words
    .split('\n')
    .map(line => (line.startsWith(MORE) ? MORE : line.startsWith('Read from: ') ? line.replace(`${ANOTHER}).`, ').') : withoutAsk(line.trimEnd())))
    .filter(line => line === MORE || FACTS.some(shape => shape.test(line)))
    .join('\n')
}

/** A resume's answer as the AI is given it: what the chat saved, under the line saying what it is; empty for any other answer. */
export function placeFacts(words: string): string {
  const [header = '', ...saved] = words.split('\n')
  if (!/^Restored your session( \(session ".*"\))?( \(last saved [^()]*\))?\.( Pick up from here:)?$/.test(header)) return ''
  const last = saved.at(-1)
  if (last !== undefined && CAME_FROM.test(last)) saved[saved.length - 1] = last.replace(`${ANOTHER}"}`, '"}')
  return [header.replace(/ Pick up from here:$/, ''), ...saved].join('\n')
}

/** What the chat saved, of a place as the AI is given it: all but the line saying what it is and Dazzer's last one, on the workspace it came from. */
export function savedWords(place: string): string {
  const saved = place.split('\n').slice(1)
  if (CAME_FROM.test(saved.at(-1) ?? '')) saved.pop()
  return saved.join('\n').trim()
}
