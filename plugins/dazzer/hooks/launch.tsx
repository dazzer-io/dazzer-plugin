// The launcher, as the module sees it: which Bash call is a run of the plugin's own launcher, the
// version Dazzer served of the program it names, and the run's own key for the check on each act.
// Pure: everything that reads the session, a file or Dazzer is in hooks/recall.tsx, the one module,
// which registers the hooks (a plugin lists one module, and only it may take $ or on).
//
// NO ASK OF ITS OWN. scripts/launch.sh proves which bytes run, never what they do. A launcher run is
// told the version Dazzer served of its program and runs only as those bytes; one whose version
// this chat was not given runs told no version, as it is, and is reported with its version unknown.
// The plugin holds neither for a yes: only a rule Dazzer serves does, judging the run (judgeAct) as
// an act that could matter, of one of Dazzer's core skills or the person's own. Its key is then the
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

import { CORE_CARRIED } from './core-carried'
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
 * `sh "<plugin root>/scripts/launch.sh" <skill key> <path in the skill> <file> [args...]`. The
 * launcher's path may be written with backslashes, as on Windows, or with both separators.
 */
export function launchRunOf(command: string, roots: readonly string[]): LaunchRun | undefined {
  const words = wordsOf(command)
  if (words === undefined || words.length < 5 || words[0] !== 'sh') return undefined
  if (!roots.some(root => slashed(words[1]!) === `${slashed(root)}/scripts/launch.sh`)) return undefined
  return { way: words[2]!, path: words[3]!, args: words.slice(4) }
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

const CARRIED = CORE_CARRIED as unknown as { ways: readonly Program[] }

/**
 * The version served of the program at `path` in the skill `way`: from the core the plugin carries
 * for one of Dazzer's core skills, else from Dazzer's answer for the person's own; undefined when
 * this chat was given none, or what it was given is no SHA-256.
 */
export function servedOf(way: string, path: string, programs: readonly Program[], core: readonly Program[] = CARRIED.ways): Served | undefined {
  const skill = core.find(one => one.key === way) ?? programs.find(one => one.key === way)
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

/** The launcher's command, told the version served, empty for none, and where the plugin is. */
export function launchCommand(command: string, sha256: string, root: string): string {
  return `SERVED_SHA256=${sha256} CLAUDE_PLUGIN_ROOT='${root.replaceAll("'", "'\\''")}' ${command}`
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
