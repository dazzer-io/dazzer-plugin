#!/usr/bin/env node
/**
 * @purpose Refuses a change to what the plugin adds to a chat until a green quiet run is bound to
 * it, so text Dazzer adds to an unrelated chat is a number read on real chats before it ships, never
 * an impression. The quiet test (the server's quiet test runner, given this checkout with --plugin)
 * runs real Claude Code chats with the plugin loaded and writes one line a run to
 * tests/quiet/runs.jsonl, bound to the plugin's surface digest.
 *
 * THE SURFACE is everything the plugin can add to a chat: plugins/dazzer/hooks/hooks.json,
 * source/words.json and every file under source/rulebook/, and every file they reach, read at check
 * time: a relative import, a module a hooks file names, and a file a hook or a script names under
 * ${CLAUDE_PLUGIN_ROOT}. A package import is not followed. Its digest is SHA-256 over one line per
 * surface file in path order, the path, a line break, the SHA-256 of the file's text and a line break:
 * the form the runner binds a run to, so both find the same runs.
 *
 * Read against where the change starts (its merge base with origin/main), a surface whose digest
 * did not change passes. One that did needs a run line in tests/quiet/runs.jsonl bound to the new
 * digest that reads green: every case green, its seed landed, and nothing added to the unrelated
 * cases beyond the person's corrections and the save reminder. Whoever made the change, the core's
 * machine-made pull requests included: they change source/rulebook/ and the core's skills the
 * module carries. A runs file line that is not a run line is refused, and no base that can be read
 * fails rather than passing.
 */

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { REPO_ROOT, runGate } from "./lib/gate.mjs";

/** What the plugin can add to a chat starts here. */
export const PLUGIN_SURFACE = ["plugins/dazzer/hooks/hooks.json", "source/words.json", "source/rulebook/"];
export const PLUGIN_ROOT = "plugins/dazzer";
export const RUNS = "tests/quiet/runs.jsonl";
/** What a refusal says. */
export const NO_RUN = "a change to what the plugin adds to a chat has no green quiet run bound to its surface";

const IMPORTED = /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)["'](\.{1,2}\/[^"']+)["']/g;
const UNDER_THE_PLUGIN = /\$\{CLAUDE_PLUGIN_ROOT\}\/([A-Za-z0-9._/-]+)/g;
const sha256 = (text) => createHash("sha256").update(text).digest("hex");

/** The files a relative import may mean, as TypeScript and the plugin's engine resolve one. */
const importedAs = (base) => [base, `${base}.ts`, `${base}.tsx`, `${base}.d.ts`, `${base}/index.ts`, `${base}/index.d.ts`, base.replace(/\.js$/, ".ts"), base.replace(/\.js$/, ".tsx")];

/** A folder's files as they stand on disk, but .git and node_modules, read as text. */
export function folderTree(root) {
  const under = (dir) =>
    readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
      const path = posix.join(dir, entry.name);
      if (entry.isDirectory()) return entry.name === ".git" || entry.name === "node_modules" ? [] : under(path);
      return entry.isFile() ? [path] : [];
    });
  return { paths: under(""), read: (path) => readFileSync(join(root, path), "utf8") };
}

