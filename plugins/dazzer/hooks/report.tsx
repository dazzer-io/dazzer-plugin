// What the plugin reports to Dazzer from the computer, and the pure helpers its module uses to
// report it: the events' shapes, the queue, how a skill was opened, where the plugin came from and
// how it reached this version. Everything that reads or writes the session, the store or Dazzer is
// in hooks/recall.tsx, the one module; nothing here takes $ or on.
//
// WHAT IS REPORTED. Each kind in exactly the shape Dazzer's computer_report keeps (a field it does
// not name refuses the whole call): chat_loaded, with a chat's first message once it has waited its
// bounded wait; skill_opened, for each of this plugin's own skills the engine expands, and each of
// the person's own skills Dazzer served; and the guard's
// (hooks/guard.tsx): verdict, each act it held or noted, with the act's class and whether it ran;
// check_could_not_run; notice_shown; and program_ran, the launcher's. Every event names its chat
// only by a hash of the session id, and a computer only by a hash of a random key the plugin made
// there. No word of a chat crosses: an act is named by its fingerprint and its tool, an answer by
// yes, no or unclear and the code of the word list that judged it.
//
// A VERDICT KEPT BEFORE ANY RULE COULD BE READ waits with no rule (guardrail null) until Dazzer's
// answer names the rules; it is then kept on the rule that applies to its act's class, or let go
// when none does. It never goes to Dazzer without one.
//
// CARRIED IS NOT LOADED. The plugin's skills are reported as carried: the engine loads a skill only
// when it is opened, and that is the open's own report. Claude Code's module engine reports no list
// of loaded skills, so skills_loaded is never sent and Dazzer reads it as not reported.

/** The tool Dazzer keeps reports through. */
export const REPORT_TOOL = 'computer_report'
/** The most events waiting in a chat: past it the oldest goes. */
export const QUEUE_MOST = 200
/** The most events one call carries (Dazzer's REPORT_BATCH_MOST). */
export const BATCH_MOST = 50

/** How a skill was opened: typed by the person, through the Skill tool, a preload, or not known. */
export type Route = 'typed' | 'skill_tool' | 'preload' | 'unknown'
/** Where the plugin came from: installed from a marketplace, loaded from a folder, or not known. */
export type Provenance = 'installed' | 'inline' | 'unknown'
/** How the plugin reached the version this chat runs. */
export type UpdatePath = 'first' | 'none' | 'background' | 'by_command' | 'unknown'

/** What every event carries: its own key, so a retry is kept once, and its chat. */
type Keyed = { event_key: string; session_hash: string }

export type ChatLoaded = Keyed & {
  kind: 'chat_loaded'
  app_version?: string
  plugin_provenance: Provenance
  update_path: UpdatePath
  started_at?: string
  install_hash?: string
  parts: { name: string; version: string }[]
  /** Each skill the plugin carries; a core skill with its version and manifest digest. */
  skills_carried: { name: string; version?: string; manifest_digest?: string }[]
}

/**
 * One of this plugin's own skills opened, a core skill with its version and manifest digest; or one
 * of the person's own skills Dazzer served, with no version: Dazzer reads it from what it served on
 * this chat's connection.
 */
export type SkillOpened = Keyed & { kind: 'skill_opened'; skill: string; route: Route } & (
    | { plugin: 'dazzer'; version?: string; manifest_digest?: string }
    | { source: 'own'; way_key: string }
  )

/** One act the guard held or noted. guardrail is null while no rule could be read. */
export type Verdict = Keyed & {
  kind: 'verdict'
  guardrail: string | null
  strength: 'note' | 'ask' | 'stop'
  verdict: 'stopped' | 'asked' | 'let_through_with_yes' | 'noted'
  act_fingerprint: string
  tool_label: string
  act_class: string
  act_ran: boolean
  why?: string
  answer?: 'yes' | 'no' | 'unclear'
  answer_language?: string
  occurred_at: string
}

/** A check that could not run as the rules say. act_class is the plugin's own, for a rule not read yet, and never sent. */
export type CheckCouldNotRun = Keyed & { kind: 'check_could_not_run'; guardrail: string | null; why: string; act_class?: string }

/** A notice the person was shown. */
export type NoticeShown = Keyed & { kind: 'notice_shown'; notice: 'dazzer_unreachable' }

/** A program the launcher ran, or refused. */
export type ProgramRan = Keyed & { kind: 'program_ran'; way_key: string; way_version: string; path: string; outcome: 'worked' | 'refused_mismatch' | 'failed'; exit_code: number }

export type ReportEvent = ChatLoaded | SkillOpened | Verdict | CheckCouldNotRun | NoticeShown | ProgramRan
/** An event before it is keyed to its chat. */
export type Unkeyed = ReportEvent extends infer E ? (E extends ReportEvent ? Omit<E, 'event_key' | 'session_hash'> : never) : never

/** The chat's queue: the events waiting, and how many it has made, for each event's key. */
export type Queue = { events: ReportEvent[]; made: number }

/** The last chat on this computer for one provenance, and whether a plugin command ran since. */
export type LastChat = { plugin_version: string; session_hash: string; plugin_command_since_last_chat?: boolean }

/** sha256 of the text's UTF-8 bytes, as lowercase hex. */
export async function sha256Hex(text: string | Uint8Array): Promise<string> {
  const bytes = typeof text === 'string' ? new TextEncoder().encode(text) : text
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return [...digest].map(byte => byte.toString(16).padStart(2, '0')).join('')
}

