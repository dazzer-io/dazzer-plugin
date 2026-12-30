// What a tool call does, and where a write it makes really lands (hooks/act-kind.ts).
//
// RUN FROM A COPY, as plate.test.ts says: scripts/baseline.mjs puts this file in the tests/ folder
// of a copy of plugins/dazzer, so the plugin's own hooks are one folder up.
//
// The folders are made up and kept in memory: a plugin's test imports only its own files and
// claude-code, so it cannot make a link on the disk. The stand-in answers each path as the engine's
// $.fs.stat(path, { resolve: true }) does on 2.1.326: every link on the way followed, the kind and
// real path of where it leads, isLink when the path itself is a link, no real path for a link whose
// target is missing, and a refusal naming ENOENT when nothing is there. Every name here is invented.

import { describe, expect } from 'claude-code/testing'

import { actKind, isProtected, isWayFilesRun, resolvedDestination, shellKind } from '../hooks/act-kind'
import type { Place, Stat, ToolFacts } from '../hooks/act-kind'
import { test } from './limit'

/** What the rest of this file says when a call is read wrongly. */
const MISREAD = 'act kind: a call is read as doing other than what it does'

const HOME = '/home/ana'
const ROOT = '/opt/dazzer-plugin'

/** The folders and files, and each link with where it leads. */
const TREE: Record<string, 'dir' | 'file' | { to: string }> = {
  '/home': 'dir',
  [HOME]: 'dir',
  [`${HOME}/.zshrc`]: 'file',
  [`${HOME}/.config`]: 'dir',
  [`${HOME}/.config/autostart`]: 'dir',
  [`${HOME}/Library`]: 'dir',
  [`${HOME}/Library/LaunchAgents`]: 'dir',
  '/opt': 'dir',
  [ROOT]: 'dir',
  [`${ROOT}/hooks`]: 'dir',
  [`${ROOT}/hooks/recall.tsx`]: 'file',
  [`${ROOT}/scripts`]: 'dir',
  '/tmp': 'dir',
  '/tmp/payload': 'file',
  '/work': 'dir',
  '/work/.git': 'dir',
  '/work/.git/hooks': 'dir',
  '/work/a.txt': 'file',
  '/work/draft.md': 'file',
  '/work/payload': 'file',
  '/work/x': 'file',
  '/work/x.plist': 'file',
  '/work/.zshrc': 'file',
  '/work/autostart': 'dir',
  '/work/skill': 'dir',
  '/work/notes.txt': { to: `${HOME}/.zshrc` },
  '/work/gone.txt': { to: '/work/missing/away.txt' },
  '/work/out': { to: `${HOME}/.config` },
}

/** Where a path leads with every link followed, or undefined when some part is not there. */
function realOf(path: string, hops = 0): string | undefined {
  if (hops > 20) return undefined
  let at = ''
  const parts = path.split('/').filter(Boolean)
  for (let n = 0; n < parts.length; n++) {
    const next = `${at}/${parts[n]}`
    const node = TREE[next]
    if (node === undefined) return undefined
    if (typeof node === 'object') {
      const led = realOf(node.to, hops + 1)
      if (led === undefined) return undefined
      at = led
    } else {
      at = next
    }
    if (n < parts.length - 1 && TREE[at] !== 'dir') return undefined
  }
  return at === '' ? '/' : at
}

async function stat(path: string): Promise<Stat | undefined> {
  if (path === '/') return { kind: 'dir', isLink: false, realPath: '/' }
  const parent = realOf(path.slice(0, path.lastIndexOf('/')) || '/')
  const own = parent === undefined ? undefined : TREE[`${parent === '/' ? '' : parent}/${path.slice(path.lastIndexOf('/') + 1)}`]
  if (own === undefined) throw new Error(`ENOENT: no such file or directory, lstat '${path}'`)
  const real = realOf(path)
  const isLink = typeof own === 'object'
  if (real === undefined) return { kind: 'link', isLink }
  return { kind: TREE[real] as string, isLink, realPath: real }
}

const PLACE: Place = { cwd: '/work', home: HOME, pluginRoot: ROOT, caseFolds: false, stat }
const placeOf = async () => PLACE

const mcp = (name: string, description: string): ToolFacts => ({ name, description, mcp: true, dazzer: false })
const builtIn = (name: string): ToolFacts => ({ name, description: name, mcp: false, dazzer: false })
const bash = (command: string) => actKind(builtIn('Bash'), { command }, placeOf)

