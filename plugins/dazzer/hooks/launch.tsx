// The launcher, as the module sees it: which Bash call is a run of the plugin's own launcher, the
// version Dazzer served of the program it names, and the run's own key for the check on each act.
// Pure: everything that reads the session, a file or Dazzer is in hooks/recall.tsx, the one module,
// which registers the hooks (a plugin lists one module, and only it may take $ or on).
//
// NO ASK OF ITS OWN. scripts/launch.sh proves which bytes run, never what they do. A launcher run is
// told the version Dazzer served of its program and runs only as those bytes; one whose version
// this chat was not given runs told no version, as it is, and is reported with its version unknown.
// The plugin holds neither for a yes: only a rule Dazzer serves does, judging the run (judgeAct) as
// an act that could matter, of a skill Dazzer served. Its key is then the
// run itself: the skill, its version, the program's
// path, every argument as given and the bytes of each argument that names a file, so a yes lets
// that one run through once, and another file, another argument, changed bytes or the same run
// again ask again. Only an operator's guardrails.program_yes_scope of program_version_in_chat
// widens one yes to that version for the rest of the chat.
//
// ONLY THE LAUNCHER'S OWN COMMAND. A call is a launcher run only when every word of it is plain or
// wholly quoted, with nothing the shell would expand, chain or redirect; anything else is read by
// shellKind (hooks/act-kind.ts) as any other command, and runs as it came, told no version and not
// where the plugin is.
//
// Every sentence here is written in source/words.json too; scripts/generate.mjs refuses this file
// when one differs.

import { sha256Hex } from './report'

/** The one wider reach of a program's yes, an operator's choice; any other value is one run. */
export const VERSION_IN_CHAT = 'program_version_in_chat'

/** One run of the launcher: the skill's key, the program's path in it, and every word after them. */
export type LaunchRun = { way: string; path: string; args: string[] }
/** A skill's programs as Dazzer's answer names them, at the version this chat was given. */
export type Program = { key: string; version: string | number; files: readonly { path: string; sha256: string }[] }
/** The version served of one program, and the SHA-256 of its bytes. */
export type Served = { version: string; sha256: string }
/** What the launcher's run came to, as program_ran reports it; none when it never ran. */
export type Ran = { outcome: 'worked' | 'refused_mismatch' | 'failed'; exit_code: number }

/** The launcher's refusal of bytes that are not the version served (scripts/launch.sh, exit 3). */
export const MISMATCH_EXIT = 3

/**
 * One word: plain, or wholly in single quotes, or wholly in double quotes with nothing to expand. In
 * double quotes a backslash the shell keeps as itself is allowed, so a Windows path written with
 * backslashes reads as written; one that escapes ($, `, ", another backslash, a line end) is not.
 */
const WORD = /[ \t]*(?:([A-Za-z0-9_@%+=:,./-]+)|'([^']*)'|"((?:[^"$`\\]|\\(?![$`"\\\n]))*)")(?=[ \t]|$)/y

/** A command's words, when every one is a plain or wholly quoted word; undefined otherwise. */
function wordsOf(command: string): string[] | undefined {
  const words: string[] = []
  WORD.lastIndex = 0
  while (WORD.lastIndex < command.length) {
    if (/^[ \t]*$/.test(command.slice(WORD.lastIndex))) break
    const found = WORD.exec(command)
    if (found === null) return undefined
    words.push(found[1] ?? found[2] ?? found[3] ?? '')
  }
  return words
}

/** A path with every backslash a slash, and no slash at its end: one spelling for either separator. */
const slashed = (path: string) => path.replaceAll('\\', '/').replace(/\/+$/, '')

/**
 * The launcher run a Bash command is, with nothing chained before or after it:
 * `"<plugin root>/scripts/launch.sh" <skill key> <path in the skill> <file> [args...]`, or the same
 * after `sh`. The launcher's path may be written with backslashes, as on Windows, or with both
 * separators.
 */
export function launchRunOf(command: string, roots: readonly string[]): LaunchRun | undefined {
  const all = wordsOf(command)
  // Called directly, the launcher is the first word; Claude Code asks for a yes on every `sh` run.
  const words = all?.[0] === 'sh' ? all.slice(1) : all
  if (words === undefined || words.length < 4) return undefined
  if (!roots.some(root => slashed(words[0]!) === `${slashed(root)}/scripts/launch.sh`)) return undefined
  return { way: words[1]!, path: words[2]!, args: words.slice(3) }
}

