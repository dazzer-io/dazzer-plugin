#!/usr/bin/env node
/**
 * @purpose Keeps a version Claude's plugin store would refuse from ever reaching the store. On 23 Dec
 * 2026 version 1.5.0 was released with every check here green, Claude Code's strict directory check
 * among them, and the store refused it. That check says why itself: the directory "has rules of its own"
 * for a hooks module, "these checks apply none of them", and "the developer portal's own validation
 * applies those rules". So what counts is the portal's answer, not ours.
 *
 * source/store-test.json holds the settings: the copy, the portal's page and the branch it tests, how
 * long a pass counts, the pages of Anthropic's rules, the warnings we have answered, and the
 * directory's written limits. tests/store-test/runs.jsonl holds one line a test, which
 * `node scripts/store-test.mjs record` writes from the portal's saved page, bound to the digest of the
 * copy in the commit the portal names, with when the pages of Anthropic's rules were last read.
 *
 * On every change it refuses what the directory's written limits would hold for a reviewer or block,
 * read from the files alone, so nobody presses its test for nothing. Some of them hold for the whole
 * repository, its file names and .gitattributes. It asks for no pass there: people install from GitHub
 * too, and a repair for them never waits for the store.
 *
 * tests/store-test/policy.jsonl holds one line a reading of the copy by the store's policy words
 * (policy-prompt.md), by an outside model that must refuse 1.5.1, which the store refused on 25 Dec 2026
 * after its own test had passed it: the store reads for its policy only what is handed in.
 *
 * With --release <tag> it is the lock on the branch directory, the only one the store reads, which the
 * release job moves last. The copy at that tag needs its newest test to be a pass with nothing held, no
 * older than maxAgeDays, taken within a day of reading every page of the rules, and with no warning
 * source/store-test.json leaves unanswered: what is a warning today can hold a version tomorrow. A
 * version directory already holds is with the store, so nothing is asked of it again. The pass may be
 * recorded after the release: the next run of the job then moves the branch. A copy nobody has tested yet
 * waits, which is no fault, and ends with exit code 2; anything else that holds it ends with 1.
 *
 * What it cannot see: the directory's security scan, which runs only after a version is handed in, a
 * rule the directory changes after the test, and whether a line was written by hand. A person reads
 * each change to the record.
 */

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, readFileSync, readlinkSync, realpathSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { REPO_ROOT, runGate } from "./lib/gate.mjs";

export const SETTINGS = "source/store-test.json";
export const RUNS = "tests/store-test/runs.jsonl";
/** When each page of Anthropic's rules was last read, and a hash of each of its lines. */
export const RULES = "tests/store-test/rules.json";
/** One line a reading of the copy by the store's policy words, and the words themselves. */
export const POLICY = "tests/store-test/policy.jsonl";
export const POLICY_PROMPT = "tests/store-test/policy-prompt.md";
const DAY_MS = 24 * 3600 * 1000;
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const git = (root, ...args) => execFileSync("git", ["-C", root, ...args], { maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });

/** The files under `where` as they stand on disk, those git ignores left out: they never reach the store. */
function onDisk(root, where = ".") {
  const listed = git(root, "ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", where).toString("utf8").split("\0");
  return [...new Set(listed)].flatMap((path) => {
    const stat = path === "" ? undefined : lstatSync(join(root, path), { throwIfNoEntry: false });
    return stat === undefined || stat.isDirectory() ? [] : [{ path, stat }];
  });
}

/** The copy's files on disk: path from the copy, git's mode for it, and its bytes. */
const copyOnDisk = (root, copy) =>
  onDisk(root, copy).map(({ path, stat }) => {
    const full = join(root, path);
    const isLink = stat.isSymbolicLink();
    return { path: path.slice(copy.length + 1), mode: isLink ? "120000" : stat.mode & 0o100 ? "100755" : "100644", bytes: isLink ? Buffer.from(readlinkSync(full)) : readFileSync(full) };
  });