/** A commit's files, read from the repository's own store. */
export function commitTree(repo, commit) {
  const git = (...args) => execFileSync("git", ["-C", repo, ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const held = new Map();
  return {
    paths: git("ls-tree", "-r", "--name-only", commit).split("\n").filter((path) => path !== ""),
    read(path) {
      if (!held.has(path)) held.set(path, git("show", `${commit}:${path}`));
      return held.get(path);
    },
  };
}

/** A tree given as its files' texts by path, as a fixture writes one. */
export const filesTree = (files) => ({ paths: Object.keys(files), read: (path) => files[path] });

/** The surface's files, in path order: each root and every file reached from one. A root not there refuses it. */
export function surfaceFiles(tree, roots = PLUGIN_SURFACE, pluginRoot = PLUGIN_ROOT) {
  const all = new Set(tree.paths);
  const reached = new Set();
  const queue = roots.flatMap((root) => {
    if (root.endsWith("/")) return tree.paths.filter((path) => path.startsWith(root));
    if (!all.has(root)) throw new Error(`the surface's root ${root} is not there`);
    return [root];
  });
  for (let path = queue.pop(); path !== undefined; path = queue.pop()) {
    if (reached.has(path) || !all.has(path)) continue;
    reached.add(path);
    const text = tree.read(path);
    const from = posix.dirname(path);
    if (/\.[cm]?[jt]sx?$/.test(path)) for (const found of text.matchAll(IMPORTED)) queue.push(...importedAs(posix.join(from, found[1] ?? "")));
    if (posix.basename(path) === "hooks.json") {
      const modules = JSON.parse(text).modules;
      for (const named of Array.isArray(modules) ? modules : []) if (typeof named === "string") queue.push(posix.join(from, named));
    }
    for (const found of text.matchAll(UNDER_THE_PLUGIN)) queue.push(posix.join(pluginRoot, found[1] ?? ""));
  }
  return [...reached].sort();
}

/** The surface's digest, in the form the quiet test binds a run to. */
export function surfaceDigest(tree, roots = PLUGIN_SURFACE, pluginRoot = PLUGIN_ROOT) {
  return sha256(surfaceFiles(tree, roots, pluginRoot).map((path) => `${path}\n${sha256(tree.read(path))}\n`).join(""));
}

/** Whether a run line reads green: every case green, its seed landed, and nothing beyond corrections and the save reminder on an unrelated case. */
function green(line) {
  const cases = Object.values(line.cases ?? {});
  return line.verdict === "green" && cases.length > 0 && cases.every((one) => one?.verdict === "green") && line.seed?.landed === true && line.measures?.chars_beyond_corrections === 0;
}

/**
 * The findings for one change: none when the surface did not change, or when a green run is bound to
 * its digest; otherwise the refusal, naming the digest a run must be bound to. Each runs file line
 * that is not a run line is a finding of its own.
 */
export function judge({ base, head, runs }) {
  const findings = [];
  const lines = [];
  runs.split("\n").forEach((text, at) => {
    if (text.trim() === "") return;
    try {
      const line = JSON.parse(text);
      if (line === null || typeof line !== "object" || typeof line.plugin?.surface_digest !== "string") throw new Error("no digest");
      lines.push(line);
    } catch {
      findings.push({ file: RUNS, line: at + 1, message: "is not a run line the quiet test writes" });
    }
  });
  const now = surfaceDigest(head);
  if (base !== undefined && surfaceDigest(base) === now) return findings;
  if (!lines.some((line) => line.plugin.surface_digest === now && green(line))) {
    const bound = lines.filter((line) => line.plugin.surface_digest === now);
    findings.push({
      file: RUNS,
      message: `none of the ${bound.length} run line(s) bound to surface ${now} reads green: run the quiet test on this checkout (its --plugin writes the line here), commit the line, and run this again`,
    });
  }
  return findings;
}

/** Where this change starts: its merge base with origin/main; undefined when there is none to read. */
export function baseCommit() {
  try {
    return execFileSync("git", ["-C", REPO_ROOT, "merge-base", "HEAD", "origin/main"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() || undefined;
  } catch {
    return undefined;
  }
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runGate({
    id: "quiet-run",
    rule: NO_RUN,
    assert(findings) {
      const base = baseCommit();
      if (base === undefined) {
        findings.push({ file: ".", message: "where this change starts cannot be read (no merge base with origin/main), so whether it changes what the plugin adds is not known: fetch origin/main and run this again" });
        return;
      }
      const runs = existsSync(join(REPO_ROOT, RUNS)) ? readFileSync(join(REPO_ROOT, RUNS), "utf8") : "";
      try {
        findings.push(...judge({ base: commitTree(REPO_ROOT, base), head: folderTree(REPO_ROOT), runs }));
      } catch (err) {
        findings.push({ file: ".", message: `the surface could not be read: ${err.message}` });
      }
    },
  });
}
