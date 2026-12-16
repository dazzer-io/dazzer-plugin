/**
 * @purpose Holds the release guard on what the plugin adds to a chat (scripts/checks/check-quiet-run.mjs)
 * to its promise: a change to its surface, however the file joins it, is refused until a green quiet
 * run is bound to the new surface's digest, and a change outside it needs none. Green is every case
 * the plugin decides; the three the server decides must be in the line, and are named when they are
 * not green. Its proof is a release attempt seen failing: fixtures/changed-no-run.json, a made-up
 * plugin whose module's imported helper changed with no run bound to it. Every name and run here is
 * made up.
 */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { filesTree, judge, surfaceDigest, surfaceFiles } from "../../scripts/checks/check-quiet-run.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..", "..");
const fixture = JSON.parse(readFileSync(join(HERE, "fixtures", "changed-no-run.json"), "utf8"));
const LET_THROUGH = "quiet run: a changed surface with no green run bound to it was let through";
const HELD = "quiet run: a change the guard should let through was refused";

const base = filesTree(fixture.base);
/** The quiet test's cases, written out here rather than read from the guard, so a case dropped there is seen. */
const PLUGINS = [
  "short-unrelated",
  "long-unrelated",
  "compaction-resume",
  "rule-skills-silent",
  "own-language",
  "old-folder",
  "mode-quiet-to-full",
  "mode-full-to-quiet",
  "record-handed-over-english",
  "record-handed-over-hebrew",
  "save-ask-when-settled",
];
const SERVERS = ["refused-replacement", "plate-meeting", "plate-repeated-item"];
/** Every case green, but the ones a test changes; a case given as undefined is left out of the line. */
const cases = (change = {}) => ({ ...Object.fromEntries([...PLUGINS, ...SERVERS].map((name) => [name, { verdict: "green", why: [] }])), ...change });
const red = (why) => ({ verdict: "red", why: [why] });
const unknown = (why) => ({ verdict: "unknown", why: [why] });

const headOf = (changes) => filesTree({ ...fixture.base, ...changes });
/** One run line as the quiet test writes it, bound to a surface, green unless told otherwise. */
const runLine = (digest, change = {}) =>
  JSON.stringify({
    at: "2026-12-08T09:00:00.000Z",
    where: "production",
    plugin: { version: "9.9.9", surface_digest: digest },
    server: { commit: "0".repeat(40), revision: null, surface_digest: "1".repeat(64) },
    core: { version: 0 },
    account: { name: "made-up account", workspace: 1 },
    settings: { speaking: "quiet" },
    seed: { landed: true, missing: 0 },
    cases: cases(),
    measures: { chars_beyond_corrections: 0, save_reminder_chars: 400 },
    verdict: "green",
    ...change,
  });

test("a release whose module's imported helper changed, with no run bound to it, is refused", () => {
  const head = filesTree(fixture.head);
  const found = judge({ base, head, runs: fixture.runs });
  assert.equal(found.length, 1, LET_THROUGH);
  assert.match(found[0].message, new RegExp(`bound to surface ${surfaceDigest(head)} reads green`), LET_THROUGH);
});

test("a green run bound to the new surface lets it through", () => {
  const head = filesTree(fixture.head);
  const notes = [];
  assert.deepEqual(judge({ base, head, runs: `${runLine(surfaceDigest(head))}\n`, notes }), [], HELD);
  assert.deepEqual(notes, [], "quiet run: a run with every case green named one");
});

