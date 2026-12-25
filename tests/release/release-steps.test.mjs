/**
 * @purpose Holds the release job to the order GitHub's immutable releases need: a release is drafted,
 * both plugin files are attached, and only then is it published, since a published release takes no
 * file and its tag can never be used again. On 14 Dec 2026 the job published v1.3.13 first, its upload
 * was refused, and that version can never be downloaded with its files.
 *
 * Each case runs the run: blocks of .github/workflows/release.yml, in file order, on a fresh git
 * repository under the system's temporary folder holding this tree's tracked files, whose origin is a
 * bare repository beside it, so every push lands there. A fake gh, first on the PATH, keeps the
 * releases in a JSON file and refuses as GitHub does; nothing here reaches GitHub.
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { POLICY, POLICY_PROMPT, RUNS, SETTINGS, copyDigest, textDigest } from "../../scripts/checks/check-store-test.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const WORKFLOW = ".github/workflows/release.yml";
const FAILS = "the release job publishes a release before both plugin files are attached";
const VERSION = JSON.parse(readFileSync(join(ROOT, "source", "manifest.json"), "utf8")).version;
const TAG = `v${VERSION}`;
const FILES = [`dazzer-claude-${VERSION}.zip`, `dazzer-open-${VERSION}.zip`];
/** GitHub's own words when a file is uploaded to a published release, read on the 14 Dec 2026 run. */
const IMMUTABLE = "HTTP 422: Cannot upload assets to an immutable release.";

const scratch = mkdtempSync(join(tmpdir(), "dazzer-release-steps-"));
after(() => rmSync(scratch, { recursive: true, force: true }));

/**
 * The fake gh. It knows only the release commands the job may use, acts on them as GitHub does with
 * immutable releases on, and fails naming any other command, so the job cannot reach past it.
 */
const FAKE_GH = String.raw`
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";

const STATE = process.env.FAKE_GH_STATE;
const state = JSON.parse(readFileSync(STATE, "utf8"));
const save = () => writeFileSync(STATE, JSON.stringify(state, null, 2) + "\n");
const die = (message) => { process.stderr.write(message + "\n"); process.exit(1); };

const VALUED = new Set(["--repo", "--title", "--notes-start-tag", "--json", "--jq", "--notes"]);
const [group, command, ...rest] = process.argv.slice(2);
const flags = {};
const positional = [];
for (let i = 0; i < rest.length; i++) {
  const arg = rest[i];
  if (VALUED.has(arg)) flags[arg] = rest[++i];
  else if (arg.startsWith("--") && arg.includes("=")) flags[arg.slice(0, arg.indexOf("="))] = arg.slice(arg.indexOf("=") + 1);
  else if (arg.startsWith("--")) flags[arg] = "true";
  else positional.push(arg);
}
const known = ["create", "view", "upload", "edit"];
if (group !== "release" || !known.includes(command)) die("fake gh: gh " + process.argv.slice(2).join(" ") + " is not a command this fake knows");
if (flags["--repo"] !== process.env.GITHUB_REPOSITORY) die("fake gh: gh release " + command + " named no --repo " + process.env.GITHUB_REPOSITORY);
const [tag, ...files] = positional;
const release = state.releases[tag];

/** A published release keeps the files it held at that moment, which is all it will ever hold. */
const publish = (r, latest) => {
  r.isDraft = false;
  state.publishes.push({ tag, assets: r.assets.map((a) => a.name) });
  if (latest) state.latest = tag;
};
const attach = (r, file) => {
  if (!existsSync(file)) die("fake gh: no such file " + file);
  const name = basename(file);
  if (r.assets.some((a) => a.name === name)) die("HTTP 422: Validation Failed: asset " + name + " already exists");
  r.assets.push({ name });
};

if (command === "view") {
  if (!release) die("release not found");
  const shown = { tagName: tag, isDraft: release.isDraft, isImmutable: !release.isDraft, assets: release.assets };
  if (!flags["--json"]) { process.stdout.write("title:\t" + tag + "\n"); process.exit(0); }
  const jq = spawnSync("jq", ["-r", flags["--jq"] ?? "."], { input: JSON.stringify(shown), encoding: "utf8" });
  process.stdout.write(jq.stdout);
  process.stderr.write(jq.stderr);
  process.exit(jq.status ?? 1);
}
if (command === "create") {
  if (release) die("HTTP 422: Validation Failed: tag_name already exists");
  if (flags["--verify-tag"]) {
    const remote = spawnSync("git", ["ls-remote", "--tags", "origin", "refs/tags/" + tag], { encoding: "utf8" });
    if (!remote.stdout.trim()) die("tag " + tag + " doesn't exist in the repo, aborting due to --verify-tag flag");
  }
  const draft = flags["--draft"] === "true";
  if (draft && flags["--latest"] === "true") die("fake gh: a draft cannot be marked latest");
  const r = { isDraft: true, assets: [] };
  state.releases[tag] = r;
  for (const file of files) attach(r, file);
  if (!draft) publish(r, flags["--latest"] === "true");
  save();
  process.exit(0);
}
if (!release) die("release not found");
if (command === "upload") {
  if (!release.isDraft) {
    state.refused.push({ tag, files });
    save();
    die(${JSON.stringify(IMMUTABLE)});
  }
  for (const file of files) attach(release, file);
  save();
  process.exit(0);
}
if (command === "edit") {
  if (flags["--draft"] !== "false") die("fake gh: gh release edit is known only as --draft=false");
  if (!release.isDraft) die("HTTP 422: Cannot modify an immutable release.");
  publish(release, flags["--latest"] === "true");
  save();
  process.exit(0);
}
`;

