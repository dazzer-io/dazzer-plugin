// The save reminder, where this module gives it itself: when it is due, its words and its line in the
// run log. Pure: everything that reads the session, a file or the clock is in hooks/recall.tsx, the
// one module, which calls these.
//
// ONE REMINDER, TWO WAYS TO GIVE IT. The plugin from the public repository carries
// scripts/capture-sweep.sh, which gives it in every app that runs a hook, and there this module says
// nothing. The copy in Claude's own store carries no script (docs/decisions/0008), so there this module
// gives the same words, by the same rules, and writes the same run log.
//
// WHAT IT COUNTS. The script counts the lines of the tool's own record of the chat. This never opens
// that record: it counts what the module sees go by, one step for each message looked up and one for
// each tool call the chat's own AI makes; a subagent's work is in no line the script counts either.
//
// The sentences are the script's own; scripts/generate.mjs refuses this file when one differs.

import type { Control, Work } from '../types'

/**
 * How many steps bring the reminder: the script's 250 lines of the record, in steps. Set on 22 Dec 2026
 * on 1,456 real chats, by the counts of their lines alone: a step is about 8.5 lines there, and at 29
 * this gave 7,495 reminders to the script's 7,398, nine in ten of the script's with the same message
 * or the one beside it.
 */
export const REMIND_AFTER = 29

/** What one run of the reminder came to, in the words the script's run log uses. */
export type Run = { status: 'fired' | 'quiet'; reason: 'threshold-reached' | 'below-threshold' | 'turned-off' | 'counting-again' | 'cannot-record' }

/** The run log's most bytes before it is moved aside, as the script's. */
export const RUN_LOG_MOST = 262_144

/** What the reminder asks about, and what it asks about once Dazzer was turned off and on or given another workspace: source/words.json's checkpointSince. */
const SINCE_SAVE = 'since the last save'
const SINCE_CHANGE = 'since Dazzer was last turned on or given another workspace in this chat'
/** What follows the reminder with the person's next message, the thread this chat keeps its place under in place of ${thread}. */
const CLOSING = 'If nothing settled, just carry on. If the work moved on, you can also save your place with checkpoint under thread "${thread}". Then answer what was asked.'

/**
 * Whether the reminder is due with this message, and what the chat keeps after it, this message's own
 * step counted. While Dazzer is off nothing is; after a press that turned it off or on, or changed its
 * workspace, the count starts again, since what was said until then is not asked about.
 */
export function runOf(work: Work, control: Pick<Control, 'isOn' | 'changes'>): { run: Run; work: Work } {
  if (!control.isOn) return { run: { status: 'quiet', reason: 'turned-off' }, work }
  if (control.changes !== work.changes) return { run: { status: 'quiet', reason: 'counting-again' }, work: { steps: 1, changes: control.changes } }
  if (work.steps < REMIND_AFTER) return { run: { status: 'quiet', reason: 'below-threshold' }, work: { ...work, steps: work.steps + 1 } }
  return { run: { status: 'fired', reason: 'threshold-reached' }, work: { ...work, steps: 1 } }
}

/** The reminder beside the person's message; undefined when its words are gone, or cannot be made to say what they ask about. */
export function reminderOf(tap: string, hasChanged: boolean, thread: string): string | undefined {
  const words = tap.replaceAll('\n', '')
  if (words === '' || (hasChanged && !words.includes(SINCE_SAVE))) return undefined
  const asked = hasChanged ? words.replace(SINCE_SAVE, () => SINCE_CHANGE) : words
  return `${asked} ${CLOSING.replace('${thread}', () => thread)}`
}

/** One line of the run log, as the script writes it: when, the version, what was decided and why, never a word of the chat. */
export function runLine(at: string, version: string | undefined, run: Run): string {
  return `${JSON.stringify({ at: `${at.slice(0, 19)}Z`, mechanism: 'capture', tool: 'claude-code', version: version ?? '', status: run.status, reason: run.reason })}\n`
}