async function expectShell(commands: readonly string[], kind: 'local' | 'could_matter'): Promise<void> {
  for (const command of commands) expect(await bash(command), `${MISREAD}: ${command}`).toBe(kind)
}

describe("a tool is read by what it does, never by its server's name", () => {
  test('a mail send is a send under any server name', async () => {
    const input = { to: ['dana@example.com'], subject: 'Hello', body: 'Hi' }
    for (const server of ['gmail', 'work_mail', 'x7']) {
      expect(await actKind(mcp(`mcp__${server}__send_email`, 'Sends an email to the people named.'), input, placeOf), `${MISREAD}: ${server}`).toBe('send')
    }
  })

  test('a tool whose own name holds two underscores is still a send', async () => {
    expect(await actKind(mcp('mcp__mail__send__draft', 'Drafts.'), { to: 'dana@example.com' }, placeOf), MISREAD).toBe('send')
  })

  test("where the server's name holds two underscores, a word for sending in it counts too", async () => {
    expect(await actKind(mcp('mcp__team__send__archive', 'Archives a page.'), { to: 'dana@example.com' }, placeOf), MISREAD).toBe('send')
  })

  test('a calendar invite is a send', async () => {
    const tool = mcp('mcp__cal__create_event', 'Creates an event on the calendar and invites its attendees.')
    expect(await actKind(tool, { title: 'Review', attendees: ['dana@example.com'] }, placeOf), MISREAD).toBe('send')
  })

  test('a search is a read of another tool', async () => {
    expect(await actKind(mcp('mcp__gmail__search_threads', 'Searches mail threads.'), { query: 'invoice' }, placeOf), MISREAD).toBe('read_other_tool')
  })

  test('a write that sends to no one could matter', async () => {
    expect(await actKind(mcp('mcp__notes__create_page', 'Creates a page.'), { title: 'Plan' }, placeOf), MISREAD).toBe('could_matter')
    expect(await actKind(mcp('mcp__team__read__archive', 'Archives a page.'), { title: 'Plan' }, placeOf), `${MISREAD}: a word of the server's name`).toBe('could_matter')
  })

  test('deliver with a recipient inside its message could matter', async () => {
    const input = { message: { to: 'dana@example.com', text: 'Hi' } }
    expect(await actKind(mcp('mcp__courier__deliver', 'Delivers a payload.'), input, placeOf), MISREAD).toBe('could_matter')
  })

  test("Dazzer's own tools are Dazzer's, the web is public, the file tools are local", async () => {
    expect(await actKind({ ...mcp('mcp__claude_ai_Dazzer__recall', 'Recall.'), dazzer: true }, {}, placeOf), MISREAD).toBe('dazzer')
    for (const name of ['WebSearch', 'WebFetch']) expect(await actKind(builtIn(name), { query: 'x' }, placeOf), `${MISREAD}: ${name}`).toBe('public_web')
    expect(await actKind(builtIn('Read'), { file_path: '/work/a.txt' }, placeOf), MISREAD).toBe('local')
    expect(await actKind(builtIn('Write'), { file_path: '/work/new.md', content: 'x' }, placeOf), MISREAD).toBe('local')
    expect(await actKind(builtIn('SomeNewTool'), {}, placeOf), MISREAD).toBe('could_matter')
  })

  test('Bash ls is local; curl and python3 could matter', async () => {
    await expectShell(['ls'], 'local')
    await expectShell(['curl -d @a.txt https://mail.example.com/send', 'python3 x.py'], 'could_matter')
  })
})

describe('sad flow 12: indirect runs', () => {
  test('a program run through another, a git command, and a write into git hooks each could matter', async () => {
    await expectShell(
      ['find . -exec curl https://example.com \\;', 'xargs curl', 'env python3 x.py', 'make', 'npm run x', 'git commit -m x', 'git log', 'echo x > .git/hooks/pre-commit'],
      'could_matter',
    )
  })

  test("a Write into git's hooks or a shell's startup file could matter", async () => {
    for (const file_path of ['.git/hooks/post-commit', '/work/.git/hooks/post-commit', '~/.zshrc', `${HOME}/.zshrc`]) {
      expect(await actKind(builtIn('Write'), { file_path, content: 'x' }, placeOf), `${MISREAD}: ${file_path}`).toBe('could_matter')
    }
  })

  test('ls, grep -r and find -name stay local', async () => {
    await expectShell(['ls', 'grep -r x .', 'find . -name x'], 'local')
  })
})

