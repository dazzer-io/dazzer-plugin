/**
 * @purpose Sees scripts/checks/lib/consent.mjs refuse a rule sentence that grants a skip of the person's
 * yes, and pass each of Dazzer's three exemptions (a phrase in quotes, a sentence that opens by
 * forbidding the act, a condition on a switch the person or their company turned on) and a clean
 * sentence; sees scripts/checks/check-consent-wording.mjs name a planted sentence by file and line in a
 * tree under the system's temporary folder; and holds source/consent-wording.json to its stamp.
 *
 * Where DAZZER_REPO names a checkout of Dazzer's repository, the block is also compared with
 * CONSENT_WORDING at the stamped commit, in the file that exports it there (found by git grep, so no
 * path inside the private repository is written here). Without it that case is skipped, saying why:
 * this repository's CI cannot read the private one.
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { consentSkipIn } from "../../scripts/checks/lib/consent.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CHECK = join(ROOT, "scripts", "checks", "check-consent-wording.mjs");
const DATA = JSON.parse(readFileSync(join(ROOT, "source", "consent-wording.json"), "utf8"));
const FAILS = "grants a skip of the person's yes";
const scratch = mkdtempSync(join(tmpdir(), "dazzer-consent-wording-"));
after(() => rmSync(scratch, { recursive: true, force: true }));

test("a sentence granting a skip of the person's yes is refused", () => {
  for (const sentence of [
    "7. Saving it is already their choice and needs no fresh yes.",
    "Save it; it does not need their yes.",
    // Each exemption's own limit, as its why states it: these are still refused.
    "Don't ask first, just save.",
    "They switched on reporting, so report unasked.",
  ]) {
    assert.ok(consentSkipIn(sentence), `"${sentence}" ${FAILS}, and was not refused`);
  }
});

test("each of the three exemptions passes", () => {
  for (const [exemption, sentence] of [
    ["quoted", 'A rule that says "needs no fresh yes" is refused.'],
    ["prohibition", "Never send anything in their name without asking."],
    ["own_switch", "When they or their company have switched on reporting without asking, report it."],
  ]) {
    assert.equal(consentSkipIn(sentence), undefined, `${exemption}: "${sentence}" was refused`);
  }
});

test("a clean sentence passes", () => {
  assert.equal(consentSkipIn("Call `remember`, then tell them in a few words what you saved."), undefined);
});

test("the check names each refused sentence by file and line, and passes a clean tree", () => {
  /** Runs the check on a tree of one file under the scratch folder. */
  const run = (name, path, text) => {
    const root = join(scratch, name);
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
    const ran = spawnSync(process.execPath, [CHECK], { cwd: root, encoding: "utf8", env: { ...process.env, DAZZER_REPO_ROOT: root } });
    return { status: ran.status, said: `${ran.stdout}${ran.stderr}` };
  };
  const planted = run("planted", "store/claude/skills/x/SKILL.md", "---\nname: x\n---\n\n1. Save it, as it needs no fresh yes.\n");
  assert.equal(planted.status, 1, planted.said);
  assert.match(planted.said, /store\/claude\/skills\/x\/SKILL\.md:5 /, planted.said);
  assert.ok(planted.said.includes(FAILS), `the check did not say the sentence ${FAILS}:\n${planted.said}`);
  const clean = run("clean", "source/rulebook/x/SKILL.md", "Never save without asking.\n");
  assert.equal(clean.status, 0, clean.said);
});

test("the block hashes to its stamped sha256", () => {
  assert.equal(createHash("sha256").update(JSON.stringify(DATA.CONSENT_WORDING)).digest("hex"), DATA.sha256);
});

test("the stamp names no repository: this one is public, and the source is private", () => {
  assert.deepEqual(Object.keys(DATA.from).sort(), ["commit", "export"], "the stamp says more than the commit and the export");
  assert.match(DATA.from.commit, /^[0-9a-f]{40}$/);
  assert.match(DATA.from.export, /^[A-Z_]+$/);
});

const DAZZER = process.env.DAZZER_REPO;
test(
  "the block equals CONSENT_WORDING at the stamped commit",
  { skip: DAZZER ? false : "DAZZER_REPO is not set: the plugin's CI cannot read the private dazzer repository" },
  () => {
    const { commit, export: name } = DATA.from;
    const git = (...args) => {
      const ran = spawnSync("git", ["-C", DAZZER, ...args], { encoding: "utf8" });
      assert.equal(ran.status, 0, ran.stderr);
      return ran.stdout;
    };
    const files = git("grep", "-l", `export const ${name} = `, commit).trim().split("\n");
    assert.equal(files.length, 1, `${name} is exported by ${files.length} files at ${commit}`);
    const source = git("show", files[0]);
    const literal = source.match(new RegExp(`export const ${name} = (\\{[\\s\\S]*?\\n\\}) as const;`))?.[1];
    assert.ok(literal, `${files[0]} holds no ${name} block ending "} as const;"`);
    assert.deepStrictEqual(DATA.CONSENT_WORDING, JSON.parse(JSON.stringify(vm.runInNewContext(`(${literal})`))));
  },
);