/** The copy's files in a commit, in the same form. */
function inCommit(root, copy, commit) {
  const listed = git(root, "ls-tree", "-r", "-z", commit, "--", copy).toString("utf8").split("\0").filter(Boolean);
  return listed.map((line) => {
    const [, mode, id, path] = line.match(/^(\d+) \w+ (\w+)\t(.*)$/s);
    return { path: path.slice(copy.length + 1), mode, bytes: git(root, "cat-file", "blob", id) };
  });
}

const copyFiles = ({ root, copy, commit }) => (commit === undefined ? copyOnDisk(root, copy) : inCommit(root, copy, commit));

/** The bytes the copy holds in all, which the directory's page says of what it tested. */
export const copySize = (where) => copyFiles(where).reduce((sum, { bytes }) => sum + bytes.length, 0);

/** SHA-256 over each file's path, mode and SHA-256, in path order; undefined where the copy is not there. */
export function copyDigest(where) {
  const files = copyFiles(where);
  if (files.length === 0) return undefined;
  const lines = files.map(({ path, mode, bytes }) => `${path}\n${mode}\n${sha256(bytes)}\n`);
  return sha256(lines.sort().join(""));
}

/** A line the recorder writes; `now` refuses a test read in the future. */
const isLine = (line, now) =>
  line?.v === 1 && typeof line.digest === "string" && ["passed", "refused"].includes(line.verdict) && Array.isArray(line.held) && Array.isArray(line.warnings) && Date.parse(line.read) <= now;

/** A policy reading's line; `now` refuses one read in the future. */
const isReading = (line, now) => line?.v === 1 && typeof line.digest === "string" && Array.isArray(line.blocked) && line.readers > 0 && typeof line.control === "object" && line.control !== null && Date.parse(line.read) <= now;

/** The SHA-256 of a text, as a line names the words it was read by. */
export const textDigest = (text) => sha256(text);

/** A record's lines, and a finding for each that the recorder did not write. */
function readRuns(runs, now, file = RUNS, isOne = isLine) {
  const findings = [];
  const tests = [];
  runs.split("\n").forEach((text, at) => {
    if (text.trim() === "") return;
    let line;
    try {
      line = JSON.parse(text);
    } catch {
      line = undefined;
    }
    if (isOne(line, now)) tests.push(line);
    else findings.push({ file, line: at + 1, message: "is not a line scripts/store-test.mjs writes" });
  });
  return { findings, tests };
}

/** Whether Anthropic's rules, last read at `read`, were read near enough to the moment `at`. */
export const isRulesReadNear = (settings, read, at) => Math.abs(at - Date.parse(read)) <= settings.rules.withinDays * DAY_MS;

/**
 * What keeps a copy from the store by its policy: nothing when an outside model's newest reading of these
 * files, by the store's own words, blocks none of them, and the same reader refused the version the store
 * refused. The store reads for its policy only once a version is handed in, so this is the one word on it
 * anybody has before that (1.5.1 passed the store's own test and was refused, 25 Dec 2026).
 */
function policyFindings({ head, policy = "", prompt = "", settings, now }) {
  const { findings, tests } = readRuns(policy, now, POLICY, isReading);
  const fail = (message, over) => findings.push({ file: POLICY, message, ...over });
  const newest = tests.filter((line) => line.copy === settings.copy && line.digest === head).sort((a, b) => Date.parse(a.read) - Date.parse(b.read)).at(-1);
  if (newest === undefined) {
    fail(`${settings.copy} (${String(head).slice(0, 12)}) has not been read by the store's policy: give an outside model ${POLICY_PROMPT} and the copy, and the version the store refused, then run node scripts/store-test.mjs policy <its answer on the refused version> <its answers on this one> --model <model> --read <when>`, { isWaiting: true });
    return findings;
  }
  if (newest.blocked.length > 0) fail(`this copy would be refused by the store's policy: ${newest.blocked.join("; ")}`);
  const { digest, ruleA, ruleB } = newest.control;
  if (digest !== settings.policy.refused || ruleA !== "block" || ruleB !== "block") fail("its reader did not refuse the version the store refused, on both rules, so its pass says nothing");
  if (newest.prompt !== textDigest(prompt)) fail(`it was read by other words than ${POLICY_PROMPT} holds: have it read again`);
  if (now - Date.parse(newest.read) > settings.maxAgeDays * DAY_MS) fail(`its policy reading of ${newest.read} is older than ${settings.maxAgeDays} days: have it read again`);
  return findings;
}