/** The programs Dazzer's answer names for the person's own skills; undefined when it names no list. */
export function programsOf(blocks: readonly string[]): Program[] | undefined {
  for (const block of blocks) {
    let doc: unknown
    try {
      doc = JSON.parse(block)
    } catch {
      continue
    }
    const list = (doc as { programs?: unknown } | null)?.programs
    if (!Array.isArray(list)) continue
    return list.flatMap(one => {
      const { key, version, files } = (one ?? {}) as Record<string, unknown>
      if (typeof key !== 'string' || (typeof version !== 'string' && typeof version !== 'number') || !Array.isArray(files)) return []
      const named = files.flatMap(file => {
        const { path, sha256 } = (file ?? {}) as Record<string, unknown>
        return typeof path === 'string' && typeof sha256 === 'string' ? [{ path, sha256 }] : []
      })
      return [{ key, version, files: named }]
    })
  }
  return undefined
}

/**
 * The version served of the program at `path` in the skill `way`, from Dazzer's answer in this chat:
 * the plugin carries only Dazzer's rules, which run no program. Undefined when this chat was given
 * none, or what it was given is no SHA-256.
 */
export function servedOf(way: string, path: string, programs: readonly Program[]): Served | undefined {
  const skill = programs.find(one => one.key === way)
  const file = skill?.files.find(one => one.path === path)
  // The fingerprint is written into the command the launcher runs, so it is held to its shape.
  if (skill === undefined || file === undefined || !/^[0-9a-f]{64}$/.test(file.sha256)) return undefined
  return { version: String(skill.version), sha256: file.sha256 }
}

/**
 * The run's own key: sha256 over the skill, its version, the path, every argument as given and the
 * fingerprint of each argument's bytes (null for one that names no file); with the scope widened,
 * over the skill, its version and the path alone.
 */
export function launchKey(run: LaunchRun, version: string, wide: boolean, bytes: readonly (string | null)[]): Promise<string> {
  return sha256Hex(JSON.stringify(wide ? ['launch', run.way, version, run.path] : ['launch', run.way, version, run.path, run.args, bytes]))
}

/**
 * The skill's key and the program's path as program_ran reports them: each as written only when it
 * holds its shape, a plain key of at most 64 characters, and a relative path inside the skill to a
 * .py file of at most 200; otherwise unknown. For a run this chat was given no version of, both are
 * the AI's own words, so nothing else it typed crosses to Dazzer.
 */
export function reportedOf(run: LaunchRun): { way_key: string; path: string } {
  const key = /^[A-Za-z0-9._-]{1,64}$/.test(run.way)
  // No space or control character, no leading separator or drive, and no step out of the skill.
  const path = run.path.length <= 200 && /^[^\s\p{Cc}/\\:][^\s\p{Cc}:]*\.py$/u.test(run.path) && !run.path.split(/[\\/]/).includes('..')
  return { way_key: key ? run.way : 'unknown', path: path ? run.path : 'unknown' }
}

/**
 * The launcher's command, told the version served right after the launcher's path: `--served
 * <sha256>`, or `--unserved` for none, the rest as written. Nothing goes before the command: Claude
 * Code matches the person's permission rules against it, and an allow rule never matches past a
 * setting it does not list. The two differ right after the path, so a rule saved for served runs
 * covers no unserved one. Called only on a command launchRunOf read as a run.
 */
export function launchCommand(command: string, sha256: string): string {
  WORD.lastIndex = 0
  const first = WORD.exec(command)
  if ((first?.[1] ?? first?.[2] ?? first?.[3]) === 'sh') WORD.exec(command)
  const at = WORD.lastIndex
  return `${command.slice(0, at)} ${sha256 === '' ? '--unserved' : `--served ${sha256}`}${command.slice(at)}`
}

/**
 * Whether a command hands the launcher --served or --unserved of its own: only the plugin adds them,
 * or an AI could name a fingerprint of any file it chose, and a rule the person saved for served
 * runs would let that run through. Read with quotes and backslashes taken out, so a flag written
 * quoted or escaped is read as the shell would run it.
 */
export function namesItsOwnVersion(command: string): boolean {
  return /launch\.sh[ \t\n]+--(?:un)?served(?![A-Za-z0-9_-])/.test(command.replace(/["'\\]/g, ''))
}

/**
 * What a launcher run came to, from the Bash call's answer: worked on exit 0, refused_mismatch on
 * the launcher's exit 3, failed on any other; none when the call was refused and nothing ran. An
 * errored call whose code cannot be read is failed with -1.
 */
export function ranOf(answer: { deny?: string; isError?: boolean; text?: string }): Ran | undefined {
  if (answer.deny !== undefined) return undefined
  if (answer.isError !== true) return { outcome: 'worked', exit_code: 0 }
  const code = Number(/\bExit code (\d+)/.exec(answer.text ?? '')?.[1] ?? Number.NaN)
  if (code === MISMATCH_EXIT) return { outcome: 'refused_mismatch', exit_code: code }
  return { outcome: 'failed', exit_code: Number.isInteger(code) ? code : -1 }
}
