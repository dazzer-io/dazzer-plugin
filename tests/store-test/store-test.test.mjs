/**
 * @purpose Holds the lock that keeps a copy Claude's store would refuse from ever being released:
 * scripts/checks/check-store-test.mjs, its reader of the store's own test page (scripts/store-test.mjs),
 * and their place in the gates. On 23 Dec 2026 version 1.5.0 was released with every check here green,
 * Claude Code's strict directory check included, and the store refused it. Its page said "Validation
 * passed" of that version too, with "3 policy holds" behind it, so a page is read whole: the pages below
 * have the store's layout, and the words of that day.
 */

import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { copyDigest, judge, limitFindings, repositoryFindings } from "../../scripts/checks/check-store-test.mjs";
import { readPage } from "../../scripts/store-test.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const LETS_IN = "a copy Claude's store has not passed can be released";
const KNOWN = "Mod writes a file that other tools run or obey";
const HOLD = "The directory couldn’t read a use of $ as a plain $.noun.method(...) call";
const scratch = mkdtempSync(join(tmpdir(), "store-test-"));
after(() => rmSync(scratch, { recursive: true, force: true }));

/** The store's test page as it is saved: its two lines on the outcome, the commit, then each finding. */
const page = ({ finished = "passed", summary = "Validation passed: 1 warning", source = "store-test @ e984240 · 7 checks", size = "409 kB", findings = [["Warning", KNOWN]] } = {}) =>
  ["Submit a plugin · Step 1 of 6", "", `Validation finished: ${finished}`, "Validation", summary, "", source, "", "Re-validate", "", "Passed:", "Repository fetched", "", "Passed:", `39 files, ${size}, within the size limits`, "", "Passed with warnings:", "7 skills · 1 mod", "",
    ...findings.flatMap(([kind, title]) => [`${kind}:`, title, "hooks/recall.tsx · line 1240", "", "", "What to do about it.", ""])].join("\n");

const settings = { copy: "store/claude", maxAgeDays: 7, warnings: [{ title: KNOWN, why: "the README says which file" }] };
const NOW = Date.parse("2026-12-25T00:00:00Z");
const pass = (over = {}) => ({ v: 1, copy: "store/claude", digest: "now", commit: "e984240", read: "2026-12-24T18:29:00Z", verdict: "passed", held: [], warnings: [KNOWN], ...over });
const asLines = (...lines) => lines.map((line) => JSON.stringify(line)).join("\n") + "\n";
const said = (over) => judge({ base: "before", head: "now", runs: asLines(pass()), settings, now: NOW, ...over }).map((one) => one.message).join(" | ");

test("a page with nothing but warnings and notes reads as passed, with the commit it tested", () => {
  const read = readPage(page({ findings: [["Warning", KNOWN], ["Note", "Mod writes files"]] }));
  assert.deepEqual([read.verdict, read.commit, read.branch, read.warnings, read.held], ["passed", "e984240", "store-test", [KNOWN], []]);
});

test("the page of the refused 1.5.0, which says Validation passed with policy holds, reads as refused", () => {
  const read = readPage(page({ summary: "Validation passed: 1 warning, 1 policy hold", findings: [["Policy hold", HOLD], ["Warning", KNOWN]] }));
  assert.equal(read.verdict, "refused", LETS_IN);
  assert.deepEqual(read.held, [`Policy hold: ${HOLD}`, "Validation passed: 1 warning, 1 policy hold"]);
});

for (const [what, over] of [
  ["a policy hold the summary leaves out", { findings: [["Policy hold", HOLD], ["Warning", KNOWN]] }],
  ["a hold only the summary names", { summary: "Validation passed: 1 warning, 1 policy hold" }],
  ["a blocking finding", { findings: [["Blocking", HOLD], ["Warning", KNOWN]] }],
  ["a kind of finding nobody has seen", { findings: [["Needs a reviewer", HOLD], ["Warning", KNOWN]] }],
  ["an outcome other than passed", { finished: "failed" }],
  ["a summary other than passed", { summary: "Validation failed" }],
  ["a summary cut from its counts, its findings folded away", { summary: "Validation passed\n13 warnings · 3 policy holds", findings: [] }],
  ["a summary with no counts at all", { summary: "Validation passed", findings: [] }],
  ["a hold whose label lost its colon", { findings: [["Warning", `${KNOWN}\nPolicy hold · hooks/recall.tsx · line 1240`]] }],
  ["a finding that will be refused, its label without a colon", { findings: [["Warning", `${KNOWN}\nWill be refused · hooks/recall.tsx`]] }],
  ["fewer warnings than it counts, so a page saved in part", { summary: "Validation passed: 12 warnings" }],
]) {
  test(`a page with ${what} never reads as passed`, () => {
    const read = readPage(page(over));
    assert.equal(read.verdict, "refused", LETS_IN);
    assert.ok(read.held.length > 0, "it does not say why");
  });
}