/** What keeps a copy from the store: nothing when its newest test is a pass that counts, and its policy reading too. */
export function judge({ head, runs, policy, prompt, settings, now = Date.now() }) {
  const { findings, tests } = readRuns(runs, now);
  findings.push(...policyFindings({ head, policy, prompt, settings, now }));
  const fail = (message, over) => findings.push({ file: RUNS, message, ...over });
  const bound = tests.filter((line) => line.copy === settings.copy && line.digest === head);
  const newest = bound.sort((a, b) => Date.parse(a.read) - Date.parse(b.read)).at(-1);
  if (newest === undefined) {
    fail(`${settings.copy} (${String(head).slice(0, 12)}) has not passed Claude's store's own test: run node scripts/store-test.mjs rules, then send, have it tested at ${settings.page}, save the page, and run node scripts/store-test.mjs record <page> --read <when it was tested>`, { isWaiting: true });
    return findings;
  }
  if (newest.verdict !== "passed" || newest.held.length > 0) {
    fail(`Claude's store refused this copy at ${newest.commit}: ${newest.held.join("; ") || "no reason was recorded"}`);
    return findings;
  }
  if (now - Date.parse(newest.read) > settings.maxAgeDays * DAY_MS) {
    fail(`the store's pass of this copy was read on ${newest.read}, older than ${settings.maxAgeDays} days, and its rules may have changed: have it tested again`);
  }
  if (!isRulesReadNear(settings, newest.rulesRead, Date.parse(newest.read))) {
    fail(`Anthropic's rules were not read within ${settings.rules.withinDays} day of the test: run node scripts/store-test.mjs rules, put right what a changed rule asks, and record the page again, tested again where that day is past`);
  }
  const answered = new Set(settings.warnings.map((one) => one.title));
  for (const title of newest.warnings) {
    if (!answered.has(title)) fail(`the store warns of ${JSON.stringify(title)}, which ${SETTINGS} does not answer: read it, put right what it speaks of, or add it there with why it stands`);
  }
  return findings;
}

/** What the directory's written limits would hold or block, read from the files alone. */
export function limitFindings({ root, copy, limits }) {
  const files = copyOnDisk(root, copy);
  if (files.length === 0) return [{ file: copy, message: "is missing" }];
  const findings = [];
  const fail = (path, message) => findings.push({ file: join(copy, path), message: `${message} (${limits.page})` });
  if (files.length > limits.files) fail("", `holds ${files.length} files, and the directory holds a plugin of more than ${limits.files} for a reviewer`);
  for (const { path, mode, bytes } of files) {
    if (path.split("/").some((part) => limits.systemFiles.includes(part))) fail(path, "is a system file, which the directory blocks");
    if (mode === "120000") fail(path, "is a link, which the directory blocks for anything a plugin loads");
    if (limits.images.includes(extname(path).toLowerCase())) continue;
    if (bytes.length >= limits.bytes) fail(path, `is ${bytes.length} bytes, and the directory holds a file of ${limits.bytes} or more for a reviewer: split it`);
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      fail(path, "is not UTF-8 text, which the directory cannot read");
    }
  }
  return findings;
}

