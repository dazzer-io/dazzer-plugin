#!/usr/bin/env node
/**
 * @purpose Reads what a push would make public for private names, before it leaves the computer.
 * The shared leak check reads this repository on GitHub, once the text is already public and in the
 * history for good; twice a private repository's name went out that way. .githooks/pre-push runs this,
 * switched on with `git config core.hooksPath .githooks`.
 *
 * It takes the commits the remote does not hold yet, and reads every file each one changed (a name
 * added in one commit and taken out in the next still goes public), the files' names, the commit's
 * message and the name of the branch or tag. It matches them with the shared check itself, dazzer-io/
 * .github/leak-check at the commit gates.yml pins, fetched once by that commit into the git folder, so
 * this repository holds no second copy of the rules and accepts exactly what GitHub's check accepts.
 *
 * The list is keyed. The key is LEAK_CHECK_KEY, or the `key` in the JSON file the git setting
 * dazzer.leakKeyFile names. With no key, or no scanner, or anything it could not read, it refuses the
 * push and says why: a check that read nothing must never pass as clean. What it prints names the
 * commit, the file and the line, never the name it found.
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPOSITORY = "dazzer-io/dazzer-plugin";
const SHARED = "https://github.com/dazzer-io/.github";
const WORKFLOW = ".github/workflows/gates.yml";
const NOTHING = /^0+$/;
const SUBMODULE = "160000";

/** git run in `cwd`; its output as text, or as bytes when `input` is given. Throws git's last line. */
function git(cwd, args, { input, env = process.env } = {}) {
  const run = spawnSync("git", args, { cwd, input, env, maxBuffer: 1 << 30, ...(input === undefined ? { encoding: "utf8" } : {}) });
  if (run.error) throw run.error;
  if (run.status !== 0) throw new Error(String(run.stderr).trim().split("\n").pop() || `git ${args[0]} failed`);
  return run.stdout;
}

/** The commit of the shared .github that gates.yml runs its leak check at. */
function pinOf(root) {
  const pin = readFileSync(join(root, WORKFLOW), "utf8").match(/uses:\s*dazzer-io\/\.github\/leak-check@([0-9a-f]{40})\b/)?.[1];
  if (!pin) throw new Error(`${WORKFLOW} pins no leak check at a full commit`);
  return pin;
}

/** The folder holding the shared leak check at the pinned commit, fetched the first time it is needed. */
export function scannerFolder(root) {
  const pin = pinOf(root);
  const kept = join(resolve(root, git(root, ["rev-parse", "--git-common-dir"]).trim()), "dazzer-leak-check");
  const folder = join(kept, pin);
  if (existsSync(folder)) return folder;
  mkdirSync(kept, { recursive: true });
  const scratch = mkdtempSync(join(kept, "fetching-"));
  // Git hands a hook the pushing repository's own GIT_DIR, which would send this fetch into it.
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^GIT_(DIR|WORK_TREE|INDEX_FILE|COMMON_DIR|OBJECT_DIRECTORY|PREFIX)$/.test(name)));
  try {
    git(scratch, ["init", "--quiet"], { env });
    git(scratch, ["fetch", "--quiet", "--depth=1", SHARED, pin], { env });
    git(scratch, ["checkout", "--quiet", "FETCH_HEAD", "--", "leak-check"], { env });
    // Moved into place whole, so a fetch cut short never leaves half a scanner behind.
    if (!existsSync(folder)) renameSync(join(scratch, "leak-check"), folder);
  } catch (error) {
    throw new Error(`the shared leak check could not be fetched (${error.message})`);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
  return folder;
}

function keyOf(root) {
  if (process.env.LEAK_CHECK_KEY) return process.env.LEAK_CHECK_KEY;
  const setting = spawnSync("git", ["config", "--type=path", "dazzer.leakKeyFile"], { cwd: root, encoding: "utf8" });
  const file = setting.status === 0 ? setting.stdout.trim() : "";
  if (!file) throw new Error("no key: set LEAK_CHECK_KEY, or name the JSON file that holds it with git config --global dazzer.leakKeyFile <file>");
  let key;
  try {
    ({ key } = JSON.parse(readFileSync(file, "utf8")));
  } catch {
    throw new Error("no key: the file dazzer.leakKeyFile names could not be read as JSON");
  }
  if (typeof key !== "string" || !key) throw new Error("no key: the file dazzer.leakKeyFile names holds no key");
  return key;
}