test("a page that names no tested commit is no reading at all", () => {
  assert.throws(() => readPage(page({ source: "store-test" })), /names no commit/);
  assert.throws(() => readPage("Sign in to continue"), /names no commit/);
});

test("a page says how large the folder was that the store tested, as the store writes it", () => {
  assert.deepEqual([readPage(page()).size, readPage(page({ size: "393.9 kB" })).size, readPage(page({ size: "1.2 MB" })).size], [{ bytes: 409000, within: 50 }, { bytes: 393900, within: 50 }, { bytes: 1200000, within: 50000 }]);
  assert.throws(() => readPage(page({ size: "some" })), /says no size/);
});

test("a changed copy with its own pass goes through, and so does a change that leaves the copy alone", () => {
  assert.equal(said(), "");
  assert.equal(said({ base: "now", runs: "" }), "");
});

for (const [what, over, why] of [
  ["never tested", { runs: "" }, /has not passed Claude's store's own test/],
  ["whose files passed in another folder", { runs: asLines(pass({ copy: "plugins/dazzer" })) }, /has not passed Claude's store's own test/],
  ["changed since its test", { head: "later" }, /has not passed Claude's store's own test/],
  ["refused by the store", { runs: asLines(pass({ verdict: "refused", held: [`Policy hold: ${HOLD}`] })) }, /refused this copy/],
  ["passed once and refused since", { runs: asLines(pass(), pass({ read: "2026-12-24T20:00:00Z", verdict: "refused", held: ["Policy hold: x"] })) }, /refused this copy/],
  ["called passed with a hold beside it", { runs: asLines(pass({ held: ["Policy hold: x"] })) }, /refused this copy/],
  ["passed longer ago than the setting allows", { now: NOW + 8 * 24 * 3600 * 1000 }, /older than 7 days/],
  ["passed at no time a clock can read", { runs: asLines(pass({ read: "yesterday" })) }, /is not a line/],
  ["passed in the future", { runs: asLines(pass({ read: "2027-01-24T18:29:00Z" })) }, /is not a line/],
  ["passed with a warning nobody has answered", { runs: asLines(pass({ warnings: [KNOWN, "Something new"] })) }, /"Something new"/],
  ["with a record that does not read", { runs: "{" }, /is not a line/],
  ["with nothing to compare against", { base: undefined, runs: "" }, /has not passed Claude's store's own test/],
]) {
  test(`a copy ${what} is refused`, () => assert.match(said(over), why, LETS_IN));
}

test("a release needs the pass whatever main held before, and never for its age", () => {
  assert.match(said({ base: "now", runs: "", isRelease: true }), /has not passed Claude's store's own test/, LETS_IN);
  assert.equal(said({ base: "now", isRelease: true, now: NOW + 90 * 24 * 3600 * 1000 }), "");
});

