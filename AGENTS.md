# AGENTS.md

This repository holds the plugins that make an AI check a person's Dazzer Brain before answering
and save to it, for six AI tools. How they behave is in
[docs/how-it-works.md](docs/how-it-works.md); why they are built this way is in
[docs/decisions/](docs/decisions/). Read the decisions before changing how the reminders reach a
tool.

This repository is public. Every file, commit message and branch name is public.

## What is where

| Path | What it is |
| --- | --- |
| `source/` | The one place the generated files come from: `manifest.json` (the version, the plugins, what each tool's listing adds), `words.json` (every sentence the plugins say), `own-skills/` (the plugin's own skill, saying what to do with the lines its module adds), `rulebook/` (Dazzer's rulebook as skills, written by Dazzer's own export with `digest.json` naming each file's SHA-256), `directory.json` (the answers for Anthropic's directory submission, which `docs/submission/anthropic.md` is written from) and `directory-facts.json` (what Dazzer serves Anthropic's directory, written by Dazzer's own export and pinned by SHA-256 in `directory.json`, which store/claude's address and both READMEs' tool section are written from). |
| `scripts/generate.mjs` | The generator. Writes every per-tool file from `source/`, and lists them. |
| `plugins/` | What installs on people's machines: `dazzer` and `dazzer-antigravity`. The listings, hook files, README, Copilot instruction file, save prompt, the seven rulebook skills and the plugin's own skill are generated. The shell scripts (`scripts/`, with the hook-input reader both load), Claude Code's module (`hooks/recall.tsx`: the check before each message, the pick-up after a compaction) and its types (`types/`: the contract stands alone, with no import, and the hooks take the shapes they keep from it, so neither is ever a copy of the other) are written by hand; the logos (`assets/`, `.claude-plugin/icon.png`) are Dazzer's design system files, pinned by SHA-256. The generator names them all, refuses any other file there, and refuses a module whose sentences differ from `source/words.json`. |
| `store/dazzer/`, `store/claude/` | The two store copies, for the stores that review plugins by hand, generated in full from `source/manifest.json`'s `store`. Both carry the one plugin's name, version and rulebook skills, Dazzer's one server, a README and the licence, and neither is ever in the Claude store list, `.claude-plugin/marketplace.json`. `store/dazzer/` is the open layout for OpenAI's plugin directory, VS Code's default list and Kiro's registry: `plugin.json` with OpenAI's listing, `mcp.json`, the Claude icon as `assets/logo.png`. It never carries hooks or scripts. `store/claude/` is Anthropic's layout: `.claude-plugin/plugin.json` naming `.claude-plugin/icon.png`, and `.mcp.json`. Anthropic ties a listing to its folder for good, so it has its own folder. It is the whole plugin: `plugins/dazzer`'s module, byte for byte, its types, a hooks file that lists the module alone, and the plugin's own skill ([decision 0008](docs/decisions/0008-the-store-copy-carries-the-reminders.md)); `scripts/checks/check-store-copy.mjs` refuses any script, command or other code there. `store/claude/` is also held to the text rules its reader, Claude's plugin directory, lists in `store.readers`: the words its page refuses (install steps, web addresses outside the README and link fields, hook names and the rest), each a setting with the page's own sentence and, for the ones the module's code trips, an exception for `hooks` and `types`, and `scripts/baseline.mjs` runs Claude Code's `plugin validate --profile directory --strict` on it, as `tests/strict-validate/` does on it and on `plugins/dazzer`. |
| `.claude-plugin/` | The marketplace listing tools install from. Generated. A plugin retired from it stays in `source/manifest.json`'s `retired` list, which writes it into `renames` as removed with `forceRemoveDeletedPlugins`, so Claude Code takes it off people's machines; the generator refuses a retired plugin still offered or still in `plugins/`. |
| `tools.manifest.json` | The install facts in a form a screen can render. The generator rewrites four things in it: the connection's address and name, the text of each reminder sentence, and how often the check-before-answering note arrives in each tool. Everything else is written by hand, including the tool list, what reaches each tool, and the install, sign-in, update and run-log commands, which must match `docs/install.md`. |
| `scripts/baseline.mjs`, `scripts/checks/` | The check script and the checks it runs. Plain Node, no dependencies. |
| `tests/` | Every test. Nothing here installs. |
| `package.json`, `package-lock.json`, `.npmrc` | For working here only: they pin the Claude Code that runs the module's tests, and `.npmrc` keeps Dependabot from writing a lock file that lacks one of its builds. Nothing in them installs with a plugin. |
| `.githooks/` | The check that runs before a push leaves the computer. |
| `docs/` | The install guide, how it works, and the decision records. |
| `.github/` | The workflows, and `CODEOWNERS`, which makes the organisation's maintainer the reviewer of every file. |

