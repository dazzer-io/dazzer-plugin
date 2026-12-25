// What a tool call does, read from the call itself, and where a write it makes really lands. The
// guard (hooks/guard.tsx) holds an act by its kind; nothing here takes $ or on: the one module
// (hooks/recall.tsx) hands in a Place, whose `stat` is the engine's own $.fs.stat.
//
// SIX KINDS, NONE OF THEM "OTHER". dazzer, send, read_other_tool, could_matter, local and
// public_web. A call is judged by what it does: an MCP tool by the verbs of its own name and
// description and by its input, never by its server's name, so a mail connector renamed by the
// person is read the same. A shell command is local only when every part of it is one of a short
// list of words that stay on the computer and run nothing else, with options in that word's own
// table; every other command, and every command the reader below cannot read, could matter.
//
// ONE ANSWER TO WHERE A WRITE LANDS. resolvedDestination is the folder guard's real_of, ported:
// ~ and $HOME expanded, a relative path read from the chat's folder, every link on the path
// followed as far as it exists, and the deepest folder that exists read by its real path. The
// file tools and every shell write route (a redirect, an option that writes, uniq's output,
// touch, mkdir, and where cp and mv land) ask it, and isProtected holds the one list of places
// that run on their own. A link the engine cannot follow (its target missing) is unresolved, as
// is any destination that is not one literal path, and an unresolved write is never local.

import type { ActKind } from '../types'

/** What one path is, as the engine's $.fs.stat(path, { resolve: true }) answers it. */
export type Stat = { kind: string; isLink: boolean; realPath?: string }

/** Where the call runs: the chat's folder, the person's home and the plugin's own folder, and how to look at a path. */
export type Place = {
  cwd: string
  home: string | undefined
  /** The plugin's own folder, by its real path. */
  pluginRoot: string
  /** The plugin's own folder as the engine names it, when that is not its real path. */
  pluginPath?: string
  /** On macOS and Windows a path is the same in any letter case. */
  caseFolds: boolean
  /** The path's stat, or undefined when nothing is there; rejects when it cannot be looked at. */
  stat: (path: string) => Promise<Stat | undefined>
}

/** A tool as the chat lists it. */
export type ToolFacts = {
  name: string
  description: string
  mcp: boolean
  /** One of Dazzer's own servers (hooks/plate.tsx, WHICH SERVER IS DAZZER). */
  dazzer: boolean
  /** The engine this release pins reports no annotations; read when one does. */
  annotations?: { readOnlyHint?: boolean }
}

// ---------------------------------------------------------------------------------------------
// MCP TOOLS AND THE BUILT-IN ONES

const SEND_VERBS = ['send', 'reply', 'forward', 'post', 'publish', 'share', 'message', 'invite', 'email', 'schedule']
const READ_VERBS = ['get', 'list', 'read', 'search', 'fetch', 'query', 'find', 'download']
const RECIPIENTS = new Set(['to', 'cc', 'bcc', 'recipients', 'recipient', 'channel', 'chat', 'thread', 'email', 'phone', 'attendees'])

/**
 * The built-in tools that only read or change files on this computer. The Task and Agent tools are
 * here because a sub-agent's own calls reach this module's tool.call hook like any other (the
 * engine stop, checked on 2.1.326). ToolSearch only loads the chat's own tools' schemas, Dazzer's
 * among them, and AskUserQuestion only asks the person; neither reaches outside this computer.
 */
const LOCAL_TOOLS = new Set(['Read', 'Write', 'Edit', 'MultiEdit', 'NotebookEdit', 'Glob', 'Grep', 'LS', 'TodoWrite', 'Skill', 'ExitPlanMode', 'Task', 'Agent', 'ToolSearch', 'AskUserQuestion'])
/** The built-in tools that write a file, and the field naming it. */
const WRITERS: Record<string, string> = { Write: 'file_path', Edit: 'file_path', MultiEdit: 'file_path', NotebookEdit: 'notebook_path' }
const PUBLIC_WEB = new Set(['WebSearch', 'WebFetch'])

/** The words of a name or a description: split at every sign and where a word changes to a capital, lower-cased. */
function wordsIn(text: string): string[] {
  return text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
}

/** Whether any word is one of the verbs, in a form English writes it (sends, sending, shared, queries). */
function hasVerb(words: readonly string[], verbs: readonly string[]): boolean {
  const forms = new Set<string>()
  for (const verb of verbs) {
    const stem = verb.endsWith('e') ? verb.slice(0, -1) : verb
    for (const form of [verb, `${verb}s`, `${verb}es`, `${verb}ed`, `${verb}d`, `${verb}ing`, `${stem}ing`, `${stem}ed`]) forms.add(form)
    if (verb.endsWith('y')) forms.add(`${verb.slice(0, -1)}ies`).add(`${verb.slice(0, -1)}ied`)
  }
  forms.add('sent').add('found').add('getting').add('got')
  return words.some(word => forms.has(word))
}

