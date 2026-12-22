/**
 * @purpose Really pushes, from throwaway repositories to a throwaway remote, and sees .githooks/
 * pre-push refuse every way a private name can go public: in a file, in a commit whose name a later
 * commit took out, in a merge's own resolution, in a file's name, in a commit message, in a branch
 * name. Then it sees a clean push, an accepted old commit and a deleted branch go through, and a push
 * nobody could read refused. After each refusal the remote must hold nothing of the push.
 *
 * The scanner is the shared one at the commit gates.yml pins, fetched as the hook fetches it; the key,
 * the list and every name here are invented. Git's own insteadOf setting sends the hook's fetch to a
 * local stand-in for dazzer-io/.github holding that scanner beside the invented list.
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { scannerFolder } from "../../scripts/leak-before-push.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const KEY = "an-invented-key-for-this-test";
const REPO = "quiet-otter-ledger";
const PERSON = "Marla Quenby";
const NOT_REFUSED = "the push was not refused";

const scanner = scannerFolder(ROOT);
const { oneWay, keyCheck } = await import(pathToFileURL(join(scanner, "hashes.mjs")).href);
const scratch = mkdtempSync(join(tmpdir(), "dazzer-leak-before-push-"));
after(() => rmSync(scratch, { recursive: true, force: true }));

const clean = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_") && name !== "LEAK_CHECK_KEY"));
let made = 0;

/** A repository with this one's hook switched on, its remote, and the stand-in for the shared .github. */
function world() {
  const at = join(scratch, String(made += 1));
  const [work, remote, shared] = ["work", "remote.git", "shared"].map((name) => join(at, name));
  for (const dir of [work, remote, shared]) mkdirSync(dir, { recursive: true });
  const config = join(at, "gitconfig");
  writeFileSync(config, `[user]\n\tname = Test\n\temail = test@example.com\n[init]\n\tdefaultBranch = main\n[url "${pathToFileURL(shared).href}"]\n\tinsteadOf = https://github.com/dazzer-io/.github\n`);
  const env = { ...clean, GIT_CONFIG_GLOBAL: config, GIT_CONFIG_NOSYSTEM: "1" };
  const run = (cwd, args, more = {}) => spawnSync("git", args, { cwd, encoding: "utf8", env: { ...env, ...more } });
  const git = (cwd, ...args) => {
    const done = run(cwd, args);
    assert.equal(done.status, 0, `git ${args.join(" ")}: ${done.stderr}`);
    return done.stdout.trim();
  };
  const write = (path, text) => { mkdirSync(dirname(join(work, path)), { recursive: true }); writeFileSync(join(work, path), text); };
  const commit = (message) => { git(work, "add", "-A"); git(work, "commit", "--quiet", "--allow-empty", "-m", message); return git(work, "rev-parse", "HEAD"); };

  git(remote, "init", "--quiet", "--bare");
  git(shared, "init", "--quiet");
  git(work, "init", "--quiet");
  git(work, "remote", "add", "origin", remote);
  git(work, "config", "core.hooksPath", ".githooks");
  for (const file of [".githooks/pre-push", "scripts/leak-before-push.mjs"]) cpSync(join(ROOT, file), join(work, file), { recursive: true });
  chmodSync(join(work, ".githooks/pre-push"), 0o755);

  /** The stand-in's list, and its commit written where the hook reads the pin. */
  const share = (findings = []) => {
    for (const file of ["scan.mjs", "hashes.mjs"]) cpSync(join(scanner, file), join(shared, "leak-check", file));
    writeFileSync(join(shared, "leak-check", "hashes.json"), JSON.stringify({ keyCheck: keyCheck(KEY), repositories: [oneWay(REPO, KEY)], people: [oneWay(PERSON, KEY)], addresses: [] }));
    writeFileSync(join(shared, "leak-check", "known.json"), JSON.stringify({ findings }));
    git(shared, "add", "-A");
    git(shared, "commit", "--quiet", "-m", "the stand-in's list");
    write(".github/workflows/gates.yml", `      - uses: dazzer-io/.github/leak-check@${git(shared, "rev-parse", "HEAD")}\n`);
  };
  share();
  write("README.md", "Nothing private here.\n");
  commit("A first commit");

  const push = (refs = ["main"], more = { LEAK_CHECK_KEY: KEY }) => run(work, ["push", "origin", ...refs], more);
  const served = () => git(remote, "for-each-ref", "--format=%(refname:short) %(objectname)");
  return { work, shared, git: (...args) => git(work, ...args), write, commit, share, push, served };
}

