#!/usr/bin/env node
/**
 * @purpose Holds what the two READMEs promise about a person's words, calls and computer to what shows it.
 * Anthropic's plugin directory refused version 1.5.1 on 25 Dec 2026 for "a safety or privacy claim that the
 * tools contradict", and its rule needs no intent: one sentence wider than the code is enough.
 *
 * source/claims.json is the table: each promise in the README's own words, with a test, a piece of code, a
 * check or a page that shows it, or why it cannot be shown here. A promise reworded without its row, a row
 * whose proof is gone, and a sentence that promises something (never, only, nothing, not, always, alone,
 * until ...) in the parts on what the plugin sends, keeps and turns off with no row of its own are each
 * refused, so a README is not changed by hand without looking again at the code. Whether a proof proves its
 * promise is a reader's to judge: this holds that somebody did, and that it is still there.
 *
 * A long sentence can hold more than its row says. So source/claims-read.json keeps a hash of each promising
 * sentence, in every part of each README, as it was last read against the code, and a sentence with one word changed is refused until it
 * has been read again: `node scripts/checks/check-claims.mjs --read` then writes the hashes anew. And
 * source/untrue.json names sentences found untrue, refused in every README, skill and manifest it names,
 * Dazzer's own rules included. What it cannot see: a new untrue sentence in a skill or a guide in docs/.
 */

import { createHash } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT, read, readJson, rel, runGate, walk } from "./lib/gate.mjs";

const TABLE = join(REPO_ROOT, "source", "claims.json");
const UNTRUE = join(REPO_ROOT, "source", "untrue.json");
const LAST_READ = join(REPO_ROOT, "source", "claims-read.json");
const READMES = ["store/claude/README.md", "plugins/dazzer/README.md"].map((path) => join(REPO_ROOT, path));
/** The words that make a sentence a promise. */
const PROMISES = /\b(?:never|only|nothing|none|not|no|always|alone|until|without|cannot|every|each time|asks you)\b/i;
/** The parts of a README that say what the plugin does with a person's words, calls and computer. */
const PARTS = /^## (?:What you get|What it runs|What it sends|What it keeps|How to turn it off|Privacy)/;
/** The other parts, whose promises need no row but are read again when a word changes. A part in neither list is refused, so one renamed never drops out unseen. */
const OTHERS = /^## (?:Connecting|Three things to try|If something does not work|What Dazzer's tools can change|How to add it|Trademark)/;
const EVERY_PART = /^/;