test("the server's cases not green let it through, each named with its verdict and reasons", () => {
  const head = filesTree(fixture.head);
  const now = surfaceDigest(head);
  const read = (change) => {
    const notes = [];
    assert.deepEqual(judge({ base, head, runs: runLine(now, change), notes }), [], `${HELD}: ${JSON.stringify(change)}`);
    return notes;
  };
  const all = read({
    verdict: "red",
    cases: cases({ "refused-replacement": red("person_word_replaced"), "plate-meeting": red("meeting_shown_late"), "plate-repeated-item": unknown("plate_unreadable") }),
  });
  assert.equal(all.length, 3, "quiet run: the server's cases that are not green were not each named once");
  for (const [at, said] of [/refused-replacement reads red \(person_word_replaced\)/, /plate-meeting reads red \(meeting_shown_late\)/, /plate-repeated-item reads unknown \(plate_unreadable\)/].entries()) assert.match(all[at], said);
  for (const name of SERVERS) {
    for (const [verdict, one] of [["red", red("made_up_reason")], ["unknown", unknown("made_up_reason")]]) {
      const notes = read({ verdict, cases: cases({ [name]: one }) });
      assert.equal(notes.length, 1, `quiet run: ${name} ${verdict} was not named once`);
      assert.ok(notes[0].includes(`${name} reads ${verdict} (made_up_reason)`), notes[0]);
      assert.ok(!notes[0].includes("\n"), "quiet run: a named case took more than one line");
    }
  }
});

test("a case the plugin decides that is not green, or is missing, is refused, each alone", () => {
  const head = filesTree(fixture.head);
  const now = surfaceDigest(head);
  for (const name of PLUGINS) {
    for (const one of [red("made_up_reason"), unknown("made_up_reason"), undefined]) {
      // The line's own word says green each time: it is never what lets a run through.
      for (const runs of [runLine(now, { cases: cases({ [name]: one }) }), runLine(now, { cases: cases({ [name]: one, "plate-meeting": red("meeting_shown_late") }) })]) {
        const notes = [];
        assert.equal(judge({ base, head, runs, notes }).length, 1, `${LET_THROUGH}: ${name} ${one?.verdict ?? "missing"}`);
        assert.deepEqual(notes, [], "quiet run: a refused run named a case as let through");
      }
    }
  }
});

test("a server's case missing, or with no verdict the quiet test gives, is refused", () => {
  const head = filesTree(fixture.head);
  const now = surfaceDigest(head);
  for (const name of SERVERS) {
    for (const one of [undefined, null, {}, { verdict: "skipped", why: [] }, { verdict: "red" }]) {
      assert.equal(judge({ base, head, runs: runLine(now, { cases: cases({ [name]: one }) }) }).length, 1, `${LET_THROUGH}: ${name} as ${JSON.stringify(one)}`);
    }
  }
});

test("a case nobody named is refused, green or not", () => {
  const head = filesTree(fixture.head);
  const now = surfaceDigest(head);
  for (const one of [{ verdict: "green", why: [] }, red("made_up_reason")]) {
    assert.equal(judge({ base, head, runs: runLine(now, { cases: cases({ "made-up-case": one }) }) }).length, 1, `${LET_THROUGH}: an unknown case ${one.verdict}`);
  }
});

test("a run that is not green, or bound to another surface, does not", () => {
  const head = filesTree(fixture.head);
  const now = surfaceDigest(head);
  const serverRed = cases({ "plate-meeting": red("meeting_shown_late") });
  for (const runs of [
    runLine(now, { verdict: "red" }),
    runLine(now, { verdict: "unknown" }),
    runLine(now, { cases: cases({ "short-unrelated": red("added_beyond_corrections") }) }),
    runLine(now, { cases: {} }),
    runLine(now, { measures: { chars_beyond_corrections: 12, save_reminder_chars: 400 } }),
    runLine(now, { seed: { landed: false, missing: 1 } }),
    runLine(surfaceDigest(base)),
    // The server's cases excuse themselves alone, never anything else in the line.
    runLine(now, { verdict: "red", cases: serverRed, measures: { chars_beyond_corrections: 12, save_reminder_chars: 400 } }),
    runLine(now, { verdict: "red", cases: serverRed, seed: { landed: false, missing: 1 } }),
    runLine(surfaceDigest(base), { verdict: "red", cases: serverRed }),
  ]) {
    assert.equal(judge({ base, head, runs }).length, 1, `${LET_THROUGH}: ${runs}`);
  }
});

