#!/usr/bin/env node
/**
 * @purpose Puts a copy before the store's own test and writes down what the store said of it, from the
 * store's own page, so nobody types the outcome: the check that lets a version out
 * (scripts/checks/check-store-test.mjs) reads only this.
 *
 *   node scripts/store-test.mjs send
 *   node scripts/store-test.mjs record <the page's text, saved> --read <when it was tested, ISO>
 *
 * send puts the commit checked out on the branch source/store-test.json names, never by force: where
 * that branch holds an older version merged here as one commit of its own, it goes on from there with a
 * commit that holds exactly the files checked out.
 *
 * The page is step 1 of the store's submission form (source/store-test.json's page), after Validate or
 * Re-validate on that branch; the test hands nothing in. The tested commit is read from the page and
 * must be here, and the size the page gives must be the copy's, since the form can be pointed at another
 * folder. A line is written for a pass and for a refusal, and a refusal ends with exit code 1.
 *
 * The page said "Validation passed" of the refused 1.5.0 as well, with "3 policy holds" behind it. So a
 * pass is only this: it finished as passed, its summary counts warnings and nothing else, no line speaks
 * of a hold, every finding is of a kind known to let a version through, and it lists as many warnings as
 * it counts, so a page saved in part is no pass either.
 */

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { RUNS, SETTINGS, copyDigest, copySize } from "./checks/check-store-test.mjs";
import { REPO_ROOT } from "./checks/lib/gate.mjs";

/** The kinds of finding a version passes with; any other holds it, one nobody has seen included. */
const LETS_THROUGH = new Set(["Passed", "Passed with warnings", "Warning", "Note"]);
/** A line that speaks of a hold in any layout, its label or its count. */
const saysHeld = (line) => /policy hold/i.test(line) || /^(?:Blocking|Blocks|Will be refused)\b/.test(line);
const UNITS = { B: 1, kB: 1e3, MB: 1e6 };

/** What the store's page says: the branch, commit and size it tested, its verdict, what held it and its warnings. */
export function readPage(text) {
  const lines = text.split(/\r?\n/).map((line) => line.trim());
  const source = lines.map((line) => line.match(/^(\S+) @ ([0-9a-f]{7,40}) · \d+ checks?$/)).find(Boolean);
  if (!source) throw new Error("the page names no commit it tested: save the whole page after the test has finished");
  const tested = lines.map((line) => line.match(/^\d+ files?, ([\d.]+) (B|kB|MB)\b/)).find(Boolean);
  if (!tested) throw new Error("the page says no size of what it tested: save the whole page after the test has finished");
  const unit = UNITS[tested[2]];

  const findings = lines.flatMap((line, at) => {
    const kind = line.match(/^([A-Z][A-Za-z ]*):$/)?.[1];
    return kind !== undefined && lines[at + 1] ? [{ kind, title: lines[at + 1] }] : [];
  });
  const held = findings.filter((one) => !LETS_THROUGH.has(one.kind)).map((one) => `${one.kind}: ${one.title}`);
  const warnings = findings.filter((one) => one.kind === "Warning").map((one) => one.title);

  const finished = lines.find((line) => line.startsWith("Validation finished:"));
  if (finished !== "Validation finished: passed") held.push(finished ?? "the page does not say the test finished");
  const summary = lines.find((line) => /^Validation (?!finished:)\w+/.test(line));
  const counted = summary?.match(/^Validation passed: (\d+) warnings?$/);
  if (!counted) held.push(summary ?? "the page has no summary of the test");
  else if (Number(counted[1]) !== warnings.length) held.push(`the page counts ${counted[1]} warnings and lists ${warnings.length}: save the whole page`);
  if (held.length === 0) held.push(...lines.filter(saysHeld));
  return { branch: source[1], commit: source[2], size: { bytes: Math.round(Number(tested[1]) * unit), within: unit / 20 }, verdict: held.length === 0 ? "passed" : "refused", held, warnings };
}

const git = (...args) => execFileSync("git", ["-C", REPO_ROOT, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const succeeds = (...args) => {
  try {
    git(...args);
    return true;
  } catch {
    return false;
  }
};

/** Puts the commit checked out on the test branch, as a move forward. */
function send({ copy, branch }) {
  if (git("status", "--porcelain", "--", copy) !== "") throw new Error(`${copy} holds changes that are not committed: the store would test it without them`);
  const head = git("rev-parse", "HEAD");
  let sent = head;
  if (git("ls-remote", "origin", `refs/heads/${branch}`) !== "") {
    git("fetch", "--quiet", "origin", `refs/heads/${branch}`);
    const tip = git("rev-parse", "FETCH_HEAD");
    if (git("rev-parse", `${tip}^{tree}`) === git("rev-parse", "HEAD^{tree}")) return `${branch} already holds these files, at ${tip.slice(0, 7)}`;
    if (!succeeds("merge-base", "--is-ancestor", tip, head)) sent = git("commit-tree", "HEAD^{tree}", "-p", tip, "-p", head, "-m", `The files of ${head.slice(0, 7)}, for the store's own test`);
  }
  git("push", "--quiet", "origin", `${sent}:refs/heads/${branch}`);
  return `${branch} holds the files of ${head.slice(0, 7)}, at ${sent.slice(0, 7)}`;
}

/** Writes one line for a saved page, or throws where the page is no reading of the copy. */
function record({ copy }, file, read) {
  const text = readFileSync(file, "utf8");
  const page = readPage(text);
  const commit = git("rev-parse", "--verify", `${page.commit}^{commit}`);
  const tested = new Date(read);
  if (tested > new Date()) throw new Error(`${read} is still to come: --read is when the store tested it`);
  if (tested < Date.parse(git("show", "-s", "--format=%cI", commit))) throw new Error(`${read} is before the commit it tested was made: --read is when the store tested it`);
  const digest = copyDigest({ root: REPO_ROOT, copy, commit });
  const bytes = copySize({ root: REPO_ROOT, copy, commit });
  if (Math.abs(bytes - page.size.bytes) > page.size.within) throw new Error(`the store tested ${page.size.bytes} bytes and ${copy} holds ${bytes} at ${page.commit}: it tested another folder`);
  const line = { v: 1, copy, digest, commit, branch: page.branch, read: tested.toISOString(), verdict: page.verdict, held: page.held, warnings: page.warnings, page_sha256: createHash("sha256").update(text).digest("hex") };
  mkdirSync(dirname(join(REPO_ROOT, RUNS)), { recursive: true });
  appendFileSync(join(REPO_ROOT, RUNS), `${JSON.stringify(line)}\n`);
  return { page, commit };
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, file, flag, read] = process.argv.slice(2);
  const settings = JSON.parse(readFileSync(join(REPO_ROOT, SETTINGS), "utf8"));
  try {
    if (command === "send" && file === undefined) {
      console.log(`${send(settings)}. Now have it tested at ${settings.page}`);
    } else if (command === "record" && file && flag === "--read" && !Number.isNaN(Date.parse(read))) {
      const { page, commit } = record(settings, file, read);
      console.log(`${page.verdict}: ${settings.copy} at ${commit.slice(0, 7)}, ${page.warnings.length} warnings${page.held.map((one) => `\n  ${one}`).join("")}`);
      process.exitCode = page.verdict === "passed" ? 0 : 1;
    } else {
      console.error("usage: node scripts/store-test.mjs send\n       node scripts/store-test.mjs record <the page's text, saved> --read <when the store tested it, ISO>");
      process.exitCode = 2;
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