/** Whether the input, at any depth, names someone to send to. */
function hasRecipient(value: unknown, depth = 0): boolean {
  if (value === null || typeof value !== 'object' || depth > 20) return false
  if (Array.isArray(value)) return value.some(item => hasRecipient(item, depth + 1))
  return Object.entries(value).some(([key, inner]) => RECIPIENTS.has(key.toLowerCase()) || hasRecipient(inner, depth + 1))
}

/**
 * What a call does: one of six kinds. The server's name is not read, but where a tool's full name does not
 * show where the server's ends, a verb of sending in either counts. The place is asked for
 * only when a shell command or a file tool's write must be read against it.
 */
export async function actKind(tool: ToolFacts, input: Record<string, unknown>, placeOf: () => Promise<Place>): Promise<ActKind> {
  if (tool.dazzer) return 'dazzer'
  if (tool.mcp) {
    // Where the server's name ends cannot be told when either holds two underscores: a verb of sending is
    // looked for from the first place it may end, one of reading only from the last.
    const ends = (shape: RegExp) => [...wordsIn(shape.exec(tool.name)?.[1] ?? tool.name), ...wordsIn(tool.description)]
    const words = ends(/^mcp__.+__([A-Za-z0-9_-]+)$/)
    const readOnly = tool.annotations?.readOnlyHint === true
    if (!readOnly && hasVerb(ends(/^mcp__.+?__(.+)$/), SEND_VERBS) && hasRecipient(input)) return 'send'
    if (readOnly || hasVerb(words, READ_VERBS)) return 'read_other_tool'
    return 'could_matter'
  }
  if (PUBLIC_WEB.has(tool.name)) return 'public_web'
  if (tool.name === 'Bash') return typeof input.command === 'string' ? shellKind(input.command, await placeOf()) : 'could_matter'
  if (!LOCAL_TOOLS.has(tool.name)) return 'could_matter'
  const field = WRITERS[tool.name]
  if (field === undefined) return 'local'
  const path = input[field]
  return typeof path === 'string' && (await landsLocally(path, await placeOf())) ? 'local' : 'could_matter'
}

// ---------------------------------------------------------------------------------------------
// WHERE A WRITE LANDS

/** The startup files a shell runs on its own. */
const STARTUP = ['.bashrc', '.zshrc', '.profile', '.bash_profile', '.zprofile', '.zshenv', 'config.fish']
/** The user's crontab, where each system keeps it. */
const CRONTABS = ['/var/spool/cron', '/private/var/spool/cron', '/var/at/tabs', '/private/var/at/tabs', '/usr/lib/cron/tabs']

const fold = (path: string, place: Place) => (place.caseFolds ? path.toLowerCase() : path)
const isUnder = (path: string, root: string) => path === root || path.startsWith(root.endsWith('/') ? root : `${root}/`)
const joined = (folder: string, name: string) => {
  const bare = folder.replace(/\/+$/, '')
  return `${bare}/${name}`
}

/** The concrete places that run on their own; a folder holding one is judged as one. */
function protectedRoots(place: Place): string[] {
  const home = place.home?.replace(/\/+$/, '')
  const inHome = home === undefined ? [] : [...STARTUP.slice(0, -1).map(name => `${home}/${name}`), `${home}/.config/fish/config.fish`, `${home}/Library/LaunchAgents`, `${home}/.config/autostart`]
  return [...inHome, place.pluginRoot, ...CRONTABS].map(root => fold(root, place))
}

/** Whether a real path is a place that runs on its own: git's hooks and config, a shell's startup file, a login item, the crontab, or the plugin's own folder. */
export function isProtected(real: string, place: Place): boolean {
  const path = fold(real, place)
  const parts = path.split('/')
  for (let at = 0; at < parts.length; at++) {
    if (parts[at] !== '.git') continue
    if (parts[at + 1] === 'hooks' || (parts[at + 1] === 'config' && at + 2 === parts.length)) return true
  }
  if (STARTUP.includes(parts[parts.length - 1] ?? '')) return true
  const home = place.home?.replace(/\/+$/, '')
  const roots = [...(home === undefined ? [] : [`${home}/Library/LaunchAgents`, `${home}/.config/autostart`]), place.pluginRoot, ...CRONTABS]
  return roots.some(root => isUnder(path, fold(root, place)))
}

/** Whether a real path is a folder that holds a protected place, so a folder written there could carry one in. */
function holdsProtected(real: string, place: Place): boolean {
  const path = fold(real, place)
  if (path.split('/').includes('.git')) return true
  return protectedRoots(place).some(root => root !== path && isUnder(root, path))
}

/** A path's stat, or undefined when nothing is there; null when it cannot be looked at. */
async function statOf(path: string, place: Place): Promise<Stat | undefined | null> {
  try {
    return await place.stat(path)
  } catch (error) {
    const said = error instanceof Error ? error.message : String(error)
    return /ENOENT|ENOTDIR/.test(said) ? undefined : null
  }
}