const DEVICE = /^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i;
const holdsName = (part) => !/[<>:"|?*\\\u0000-\u001f]|[. ]$/.test(part) && !DEVICE.test(part);

/**
 * What stops the directory's test of the whole repository, wherever it stands: `files` are its files
 * with their sizes, those git ignores left out, `attributes` each .gitattributes by its path. A change
 * outside the copy never comes to the directory's test, so these are held on every change.
 */
export function repositoryFindings({ files, attributes, copy, limits }) {
  const findings = [];
  const fail = (file, message) => findings.push({ file, message: `${message}, and the directory reads no repository like that` });
  const names = new Map();
  let bytes = 0;
  for (const { path, size } of files) {
    bytes += size;
    const parts = path.split("/");
    parts.forEach((part, at) => {
      const upTo = parts.slice(0, at + 1).join("/");
      const other = names.get(upTo.toLowerCase());
      if (other === upTo) return;
      if (other !== undefined) return fail(upTo, `differs only in capitals from ${other}`);
      names.set(upTo.toLowerCase(), upTo);
      if (!holdsName(part)) fail(upTo, "has a name Windows or macOS cannot hold");
    });
  }
  if (names.size >= limits.repositoryFiles) fail(".", `holds ${names.size} files and folders, not fewer than ${limits.repositoryFiles}`);
  if (bytes > limits.repositoryBytes) fail(".", `holds ${bytes} bytes, more than ${limits.repositoryBytes}`);
  for (const [path, text] of Object.entries(attributes)) {
    const folder = path.split("/").slice(0, -1).join("/");
    const isNearCopy = folder === "" || `${copy}/`.startsWith(`${folder}/`) || `${folder}/`.startsWith(`${copy}/`);
    const refused = ["export-ignore", "export-subst", ...(isNearCopy ? ["filter", "ident", "working-tree-encoding"] : [])];
    text.split("\n").forEach((line, at) => {
      if (line.trim() === "" || line.trim().startsWith("#")) return;
      const said = line.trim().split(/\s+/).slice(1).map((one) => one.split("=")[0]);
      for (const one of refused) if (said.includes(one)) fail(path, `line ${at + 1} says ${one}`);
    });
  }
  return findings;
}

/** The whole repository as repositoryFindings reads it. */
function wholeRepository(root) {
  const files = onDisk(root).map(({ path, stat }) => ({ path, size: stat.size }));
  const attributes = Object.fromEntries(files.filter(({ path }) => path.split("/").at(-1) === ".gitattributes").map(({ path }) => [path, readFileSync(join(root, path), "utf8")]));
  return { files, attributes };
}

/** The commit a ref names, or undefined. */
function commitOf(root, ref) {
  try {
    return git(root, "rev-parse", "--verify", "--quiet", `${ref}^{commit}`).toString("utf8").trim();
  } catch {
    return undefined;
  }
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const at = process.argv.indexOf("--release");
  runGate({
    id: "store-test",
    rule: at > 0 ? "Claude's store has passed exactly the copy that goes to it" : "The copy for Claude's store is within the store's written limits",
    assert(findings) {
      const root = REPO_ROOT;
      const settings = JSON.parse(readFileSync(join(root, SETTINGS), "utf8"));
      const { copy } = settings;
      const textAt = (path) => (existsSync(join(root, path)) ? readFileSync(join(root, path), "utf8") : "");
      const runs = textAt(RUNS);
      findings.push(...repositoryFindings({ ...wholeRepository(root), copy, limits: settings.limits }));
      if (at < 0) return findings.push(...limitFindings({ root, copy, limits: settings.limits }), ...readRuns(runs, Date.now()).findings, ...readRuns(textAt(POLICY), Date.now(), POLICY, isReading).findings);

      const tag = process.argv[at + 1];
      if (!/^v\d+\.\d+\.\d+$/.test(tag ?? "")) return findings.push({ file: RUNS, message: `--release needs a tag of the shape v1.2.3, not ${tag}` });
      const tagged = commitOf(root, `refs/tags/${tag}`);
      if (tagged !== undefined && tagged === commitOf(root, "refs/remotes/origin/directory")) return;
      // Not tagged yet: what is checked out is what would be.
      findings.push(...judge({ head: copyDigest({ root, copy, commit: tagged ?? "HEAD" }), runs, policy: textAt(POLICY), prompt: textAt(POLICY_PROMPT), settings }));
      if (findings.length > 0 && findings.every((one) => one.isWaiting)) {
        for (const one of findings) process.stdout.write(`wait store-test - ${one.message}\n`);
        process.exit(2);
      }
    },
  });
}