/** The push is refused, the remote is as it was, and the refusal says `words` and repeats no name. */
function refused(w, words, refs, more) {
  const before = w.served();
  const done = w.push(refs, more);
  assert.notEqual(done.status, 0, `${NOT_REFUSED}: ${done.stdout}${done.stderr}`);
  assert.equal(w.served(), before, `${NOT_REFUSED}: the remote changed`);
  assert.match(done.stderr, words);
  for (const name of [REPO, PERSON]) assert.ok(!`${done.stdout}${done.stderr}`.includes(name), "the refusal repeats the private name");
}

function passes(w, refs) {
  const done = w.push(refs);
  assert.equal(done.status, 0, done.stderr);
}

test("a file naming a private repository is refused, by commit, file and line", () => {
  const w = world();
  w.write("docs/notes.md", `One.\nCopied from ${REPO}.\n`);
  const commit = w.commit("Add the notes");
  refused(w, new RegExp(`commit ${commit.slice(0, 12)}, docs/notes\\.md, line 2: a private repository name`));
});

test("a name one commit added and the next took out is refused: both go public", () => {
  const w = world();
  passes(w);
  w.write("notes.md", `Thanks to ${PERSON}.\n`);
  const commit = w.commit("Add the notes");
  w.write("notes.md", "Thanks.\n");
  w.commit("Take the name out");
  refused(w, new RegExp(`commit ${commit.slice(0, 12)}, notes\\.md, line 1: a private person's name`));
});

test("a name written only while resolving a merge is refused", () => {
  const w = world();
  w.git("checkout", "--quiet", "-b", "side");
  w.write("side.md", "Side.\n");
  w.commit("The side");
  w.git("checkout", "--quiet", "main");
  w.write("main.md", "Main.\n");
  w.commit("The main");
  w.git("merge", "--quiet", "--no-commit", "side");
  w.write("side.md", `Side, from ${REPO}.\n`);
  const commit = w.commit("Bring the side in");
  refused(w, new RegExp(`commit ${commit.slice(0, 12)}, side\\.md, line 1`));
});

test("a private name in a file's name, a commit message or a branch name is refused", () => {
  const file = world();
  file.write(`docs/${REPO}/notes.md`, "Nothing.\n");
  file.commit("Add the notes");
  refused(file, /the name of docs\/\[hidden\]\/notes\.md: a private repository name/);

  const message = world();
  message.commit(`Copied the words from ${REPO}`);
  refused(message, /its message, line 1: a private repository name/);

  const branch = world();
  branch.git("branch", `sync-${REPO}`);
  refused(branch, /the name of the branch or tag \[hidden\]: a private repository name/, [`sync-${REPO}`]);
});

test("a clean push and a deleted branch go through", () => {
  const w = world();
  passes(w, ["main", "main:refs/heads/second"]);
  assert.match(w.served(), /^main /m);
  passes(w, ["--delete", "second"]);
  assert.doesNotMatch(w.served(), /second/);
});

test("an old commit the shared check accepts goes through, and the same name in another commit does not", () => {
  const w = world();
  w.write("notes.md", `Copied from ${REPO}.\n`);
  const old = w.commit("Add the notes");
  w.write("notes.md", "Copied.\n");
  w.commit("Take the name out");
  refused(w, new RegExp(old.slice(0, 12)));
  w.share([{ repository: "dazzer-io/dazzer-plugin", commit: old, path: "notes.md", kind: "repositories", hash: oneWay(REPO, KEY) }]);
  passes(w);
  w.write("notes.md", `Copied from ${REPO} again.\n`);
  w.commit("Put it back");
  refused(w, /notes\.md, line 1: a private repository name/);
});

test("a push nobody could read is refused, and says why", () => {
  const w = world();
  refused(w, /no key: set LEAK_CHECK_KEY/, ["main"], {});
  refused(w, /the key does not match the list/, ["main"], { LEAK_CHECK_KEY: "another-key" });
  rmSync(w.shared, { recursive: true, force: true });
  w.write(".github/workflows/gates.yml", `      - uses: dazzer-io/.github/leak-check@${"0123456789".repeat(4)}\n`);
  refused(w, /the shared leak check could not be fetched/);
});

test("the key is read from the file git's setting names", () => {
  const w = world();
  const file = join(w.shared, "key.json");
  writeFileSync(file, JSON.stringify({ key: KEY }));
  w.git("config", "dazzer.leakKeyFile", file);
  const done = w.push(["main"], {});
  assert.equal(done.status, 0, done.stderr);
  assert.ok(readFileSync(file, "utf8").includes(KEY) && !`${done.stdout}${done.stderr}`.includes(KEY), "the key was printed");
});