/** Every run: block of the workflow in file order, each with the name of its step. */
function runBlocks() {
  const lines = readFileSync(join(ROOT, WORKFLOW), "utf8").split("\n");
  const blocks = [];
  let name = "(unnamed step)";
  for (let i = 0; i < lines.length; i++) {
    const step = lines[i].match(/^\s*- (?:name: (.*)|uses: )/);
    if (step) name = step[1] ?? "(unnamed step)";
    const run = lines[i].match(/^(\s*)(?:- )?run:(.*)$/);
    if (!run) continue;
    assert.equal(run[2].trim(), "|", `${WORKFLOW}: the step "${name}" has a run: that is not a | block, which this test cannot read`);
    const indent = run[1].length;
    const body = [];
    while (i + 1 < lines.length && (lines[i + 1].trim() === "" || lines[i + 1].search(/\S/) > indent)) body.push(lines[++i]);
    const cut = Math.min(...body.filter((l) => l.trim()).map((l) => l.search(/\S/)));
    const text = body.map((l) => l.slice(cut)).join("\n").trimEnd() + "\n";
    // Every value reaches a block through env, so a block run here means what it means on GitHub.
    assert.ok(!text.includes("${{"), `${WORKFLOW}: the step "${name}" puts a \${{ }} value into its script; hand it in through env`);
    blocks.push({ name, text });
    name = "(unnamed step)";
  }
  assert.ok(blocks.length > 0, `${WORKFLOW} has no run: block`);
  return blocks;
}

