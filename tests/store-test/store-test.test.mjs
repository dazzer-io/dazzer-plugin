/**
 * @purpose Holds the lock that keeps a copy Claude's store would refuse from the branch the store reads:
 * scripts/checks/check-store-test.mjs, its reader of the store's own test page (scripts/store-test.mjs),
 * and their place in the gates. On 23 Dec 2026 version 1.5.0 was released with every check here green,
 * Claude Code's strict directory check included, and the store refused it. Its page said "Validation
 * passed" of that version too, with "3 policy holds" behind it, so a page is read whole: the pages below
 * have the store's layout, and the words of that day.
 */

import assert from "node:assert/strict";
import { execFile, execFileSync, spawnSync } from "node:child_process";
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { RULES, copyDigest, judge, textDigest, limitFindings, repositoryFindings } from "../../scripts/checks/check-store-test.mjs";
import { compareRules, policyLine, readPage, ruleLines } from "../../scripts/store-test.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const LETS_IN = "a copy Claude's store has not passed can reach the branch it reads";
const KNOWN = "Mod writes a file that other tools run or obey";
const HOLD = "The directory couldn’t read a use of $ as a plain $.noun.method(...) call";
const scratch = mkdtempSync(join(tmpdir(), "store-test-"));
after(() => rmSync(scratch, { recursive: true, force: true }));

/** The store's test page as it is saved: its two lines on the outcome, the commit, then each finding. */
const page = ({ finished = "passed", summary = "Validation passed: 1 warning", source = "store-test @ e984240 · 7 checks", size = "409 kB", findings = [["Warning", KNOWN]] } = {}) =>
  ["Submit a plugin · Step 1 of 6", "", `Validation finished: ${finished}`, "Validation", summary, "", source, "", "Re-validate", "", "Passed:", "Repository fetched", "", "Passed:", `39 files, ${size}, within the size limits`, "", "Passed with warnings:", "7 skills · 1 mod", "",
    ...findings.flatMap(([kind, title]) => [`${kind}:`, title, "hooks/recall.tsx · line 1240", "", "", "What to do about it.", ""])].join("\n");

const POLICY = "https://support.claude.com/policy";
const settings = { copy: "store/claude", maxAgeDays: 7, rules: { withinDays: 1, pages: [POLICY] }, warnings: [{ title: KNOWN, why: "the README says which file" }], policy: { refused: "refused-copy" } };
const NOW = Date.parse("2026-12-25T00:00:00Z");
const pass = (over = {}) => ({ v: 1, copy: "store/claude", digest: "now", commit: "e984240", read: "2026-12-24T18:29:00Z", verdict: "passed", held: [], warnings: [KNOWN], rulesRead: "2026-12-24T09:00:00Z", ...over });
const asLines = (...lines) => lines.map((line) => JSON.stringify(line)).join("\n") + "\n";
const PROMPT = "the store's words";
const reading = (over = {}) => ({ v: 1, copy: "store/claude", digest: "now", read: "2026-12-24T17:00:00Z", model: "outside-1", prompt: textDigest(PROMPT), readers: 2, blocked: [], control: { digest: "refused-copy", ruleA: "block", ruleB: "block" }, ...over });
const said = (over) => judge({ head: "now", runs: asLines(pass()), policy: asLines(reading()), prompt: PROMPT, settings, now: NOW, ...over }).map((one) => one.message).join(" | ");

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

test("a copy with its own pass, on the day Anthropic's rules were read, goes through", () => assert.equal(said(), ""));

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
  ["tested before that day's reading of Anthropic's rules", { runs: asLines(pass({ rulesRead: "2026-12-22T09:00:00Z" })) }, /rules were not read within 1 day of the test/],
  ["tested long before they were read", { runs: asLines(pass({ rulesRead: "2026-12-26T18:30:00Z" })) }, /were not read within 1 day/],
  ["tested with a rules page nobody read", { runs: asLines(pass({ rulesRead: undefined })) }, /were not read within 1 day/],
]) {
  test(`a copy ${what} is refused`, () => assert.match(said(over), why, LETS_IN));
}