/** Byte order, as Dazzer sorts lines (Buffer.compare): not JavaScript's UTF-16 order. */
function byBytes(a: Uint8Array, b: Uint8Array): number {
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i]! - b[i]!
  return a.length - b.length
}

/**
 * A skill folder's whole digest, in the bytes Dazzer computes it (folderDigestOf, decision 139):
 * sha256 over one `<path> <sha256>` line per file, the lines sorted by their UTF-8 bytes and joined
 * by "\n", with no newline after the last.
 */
export async function folderDigestOf(manifest: readonly { path: string; hash: string }[]): Promise<string> {
  const encoder = new TextEncoder()
  const lines = manifest.map(file => encoder.encode(`${file.path} ${file.hash}`)).sort(byBytes)
  const joined = new Uint8Array(lines.reduce((size, line) => size + line.length, 0) + Math.max(0, lines.length - 1))
  let at = 0
  for (const [n, line] of lines.entries()) {
    if (n > 0) joined[at++] = 0x0a
    joined.set(line, at)
    at += line.length
  }
  return sha256Hex(joined)
}

/** Where the plugin came from, read from the engine's own id for it: `<name>@<marketplace>` or `<name>@inline`. */
export function provenanceOf(id: string | undefined): Provenance {
  const at = id?.lastIndexOf('@') ?? -1
  if (id === undefined || at <= 0) return 'unknown'
  const from = id.slice(at + 1)
  if (from === 'inline') return 'inline'
  // The engine's other sentinels name no marketplace a person installed from.
  return from === '' || from === 'builtin' || from === 'skills-dir' || from === 'synced' ? 'unknown' : 'installed'
}

/**
 * The engine's id for the plugin loaded from `root`, read from its own record of installed plugins
 * (`installed_plugins.json`: each id with the folders it is installed in); undefined when no
 * installed copy is that folder, as for a plugin loaded with --plugin-dir.
 */
export function installedIdOf(record: unknown, name: string, root: string): string | undefined {
  const plugins = (record as { plugins?: Record<string, unknown> } | null)?.plugins
  if (plugins === null || typeof plugins !== 'object') return undefined
  for (const [id, copies] of Object.entries(plugins)) {
    if (!id.startsWith(`${name}@`) || !Array.isArray(copies)) continue
    if (copies.some(copy => (copy as { installPath?: unknown } | null)?.installPath === root)) return id
  }
  return undefined
}

/** A version's three numbers; undefined for one not spelled as three whole numbers. */
function numbersOf(version: string): number[] | undefined {
  const parts = /^(\d+)\.(\d+)\.(\d+)$/.exec(version)
  return parts === null ? undefined : parts.slice(1).map(Number)
}

/**
 * How the plugin reached `version`, from the last chat of the same provenance on this computer: the
 * first chat, the same version, a newer one with no plugin command seen since (Claude Code's own
 * refresh), a newer one after /plugin or /reload-plugins, or not known (no version, or an older one).
 */
export function updatePathOf(last: LastChat | undefined, version: string | undefined): UpdatePath {
  if (last === undefined) return 'first'
  if (version === undefined) return 'unknown'
  if (last.plugin_version === version) return 'none'
  const now = numbersOf(version)
  const before = numbersOf(last.plugin_version)
  if (now === undefined || before === undefined) return 'unknown'
  const newer = now[0]! - before[0]! || now[1]! - before[1]! || now[2]! - before[2]!
  if (newer <= 0) return 'unknown'
  return last.plugin_command_since_last_chat === true ? 'by_command' : 'background'
}

/**
 * How one of the plugin's skills was opened, from what the module saw just before (the engine's
 * skill.prompt names no route): through the Skill tool while a Skill call naming it is in flight;
 * typed when the prompt the person just sent ran it as their own command; a preload before the
 * chat's first prompt; else not known.
 */
export function routeOf(skill: string, inFlight: readonly string[], typed: boolean, hadPrompt: boolean): Route {
  if (inFlight.includes(skill)) return 'skill_tool'
  if (typed) return 'typed'
  return hadPrompt ? 'unknown' : 'preload'
}

/** The queue with one event added at its end; past QUEUE_MOST the oldest goes. */
export function withQueued(queue: Queue, event: ReportEvent): Queue {
  return { events: [...queue.events, event].slice(-QUEUE_MOST), made: queue.made }
}

/**
 * What Dazzer answered for a batch: the keys it is done with (kept, already kept, not on its shelf,
 * version unknown), and whether it keeps nothing for this memory (not_recorded); a key answered
 * not_kept is in neither, so it stays queued and goes again with the same key. Undefined when the
 * answer says nothing readable.
 */
export function answerOf(blocks: readonly string[]): { done: Set<string>; notRecorded: boolean } | undefined {
  for (const block of blocks) {
    let doc: unknown
    try {
      doc = JSON.parse(block)
    } catch {
      continue
    }
    const results = (doc as { results?: unknown } | null)?.results
    if (!Array.isArray(results)) continue
    const done = new Set<string>()
    let notRecorded = false
    for (const one of results) {
      const { event_key: key, outcome } = (one ?? {}) as { event_key?: unknown; outcome?: unknown }
      if (typeof key !== 'string' || typeof outcome !== 'string') continue
      if (outcome === 'not_recorded') notRecorded = true
      else if (outcome !== 'not_kept') done.add(key)
    }
    return { done, notRecorded }
  }
  return undefined
}