/**
 * The files a commit brought, as { blob, path }. A merge is read as what differs from every parent
 * (-c): text written while resolving it. What it took whole from a parent is that parent's commit.
 */
function filesOf(root, commit) {
  const fields = git(root, ["diff-tree", "-r", "-c", "--root", "--raw", "-z", "--no-renames", "--no-abbrev", "--no-commit-id", commit]).split("\0");
  const files = [];
  for (let i = 0; i + 1 < fields.length; i += 2) {
    const parents = fields[i].match(/^:+/)[0].length;
    const meta = fields[i].slice(parents).split(" ");
    const mode = meta[parents];
    const blob = meta[2 * parents + 1];
    if (!NOTHING.test(blob) && mode !== SUBMODULE) files.push({ blob, path: fields[i + 1] });
  }
  return files;
}

/** What the push would make public and must not, each as a line that never repeats the name. */
async function findingsIn(root, remote, pushed) {
  const folder = scannerFolder(root);
  const load = (file) => import(pathToFileURL(join(folder, file)).href);
  const [scan, { loadList }] = await Promise.all([load("scan.mjs"), load("hashes.mjs")]);
  const known = scan.loadKnown(join(folder, "known.json"));
  const match = scan.matcher(loadList(join(folder, "hashes.json"), keyOf(root)), { roles: known.roles });
  const personal = (text, path) => scan.personal(text, path, { known, repository: REPOSITORY });
  const said = [];
  const say = (where, found) => { for (const f of found) said.push(`${scan.data(where)}${f.line ? `, line ${f.line}` : ""}: ${scan.WHAT[f.kind]}`); };

  const commits = new Set();
  for (const { local, ref } of pushed) {
    const short = ref.replace(/^refs\/(?:heads|tags)\//, "");
    say(`the name of the branch or tag ${match.hide(short)}`, match.names(short));
    if (git(root, ["cat-file", "-t", local]).trim() === "tag") say(`the message of the tag ${match.hide(short)}`, match(git(root, ["cat-file", "tag", local]), ""));
    for (const commit of git(root, ["rev-list", local, "--not", `--remotes=${remote}`]).split("\n").filter(Boolean)) commits.add(commit);
  }

  const files = [...commits].flatMap((commit) => filesOf(root, commit).map((file) => ({ commit, ...file })));
  const blobs = [...new Set(files.map((file) => file.blob))];
  const texts = blobs.length ? scan.readBatch(git(root, ["cat-file", "--batch"], { input: `${blobs.join("\n")}\n` })) : new Map();
  const found = files.flatMap(({ commit, blob, path }) => {
    const read = texts.get(blob);
    if (!read) throw new Error(`a file of commit ${commit.slice(0, 12)} could not be read`);
    return [...scan.matchTexts(match, read, path), ...scan.matchTexts(personal, read, path), ...match.names(path)].map((f) => ({ ...f, commit }));
  });
  // The commit is on its way into the history, so it is judged as GitHub's check judges the history.
  for (const f of scan.classifyHistory(found, known, REPOSITORY, match.hide).fresh) {
    say(`commit ${f.commit.slice(0, 12)}, ${f.in === "name" ? "the name of " : ""}${match.hide(f.path)}`, [f]);
  }
  for (const commit of commits) say(`commit ${commit.slice(0, 12)}, its message`, match(git(root, ["log", "-1", "--format=%B", commit]), ""));
  return { said, commits: commits.size };
}

async function main() {
  const remote = process.argv[2] ?? "";
  // One line for each ref pushed: its name here, its commit here, its name there, its commit there.
  const pushed = readFileSync(0, "utf8").split("\n").filter(Boolean).map((line) => line.split(" ")).map(([, local, ref]) => ({ local, ref })).filter(({ local }) => !NOTHING.test(local));
  if (!pushed.length) return 0;
  const refuse = (why) => { process.stderr.write(`push refused, nothing was sent: ${why}\n`); return 1; };
  try {
    const { said, commits } = await findingsIn(git(process.cwd(), ["rev-parse", "--show-toplevel"]).trim(), remote, pushed);
    if (said.length) return refuse(`it would make a private name public.\n  ${said.join("\n  ")}\nTake it out of every commit named here, not only the last one, and push again.`);
    process.stdout.write(`private names: none in what this push adds (new commits read: ${commits})\n`);
    return 0;
  } catch (error) {
    return refuse(`it could not be read for private names: ${error.message}`);
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) process.exitCode = await main();
