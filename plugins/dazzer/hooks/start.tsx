// What a chat starts with: the lines its first message gains from Dazzer's answer to the report of
// its load, and the person's own skills that answer names.
// Pure: everything that reads or writes the session, the store or Dazzer is in hooks/recall.tsx, the
// one module, which registers the hooks (a plugin lists one module, and only it may take $ or on).
//
// AT MOST THREE LINES, on full, each only when Dazzer's answer says something: what changed since the
// last chat, or, in its place, that the rules could not be read; the person's own versions standing in
// for Dazzer's; and that the person's own skills are not served. Beside them, on quiet too, the lines
// Dazzer wrote itself about the person's skills
// (a first chat's, whose skills come with the next, and a skill taken away), which Dazzer sends to
// one chat only. And the person's own corrections Dazzer handed over, under one heading, each on a
// line of its own and in its order, and again on the first message after a compaction. Dazzer sizes
// that list, so the plugin trims and adds nothing, and no word around it asks the AI to do anything.
// The lines of an answer that misses the first message go once, with the next message. When no Dazzer
// is found once the first message's wait ends, only a chat where nothing in the tools or the engine's
// list is or may be Dazzer gets one line saying Dazzer is out of reach, once a chat, as a chat does
// whose calls to a listed Dazzer have none of them reached it yet; one where a Dazzer is present but
// not ready (still connecting, not yet confirmed, or its tools not loaded) gets one line saying Dazzer is not
// confirmed yet and is asked from the next message, unless it waits for a sign-in, which its own line
// says. No line tells the AI to read a rule, a method or a skill from Dazzer: Dazzer's rules ride in
// the plugin (docs/decisions/0006).
//
// Every sentence here is written in source/words.json too; scripts/generate.mjs refuses this file
// when one differs.

import { coreOf } from './guard'
import { oneLine, plain } from './plate'
import type { Correction, OwnWay, Speaking } from '../types'

/**
 * When Dazzer is out of reach: nothing in the tools or the engine's list is or may be Dazzer once the
 * first message's wait ends, or none of the chat's calls to a listed one reaches it (outOfReach in
 * hooks/recall.tsx): source/words.json's startUnreached.
 */
export const START_UNREACHED =
  '[Dazzer] Dazzer is out of reach, so your skills are missing here, and your rules are not checked.'
/**
 * When a Dazzer is present but not ready once the first message's wait ends, and not waiting for a
 * sign-in: source/words.json's startUnconfirmed.
 */
export const START_UNCONFIRMED =
  '[Dazzer] Dazzer is not confirmed yet in this chat, so the plugin did not ask it about this message; it is asked from the next message once confirmed.'
/** The skills changed since the last chat: source/words.json's startChanged, the names in place of ${names}. */
const START_CHANGED = '[Dazzer] Changed since your last chat: ${names}.'
/** The person's own versions standing in for Dazzer's: source/words.json's startShadowing. */
const START_SHADOWING = "[Dazzer] Your own version stands in for Dazzer's here: ${names}."
/** The person's own skills not served: source/words.json's startNotServed. */
const START_NOT_SERVED = '[Dazzer] Your own skills are not served in this chat.'
/** A line Dazzer's answer holds about the person's skills, as it wrote it, in place of ${line}: source/words.json's startFromDazzer. */
const START_FROM_DAZZER = '[Dazzer] ${line}'
/** The rules could not be read: source/words.json's startCouldNotCheck. */
const START_COULD_NOT_CHECK = '[Dazzer] Your rules could not be read in this chat, so they are not checked here.'
/** The heading over the person's own corrections Dazzer handed over: source/words.json's startCorrections. */
const START_CORRECTIONS = 'Your corrections:'

/** The first block of a reply that reads as a JSON object; undefined when none does. */
function docOf(blocks: readonly string[]): Record<string, unknown> | undefined {
  for (const block of blocks) {
    try {
      const doc = JSON.parse(block)
      if (doc !== null && typeof doc === 'object' && !Array.isArray(doc)) return doc as Record<string, unknown>
    } catch {
      // The next block, then.
    }
  }
  return undefined
}

/** The keys a list in the answer names, each on one line, each once. */
function keysOf(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const keys = value.map(one => (one as { key?: unknown } | null)?.key).filter((key): key is string => typeof key === 'string' && key.trim() !== '')
  return [...new Set(keys.map(oneLine))]
}

/** The lines a chat's first message gains, on full, from Dazzer's answer to the report of its load: at most three. */
export function startLines(blocks: readonly string[]): string[] {
  const doc = docOf(blocks)
  if (doc === undefined) return []
  const named = (sentence: string, names: string[]) => sentence.replace('${names}', () => names.join(', '))
  const lines: string[] = []
  const core = coreOf(blocks)?.on
  const changed = keysOf(doc.changed_since_last_chat)
  // A change cannot be told from rules nobody could read, so that line stands in its place.
  if (core === 'could_not_check') lines.push(START_COULD_NOT_CHECK)
  else if (changed.length > 0) lines.push(named(START_CHANGED, changed))
  const shadowing = keysOf(doc.own_shadowing_core)
  if (shadowing.length > 0) lines.push(named(START_SHADOWING, shadowing))
  if (doc.own_served === false) lines.push(START_NOT_SERVED)
  return lines
}