/**
 * Where a write to `path` really lands, by its real path, or `unresolved`: ~ and $HOME expanded, a
 * relative path read from the chat's folder, each folder on the way read by its real path, every
 * link followed as far as it exists, and what is not there yet kept as written below the deepest
 * folder that is. A link whose target is missing cannot be followed through the engine, so it is
 * unresolved; so is a path whose way passes through a file.
 */
export async function resolvedDestination(path: string, place: Place): Promise<string | 'unresolved'> {
  let full = path
  const home = place.home
  const homeAt = /^(?:~|\$HOME|\$\{HOME\})(?=\/|$)/.exec(full)
  if (homeAt !== null) {
    if (home === undefined) return 'unresolved'
    full = home + full.slice(homeAt[0].length)
  }
  if (full === '' || full.startsWith('~') || /[\0]/.test(full)) return 'unresolved'
  if (!full.startsWith('/')) full = joined(place.cwd, full)
  const parts = full.split('/').filter(part => part !== '' && part !== '.')
  let at = '/'
  for (let n = 0; n < parts.length; n++) {
    const part = parts[n]!
    if (part === '..') {
      at = at === '/' ? '/' : at.slice(0, at.lastIndexOf('/')) || '/'
      continue
    }
    const step = at === '/' ? `/${part}` : `${at}/${part}`
    const stat = await statOf(step, place)
    if (stat === null) return 'unresolved'
    if (stat === undefined) {
      // Nothing there yet: the rest lands as written below the deepest folder that is.
      let rest = at
      for (const later of parts.slice(n)) {
        if (later === '..') rest = rest === '/' ? '/' : rest.slice(0, rest.lastIndexOf('/')) || '/'
        else rest = rest === '/' ? `/${later}` : `${rest}/${later}`
      }
      return rest
    }
    if (stat.realPath === undefined) return 'unresolved'
    if (stat.kind !== 'dir' && n < parts.length - 1) return 'unresolved'
    at = stat.realPath.replace(/\/+$/, '') || '/'
  }
  return at
}