## Generated files are never edited by hand

Change `source/`, run `node scripts/generate.mjs`, and commit both. `node scripts/generate.mjs
--check` writes nothing and names any file that differs from what the generator would write; the
check script runs it first. Every sentence the plugins say lives in `source/words.json`. Dazzer's
onboarding confirms an install by finding one of them in what the AI could see, so reword one only
on purpose.

## Run the checks

```sh
npm ci --ignore-scripts
node scripts/baseline.mjs
SHELL_UNDER_TEST=bash node scripts/baseline.mjs --shell-suites
```

- The first line installs the pinned Claude Code the module's tests (`tests/dazzer-plate/`) run
  with. Without it, the check script falls back to `claude` on your PATH and says so.
- The second line is the check script: every check and every test, in one command.
- The third runs the shell tests again under bash. The shipped scripts are POSIX shell and run
  under whatever the person's system shell is: bash in POSIX mode on a Mac, dash on Linux, and the
  two disagree on comparisons a past defect lived on. Never name a shell inside a test; tests take
  it from `SHELL_UNDER_TEST`.
- Any failure fails the run. Every file in `tests/` runs, and a check refuses a test or test data
  under `plugins/`, because everything there installs on people's machines.
- Keep the checks free of dependencies. A check that validates structured data parses it.

## Before the first push

```sh
git config core.hooksPath .githooks
git config --global dazzer.leakKeyFile <the JSON file holding the leak check's key>
```

Everything pushed here is public at once, and stays in the history. With the first line set,
`.githooks/pre-push` runs `scripts/leak-before-push.mjs` before anything is sent: it reads each new
commit's files, file names and message, and the branch name, with the shared leak check at the commit
`gates.yml` pins, and refuses the push when one holds a private name or could not be read. The key
may be in `LEAK_CHECK_KEY` instead. Take a name out of every commit the refusal lists, not only the last.

## All test and example data is invented

Never put a real person's name, work or ids in a test, a fixture, a doc, an example or a commit
message. Everything under `plugins/` ships to every user, and this repository is public.

## How a change ships