/** The two lines Dazzer has on the person's skills: that they come with the next chat, and that a company took one away. A name's own full stop goes, as in Ltd. or St. John's; a sentence before the line does not. */
const CHAT_LINES = [/^Your Dazzer skills arrive in your next chat\.$/, /^(?:[^.!?:]|\.(?=\S| took )|(?<=(?:^|\s)\p{Lu}\p{L}{0,2})\.){1,120} took \S{1,120} away from your skills\.$/u]

/**
 * The lines Dazzer's answer to a chat's load holds about the person's skills (its chat_lines), whatever
 * the mode: each on one line, each once. Only the two it has go on: any other words, which its setting
 * could come to hold, are Dazzer's and not a fact about the person's skills.
 */
export function linesFromDazzer(blocks: readonly string[]): string[] {
  const handed = docOf(blocks)?.chat_lines
  if (!Array.isArray(handed)) return []
  const lines = handed.flatMap(one => (typeof one === 'string' && CHAT_LINES.some(shape => shape.test(oneLine(one))) ? [oneLine(one)] : []))
  return [...new Set(lines)].map(line => START_FROM_DAZZER.replace('${line}', () => line))
}

/** The person's own corrections Dazzer's answer hands over, in its order; undefined when it names no list, as an older Dazzer's. */
export function correctionsOf(blocks: readonly string[]): Correction[] | undefined {
  const handed = docOf(blocks)?.corrections
  if (!Array.isArray(handed)) return undefined
  return handed.flatMap(one => {
    const { name, summary } = (one ?? {}) as { name?: unknown; summary?: unknown }
    return typeof summary === 'string' ? [{ name: typeof name === 'string' ? name : null, summary }] : []
  })
}

/**
 * The corrections as the AI reads them: the heading, then each one's name and summary on its own
 * line after "- ", its spaces kept; a correction with no name is its summary alone, one with no
 * summary is left out, and nothing comes when none is left.
 */
export function correctionLines(corrections: readonly Correction[]): string[] {
  // Every line starts with the fixed "- ", so no word handed over, "[Dazzer]" included, starts a
  // line where the plugin's own words go; the plain pass keeps each on the line it was put on.
  const lines = corrections.flatMap(one => {
    const summary = plain(one.summary)
    const name = plain(one.name ?? '')
    if (summary.trim() === '') return []
    return [`- ${name.trim() === '' ? summary : `${name}: ${summary}`}`]
  })
  return lines.length === 0 ? [] : [[START_CORRECTIONS, ...lines].join('\n')]
}

/**
 * How much Dazzer says, as its answer to a chat's load names it: the person's mode and the default for
 * everyone in the memory, each only where Dazzer has a value stored.
 */
export function speakingOf(blocks: readonly string[]): { person?: Speaking; everyone?: Speaking } {
  const doc = docOf(blocks)
  const mode = (value: unknown): Speaking | undefined => (value === 'quiet' || value === 'full' ? value : undefined)
  const person = mode(doc?.speaking)
  const everyone = mode(doc?.speaking_default)
  return { ...(person === undefined ? {} : { person }), ...(everyone === undefined ? {} : { everyone }) }
}

/** The person's own skills Dazzer's answer says this chat's connection was listed; undefined when it names no list. */
export function ownWaysOf(blocks: readonly string[]): OwnWay[] | undefined {
  const ways = docOf(blocks)?.own_ways
  if (!Array.isArray(ways)) return undefined
  return ways.flatMap(one => {
    const { name, key } = (one ?? {}) as { name?: unknown; key?: unknown }
    return typeof name === 'string' && typeof key === 'string' ? [{ name, key }] : []
  })
}

/** The own way an opened skill is, by the name the engine gives it, bare or after its server's. */
export function ownWayOf(ways: readonly OwnWay[], skill: string): OwnWay | undefined {
  return ways.find(way => skill === way.name || skill.endsWith(`:${way.name}`))
}

// The add-on carries only Dazzer's rules, never a core (docs/decisions/0006), so a chat's load names
// no core part and no carried skill has a version. The two stay for the report's fields, which keep
// their shape: a carried version, were there one, goes as the whole number Dazzer keeps.

/** The core this plugin carries, as a part of the chat's load: none. */
export function coreParts(): { name: string; version: string }[] {
  return []
}

/** A carried skill's version and manifest digest: none, for each of Dazzer's rules. */
export function carriedOf(_skill: string): { version: number; manifest_digest: string } | Record<string, never> {
  return {}
}