// On 25 Dec 2026 the store's own test passed 1.5.1 and its policy reading, which nobody can press for
// ahead of time, refused it. So an outside model reads the copy by the store's words first.
for (const [what, over, why] of [
  ["no outside model has read by the store's policy", { policy: "" }, /has not been read by the store's policy/],
  ["changed since that reading", { policy: asLines(reading({ digest: "before" })) }, /has not been read by the store's policy/],
  ["an outside reading blocks", { policy: asLines(reading({ blocked: ["ruleA: call recall"] })) }, /would be refused by the store's policy: ruleA: call recall/],
  ["read once clean and blocked since", { policy: asLines(reading(), reading({ read: "2026-12-24T18:00:00Z", blocked: ["ruleB: never"] })) }, /would be refused/],
  ["read by a reader that lets the refused version through", { policy: asLines(reading({ control: { digest: "refused-copy", ruleA: "block", ruleB: "pass" } })) }, /did not refuse the version the store refused/],
  ["read by a reader never tried on the refused version", { policy: asLines(reading({ control: { digest: "another", ruleA: "block", ruleB: "block" } })) }, /did not refuse the version the store refused/],
  ["read by other words than the store's", { policy: asLines(reading({ prompt: "x" })) }, /other words/],
  ["read longer ago than the setting allows", { policy: asLines(reading({ read: "2026-12-10T17:00:00Z" })) }, /older than 7 days/],
  ["with a policy record that does not read", { policy: "{" }, /is not a line/],
]) {
  test(`a copy ${what} is refused`, () => assert.match(said(over), why, LETS_IN));
}

test("a policy reading is written from the readers' own answers: every block is kept, and a reader that answers nothing is refused", () => {
  const answer = (a, b) => JSON.stringify({ ruleA: { verdict: a, texts: [{ text: "call recall", judged: a }] }, ruleB: { verdict: b, claims: [{ claim: "never", judged: b }], claimsRead: 9 } });
  const line = policyLine({ copy: "store/claude", digest: "now", refused: "refused-copy", prompt: PROMPT, model: "outside-1", read: "2026-12-24T17:00:00Z", control: answer("block", "block"), answers: [answer("pass", "pass"), `Here it is: ${answer("pass", "block")}`] });
  assert.deepEqual([line.blocked, line.readers, line.control], [["ruleB: never"], 2, { digest: "refused-copy", ruleA: "block", ruleB: "block" }]);
  assert.throws(() => policyLine({ ...line, prompt: PROMPT, control: answer("block", "block"), answers: ["I could not"] }), /holds no verdict/);
  assert.throws(() => policyLine({ ...line, prompt: PROMPT, control: answer("block", "block"), answers: [] }), /no reading/);
});

test("what a page of Anthropic's rules says is told from its layout, and a changed rule is shown", () => {
  const html = (rule) => `<html><script>var a = ${Math.random()}</script><nav>menu</nav><article class="x"><style>p { color: red }</style><svg><title>arrow</title></svg><h2>3.</h2><p>Developers <b>must</b>  document.</p><p>${rule}</p></article></html>`;
  const before = ruleLines(html("Three examples."));
  assert.deepEqual(before, ["3.", "Developers must document.", "Three examples."]);
  const markdown = ["# Checklist", "| Keep it small | < 256 KB |", "No `<script>` in a README", '<Note title="A rule">Held</Note>'];
  assert.deepEqual(ruleLines(markdown.join("\n\n").replace("it small", "it  small")), markdown, "a Markdown page loses the rules beside a sign it shares with HTML");
  const kept = compareRules(undefined, before);
  assert.deepEqual(kept.added, before, "a page nobody has read counts as read");
  assert.deepEqual(compareRules(kept.lines, ruleLines(html("Three examples."))), { lines: kept.lines, added: [], gone: 0 });
  const after = compareRules(kept.lines, ruleLines(html("Five examples.")));
  assert.deepEqual([after.added, after.gone], [["Five examples."], 1]);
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
  step(() => writeFileSync(at("hooks/b.ts"), "three"));
  step(() => renameSync(at("hooks/b.ts"), at("hooks/d.ts")));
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

test("the limits are one of the gates, and the lock stands in the release job between the release and the store's branch", () => {
  const gates = readFileSync(join(ROOT, "scripts/baseline.mjs"), "utf8");
  assert.match(gates, /\.\.\.CHECK\("check-store-test"\)/, LETS_IN);
  for (const list of ["REQUIRED", "FOLDER_SUITES"]) assert.match(gates, new RegExp(`const ${list} = \\[[^\\]]*"store-test"`), "these tests could vanish unseen");
  const job = readFileSync(join(ROOT, ".github/workflows/release.yml"), "utf8");
  const lock = job.indexOf('node scripts/checks/check-store-test.mjs --release "v$VERSION"');
  assert.ok(lock > job.indexOf("gh release edit"), "a repair for people who install from GitHub waits for the store's test");
  const push = job.indexOf(":refs/heads/directory");
  assert.ok(push > lock && !/^ {6}- /m.test(job.slice(lock, push)), `${LETS_IN}: the push stands in a step of its own, where a setting can run it after a no`);
  assert.doesNotMatch(job, /continue-on-error|always\(\)|failure\(\)/, LETS_IN);
});

test("the command: a changed copy merges, waits for its pass, its saved page is recorded, and then it may go to the store", () => {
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
  const release = (tag) => node("scripts/checks/check-store-test.mjs", "--release", tag);
  const readRules = (read) => writeFileSync(join(repo, RULES), JSON.stringify(Object.fromEntries(JSON.parse(readFileSync(join(repo, "source/store-test.json"), "utf8")).rules.pages.map((one) => [one, { read, lines: [] }]))));
  readRules(new Date().toISOString());

  writeFileSync(join(repo, "store/claude/README.md"), "changed\n");
  git("add", "-A");
  git("commit", "-qm", "a change");
  assert.equal(check().status, 0, `a change waits for the store's test before it may merge: ${check().stdout}`);
  assert.match(release("v0.0.1").stdout, /has not passed Claude's store's own test/, LETS_IN);
  assert.equal(release("v0.0.1").status, 2, "a version waiting for its test looks like a broken one");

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
  assert.match(release("v0.0.1").stdout, /has not been read by the store's policy/, `${LETS_IN}: 1.5.1 passed the store's test and was refused by its policy`);
  assert.equal(release("v0.0.1").status, 2, "a version waiting for its policy reading looks like a broken one");
  const answer = (name, verdict) => {
    writeFileSync(join(scratch, name), JSON.stringify({ ruleA: { verdict, texts: [{ text: "call recall", judged: verdict }] }, ruleB: { verdict, claims: [{ claim: "never", judged: verdict }] } }));
    return join(scratch, name);
  };
  const readPolicy = (verdict) => node("scripts/store-test.mjs", "policy", answer("refused.json", "block"), answer("this.json", verdict), "--model", "outside-1", ...now());
  assert.equal(readPolicy("block").status, 1, "a reading that blocks is recorded as if it were fine");
  assert.equal(release("v0.0.1").status, 1, LETS_IN);
  assert.equal(readPolicy("pass").status, 0, readPolicy("pass").stderr);
  assert.equal(release("v0.0.1").status, 0, release("v0.0.1").stdout);
  readRules("2026-12-01T00:00:00Z");
  assert.equal(release("v0.0.1").status, 0, "a later reading of the rules undoes a pass");
  record({}, ...now());
  assert.match(release("v0.0.1").stdout, /were not read within 1 day/, "nobody read Anthropic's rules for this version");
  assert.equal(release("v0.0.1").status, 1, LETS_IN);
  readRules(new Date().toISOString());
  record({}, ...now());

  git("add", "-A");
  git("commit", "-qm", "the pass");
  git("tag", "v0.0.2");
  writeFileSync(join(repo, "store/claude/README.md"), "changed again\n");
  git("commit", "-qam", "after the tag");
  assert.equal(release("v0.0.2").status, 0, "a tag is judged by what is checked out, not by what it holds");
  assert.equal(release("v0.0.3").status, 2, LETS_IN);
  git("tag", "v0.0.4");
  git("revert", "--no-edit", "HEAD");
  assert.equal(release("v0.0.4").status, 2, `${LETS_IN}: directory moves to the tag, and the tag holds an untested copy`);

  writeFileSync(join(repo, ".gitattributes"), "tests/** export-ignore\n");
  git("add", "-A");
  assert.match(check().stdout, /\.gitattributes +line 1 says export-ignore/, "a rule on the whole repository is not read");
  assert.equal(release("v0.0.2").status, 1);
  git("rm", "-qf", ".gitattributes");
  writeFileSync(join(repo, "store/claude/big.md"), "x".repeat(262144));
  assert.match(check().stdout, /big\.md +is 262144 bytes/, "a limit on the copy is not read");
  rmSync(join(repo, "store/claude/big.md"));

  assert.equal(check().status, 0, check().stdout);
  writeFileSync(join(repo, "tests/store-test/runs.jsonl"), `${runs()}{"verdict":"passed"}\n`);
  assert.equal(check().status, 1, "a line written by hand goes in unseen");
  git("checkout", "-q", "--", "tests/store-test/runs.jsonl");
  assert.equal(record({ summary: "Validation passed: 1 warning, 1 policy hold", findings: [["Policy hold", HOLD], ["Warning", known]] }, ...now()).status, 1, "a refused page is recorded as if it were fine");
  assert.equal(release("v0.0.2").status, 1, LETS_IN);
  git("update-ref", "refs/remotes/origin/directory", "v0.0.2");
  assert.equal(release("v0.0.2").status, 0, "a version the store's branch already holds turns the release job red for ever");
});

test("the rules command: a changed page is shown whole and stays unread until it is taken, and a link that does not open is named", async () => {
  const repo = mkdtempSync(join(scratch, "rules-"));
  for (const path of ["scripts", "source", "store/claude"]) cpSync(join(ROOT, path), join(repo, path), { recursive: true });
  mkdirSync(dirname(join(repo, RULES)), { recursive: true });
  let page = Array.from({ length: 30 }, (_, at) => `Rule ${at}`);
  let status = 200;
  const server = createServer((_, answer) => answer.writeHead(status).end(page.join("\n")));
  await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
  after(() => server.close());
  const address = `127.0.0.1:${server.address().port}`;
  const file = join(repo, "source/store-test.json");
  const own = JSON.parse(readFileSync(file, "utf8"));
  writeFileSync(file, JSON.stringify({ ...own, rules: { ...own.rules, pages: [`http://${address}/policy`] } }));
  writeFileSync(join(repo, "store/claude/README.md"), "No link here.\n");
  writeFileSync(join(repo, "store/claude/.claude-plugin/plugin.json"), "{}");
  const env = { ...process.env };
  delete env.DAZZER_REPO_ROOT;
  const rules = (...args) => new Promise((done) => execFile(process.execPath, ["scripts/store-test.mjs", "rules", ...args], { cwd: repo, env }, (error, stdout) => done({ status: error?.code ?? 0, stdout })));
  const kept = () => JSON.parse(readFileSync(join(repo, RULES), "utf8"));

  const first = await rules();
  assert.equal(first.status, 1, "a page nobody has read counts as read");
  assert.match(first.stdout, /Rule 29/);
  assert.deepEqual(kept(), {});
  assert.equal((await rules("--taken")).status, 0);
  assert.equal((await rules()).status, 0, "a page that did not change has to be taken again");
  const before = kept();

  const changed = `Rule 7 ${"x".repeat(400)} and five examples`;
  page = page.with(7, changed);
  const shown = await rules();
  assert.equal(shown.status, 1, "a changed rule goes by unseen");
  assert.ok(shown.stdout.includes(changed), "the changed rule is cut before what changed");
  assert.deepEqual(kept(), before, "a changed page is marked read before anybody took it");
  const taken = await rules("--taken");
  assert.ok(taken.status === 0 && taken.stdout.includes(changed), "a change is taken without being shown");

  status = 503;
  assert.match((await rules("--taken")).stdout, /could not be read \(503/, "a page that did not answer counts as read");
  status = 200;
  writeFileSync(join(repo, "store/claude/README.md"), `See [here](https://${address}/gone).\n`);
  assert.match((await rules()).stdout, /gone, which does not open/);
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
  mkdirSync(dirname(join(repo, RULES)), { recursive: true });
  execFileSync("git", ["init", "-q", "--bare", origin], { env });
  git("init", "-q", "--initial-branch=main");
  git("add", "-A");
  git("commit", "-qm", "main");
  git("remote", "add", "origin", origin);

  assert.match(send().stderr, /read Anthropic's rules first/, "a press is asked for before that day's reading of the rules");
  const { pages } = JSON.parse(readFileSync(join(repo, "source/store-test.json"), "utf8")).rules;
  writeFileSync(join(repo, RULES), JSON.stringify(Object.fromEntries(pages.map((one) => [one, { read: new Date().toISOString(), lines: [] }]))));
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