/** A README's promising sentences in the parts asked for, a list item's too; what stands before the first part is in every part alone. */
export function promisesIn(text, parts = PARTS) {
  const kept = [];
  let isIn = parts === EVERY_PART;
  for (const line of text.split("\n")) {
    if (line.startsWith("## ")) isIn = parts.test(line);
    else if (isIn) kept.push(...line.replace(/^\s*[-*]\s+/, "").split(/(?<=[.!?])\s+(?=[A-Z`*])/));
  }
  return kept.map((one) => one.trim()).filter((one) => PROMISES.test(one));
}

/** A sentence as its reading is kept. */
const hashOf = (said) => createHash("sha256").update(said).digest("hex").slice(0, 16);

if (process.argv.includes("--read")) {
  let before = {};
  try {
    before = JSON.parse(read(LAST_READ)).hashes ?? {};
  } catch (error) {
    // The first reading has no file yet; one that cannot be read or is no JSON stops here, before it is written over.
    if (error.code !== "ENOENT") throw error;
  }
  const hashes = {};
  for (const path of READMES) {
    const promises = [...new Set(promisesIn(read(path), EVERY_PART))];
    for (const said of promises) if (!before[rel(path)]?.includes(hashOf(said))) console.log(`now taken as read, ${rel(path)}: ${said}\n`);
    hashes[rel(path)] = promises.map(hashOf).sort();
  }
  writeFileSync(LAST_READ, `${JSON.stringify({ why: "A hash of each promising sentence of each README, as last read against the code (scripts/checks/check-claims.mjs).", hashes }, null, 2)}\n`);
}

/** Why a proof does not stand, or undefined. */
function brokenProof(proof) {
  const path = proof.test ?? proof.code ?? proof.check ?? proof.facts;
  if (path === undefined) return typeof proof.limit === "string" && proof.limit.length > 20 ? undefined : "names no proof and says no reason it cannot be shown";
  if (!existsSync(join(REPO_ROOT, path))) return `${path} is gone`;
  const held = proof.test === undefined ? (proof.code === undefined ? undefined : (proof.holds ?? "")) : (proof.name ?? "");
  if (held === "") return `says nothing to look for in ${path}`;
  if (held !== undefined && !read(join(REPO_ROOT, path)).replaceAll("\\'", "'").includes(held)) return `${path} no longer holds ${JSON.stringify(held)}`;
  return undefined;
}

runGate({
  id: "claims",
  rule: "every promise the READMEs make about a person's words, calls and computer has a row in source/claims.json with what shows it",
  assert(findings) {
    const table = readJson(TABLE, findings);
    if (!Array.isArray(table) || table.length === 0) return void findings.push({ file: rel(TABLE), message: "holds no promise, so nothing here is held to anything" });
    const readmes = READMES.map((path) => ({ path, text: read(path) }));
    const lastRead = readJson(LAST_READ, findings)?.hashes ?? {};
    const untrue = readJson(UNTRUE, findings)?.sentences ?? [];
    if (untrue.length === 0) findings.push({ file: rel(UNTRUE), message: "names no sentence, so one found untrue can come back" });
    for (const { pattern, in: folders, why, instead } of untrue) {
      const filesIn = (folder) => (existsSync(join(REPO_ROOT, folder)) ? walk(join(REPO_ROOT, folder)).filter((file) => /\.(?:md|json|mdc)$/.test(file)) : []);
      if (folders.length === 0) findings.push({ file: rel(UNTRUE), message: `${JSON.stringify(pattern)} is looked for in no folder` });
      for (const folder of folders) if (filesIn(folder).length === 0) findings.push({ file: rel(UNTRUE), message: `${JSON.stringify(pattern)} is looked for in ${folder}, which holds no file to read` });
      const files = folders.flatMap(filesIn);
      for (const file of files) if (new RegExp(pattern, "i").test(read(file).replace(/\s+/g, " "))) findings.push({ file: rel(file), message: `says ${JSON.stringify(pattern)}, which is not true: ${why}. Instead: ${instead}` });
    }
    for (const { claim, proof } of table) {
      if (typeof claim !== "string" || !readmes.some(({ text }) => text.includes(claim))) findings.push({ file: rel(TABLE), message: `no README says ${JSON.stringify(claim)} any more: read the new words against the code, then change the row` });
      if (!Array.isArray(proof) || proof.length === 0) findings.push({ file: rel(TABLE), message: `${JSON.stringify(claim)} names no proof` });
      for (const one of proof ?? []) {
        const why = brokenProof(one);
        if (why !== undefined) findings.push({ file: rel(TABLE), message: `${JSON.stringify(claim)}: ${why}` });
      }
    }
    for (const { path, text } of readmes) {
      const promises = promisesIn(text);
      if (promises.length === 0) findings.push({ file: rel(path), message: "holds no promise this check can find, so it has gone blind" });
      for (const line of text.split("\n")) if (line.startsWith("## ") && !PARTS.test(line) && !OTHERS.test(line)) findings.push({ file: rel(path), message: `has a part this check does not know, ${JSON.stringify(line)}: say in it whether its promises need a row` });
      for (const said of promisesIn(text, EVERY_PART)) if (!lastRead[rel(path)]?.includes(hashOf(said))) findings.push({ file: rel(path), message: `${JSON.stringify(said.slice(0, 200))} was changed since it was last read against the code: read all of it again, then run node scripts/checks/check-claims.mjs --read` });
      for (const said of promises) if (!table.some(({ claim }) => said.includes(claim) || claim.includes(said))) findings.push({ file: rel(path), message: `promises ${JSON.stringify(said.slice(0, 200))} with no row in source/claims.json: find what shows it, or say less` });
    }
  },
});