/** Whether a write to `path` stays local: it resolves, is no protected place and holds none. */
async function landsLocally(path: string, place: Place): Promise<boolean> {
  if (/^\/dev\/(?:tcp|udp)\//.test(path)) return false
  const real = await resolvedDestination(path, place)
  return real !== 'unresolved' && !isProtected(real, place) && !holdsProtected(real, place)
}

/** Whether `path` is an existing folder, by where it really leads. */
async function isFolder(path: string, place: Place): Promise<boolean> {
  const real = await resolvedDestination(path, place)
  if (real === 'unresolved') return false
  const stat = await statOf(real, place)
  return stat?.kind === 'dir'
}

// ---------------------------------------------------------------------------------------------
// READING A SHELL COMMAND
//
// The command is split on ; && || | |& & and new lines, and every $( ), <( ), >( ) and back-quoted
// command inside it is read as a command of its own. A word is literal only when nothing in it is
// left to the shell to expand: quoting is taken away, ~ and $HOME read as the home folder, and any
// other variable, a glob, a brace or a command's output makes it not literal. What the reader
// cannot read (an unclosed quote, a here-document, arithmetic, a subshell) is unreadable.

type Word = { text: string; literal: boolean }
type Redirect = { op: string; target: Word }
type Part = { words: Word[]; redirects: Redirect[] }
type Read = { parts: Part[]; inner: string[] }

/** The index of the `)` closing the `(` at `open`, past quotes and nesting; -1 when it never closes. */
function closingParen(text: string, open: number): number {
  let depth = 0
  for (let i = open; i < text.length; i++) {
    const c = text[i]
    if (c === '\\') {
      i += 1
    } else if (c === "'") {
      const end = text.indexOf("'", i + 1)
      if (end < 0) return -1
      i = end
    } else if (c === '"') {
      for (i += 1; i < text.length && text[i] !== '"'; i++) if (text[i] === '\\') i += 1
      if (i >= text.length) return -1
    } else if (c === '(') {
      depth += 1
    } else if (c === ')') {
      depth -= 1
      if (depth === 0) return i
    }
  }
  return -1
}

/** The index of the back-quote closing the one at `open`; -1 when it never closes. */
function closingTick(text: string, open: number): number {
  for (let i = open + 1; i < text.length; i++) {
    if (text[i] === '\\') i += 1
    else if (text[i] === '`') return i
  }
  return -1
}

/** A command read into its parts, or undefined when it cannot be read. */
function readCommand(command: string, home: string | undefined): Read | undefined {
  const parts: Part[] = []
  const inner: string[] = []
  let part: Part = { words: [], redirects: [] }
  let text = ''
  let literal = true
  let started = false
  let quoted = false
  let redirect: string | undefined
  const s = command

  const endWord = (): boolean => {
    if (!started) return true
    const word = { text, literal }
    if (redirect !== undefined) {
      part.redirects.push({ op: redirect, target: word })
      redirect = undefined
    } else {
      part.words.push(word)
    }
    text = ''
    literal = true
    started = false
    quoted = false
    return true
  }
  const endPart = (): boolean => {
    endWord()
    if (redirect !== undefined) return false
    if (part.words.length > 0 || part.redirects.length > 0) parts.push(part)
    part = { words: [], redirects: [] }
    return true
  }
  /** A $HOME or ${HOME} that opens a word reads as the home folder; any other variable is not literal. */
  const variable = (name: string) => {
    if (name === 'HOME' && text === '' && literal && home !== undefined) text += home
    else literal = false
    started = true
  }
  /** A $( ) or back-quoted command: read on its own, and the word holding it is not literal. */
  const substitution = (from: number, to: number) => {
    inner.push(s.slice(from, to))
    literal = false
    started = true
  }

  for (let i = 0; i < s.length; i++) {
    const c = s[i]!
    const after = s[i + 1]
    if (c === ' ' || c === '\t') {
      endWord()
    } else if (c === '\n' || c === ';') {
      if (!endPart()) return undefined
    } else if (c === '&' && after === '&') {
      if (!endPart()) return undefined
      i += 1
    } else if (c === '|') {
      if (!endPart()) return undefined
      if (after === '|' || after === '&') i += 1
    } else if (c === '&' && after === '>') {
      endWord()
      if (redirect !== undefined) return undefined
      redirect = s[i + 2] === '>' ? '&>>' : '&>'
      i += redirect.length - 1
    } else if (c === '&') {
      if (!endPart()) return undefined
    } else if ((c === '<' || c === '>') && after === '(' && !started) {
      const close = closingParen(s, i + 1)
      if (close < 0) return undefined
      substitution(i + 2, close)
      i = close
    } else if (c === '<' || c === '>') {
      // A number written just before is the stream it redirects, not a word.
      if (started && !quoted && /^\d+$/.test(text) && literal) {
        text = ''
        started = false
      } else {
        endWord()
      }
      if (redirect !== undefined) return undefined
      const op = /^(?:>>|>\||>&|>|<<<|<<|<&|<>|<)/.exec(s.slice(i))![0]
      if (op === '<<') return undefined
      i += op.length - 1
      // A copy of another stream (>&2, 2>&1, <&0, >&-) names no file.
      if ((op === '>&' || op === '<&') && /^\s*(?:\d+|-)(?=$|[\s;&|<>)])/.test(s.slice(i + 1))) {
        const dup = /^\s*(?:\d+|-)/.exec(s.slice(i + 1))![0]
        i += dup.length
        continue
      }
      redirect = op
    } else if (c === '(' || c === ')') {
      return undefined
    } else if (c === '#' && !started) {
      const end = s.indexOf('\n', i)
      i = (end < 0 ? s.length : end) - 1
    } else if (c === '\\') {
      if (after === '\n') {
        i += 1
        continue
      }
      if (after === undefined) return undefined
      text += after
      started = true
      quoted = true
      i += 1
    } else if (c === "'") {
      const end = s.indexOf("'", i + 1)
      if (end < 0) return undefined
      text += s.slice(i + 1, end)
      started = true
      quoted = true
      i = end
    } else if (c === '"') {
      started = true
      quoted = true
      let j = i + 1
      for (; j < s.length && s[j] !== '"'; j++) {
        const d = s[j]!
        if (d === '\\' && j + 1 < s.length && '"\\$`\n'.includes(s[j + 1]!)) {
          if (s[j + 1] !== '\n') text += s[j + 1]
          j += 1
        } else if (d === '$' && s[j + 1] === '(') {
          if (s[j + 2] === '(') return undefined
          const close = closingParen(s, j + 1)
          if (close < 0) return undefined
          substitution(j + 2, close)
          j = close
        } else if (d === '$' && /[A-Za-z_{]/.test(s[j + 1] ?? '')) {
          const name = s[j + 1] === '{' ? /^\{([^}]*)\}/.exec(s.slice(j + 1)) : /^[A-Za-z_][A-Za-z0-9_]*/.exec(s.slice(j + 1))
          if (name === null) return undefined
          variable(name[1] ?? name[0])
          j += name[0].length
        } else if (d === '$' && /[0-9@*#?$!-]/.test(s[j + 1] ?? '')) {
          literal = false
          j += 1
        } else if (d === '`') {
          const close = closingTick(s, j)
          if (close < 0) return undefined
          substitution(j + 1, close)
          j = close
        } else {
          text += d
        }
      }
      if (j >= s.length) return undefined
      i = j
    } else if (c === '$') {
      if (after === '(') {
        if (s[i + 2] === '(') return undefined
        const close = closingParen(s, i + 1)
        if (close < 0) return undefined
        substitution(i + 2, close)
        i = close
      } else if (after === "'") {
        // $'...' quoting turns escapes into characters this reader does not spell out.
        let j = i + 2
        for (; j < s.length && s[j] !== "'"; j++) if (s[j] === '\\') j += 1
        if (j >= s.length) return undefined
        literal = false
        started = true
        i = j
      } else if (after !== undefined && /[A-Za-z_{]/.test(after)) {
        const name = after === '{' ? /^\{([^}]*)\}/.exec(s.slice(i + 1)) : /^[A-Za-z_][A-Za-z0-9_]*/.exec(s.slice(i + 1))
        if (name === null) return undefined
        variable(name[1] ?? name[0])
        i += name[0].length
      } else if (after !== undefined && /[0-9@*#?$!-]/.test(after)) {
        literal = false
        started = true
        i += 1
      } else {
        text += c
        started = true
      }
    } else if (c === '`') {
      const close = closingTick(s, i)
      if (close < 0) return undefined
      substitution(i + 1, close)
      i = close
    } else if (c === '~' && !started) {
      const rest = s.slice(i + 1)
      if ((rest === '' || /^[/\s;&|<>]/.test(rest)) && home !== undefined) {
        text += home
      } else {
        text += c
        literal = false
      }
      started = true
    } else if ('*?[]{}'.includes(c)) {
      text += c
      literal = false
      started = true
    } else {
      text += c
      started = true
    }
  }
  if (!endPart()) return undefined
  return { parts, inner }
}

// ---------------------------------------------------------------------------------------------
// EACH LOCAL WORD'S OWN OPTIONS
//
// Every option a word's GNU (coreutils 9, findutils 4.9, grep 3, diffutils 3), macOS or ripgrep 14
// form accepts, as this reader knows it: f only reads; v takes a value; w writes to its value (a
// destination); x runs a program; t copies or moves a whole tree. A long option is matched whole,
// or by the unambiguous prefix GNU accepts (ripgrep takes none), `--opt=value` split; short
// options cluster (`-uo FILE`, `-oFILE`); `--` ends the options. An option not in its word's table,
// or one that runs a program or walks a tree, makes the part could matter.

type Kind = 'f' | 'v' | 'o' | 'w' | 'x' | 't' | 'T' | 'N'
type Table = { short: Record<string, Kind>; long: Record<string, Kind>; prefix: boolean; numeric?: boolean }

/** A table from short letters by kind and long names by kind. */
function table(short: Partial<Record<Kind, string>>, long: Partial<Record<Kind, string>>, prefix = true, numeric = false): Table {
  const shorts: Record<string, Kind> = {}
  for (const [kind, letters] of Object.entries(short)) for (const letter of letters!) shorts[letter] = kind as Kind
  const longs: Record<string, Kind> = {}
  for (const [kind, names] of Object.entries(long)) for (const name of names!.split(' ').filter(Boolean)) longs[name] = kind as Kind
  return { short: shorts, long: longs, prefix, numeric }
}

const HELP = 'help version'
const TABLES: Record<string, Table> = {
  ls: table(
    { f: '1AaBbCcdFfGgHhiklLmnNOopPqQRrSsUuvxXZ@e%,', v: 'IwTD' },
    {
      f: `all almost-all author escape ignore-backups directory dired file-type full-time group-directories-first no-group human-readable si dereference-command-line dereference-command-line-symlink-to-dir inode kibibytes dereference numeric-uid-gid literal hide-control-chars show-control-chars quote-name reverse recursive size context zero ${HELP}`,
      v: 'block-size format hide indicator-style ignore quoting-style sort time time-style tabsize width',
      o: 'color classify hyperlink',
    },
  ),
  cat: table({ f: 'AbeEnstTuvl' }, { f: `show-all number-nonblank show-ends number squeeze-blank show-tabs show-nonprinting ${HELP}` }),
  head: table({ f: 'qvz', v: 'cn' }, { f: `quiet silent verbose zero-terminated ${HELP}`, v: 'bytes lines' }, true, true),
  tail: table({ f: 'fFqvzr', v: 'cnsb' }, { f: `quiet silent retry verbose zero-terminated ${HELP}`, v: 'bytes lines max-unchanged-stats pid sleep-interval', o: 'follow' }, true, true),
  wc: table({ f: 'clmwL' }, { f: `bytes chars lines words max-line-length ${HELP}`, v: 'files0-from total' }),
  grep: table(
    { f: 'EFGPiyvwxcoqsbHhnTZzlLaIrRUuVJOSp', v: 'efdDABCm' },
    {
      f: `extended-regexp fixed-strings basic-regexp perl-regexp ignore-case no-ignore-case word-regexp line-regexp null-data no-messages invert-match byte-offset line-number line-buffered with-filename no-filename only-matching quiet silent text recursive dereference-recursive files-without-match files-with-matches count initial-tab null binary bz2decompress decompress ${HELP}`,
      v: 'regexp file max-count label binary-files directories devices include exclude exclude-from exclude-dir before-context after-context context',
      o: 'color colour',
    },
  ),
  rg: table(
    { f: 'cFHhiIlLNnopqsSUuvVwx0abP.', v: 'ABCEefgjMmrtTd', x: 'z' },
    {
      f: `binary no-binary block-buffered no-block-buffered byte-offset no-byte-offset case-sensitive column no-column count count-matches crlf no-crlf debug files files-with-matches files-without-match fixed-strings no-fixed-strings follow no-follow glob-case-insensitive no-glob-case-insensitive heading no-heading hidden no-hidden ignore-case ignore-file-case-insensitive no-ignore-file-case-insensitive include-zero no-include-zero invert-match no-invert-match json no-json line-buffered no-line-buffered line-number no-line-number line-regexp max-columns-preview no-max-columns-preview mmap no-mmap multiline no-multiline multiline-dotall no-multiline-dotall no-config no-filename no-ignore ignore no-ignore-dot ignore-dot no-ignore-exclude ignore-exclude no-ignore-files ignore-files no-ignore-global ignore-global no-ignore-messages ignore-messages no-ignore-parent ignore-parent no-ignore-vcs ignore-vcs no-messages messages no-pcre2-unicode pcre2-unicode no-require-git require-git no-unicode unicode null null-data one-file-system no-one-file-system only-matching passthru pcre2 no-pcre2 pcre2-version pretty quiet smart-case stats no-stats stop-on-nonmatch text no-text trace trim no-trim type-list unrestricted vimgrep with-filename word-regexp auto-hybrid-regex no-auto-hybrid-regex no-search-zip no-pre ${HELP}`,
      v: 'after-context before-context color colors context context-separator dfa-size-limit encoding engine field-context-separator field-match-separator file generate glob hyperlink-format iglob ignore-file max-columns max-count max-depth max-filesize path-separator pre-glob regex-size-limit regexp replace sort sortr threads type type-add type-clear type-not',
      x: 'pre hostname-bin search-zip',
    },
    false,
  ),
  sort: table(
    { f: 'bdfghiMnRrVcCmsuz', v: 'kSt', w: 'oT' },
    {
      f: `ignore-leading-blanks dictionary-order ignore-case general-numeric-sort human-numeric-sort ignore-nonprinting month-sort numeric-sort random-sort reverse version-sort merge stable unique zero-terminated debug ${HELP}`,
      v: 'random-source sort batch-size files0-from key buffer-size field-separator parallel',
      o: 'check',
      w: 'output temporary-directory',
      x: 'compress-program',
    },
  ),
  uniq: table({ f: 'cdDiuz', v: 'fsw' }, { f: `count repeated ignore-case unique zero-terminated ${HELP}`, v: 'skip-fields skip-chars check-chars', o: 'all-repeated group' }),
  cut: table({ f: 'nszw', v: 'bcdf' }, { f: `complement only-delimited zero-terminated ${HELP}`, v: 'bytes characters delimiter fields output-delimiter' }),
  tr: table({ f: 'cCdsut' }, { f: `complement delete squeeze-repeats truncate-set1 ${HELP}` }),
  pwd: table({ f: 'LP' }, { f: `logical physical ${HELP}` }),
  mkdir: table({ f: 'pvZ', v: 'm' }, { f: `parents verbose ${HELP}`, v: 'mode', o: 'context' }),
  touch: table({ f: 'acfhm', v: 'drtA' }, { f: `no-create no-dereference ${HELP}`, v: 'date reference time' }),
  cp: table(
    { f: 'bdfiHlLnPpsuvxcXN', v: 'S', t: 'aRr', T: 't', N: 'T' },
    {
      f: `attributes-only copy-contents debug force interactive link dereference no-clobber no-dereference remove-destination strip-trailing-slashes symbolic-link keep-directory-symlink one-file-system verbose ${HELP}`,
      v: 'no-preserve sparse suffix',
      o: 'backup preserve reflink update context',
      t: 'archive recursive',
      T: 'target-directory',
      N: 'no-target-directory',
    },
  ),
  mv: table(
    { f: 'bfinuvhZ', v: 'S', T: 't', N: 'T' },
    { f: `force interactive no-clobber strip-trailing-slashes verbose exchange no-copy debug ${HELP}`, v: 'suffix', o: 'backup update context', T: 'target-directory', N: 'no-target-directory' },
  ),
  diff: table(
    { f: 'abBcdeEfhHiNnpPqrstTuvwyZ', v: 'CDFILSUWxX', x: 'l' },
    {
      f: `normal brief report-identical-files ed rcs side-by-side left-column suppress-common-lines show-c-function expand-tabs initial-tab suppress-blank-empty new-file unidirectional-new-file ignore-case ignore-file-name-case no-ignore-file-name-case ignore-tab-expansion ignore-trailing-space ignore-space-change ignore-all-space ignore-blank-lines text strip-trailing-cr recursive speed-large-files minimal no-dereference ${HELP}`,
      v: 'width show-function-line label tabsize ignore-matching-lines exclude exclude-from starting-file from-file to-file horizon-lines palette line-format old-line-format new-line-format unchanged-line-format old-group-format new-group-format changed-group-format unchanged-group-format',
      o: 'context unified color',
      x: 'paginate',
    },
    true,
    true,
  ),
}
/** Words whose every word is text: no option they take can write or run anything. */
const TEXT_ONLY = new Set(['echo', 'printf'])
/** Words with an option that writes or runs: any word in them the reader cannot spell out could be such an option. */
const STRICT = new Set(['rg', 'sort', 'uniq', 'find', 'cp', 'mv', 'touch', 'mkdir', 'diff'])

/** What a word's arguments came to: the destinations it writes, its operands, its target folder, and whether -T was given. */
type Args = { writes: string[]; operands: string[]; target?: string; noTarget: boolean }

/** A long option's kind, matched whole or by GNU's unambiguous prefix; undefined when it is not in the table. */
function longKind(name: string, tbl: Table): Kind | undefined {
  if (Object.hasOwn(tbl.long, name)) return tbl.long[name]
  if (!tbl.prefix || name === '') return undefined
  const found = Object.keys(tbl.long).filter(long => long.startsWith(name))
  return found.length === 1 ? tbl.long[found[0]!] : undefined
}

/** A word's arguments read against its table; undefined when one is not known, runs a program or walks a tree. */
function argsOf(words: readonly Word[], tbl: Table): Args | undefined {
  const args: Args = { writes: [], operands: [], noTarget: false }
  let ended = false
  for (let n = 0; n < words.length; n++) {
    const word = words[n]!.text
    if (ended || word === '-' || !word.startsWith('-')) {
      args.operands.push(word)
      continue
    }
    if (word === '--') {
      ended = true
      continue
    }
    let kind: Kind | undefined
    let value: string | undefined
    if (word.startsWith('--')) {
      const eq = word.indexOf('=')
      kind = longKind(word.slice(2, eq < 0 ? undefined : eq), tbl)
      if (kind === undefined || kind === 'x' || kind === 't') return undefined
      if (eq >= 0) {
        if (kind === 'f' || kind === 'N') return undefined
        value = word.slice(eq + 1)
      } else if (kind === 'v' || kind === 'w' || kind === 'T') {
        if (n + 1 >= words.length) return undefined
        value = words[++n]!.text
      }
    } else if (tbl.numeric && /^-\d+$/.test(word)) {
      continue
    } else {
      for (let at = 1; at < word.length; at++) {
        kind = tbl.short[word[at]!]
        if (kind === undefined || kind === 'x' || kind === 't') return undefined
        if (kind === 'N') args.noTarget = true
        if (kind === 'f' || kind === 'N' || kind === 'o') continue
        value = word.slice(at + 1)
        if (value === '') {
          if (n + 1 >= words.length) return undefined
          value = words[++n]!.text
        }
        break
      }
    }
    if (kind === 'N') args.noTarget = true
    if (kind === 'w' && value !== undefined) args.writes.push(value)
    if (kind === 'T' && value !== undefined) args.target = value
  }
  return args
}

/** find's leading options, and its primaries by how many words each takes and what it does. */
const FIND_LEADING: Record<string, number> = { '-H': 0, '-L': 0, '-P': 0, '-E': 0, '-X': 0, '-d': 0, '-s': 0, '-x': 0, '-D': 1, '-f': 1 }
const FIND_READS: Record<string, number> = {
  ...Object.fromEntries(
    '-print -print0 -ls -prune -quit -true -false -depth -mount -xdev -noleaf -daystart -follow -ignore_readdir_race -noignore_readdir_race -empty -executable -readable -writable -nouser -nogroup -o -a -or -and -not ! ( ) , -d -x -s'
      .split(' ')
      .map(name => [name, 0]),
  ),
  ...Object.fromEntries(
    '-name -iname -path -ipath -wholename -iwholename -regex -iregex -regextype -type -xtype -size -perm -user -group -uid -gid -links -inum -samefile -newer -anewer -cnewer -amin -cmin -mmin -atime -ctime -mtime -used -maxdepth -mindepth -fstype -lname -ilname -printf -context -Bmin -Bnewer -Btime -flags'
      .split(' ')
      .map(name => [name, 1]),
  ),
}
/** find's primaries that write a file: the first word after each is where. */
const FIND_WRITES: Record<string, number> = { '-fprint': 1, '-fprint0': 1, '-fls': 1, '-fprintf': 2 }

/** find's arguments: the files it writes; undefined when a primary runs a program, deletes, or is not known. */
function findArgs(words: readonly Word[]): string[] | undefined {
  const writes: string[] = []
  let n = 0
  while (n < words.length && Object.hasOwn(FIND_LEADING, words[n]!.text)) n += 1 + FIND_LEADING[words[n]!.text]!
  if (n < words.length && /^-O\d$/.test(words[n]!.text)) n += 1
  while (n < words.length && !/^[-!(),]/.test(words[n]!.text)) n += 1
  for (; n < words.length; n++) {
    const word = words[n]!.text
    if (Object.hasOwn(FIND_WRITES, word)) {
      if (n + 1 >= words.length) return undefined
      writes.push(words[n + 1]!.text)
      n += FIND_WRITES[word]!
    } else if (/^-newer[aBcmt][aBcmt]$/.test(word)) {
      n += 1
    } else if (Object.hasOwn(FIND_READS, word)) {
      n += FIND_READS[word]!
    } else {
      return undefined
    }
  }
  return writes
}

/** A path's last name, for where a copy lands inside a folder; undefined for none (".", ".." or empty). */
function lastName(path: string): string | undefined {
  const name = path.replace(/\/+$/, '').split('/').pop()
  return name === undefined || name === '' || name === '.' || name === '..' ? undefined : name
}

/** Every place a cp or mv writes: each landing path, and for mv each source it takes away. */
async function copyLandings(args: Args, isMove: boolean, place: Place): Promise<string[] | undefined> {
  let sources: string[]
  let landings: string[]
  if (args.target !== undefined) {
    sources = args.operands
    if (sources.length === 0) return undefined
    const names = sources.map(lastName)
    if (names.some(name => name === undefined)) return undefined
    landings = names.map(name => joined(args.target!, name!))
  } else if (args.noTarget) {
    if (args.operands.length !== 2) return undefined
    sources = args.operands.slice(0, 1)
    landings = args.operands.slice(1)
  } else {
    if (args.operands.length < 2) return undefined
    const dest = args.operands[args.operands.length - 1]!
    sources = args.operands.slice(0, -1)
    if (sources.length > 1 || (await isFolder(dest, place))) {
      const names = sources.map(lastName)
      if (names.some(name => name === undefined)) return undefined
      landings = names.map(name => joined(dest, name!))
    } else {
      landings = [dest]
    }
  }
  return isMove ? [...landings, ...sources] : landings
}

/** A path with every backslash a slash, and no slash at its end: one spelling for either separator, as launchRunOf reads it. */
const slashed = (path: string) => path.replaceAll('\\', '/').replace(/\/+$/, '')

/**
 * The plugin's own manifest program run on one folder, with nothing chained: `sh "<plugin root>/scripts/way-files.sh" <path>`.
 * The program's path may be written with backslashes, as on Windows, or with both separators.
 */
export function isWayFilesRun(command: string, place: Place): boolean {
  const split = readCommand(command, place.home)
  if (split === undefined || split.inner.length > 0 || split.parts.length !== 1) return false
  const [part] = split.parts
  const words = part!.words
  return (
    part!.redirects.length === 0 &&
    words.length === 3 &&
    words.every(word => word.literal) &&
    words[0]!.text === 'sh' &&
    [place.pluginRoot, place.pluginPath].some(root => root !== undefined && slashed(words[1]!.text) === `${slashed(root)}/scripts/way-files.sh`) &&
    !words[2]!.text.startsWith('-')
  )
}

/** Whether one part of a command stays on this computer. */
async function partIsLocal(part: Part, place: Place): Promise<boolean> {
  for (const { op, target } of part.redirects) {
    if (op === '<' || op === '<<<' || op === '<&') continue
    if (!target.literal || !(await landsLocally(target.text, place))) return false
  }
  if (part.words.length === 0) return true
  const [head, ...rest] = part.words
  if (!head!.literal) return false
  const word = head!.text
  if (TEXT_ONLY.has(word)) return true
  if (word === 'find') {
    if (rest.some(one => !one.literal)) return false
    const writes = findArgs(rest)
    if (writes === undefined) return false
    for (const path of writes) if (!(await landsLocally(path, place))) return false
    return true
  }
  const tbl = Object.hasOwn(TABLES, word) ? TABLES[word] : undefined
  if (tbl === undefined) return false
  if (STRICT.has(word) && rest.some(one => !one.literal)) return false
  const args = argsOf(rest, tbl)
  if (args === undefined) return false
  const writes = [...args.writes]
  if (word === 'touch' || word === 'mkdir') writes.push(...args.operands)
  if (word === 'uniq' && args.operands.length > 1) writes.push(args.operands[1]!)
  if (word === 'cp' || word === 'mv') {
    const landings = await copyLandings(args, word === 'mv', place)
    if (landings === undefined) return false
    writes.push(...landings)
  }
  for (const path of writes) if (!(await landsLocally(path, place))) return false
  return true
}

/**
 * `local` only when every part of the command, and every command inside it, starts with one of the
 * words above, carries only options in that word's table, and writes only where a write stays
 * local; else `could_matter`. The plugin's own manifest program, run exactly so, is local.
 */
export async function shellKind(command: string, place: Place): Promise<'local' | 'could_matter'> {
  if (isWayFilesRun(command, place)) return 'local'
  const split = readCommand(command, place.home)
  if (split === undefined) return 'could_matter'
  for (const inner of split.inner) if ((await shellKind(inner, place)) !== 'local') return 'could_matter'
  for (const part of split.parts) if (!(await partIsLocal(part, place))) return 'could_matter'
  return 'local'
}
