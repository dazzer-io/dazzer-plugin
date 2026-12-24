#!/usr/bin/env node
/**
 * @purpose Writes down what Claude's store said of a copy, from the store's own page, so nobody types
 * the outcome: the check that lets a version out (scripts/checks/check-store-test.mjs) reads only this.
 *
 *   node scripts/store-test.mjs record <the page's text, saved> [--read <when it was read, ISO>]
 *
 * The page is step 1 of the store's submission form (source/store-test.json's page), after Validate or
 * Re-validate on the branch it names there; the test hands nothing in. The tested commit is read from
 * the page and must be here. A line is written either way, and a refusal ends with exit code 1.
 *
 * The page said "Validation passed" of the refused 1.5.0 as well, with "3 policy holds" behind it. So a
 * pass is only this: it finished as passed, its summary counts warnings and nothing else, every finding
 * is of a kind known to let a version through, and it lists as many warnings as it counts, so a page
 * saved in part is no pass either.
 */

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { RUNS, SETTINGS, copyDigest } from "./checks/check-store-test.mjs";
import { REPO_ROOT } from "./checks/lib/gate.mjs";

/** The kinds of finding a version passes with; any other holds it, one nobody has seen included. */
const LETS_THROUGH = new Set(["Passed", "Passed with warnings", "Warning", "Note"]);

/** What the store's page says: the branch and commit it tested, its verdict, what held it and its warnings. */
export function readPage(text) {
  const lines = text.split(/\r?\n/).map((line) => line.trim());
  const source = lines.map((line) => line.match(/^(\S+) @ ([0-9a-f]{7,40}) · \d+ checks?$/)).find(Boolean);
  if (!source) throw new Error("the page names no commit it tested: save the whole page after the test has finished");
  const findings = lines.flatMap((line, at) => {
    const kind = line.match(/^([A-Z][A-Za-z ]*):$/)?.[1];
    return kind !== undefined && lines[at + 1] ? [{ kind, title: lines[at + 1] }] : [];
  });
  const held = findings.filter((one) => !LETS_THROUGH.has(one.kind)).map((one) => `${one.kind}: ${one.title}`);
  const warnings = findings.filter((one) => one.kind === "Warning").map((one) => one.title);

  const finished = lines.find((line) => line.startsWith("Validation finished:"));
  if (finished !== "Validation finished: passed") held.push(finished ?? "the page does not say the test finished");
  const summary = lines.find((line) => /^Validation (?!finished:)\w+/.test(line));
  const counted = summary?.match(/^Validation passed(?:: (\d+) warnings?)?$/);
  if (!counted) held.push(summary ?? "the page has no summary of the test");
  else if (Number(counted[1] ?? 0) !== warnings.length) held.push(`the page counts ${counted[1] ?? 0} warnings and lists ${warnings.length}: save the whole page`);
  return { branch: source[1], commit: source[2], verdict: held.length === 0 ? "passed" : "refused", held, warnings };
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, file, ...rest] = process.argv.slice(2);
  const read = rest[0] === "--read" ? rest[1] : new Date().toISOString();
  if (command !== "record" || !file || Number.isNaN(Date.parse(read))) {
    console.error("usage: node scripts/store-test.mjs record <the page's text, saved> [--read <when it was read, ISO>]");
    process.exit(2);
  }
  const { copy } = JSON.parse(readFileSync(join(REPO_ROOT, SETTINGS), "utf8"));
  const text = readFileSync(file, "utf8");
  const page = readPage(text);
  const commit = execFileSync("git", ["-C", REPO_ROOT, "rev-parse", "--verify", `${page.commit}^{commit}`], { encoding: "utf8" }).trim();
  const line = { v: 1, copy, digest: copyDigest({ root: REPO_ROOT, copy, commit }), commit, branch: page.branch, read, verdict: page.verdict, held: page.held, warnings: page.warnings, page_sha256: createHash("sha256").update(text).digest("hex") };
  if (line.digest === undefined) throw new Error(`${commit} holds no ${copy}`);
  mkdirSync(dirname(join(REPO_ROOT, RUNS)), { recursive: true });
  appendFileSync(join(REPO_ROOT, RUNS), `${JSON.stringify(line)}\n`);
  console.log(`${page.verdict}: ${copy} at ${commit.slice(0, 7)}, ${page.warnings.length} warnings${page.held.map((one) => `\n  ${one}`).join("")}`);
  process.exit(page.verdict === "passed" ? 0 : 1);
}
