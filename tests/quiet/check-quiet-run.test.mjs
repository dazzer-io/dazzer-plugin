/**
 * @purpose Holds the release guard on what the plugin adds to a chat (scripts/checks/check-quiet-run.mjs)
 * to its promise: a change to its surface, however the file joins it, is refused until a green quiet
 * run is bound to the new surface's digest, and a change outside it needs none. Its proof is a
 * release attempt seen failing: fixtures/changed-no-run.json, a made-up plugin whose module's
 * imported helper changed with no run bound to it. Every name and run here is made up.
 */

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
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
    cases: { "short-unrelated": { verdict: "green", why: [] }, "record-handed-over-english": { verdict: "green", why: [] } },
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
  assert.deepEqual(judge({ base, head, runs: `${runLine(surfaceDigest(head))}\n` }), [], HELD);
});

test("a run that is not green, or bound to another surface, does not", () => {
  const head = filesTree(fixture.head);
  const now = surfaceDigest(head);
  for (const runs of [
    runLine(now, { verdict: "red" }),
    runLine(now, { verdict: "unknown" }),
    runLine(now, { cases: { "short-unrelated": { verdict: "red", why: ["added_beyond_corrections"] } } }),
    runLine(now, { measures: { chars_beyond_corrections: 12, save_reminder_chars: 400 } }),
    runLine(now, { seed: { landed: false, missing: 1 } }),
    runLine(surfaceDigest(base)),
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

test("baseline runs this guard among its gates", () => {
  assert.match(readFileSync(join(ROOT, "scripts", "baseline.mjs"), "utf8"), /\.\.\.CHECK\("check-quiet-run"\)/, "quiet run: baseline.mjs does not run check-quiet-run.mjs");
});
