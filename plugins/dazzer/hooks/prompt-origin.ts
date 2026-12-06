// Where a prompt came from, read once, and the three uses of that reading, each deciding apart.
//
// ONE READING, THREE USES. Claude Code stamps each prompt's origin (PromptOrigin in its type file:
// composer, bridge, sdk, task-notification, scheduled-trigger, peer, peer-send-message,
// projects-relay, channel, coordinator, observer, observer-activity, auto-continuation, unclassified,
// plugin), the slash command it runs, and whether the person does not see it as typed (isMeta).
// `originOf` reads those three facts the same way for every use. Each use then decides for itself:
// recall's skip keeps its rule of today; an answer to a question is the person's own words and
// never a command; a typed open is the person's own command naming the skill. One predicate serving
// all three once made a typed /name impossible to see, because an answer must carry no command.
//
// `person` is only what the engine stamps as the person's own gesture: Enter at the terminal
// (composer) or a message through the Remote Control bridge. A plugin's prompt, even one it
// submits as the person's own words (asUser), is `plugin`; every other origin, a missing one
// included, is `other`.

/** A prompt's origin, as the engine stamped it. */
export type Origin = {
  from: 'person' | 'plugin' | 'other'
  /** The slash command it runs, without its slash; null when it runs none. */
  command: string | null
  /** True on a prompt the person does not see as typed. */
  meta: boolean
}

/** The facts of a prompt.submit the reading takes. */
type Stamped = {
  origin?: { kind?: string }
  command?: { name?: string }
  isMeta?: boolean
}

/** The prefix Claude Code gives this plugin's skills and commands. */
const OWN_PREFIX = 'dazzer:'

/** A prompt's origin, read from what the engine stamped on it. */
export function originOf(e: Stamped): Origin {
  const kind = e.origin?.kind
  const from = kind === 'composer' || kind === 'bridge' ? 'person' : kind === 'plugin' ? 'plugin' : 'other'
  return { from, command: e.command === undefined ? null : String(e.command.name ?? ''), meta: e.isMeta === true }
}

/** Recall's rule: it leaves slash commands, hidden prompts and a plugin's prompts alone. */
export function recallSkips(o: Origin): boolean {
  return o.command !== null || o.meta || o.from === 'plugin'
}

/** Whether a prompt is the person's own answer to a question: their own words, never a command. */
export function answersAQuestion(o: Origin): boolean {
  return o.from === 'person' && o.command === null && !o.meta
}

/** A skill or command's name without this plugin's prefix: `dazzer:using-dazzer` is `using-dazzer`. */
export function bareName(name: string): string {
  return name.startsWith(OWN_PREFIX) ? name.slice(OWN_PREFIX.length) : name
}

/** Whether a prompt is the person typing `/skill` or `/dazzer:skill` themselves. */
export function typedOpenOf(o: Origin, skill: string): boolean {
  return o.from === 'person' && !o.meta && o.command !== null && bareName(o.command) === bareName(skill)
}