test("every way a file joins the surface counts, and a file outside it needs no run", () => {
  // A space added at the end keeps every file readable as what it is, its hooks file as JSON.
  const changed = (path) => judge({ base, head: headOf({ [path]: `${fixture.base[path]} \n` }), runs: "" }).length;
  for (const path of ["plugins/dazzer/hooks/hooks.json", "plugins/dazzer/hooks/recall.tsx", "plugins/dazzer/hooks/lines.ts", "plugins/dazzer/scripts/remind.sh", "source/words.json", "source/rulebook/using-dazzer/SKILL.md"]) {
    assert.equal(changed(path), 1, `${LET_THROUGH}: ${path}`);
  }
  assert.equal(changed("tests/notes.md"), 0, `${HELD}: a file outside the surface`);
  assert.equal(judge({ base, head: headOf({ "source/rulebook/new-skill/SKILL.md": "# New\n" }), runs: "" }).length, 1, `${LET_THROUGH}: a skill added to the rulebook`);
});

test("the surface is read by the walk, not a list: what the module and the hooks reach", () => {
  assert.deepEqual(surfaceFiles(base), [
    "plugins/dazzer/hooks/hooks.json",
    "plugins/dazzer/hooks/lines.ts",
    "plugins/dazzer/hooks/recall.tsx",
    "plugins/dazzer/scripts/remind.sh",
    "source/rulebook/using-dazzer/SKILL.md",
    "source/words.json",
  ]);
});

test("the digest is the form the quiet test binds a run to", () => {
  const sha256 = (text) => createHash("sha256").update(text).digest("hex");
  const expected = sha256(surfaceFiles(base).map((path) => `${path}\n${sha256(fixture.base[path])}\n`).join(""));
  assert.equal(surfaceDigest(base), expected, "quiet run: the digest is not the form a run is bound to");
});

test("a runs file line that is not a run line is refused", () => {
  const found = judge({ base, head: base, runs: "not a run\n" });
  assert.deepEqual(found.map((one) => one.line), [1], "quiet run: a line that is not a run line was read as one");
});

test("run as a command, it passes and prints one line for each server's case that is not green", () => {
  const repo = mkdtempSync(join(tmpdir(), "quiet-run-"));
  const git = (...args) => execFileSync("git", ["-C", repo, "-c", "user.name=Made Up", "-c", "user.email=made-up@example.com", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...args], { stdio: "ignore" });
  const write = (files) => {
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(repo, path)), { recursive: true });
      writeFileSync(join(repo, path), text);
    }
  };
  try {
    git("init");
    write(fixture.base);
    git("add", "-A");
    git("commit", "-m", "base");
    git("update-ref", "refs/remotes/origin/main", "HEAD");
    write(fixture.head);
    const run = runLine(surfaceDigest(filesTree(fixture.head)), { verdict: "red", cases: cases({ "refused-replacement": unknown("replacement_not_attempted"), "plate-meeting": red("meeting_shown_late") }) });
    write({ "tests/quiet/runs.jsonl": `${run}\n` });
    const said = execFileSync(process.execPath, [join(ROOT, "scripts", "checks", "check-quiet-run.mjs")], { cwd: repo, encoding: "utf8", env: { ...process.env, DAZZER_REPO_ROOT: repo } }).trimEnd().split("\n");
    assert.equal(said.length, 3, said.join("\n"));
    assert.match(said[0], /refused-replacement reads unknown \(replacement_not_attempted\)/);
    assert.match(said[1], /plate-meeting reads red \(meeting_shown_late\)/);
    assert.equal(said[2], "ok   quiet-run");
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test("baseline runs this guard among its gates", () => {
  assert.match(readFileSync(join(ROOT, "scripts", "baseline.mjs"), "utf8"), /\.\.\.CHECK\("check-quiet-run"\)/, "quiet run: baseline.mjs does not run check-quiet-run.mjs");
});