1. Open a pull request. CI runs the three lines above, shell lint, a workflow audit and the shared
   workflow lint in the job named **Gates**. The shared leak check and the checklist's keyed mode,
   the only steps handed the organisation's key, run in the job **Keyed reads**, and Gates waits on
   it and fails unless it passed. GitHub's rules on
   `main` require the status check **Gates**, the required workflow
   `.github/workflows/security-scan.yml` (the organisation's security scan) and code scanning by
   **CodeQL**, where errors and security alerts of high or higher block a merge.
2. **Engineer review** is a status set on every pull request, and `main` does not require it. It
   stays pending until someone allowed to merge has reviewed that exact commit, by commenting
   `reviewed` or approving; a new push starts it pending again.
3. Changes meant to reach people bump the version in `source/manifest.json`, then run the
   generator. An installed copy changes only when the version does, so without a bump a fix
   reaches nobody who already installed it.
4. On merge to `main`, a workflow tags `v<version>`, read from `source/manifest.json`, drafts its
   release with its notes, attaches the two plugin files `node scripts/pack.mjs` makes from the
   tagged tree, `dazzer-claude-<version>.zip` and `dazzer-open-<version>.zip`, and only then
   publishes it as the latest release. Last, it moves the
   branch `directory` forward to the tagged commit, never forced: Claude's plugin directory reads
   `store/claude/` from that branch, so it never scans a commit the Gates have not passed, and no
   other workflow here can move it. That last step alone waits for the store's own test (rule 9 below).
   People install from `main` or download a file from the release; nothing else publishes.

## Rules that exist because something broke

1. **No plugin contains a connection**, at any depth, not even for telemetry. A bundled connection
   once replaced people's signed-in connections with signed-out ones, and a second plugin that was
   only a connection gave people two ways in and a hook error on every message. Each tool adds
   Dazzer by its address, in the tool itself. The one exception is the two store copies, which declare
   Dazzer's one server because the stores that review by hand take a plugin with its server:
   `store/dazzer/` is for OpenAI's directory, VS Code and Kiro, and `store/claude/` is the copy filed in
   Anthropic's directory, whose server entry points at the same address as the Dazzer connector, as
   Anthropic asks of a plugin; someone who already has Dazzer connected in Claude doesn't need it.
   Neither is in the Claude store list. `store/claude/` carries the reminders, as a module with no
   script; `store/dazzer/` never does. `scripts/checks/check-store-copy.mjs` holds them to that.
2. **No hook calls a server.** A settings hook that names a server shows a hook error whenever that
   server is not connected. What asks Dazzer is Claude Code's module, which looks first.
3. **Every connection step gives an address Dazzer owns** (`graph.dazzer.io`), never a hostname a
   hosting provider generated, so moving providers never breaks a person's setup. The generator
   refuses a step, or a module, that gives another address than `connection.url`.
4. **Shipped files say when, never what.** Dazzer's rules ship only as the rulebook's skills,
   copied byte for byte from Dazzer's export. Any other file in `plugins/` may say when to reach for
   the Brain and which skill to read, never what the rules say: a copy in other words would survive a
   deploy and drift. `scripts/checks/check-rules-not-restated.mjs` holds the files to it.
5. **The save-prompt script fails open.** Doing nothing is the default; only a comparison that
   succeeded turns it on.
6. **Everything a tool hands a script is untrusted input.** Read named fields, check their shape,
   and confine anything that becomes a file name to the plugin's own folder.
7. **The hooks module is written the way Anthropic's plugin directory reads it.** Its check called
   the plugin not completely readable over a local named `on` and `$` passed to a helper in another
   file. Every function given `$` or `on` lives in the listed module, declared at its top; no other
   name is `$`, `on` or `next`; each registration is `on('event', hook)` on its own line with no
   chained `.catch`, so each hook recovers inside itself with try/catch.
   `scripts/checks/check-module-shape.mjs` holds the module to this.
8. **A release is published only once it holds both plugin files.** This repository has GitHub's
   immutable releases on: a published release takes no file, and its tag can never be used again.
   v1.3.13 was published before its files, its upload was refused, and it can never carry them, so
   the same plugin shipped as the next version. A version published without its files fails the release job,
   and the next version carries them. `tests/release/release-steps.test.mjs` runs the job's steps
   against a fake GitHub that refuses as GitHub does.

9. **What reaches Claude's store has passed the store's own test first.** 1.5.0 was released with every
   check here green, Claude Code's strict directory check included, and the directory refused it: that
   check applies none of the directory's rules for a hooks module, and says so. So the release job moves
   the branch `directory`, the only one the store reads, to a version the directory has tested, those
   files exactly, and passed. A merge and a release on GitHub never wait for it. For each version meant
   for the store: run `node scripts/store-test.mjs rules`, which reads Anthropic's own rules and shows
   what changed since the last version; then `node scripts/store-test.mjs send`, which puts the files on
   the branch `store-test`; somebody signed in to the directory presses Re-validate at the page in
   `source/store-test.json`, which hands nothing in, as the last step before the release; save the whole
   page as text, run `node scripts/store-test.mjs record <page> --read <when it was tested>`, and commit
   what these wrote. Never write a line by hand. **The store
   reads for its policy only once a version is handed in**, and refused 1.5.1 that way after its own
   test had passed it. So an outside model reads the copy first by `tests/store-test/policy-prompt.md`,
   which holds the store's words, and reads 1.5.1 too: one that does not refuse 1.5.1 on both rules says
   nothing. Save its answers and run `node scripts/store-test.mjs policy <its answer on 1.5.1> <its
   answers on this copy> --model <model> --read <when>`; the branch waits for that line as for the
   store's own. What a hook may add is the closed list `source/hook-adds.json`, facts and the person's own
   records alone, and what to do with it is in `source/own-skills/`
   ([decision 0010](docs/decisions/0010-a-hook-states-facts.md)); what the READMEs promise is
   `source/claims.json`, each promise with what shows it; a promising sentence changed since it was last read against the
   code, or one `source/untrue.json` names as untrue in a README, a skill or a manifest, is refused. Recorded after the release, the pass moves the branch
   when it reaches main; until then the job ends green and warns that the store waits. The word "passed" on that page is no pass by itself: it stood over 1.5.0's three
   policy holds. A refusal becomes a rule in `scripts/checks/check-module-shape.mjs` or the check it
   belongs to, seen refusing the refused files, before the repair. A new warning is read, then put right
   or answered in `source/store-test.json`. `scripts/checks/check-store-test.mjs` holds the branch to all
   of this, and each change to the directory's written limits; the rest is on you. A pass counts for the
   days `maxAgeDays` gives, so putting older files back in the store needs a fresh press too.

A new design decision gets one short file of its own in `docs/decisions/`, numbered after the last
one, with its context, the options considered and the outcome. `README.md` stays a landing page: no
history and no mechanism there.
