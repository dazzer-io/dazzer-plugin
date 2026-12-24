#!/usr/bin/env node
/**
 * @purpose Refuses a change to the copy filed in Anthropic's plugin directory, store/claude, until the
 * directory's own test has passed exactly those files, so a version the store would refuse is never
 * released. On 23 Dec 2026 version 1.5.0 was released with every check here green, Claude Code's strict
 * directory check among them, and the store refused it. That check says why itself: the directory "has
 * rules of its own" for a hooks module, "these checks apply none of them", and "the developer portal's
 * own validation applies those rules". So what counts is the portal's answer, not ours.
 *
 * source/store-test.json holds the settings: the copy, the portal's page and the branch it tests, how
 * long a pass counts, the warnings we have answered, and the directory's written limits.
 * tests/store-test/runs.jsonl holds one line a test, which `node scripts/store-test.mjs record` writes
 * from the portal's saved page, bound to the digest of the copy in the commit the portal names.
 *
 * Read against where the change starts (its merge base with origin/main), a copy whose digest did not
 * change passes. One that did needs the newest line bound to its digest to be a pass with nothing held,
 * no older than maxAgeDays, whose every warning is one source/store-test.json answers: a new warning is
 * read by a person first, since what is a warning today can hold a version tomorrow.
 *
 * With --release <tag> it is the release job's lock, before anything is tagged: the copy at that tag, or
 * at the commit checked out when the tag is not made yet, needs its pass whatever main held before. Its
 * age is not read there, since a job may run again long after.
 *
 * On every change it also refuses what the directory's written limits would hold for a reviewer or
 * block, read from the files alone, so nobody presses its test for nothing.
 *
 * What it cannot see: the directory's security scan, which runs only after a version is handed in, a
 * rule the directory changes after the test, and whether a line was written by hand. A person reads
 * each change to the record.
 */

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, readdirSync, readFileSync, readlinkSync, realpathSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { baseCommit } from "./check-quiet-run.mjs";
import { REPO_ROOT, runGate } from "./lib/gate.mjs";

export const SETTINGS = "source/store-test.json";
export const RUNS = "tests/store-test/runs.jsonl";
const DAY_MS = 24 * 3600 * 1000;
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const git = (root, ...args) => execFileSync("git", ["-C", root, ...args], { maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });

/** The copy's files as they stand on disk: path from the copy, git's mode for it, and its bytes. */
function onDisk(folder, under = "") {
  return readdirSync(join(folder, under), { withFileTypes: true }).flatMap((entry) => {
    const path = under === "" ? entry.name : `${under}/${entry.name}`;
    if (entry.isDirectory()) return onDisk(folder, path);
    const full = join(folder, path);
    if (entry.isSymbolicLink()) return [{ path, mode: "120000", bytes: Buffer.from(readlinkSync(full)) }];
    return [{ path, mode: lstatSync(full).mode & 0o100 ? "100755" : "100644", bytes: readFileSync(full) }];
  });
}

/** The copy's files in a commit, in the same form. */
function inCommit(root, copy, commit) {
  const listed = git(root, "ls-tree", "-r", "-z", commit, "--", copy).toString("utf8").split("\0").filter(Boolean);
  return listed.map((line) => {
    const [, mode, id, path] = line.match(/^(\d+) \w+ (\w+)\t(.*)$/s);
    return { path: path.slice(copy.length + 1), mode, bytes: git(root, "cat-file", "blob", id) };
  });
}

/** SHA-256 over each file's path, mode and SHA-256, in path order; undefined where the copy is not there. */
export function copyDigest({ root, copy, commit }) {
  const files = commit === undefined ? (existsSync(join(root, copy)) ? onDisk(join(root, copy)) : []) : inCommit(root, copy, commit);
  if (files.length === 0) return undefined;
  const lines = files.map(({ path, mode, bytes }) => `${path}\n${mode}\n${sha256(bytes)}\n`);
  return sha256(lines.sort().join(""));
}