test("the digest changes with a byte, a name, a file's right to run and a link, and is the same from disk and from a commit", () => {
  const repo = mkdtempSync(join(scratch, "digest-"));
  const git = (...args) => execFileSync("git", ["-C", repo, "-c", "user.name=t", "-c", "user.email=t@example.invalid", ...args], { encoding: "utf8", env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" } });
  const at = (path) => join(repo, "store/claude", path);
  mkdirSync(at("hooks"), { recursive: true });
  writeFileSync(at("hooks/a.ts"), "one");
  writeFileSync(at("icon.png"), Buffer.from([0x89, 0x50, 0xff, 0x01]));
  git("init", "-q");
  git("add", "-A");
  git("commit", "-qm", "x");
  const seen = [copyDigest({ root: repo, copy: "store/claude" })];
  assert.equal(copyDigest({ root: repo, copy: "store/claude", commit: "HEAD" }), seen[0], "disk and commit differ");
  const step = (change) => {
    change();
    const now = copyDigest({ root: repo, copy: "store/claude" });
    assert.ok(!seen.includes(now), `${LETS_IN}: ${change} left the digest as it was`);
    seen.push(now);
  };
  step(() => writeFileSync(at("hooks/a.ts"), "two"));
  step(() => writeFileSync(at("icon.png"), Buffer.from([0x89, 0x50, 0xfe, 0x01])));
  step(() => chmodSync(at("hooks/a.ts"), 0o755));
  step(() => writeFileSync(at("hooks/b.ts"), "two"));
  step(() => symlinkSync("a.ts", at("hooks/c.ts")));
});

test("what the store's written limits would hold is refused before anybody presses its test", () => {
  const root = mkdtempSync(join(scratch, "limits-"));
  const at = (path) => join(root, "store/claude", path);
  mkdirSync(at("hooks"), { recursive: true });
  const git = (...args) => execFileSync("git", ["-C", root, ...args], { env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" } });
  git("init", "-q");
  writeFileSync(join(root, ".gitignore"), ".DS_Store\n");
  const limits = { files: 3, bytes: 10, images: [".png"], systemFiles: [".DS_Store"] };
  const found = () => limitFindings({ root, copy: "store/claude", limits }).map((one) => `${one.file} ${one.message}`).join(" | ");
  writeFileSync(at("icon.png"), Buffer.alloc(40, 0xff));
  writeFileSync(at("hooks/a.ts"), "nine char");
  assert.equal(found(), "", "an image, or a file under the limit, was refused");
  writeFileSync(at("hooks/a.ts"), "ten chars.");
  assert.match(found(), /hooks\/a\.ts is 10 bytes/);
  writeFileSync(at("hooks/a.ts"), Buffer.from([0x61, 0xff]));
  assert.match(found(), /hooks\/a\.ts is not UTF-8/);
  writeFileSync(at("hooks/a.ts"), "a");
  writeFileSync(at(".DS_Store"), "x");
  assert.equal(found(), "", "a file git ignores, which never reaches the store, was refused");
  git("add", "-f", "store/claude/.DS_Store");
  assert.match(found(), /\.DS_Store is a system file/);
  git("rm", "-qf", "store/claude/.DS_Store");
  symlinkSync("a.ts", at("hooks/b.ts"));
  assert.match(found(), /hooks\/b\.ts is a link/);
  writeFileSync(at("hooks/c.ts"), "c");
  assert.match(found(), /holds 4 files/);
});

test("what the store's written limits say of the whole repository is refused, in any folder", () => {
  const limits = { repositoryFiles: 7, repositoryBytes: 100 };
  const found = (files, attributes = {}) => repositoryFindings({ files: files.map((one) => (typeof one === "string" ? { path: one, size: 1 } : one)), attributes, copy: "store/claude", limits }).map((one) => `${one.file} ${one.message}`).join(" | ");
  assert.equal(found(["docs/a.md", "docs/con-text.md", "store/claude/README.md"], { ".gitattributes": "*.sh text eol=lf\n# export-ignore stands here in a comment\n", "docs/.gitattributes": "*.psd filter=lfs\n" }), "", "a sound repository was refused");
  for (const name of ["docs/a:b.md", "docs/a.", "docs/a ", "docs./a.md", "docs/con.md", "PRN", "docs/com1.txt"]) assert.match(found([name]), /a name Windows or macOS cannot hold/, `${LETS_IN}: ${name}`);
  assert.match(found(["docs/Read.md", "docs/read.md"]), /differs only in capitals from docs\/Read\.md/);
  assert.match(found(["Docs/a.md", "docs/b.md"]), /differs only in capitals/);
  assert.match(found(["a"], { "docs/.gitattributes": "docs/* export-ignore\n" }), /docs\/\.gitattributes line 1 says export-ignore/);
  assert.match(found(["a"], { ".gitattributes": "\nversion.txt export-subst\n" }), /line 2 says export-subst/);
  for (const path of [".gitattributes", "store/.gitattributes", "store/claude/hooks/.gitattributes"]) assert.match(found(["a"], { [path]: "*.png filter=lfs diff=lfs\n" }), /says filter/, `${LETS_IN}: ${path}`);
  assert.match(found(["1", "2", "3", "4", "5", "6/7"]), /holds 7 files/);
  assert.match(found([{ path: "a", size: 101 }]), /holds 101 bytes/);
});

test("the lock is one of the gates, and stands in the release job before anything is tagged", () => {
  const gates = readFileSync(join(ROOT, "scripts/baseline.mjs"), "utf8");
  assert.match(gates, /\.\.\.CHECK\("check-store-test"\)/, LETS_IN);
  for (const list of ["REQUIRED", "FOLDER_SUITES"]) assert.match(gates, new RegExp(`const ${list} = \\[[^\\]]*"store-test"`), "these tests could vanish unseen");
  const job = readFileSync(join(ROOT, ".github/workflows/release.yml"), "utf8");
  const lock = job.indexOf('node scripts/checks/check-store-test.mjs --release "v$VERSION"');
  assert.ok(lock > 0 && lock < job.indexOf('git tag -a "v$VERSION"'), LETS_IN);
});

test("the command: a changed copy is refused, its saved page is recorded, and then it passes", () => {
  const repo = join(scratch, "whole");
  const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
  delete env.DAZZER_REPO_ROOT;
  const git = (...args) => execFileSync("git", ["-C", repo, "-c", "user.name=t", "-c", "user.email=t@example.invalid", ...args], { encoding: "utf8", env }).trim();
  const node = (...args) => spawnSync(process.execPath, args, { cwd: repo, encoding: "utf8", env });
  const sizeAt = (commit) => `${git("ls-tree", "-r", "-l", commit, "--", "store/claude").split("\n").reduce((sum, line) => sum + Number(line.split(/\s+/)[3]), 0) / 1000} kB`;
  for (const path of ["scripts", "source", "store/claude", "plugins/dazzer", "tests/store-test"]) cpSync(join(ROOT, path), join(repo, path), { recursive: true });
  git("init", "-q", "--initial-branch=main");
  git("add", "-A");
  git("commit", "-qm", "main");
  git("update-ref", "refs/remotes/origin/main", "HEAD");
  const check = () => node("scripts/checks/check-store-test.mjs");
  assert.equal(check().status, 0, `an unchanged copy is refused: ${check().stdout}`);

  writeFileSync(join(repo, "store/claude/README.md"), "changed\n");
  git("add", "-A");
  git("commit", "-qm", "a change");
  assert.equal(check().status, 1, LETS_IN);
  assert.match(check().stdout, /has not passed Claude's store's own test/);
  assert.equal(node("scripts/checks/check-store-test.mjs", "--release", "v0.0.1").status, 1, LETS_IN);

  const tested = git("rev-parse", "--short=7", "HEAD");
  const known = JSON.parse(readFileSync(join(repo, "source/store-test.json"), "utf8")).warnings[0].title;
  const runs = () => readFileSync(join(repo, "tests/store-test/runs.jsonl"), "utf8");
  const record = (over, ...read) => {
    writeFileSync(join(scratch, "page.txt"), page({ source: `store-test @ ${tested} · 7 checks`, size: sizeAt(tested), findings: [["Warning", known]], ...over }));
    return node("scripts/store-test.mjs", "record", join(scratch, "page.txt"), ...read);
  };
  const now = () => ["--read", new Date().toISOString()];
  const before = runs();
  assert.match(record({ size: "438.4 kB" }, ...now()).stderr, /tested another folder/, `${LETS_IN}: the store tested plugins/dazzer`);
  assert.match(record({}).stderr, /--read/, `${LETS_IN}: an old page counts as read now`);
  assert.match(record({}, "--read", "2026-12-01T00:00:00Z").stderr, /before the commit it tested/);
  assert.match(record({}, "--read", new Date(Date.now() + 3600000).toISOString()).stderr, /still to come/, "a pass dated ahead would outrank every later refusal");
  assert.equal(runs(), before, "a page that is no reading left a line");
  const recorded = record({}, ...now());
  assert.equal(recorded.status, 0, recorded.stderr);
  assert.equal(check().status, 0, check().stdout);
  assert.equal(node("scripts/checks/check-store-test.mjs", "--release", "v0.0.1").status, 0);

  git("add", "-A");
  git("commit", "-qm", "the pass");
  git("tag", "v0.0.2");
  writeFileSync(join(repo, "store/claude/README.md"), "changed again\n");
  git("commit", "-qam", "after the tag");
  assert.equal(node("scripts/checks/check-store-test.mjs", "--release", "v0.0.2").status, 0, "a tag is judged by what is checked out, not by what it holds");
  assert.equal(node("scripts/checks/check-store-test.mjs", "--release", "v0.0.3").status, 1, LETS_IN);
  git("tag", "v0.0.4");
  git("revert", "--no-edit", "HEAD");
  assert.equal(node("scripts/checks/check-store-test.mjs", "--release", "v0.0.4").status, 1, `${LETS_IN}: directory moves to the tag, and the tag holds an untested copy`);

  writeFileSync(join(repo, ".gitattributes"), "tests/** export-ignore\n");
  git("add", "-A");
  assert.match(check().stdout, /\.gitattributes +line 1 says export-ignore/, "a rule on the whole repository is not read");
  assert.equal(node("scripts/checks/check-store-test.mjs", "--release", "v0.0.2").status, 1);
  git("rm", "-qf", ".gitattributes");
  writeFileSync(join(repo, "store/claude/big.md"), "x".repeat(262144));
  assert.match(check().stdout, /big\.md +is 262144 bytes/, "a limit on the copy is not read");
  rmSync(join(repo, "store/claude/big.md"));

  assert.equal(check().status, 0, check().stdout);
  assert.equal(record({ summary: "Validation passed: 1 warning, 1 policy hold", findings: [["Policy hold", HOLD], ["Warning", known]] }, ...now()).status, 1, "a refused page is recorded as if it were fine");
  assert.equal(check().status, 1, LETS_IN);
});

test("send puts what is checked out on the store's test branch, and never needs force", () => {
  const dir = mkdtempSync(join(scratch, "send-"));
  const repo = join(dir, "repo");
  const origin = join(dir, "origin.git");
  const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.invalid", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.invalid" };
  delete env.DAZZER_REPO_ROOT;
  const git = (...args) => execFileSync("git", ["-C", repo, ...args], { encoding: "utf8", env, stdio: ["ignore", "pipe", "ignore"] }).trim();
  const send = () => spawnSync(process.execPath, ["scripts/store-test.mjs", "send"], { cwd: repo, encoding: "utf8", env });
  const branch = () => git("ls-remote", "origin", "refs/heads/store-test").split("\t")[0];
  for (const path of ["scripts", "source", "store/claude"]) cpSync(join(ROOT, path), join(repo, path), { recursive: true });
  execFileSync("git", ["init", "-q", "--bare", origin], { env });
  git("init", "-q", "--initial-branch=main");
  git("add", "-A");
  git("commit", "-qm", "main");
  git("remote", "add", "origin", origin);

  assert.equal(send().status, 0, send().stderr);
  assert.equal(branch(), git("rev-parse", "HEAD"), "a branch that is not there yet does not start at the commit");
  git("checkout", "-q", "-b", "tested");
  writeFileSync(join(repo, "store/claude/README.md"), "tested\n");
  git("commit", "-qam", "tested, then merged as one commit of its own");
  send();
  const old = branch();
  assert.equal(old, git("rev-parse", "HEAD"));

  git("checkout", "-q", "main");
  writeFileSync(join(repo, "store/claude/README.md"), "the next version\n");
  assert.match(send().stderr, /not committed/, "an uncommitted copy would be left behind unseen");
  git("commit", "-qam", "next");
  assert.equal(send().status, 0, send().stderr);
  git("fetch", "-q", "origin", "store-test");
  assert.equal(git("rev-parse", "FETCH_HEAD^{tree}"), git("rev-parse", "HEAD^{tree}"), "the store would test other files");
  git("merge-base", "--is-ancestor", old, "FETCH_HEAD");
  const sent = branch();
  assert.match(send().stdout, /already/);
  assert.equal(branch(), sent, "sending the same files twice moves the branch");
});
