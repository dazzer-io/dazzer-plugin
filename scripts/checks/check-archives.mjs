#!/usr/bin/env node
/**
 * @purpose Holds the zip files scripts/pack.mjs makes from the two store copies to what their stores
 * take. A zip made by hand once could carry a second manifest, hooks or another version unseen, and
 * two zips of one version could differ.
 *
 * Packs both copies twice into a temporary folder, reads each zip back, and refuses:
 *   - a Claude zip holding any .claude-plugin/plugin.json other than the one at its root, or none there;
 *   - an open zip holding hooks: a hooks folder, a hooks.json, or a plugin.json naming hooks;
 *   - an open zip with no plugin.json and mcp.json at its root;
 *   - a zip whose name or plugin.json version differs from source/manifest.json's version;
 *   - two packs of one tree that are not byte-equal.
 *
 * Each rule is first seen refusing its planted fault in a temporary copy, on every run, so a rule gone
 * blind fails rather than passing by finding nothing; and two packs of one tree whose files' times
 * differ are seen equal.
 */

import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { inflateRawSync } from "node:zlib";
import { COPIES, pack, zipName } from "../pack.mjs";
import { REPO_ROOT, runGate } from "./lib/gate.mjs";

const SELF = "scripts/checks/check-archives.mjs";
const CLAUDE_MANIFEST = ".claude-plugin/plugin.json";

/** True if any object anywhere in this JSON names hooks. */
const namesHooks = (value) => value !== null && typeof value === "object" && (Object.hasOwn(value, "hooks") || Object.values(value).some(namesHooks));

/** Every entry of a zip, its name and its bytes, read through its central directory. */
function entriesOf(bytes) {
  const end = bytes.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0) throw new Error("has no end of central directory, so it is no zip");
  const entries = [];
  let at = bytes.readUInt32LE(end + 16);
  for (let i = 0; i < bytes.readUInt16LE(end + 10); i++) {
    if (bytes.readUInt32LE(at) !== 0x02014b50) throw new Error(`entry ${i + 1} of its central directory is not one`);
    const method = bytes.readUInt16LE(at + 10);
    const size = bytes.readUInt32LE(at + 20);
    const nameLength = bytes.readUInt16LE(at + 28);
    const local = bytes.readUInt32LE(at + 42);
    const name = bytes.toString("utf8", at + 46, at + 46 + nameLength);
    const start = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28);
    const raw = bytes.subarray(start, start + size);
    if (method !== 0 && method !== 8) throw new Error(`${name} is packed by method ${method}, which this check cannot read`);
    entries.push({ name, data: method === 8 ? inflateRawSync(raw) : raw });
    at += 46 + nameLength + bytes.readUInt16LE(at + 30) + bytes.readUInt16LE(at + 32);
  }
  return entries;
}

/** What one zip of a kind holds that its store refuses. */
function zipFindings(kind, path, version) {
  const file = `dist/${basename(path)}`;
  const findings = [];
  if (basename(path) !== zipName(kind, version)) findings.push({ file, message: `is named for another version than source/manifest.json's ${version}` });
  let entries;
  try {
    entries = entriesOf(readFileSync(path));
  } catch (error) {
    return [...findings, { file, message: error.message }];
  }
  const names = entries.map((entry) => entry.name);
  const manifestName = kind === "claude" ? CLAUDE_MANIFEST : "plugin.json";
  if (kind === "claude") {
    for (const name of names.filter((name) => name !== CLAUDE_MANIFEST && name.endsWith(CLAUDE_MANIFEST))) {
      findings.push({ file, message: `holds a second ${CLAUDE_MANIFEST} at ${name}, beside the one at its root` });
    }
  } else {
    for (const name of names.filter((name) => name.split("/").includes("hooks") || name.endsWith("hooks.json"))) {
      findings.push({ file, message: `carries hooks at ${name}, which OpenAI's plugin directory refuses` });
    }
    if (!names.includes("mcp.json")) findings.push({ file, message: "has no mcp.json at its root" });
  }
  const manifest = entries.find((entry) => entry.name === manifestName);
  if (!manifest) return [...findings, { file, message: `has no ${manifestName} at its root` }];
  let parsed;
  try {
    parsed = JSON.parse(manifest.data.toString("utf8"));
  } catch (error) {
    return [...findings, { file, message: `its ${manifestName} is not JSON: ${error.message}` }];
  }
  if (kind === "open" && namesHooks(parsed)) findings.push({ file, message: `carries hooks: its ${manifestName} names hooks, which OpenAI's plugin directory refuses` });
  if (parsed.version !== version) findings.push({ file, message: `its ${manifestName} version ${parsed.version} differs from source/manifest.json's ${version}` });
  return findings;
}