const git = (cwd, ...args) => {
  const r = spawnSync("git", args, { cwd, encoding: "utf8", env: gitEnv() });
  assert.equal(r.status, 0, `git ${args.join(" ")} failed: ${r.stderr}`);
  return r.stdout.trim();
};
/** No setting of this machine reaches a run: no signing, no address rewritten to a real remote. */
const gitEnv = () => ({ ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" });

/** The store's own test of this tree's copy and an outside model's reading of it by the store's policy, as scripts/store-test.mjs writes them. */
function storeTest(repo, verdict) {
  const { copy, policy } = JSON.parse(readFileSync(join(ROOT, SETTINGS), "utf8"));
  const digest = copyDigest({ root: repo, copy });
  const line = { v: 1, copy, digest, commit: "the tree under test", read: new Date().toISOString(), verdict, rulesRead: new Date().toISOString(), held: verdict === "passed" ? [] : ["Policy hold: made up"], warnings: [] };
  const reading = { v: 1, copy, digest, read: new Date().toISOString(), model: "made up", prompt: textDigest(readFileSync(join(ROOT, POLICY_PROMPT), "utf8")), readers: 2, blocked: [], control: { digest: policy.refused, ruleA: "block", ruleB: "block" } };
  writeFileSync(join(repo, RUNS), verdict === undefined ? "" : `${JSON.stringify(line)}\n`);
  writeFileSync(join(repo, POLICY), `${JSON.stringify(reading)}\n`);
}

/** A fresh repository holding this tree's tracked files as they stand, one commit on main, a bare origin. */
function setUp(name, releases = {}, storeTested = "passed") {
  const dir = join(scratch, name);
  const repo = join(dir, "repo");
  const origin = join(dir, "origin.git");
  const bin = join(dir, "bin");
  mkdirSync(repo, { recursive: true });
  mkdirSync(bin);
  const tracked = spawnSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8" }).stdout.split("\0").filter(Boolean);
  for (const file of tracked) {
    if (!existsSync(join(ROOT, file))) continue;
    mkdirSync(dirname(join(repo, file)), { recursive: true });
    cpSync(join(ROOT, file), join(repo, file), { verbatimSymlinks: true });
  }
  git(dir, "init", "--quiet", "--bare", "--initial-branch=main", origin);
  git(repo, "init", "--quiet", "--initial-branch=main");
  storeTest(repo, storeTested === "never" ? undefined : storeTested);
  git(repo, "add", "-A");
  git(repo, "-c", "user.name=Release test", "-c", "user.email=release-test@example.invalid", "commit", "--quiet", "-m", "the tree under test");
  git(repo, "remote", "add", "origin", origin);
  git(repo, "push", "--quiet", "origin", "main");

  writeFileSync(join(bin, "fake-gh.mjs"), FAKE_GH);
  writeFileSync(join(bin, "gh"), `#!/bin/sh\nexec "${process.execPath}" "${join(bin, "fake-gh.mjs")}" "$@"\n`);
  chmodSync(join(bin, "gh"), 0o755);
  const stateFile = join(dir, "releases.json");
  writeFileSync(stateFile, JSON.stringify({ releases, publishes: [], refused: [], latest: null }, null, 2) + "\n");
  return { dir, repo, origin, bin, stateFile };
}

/** The job as Actions runs it: each block under bash -e, the first failing one stopping the job. */
function runJob(c) {
  const output = join(c.dir, "github-output");
  writeFileSync(output, "");
  // Only what Actions would give the job: nothing of the calling run reaches it. baseline.mjs sets
  // DAZZER_REPO_ROOT to the real checkout, and pack.mjs, handed it, wrote the zips there instead.
  const env = {
    HOME: process.env.HOME,
    ...(process.env.TMPDIR ? { TMPDIR: process.env.TMPDIR } : {}),
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_NOSYSTEM: "1",
    PATH: `${c.bin}:${process.env.PATH}`,
    VERSION,
    GH_TOKEN: "dummy-token-for-the-fake-gh",
    GH_CONFIG_DIR: join(c.dir, "gh-config"),
    GITHUB_REPOSITORY: "dazzer-io/dazzer-plugin",
    GITHUB_OUTPUT: output,
    GITHUB_SHA: git(c.repo, "rev-parse", "HEAD"),
    FAKE_GH_STATE: c.stateFile,
  };
  let log = "";
  for (const block of runBlocks()) {
    const r = spawnSync("bash", ["-e", "-c", block.text], { cwd: c.repo, env, encoding: "utf8" });
    const said = `${r.stdout}${r.stderr}`;
    log += `--- ${block.name}\n${said}`;
    if (r.status !== 0) return { ok: false, step: block.name, said: said.trim(), log };
  }
  return { ok: true, log };
}

const stateOf = (c) => JSON.parse(readFileSync(c.stateFile, "utf8"));
const refOf = (c, ref) => spawnSync("git", ["--git-dir", c.origin, "rev-parse", "--verify", "--quiet", ref], { encoding: "utf8", env: gitEnv() }).stdout.trim();
const tagCommit = (c) => refOf(c, `refs/tags/${TAG}^{commit}`);

const fresh = setUp("nothing-released");

test(`(a) nothing released yet: ${TAG} is published holding both plugin files, then directory moves to it`, () => {
  const run = runJob(fresh);
  assert.ok(run.ok, `${FAILS}: the step "${run.step}" failed, saying:\n${run.said}`);
  const s = stateOf(fresh);
  assert.deepEqual(s.refused, [], `${FAILS}: an upload was refused: ${JSON.stringify(s.refused)}`);
  assert.equal(s.releases[TAG]?.isDraft, false, `${FAILS}: ${TAG} was never published`);
  assert.deepEqual(s.publishes.map((p) => p.tag), [TAG], `${FAILS}: ${TAG} was published ${s.publishes.length} times`);
  assert.deepEqual([...s.publishes[0].assets].sort(), [...FILES].sort(), `${FAILS}: at the moment it was published ${TAG} held ${JSON.stringify(s.publishes[0].assets)}`);
  assert.equal(s.latest, TAG, `${TAG} was published without being marked latest`);
  assert.ok(tagCommit(fresh), `the origin holds no tag ${TAG}`);
  assert.equal(refOf(fresh, "refs/heads/directory"), tagCommit(fresh), "the origin's directory branch is not at the tagged commit");
});

test(`(b) the same job run again after (a) passes and changes nothing`, () => {
  const before = { state: readFileSync(fresh.stateFile, "utf8"), refs: git(fresh.origin, "for-each-ref") };
  const run = runJob(fresh);
  assert.ok(run.ok, `a second run at ${TAG} failed at "${run.step}", saying:\n${run.said}`);
  assert.equal(readFileSync(fresh.stateFile, "utf8"), before.state, "a second run changed the releases");
  assert.equal(git(fresh.origin, "for-each-ref"), before.refs, "a second run moved a branch or tag on the origin");
});

test(`(c) a draft left by a failed run holding one file: the other is attached, then it is published and directory moves`, () => {
  const c = setUp("draft-with-one-file", { [TAG]: { isDraft: true, assets: [{ name: FILES[0] }] } });
  const run = runJob(c);
  assert.ok(run.ok, `${FAILS}: the step "${run.step}" failed on a draft holding ${FILES[0]}, saying:\n${run.said}`);
  const s = stateOf(c);
  assert.deepEqual(s.refused, [], `an upload was refused: ${JSON.stringify(s.refused)}`);
  assert.equal(s.releases[TAG].isDraft, false, `the draft ${TAG} was never published`);
  assert.deepEqual([...s.publishes[0].assets].sort(), [...FILES].sort(), `at the moment it was published ${TAG} held ${JSON.stringify(s.publishes[0].assets)}`);
  assert.equal(refOf(c, "refs/heads/directory"), tagCommit(c), "the origin's directory branch is not at the tagged commit");
});

test(`(d) a published release holding no files, as v1.3.13 is: the job fails saying so and directory stays`, () => {
  const c = setUp("published-without-files", { [TAG]: { isDraft: false, assets: [] } });
  const run = runJob(c);
  assert.equal(run.ok, false, `the job passed with ${TAG} published and holding no plugin files:\n${run.log}`);
  assert.match(run.said, new RegExp(`${TAG.replace(/\./g, "\\.")} is locked without its plugin files and the next version must carry them`), `the job failed at "${run.step}" without saying ${TAG} is locked without its files:\n${run.said}`);
  assert.equal(refOf(c, "refs/heads/directory"), "", "directory moved to a version that has no plugin files");
});

for (const [what, storeTested] of [["never tested by Claude's store", "never"], ["refused by Claude's store", "refused"]]) {
  test(`(e) a version whose store copy was ${what}: people on GitHub get it, directory stays, and its pass moves directory`, () => {
    const c = setUp(`store-${storeTested}`, {}, storeTested);
    const run = runJob(c);
    assert.equal(refOf(c, "refs/heads/directory"), "", `a version ${what} reached the branch Claude's store reads`);
    assert.equal(stateOf(c).releases[TAG]?.isDraft, false, "a repair for people who install from GitHub waits for the store's test");
    if (storeTested === "never") {
      assert.ok(run.ok, `a version that only waits for its test looks like a broken release:\n${run.log}`);
      assert.match(run.log, /^::warning title=Claude's store::/m, "nobody is told that the store waits");
    } else {
      assert.deepEqual([run.ok, run.step], [false, "Move the directory branch to it, once the store has passed it"], `a refusal is not heard:\n${run.log}`);
    }

    storeTest(c.repo, "passed");
    git(c.repo, "add", "-A");
    git(c.repo, "-c", "user.name=Release test", "-c", "user.email=release-test@example.invalid", "commit", "--quiet", "-m", "the store's pass");
    const again = runJob(c);
    assert.ok(again.ok, `its pass was recorded and the job still failed at "${again.step}", saying:\n${again.said}`);
    assert.equal(refOf(c, "refs/heads/directory"), tagCommit(c), "the pass recorded after the release did not move directory");
  });
}