/** A line the recorder writes; `now` refuses a test read in the future. */
const isLine = (line, now) =>
  line?.v === 1 && typeof line.digest === "string" && ["passed", "refused"].includes(line.verdict) && Array.isArray(line.held) && Array.isArray(line.warnings) && Date.parse(line.read) <= now;

/** The findings for one copy: none when it did not change, or when its newest test is a pass that counts. */
export function judge({ base, head, runs, settings, now = Date.now(), isRelease = false }) {
  const findings = [];
  const bound = [];
  runs.split("\n").forEach((text, at) => {
    if (text.trim() === "") return;
    let line;
    try {
      line = JSON.parse(text);
    } catch {
      line = undefined;
    }
    if (!isLine(line, now)) findings.push({ file: RUNS, line: at + 1, message: "is not a line scripts/store-test.mjs writes" });
    else if (line.copy === settings.copy && line.digest === head) bound.push(line);
  });
  if (!isRelease && base !== undefined && base === head) return findings;

  const fail = (message) => findings.push({ file: RUNS, message });
  const newest = bound.sort((a, b) => Date.parse(a.read) - Date.parse(b.read)).at(-1);
  if (newest === undefined) {
    fail(`${settings.copy} (${String(head).slice(0, 12)}) has not passed Claude's store's own test: move the branch ${settings.branch} to this commit, have it tested at ${settings.page}, save the page, and run node scripts/store-test.mjs record <page>`);
    return findings;
  }
  if (newest.verdict !== "passed" || newest.held.length > 0) {
    fail(`Claude's store refused this copy at ${newest.commit}: ${newest.held.join("; ") || "no reason was recorded"}`);
    return findings;
  }
  if (!isRelease && now - Date.parse(newest.read) > settings.maxAgeDays * DAY_MS) {
    fail(`the store's pass of this copy was read on ${newest.read}, older than ${settings.maxAgeDays} days, and its rules may have changed: have it tested again`);
  }
  const answered = new Set(settings.warnings.map((one) => one.title));
  for (const title of newest.warnings) {
    if (!answered.has(title)) fail(`the store warns of ${JSON.stringify(title)}, which ${SETTINGS} does not answer: read it, put right what it speaks of, or add it there with why it stands`);
  }
  return findings;
}

/** What the directory's written limits would hold or block, read from the files alone. */
export function limitFindings({ root, copy, limits }) {
  if (!existsSync(join(root, copy))) return [{ file: copy, message: "is missing" }];
  const files = onDisk(join(root, copy));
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

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runGate({
    id: "store-test",
    rule: "Claude's store has passed exactly the copy that ships to it",
    assert(findings) {
      const root = REPO_ROOT;
      const settings = JSON.parse(readFileSync(join(root, SETTINGS), "utf8"));
      const { copy } = settings;
      const runs = existsSync(join(root, RUNS)) ? readFileSync(join(root, RUNS), "utf8") : "";
      const at = process.argv.indexOf("--release");
      if (at > 0) {
        const tag = process.argv[at + 1];
        if (!/^v\d+\.\d+\.\d+$/.test(tag ?? "")) return findings.push({ file: RUNS, message: `--release needs a tag of the shape v1.2.3, not ${tag}` });
        let commit = "HEAD";
        try {
          commit = git(root, "rev-parse", "--verify", "--quiet", `refs/tags/${tag}^{commit}`).toString("utf8").trim();
        } catch {
          // Not tagged yet: what is checked out is what would be.
        }
        return findings.push(...judge({ head: copyDigest({ root, copy, commit }), runs, settings, isRelease: true }));
      }
      const start = baseCommit();
      const base = start === undefined ? undefined : copyDigest({ root, copy, commit: start });
      findings.push(...limitFindings({ root, copy, limits: settings.limits }), ...judge({ base, head: copyDigest({ root, copy }), runs, settings }));
    },
  });
}