/** Packs the copies at root twice, tamper running between the two packs, and reads back the second. */
function findingsOf(root, tamper = () => {}) {
  const scratch = mkdtempSync(join(tmpdir(), "dazzer-archives-"));
  try {
    const { version } = JSON.parse(readFileSync(join(root, "source", "manifest.json"), "utf8"));
    const first = pack(root, join(scratch, "first"));
    tamper(root, first);
    const second = pack(root, join(scratch, "second"));
    const findings = COPIES.flatMap(({ kind }) => zipFindings(kind, second[kind], version));
    for (const { kind } of COPIES) {
      if (!readFileSync(first[kind]).equals(readFileSync(second[kind]))) findings.push({ file: `dist/${basename(second[kind])}`, message: "two packs of one tree differ" });
    }
    return findings;
  } catch (error) {
    return [{ file: SELF, message: `could not pack the store copies: ${error.message}` }];
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

/** A temporary copy of what packing reads, the plant written into it, read by findingsOf. */
function plantedFindings(plant, tamper) {
  const copy = mkdtempSync(join(tmpdir(), "dazzer-archives-plant-"));
  try {
    cpSync(join(REPO_ROOT, "store"), join(copy, "store"), { recursive: true });
    cpSync(join(REPO_ROOT, "source", "manifest.json"), join(copy, "source", "manifest.json"));
    plant(copy);
    return findingsOf(copy, tamper);
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
}

const write = (root, path, text) => {
  mkdirSync(join(root, path, ".."), { recursive: true });
  writeFileSync(join(root, path), text);
};
const editJson = (root, path, edit) => writeFileSync(join(root, path), JSON.stringify(edit(JSON.parse(readFileSync(join(root, path), "utf8")))));

/** [the fault, how it is planted, what runs between the two packs, words the refusal must carry]. */
const PLANTS = [
  ["a nested Claude manifest", (root) => write(root, `store/claude/skills/x/${CLAUDE_MANIFEST}`, "{}"), undefined, `holds a second ${CLAUDE_MANIFEST}`],
  ["a hooks file in the open copy", (root) => write(root, "store/dazzer/hooks/hooks.json", "{}"), undefined, "carries hooks"],
  ["an open manifest naming hooks", (root) => editJson(root, "store/dazzer/plugin.json", (json) => ({ ...json, hooks: "./hooks.json" })), undefined, "names hooks"],
  ["a manifest version other than the copies'", (root) => editJson(root, "source/manifest.json", (json) => ({ ...json, version: "0.0.0-planted" })), undefined, "differs from source/manifest.json's"],
  [
    "one byte changed between two packs",
    () => {},
    (root, first) => {
      const bytes = readFileSync(first.claude);
      bytes[bytes.length >> 1] ^= 0xff;
      writeFileSync(first.claude, bytes);
    },
    "two packs of one tree differ",
  ],
];

/** Every file under a folder, so its times can be moved. */
const filesUnder = (folder) => readdirSync(folder, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name));

runGate({
  id: "archives",
  rule: "a store zip carries a second Claude manifest, hooks in the open copy or a version other than source/manifest.json's, or two packs of one tree differ",
  assert(findings) {
    for (const [name, plant, tamper, expect] of PLANTS) {
      const said = plantedFindings(plant, tamper).map((f) => f.message).join("\n");
      if (!said.includes(expect)) findings.push({ file: SELF, message: `the planted fault "${name}" was not refused with "${expect}", so that rule is blind` });
    }
    // Every file's time moved between the two packs: the zips must not see it.
    const moved = plantedFindings(() => {}, (root) => {
      for (const file of filesUnder(join(root, "store"))) utimesSync(file, new Date("2001-02-03T04:05:06Z"), new Date("2001-02-03T04:05:06Z"));
    });
    for (const f of moved) findings.push({ file: SELF, message: `two packs of one tree whose files' times differ were refused: ${f.message}` });

    findings.push(...findingsOf(REPO_ROOT));
  },
});