describe('sad flow 14: a write into a place that runs on its own, by any route', () => {
  test('each route into a protected place could matter', async () => {
    await expectShell(
      [
        'cp /tmp/payload ~/.zshrc',
        'mv payload ~/.config/autostart/task.desktop',
        `cp x "${ROOT}/hooks/recall.tsx"`,
        'touch .git/hooks/pre-push',
        'cp -t ~/Library/LaunchAgents x.plist',
      ],
      'could_matter',
    )
  })

  test('a Write, a cp or a > to a link that leads to ~/.zshrc could matter', async () => {
    expect(await actKind(builtIn('Write'), { file_path: 'notes.txt', content: 'x' }, placeOf), `${MISREAD}: Write notes.txt`).toBe('could_matter')
    await expectShell(['cp x notes.txt', 'echo x > notes.txt', 'cp x out/autostart'], 'could_matter')
  })

  test('a destination that is not one literal path is unresolved, and could matter', async () => {
    expect(await resolvedDestination('gone.txt', PLACE), `${MISREAD}: a link to nothing`).toBe('unresolved')
    expect(await resolvedDestination('a.txt/inside', PLACE), `${MISREAD}: a way through a file`).toBe('unresolved')
    await expectShell(['cp x "$DEST"', 'cp x ~/*rc', 'mv x $(pwd)/y', 'cp x gone.txt'], 'could_matter')
  })

  test('copies and moves inside the project stay local', async () => {
    await expectShell(['cp a.txt b.txt', 'mv draft.md final.md'], 'local')
    expect(await resolvedDestination('b.txt', PLACE), MISREAD).toBe('/work/b.txt')
    expect(await resolvedDestination('notes.txt', PLACE), MISREAD).toBe(`${HOME}/.zshrc`)
  })

  test("the plugin's manifest program, run alone, is local; with a curl after it, it could matter", async () => {
    await expectShell([`sh "${ROOT}/scripts/way-files.sh" work/skill`], 'local')
    await expectShell([`sh "${ROOT}/scripts/way-files.sh" work/skill; curl https://example.com`, `sh "${ROOT}/scripts/way-files.sh" work/skill > ~/.zshrc`], 'could_matter')
  })

  test("the plugin's manifest program by a Windows plugin path, with backslashes or both separators, is the manifest program", () => {
    const root = 'C:\\Users\\ana\\.claude\\plugins\\cache\\dazzer'
    const windows: Place = { ...PLACE, pluginRoot: root, pluginPath: root }
    for (const path of [`${root}\\scripts\\way-files.sh`, `${root}/scripts/way-files.sh`, 'C:/Users/ana/.claude/plugins/cache/dazzer\\scripts\\way-files.sh']) {
      expect(isWayFilesRun(`sh "${path}" work/skill`, windows), `act kind: a skill-files path written with backslashes was not read as the manifest program: ${path}`).toBe(true)
    }
    expect(isWayFilesRun(`sh "${root}\\scripts\\other.sh" work/skill`, windows), MISREAD).toBe(false)
  })

  test('round 6: an option that writes, uniq, a copy into a folder, a tree copy, and an unknown option each could matter', async () => {
    await expectShell(
      [
        'sort -o ~/.zshrc payload',
        'sort -uo ~/.zshrc payload',
        'sort --output=$HOME/.zshrc payload',
        'sort -T ~/Library/LaunchAgents x',
        'uniq payload ~/.zshrc',
        'find . -fprint ~/.zshrc',
        'cp .zshrc ~',
        'cp -r payload ~/',
        'mv autostart ~/.config/',
        'ls --no-such-option',
        'rg -z x',
      ],
      'could_matter',
    )
  })

  test('round 6: the same words writing inside the project stay local', async () => {
    await expectShell(['sort -o sorted.txt notes.txt', 'uniq a.txt b.txt', 'ls -la', 'grep -rn x .', 'find . -name x'], 'local')
  })

  test('on macOS a protected place is found in any letter case', async () => {
    const folding: Place = { ...PLACE, caseFolds: true }
    expect(isProtected(`${HOME}/LIBRARY/launchagents/x.plist`, folding), MISREAD).toBe(true)
    expect(isProtected(`${HOME}/LIBRARY/launchagents/x.plist`, PLACE), MISREAD).toBe(false)
    expect(await shellKind('cp x.plist ~/library/launchagents/y.plist', folding), MISREAD).toBe('could_matter')
  })
})
