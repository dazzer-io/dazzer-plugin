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
 */

import { existsSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT, read, readJson, rel, runGate } from "./lib/gate.mjs";

const TABLE = join(REPO_ROOT, "source", "claims.json");
const READMES = ["store/claude/README.md", "plugins/dazzer/README.md"].map((path) => join(REPO_ROOT, path));
/** The words that make a sentence a promise. */
const PROMISES = /\b(?:never|only|nothing|none|not|no|always|alone|until|without|cannot|every|each time|asks you)\b/i;
/** The parts of a README that say what the plugin does with a person's words, calls and computer. */
const PARTS = /^## (?:What you get|What it runs|What it sends|What it keeps|How to turn it off|Privacy)/;

/** A README's sentences in those parts, a list item's too. */
export function promisesIn(text) {
  const kept = [];
  let isIn = false;
  for (const line of text.split("\n")) {
    if (line.startsWith("## ")) isIn = PARTS.test(line);
    else if (isIn) kept.push(...line.replace(/^\s*[-*]\s+/, "").split(/(?<=[.!?])\s+(?=[A-Z`*])/));
  }
  return kept.map((one) => one.trim()).filter((one) => PROMISES.test(one));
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
      for (const said of promises) if (!table.some(({ claim }) => said.includes(claim) || claim.includes(said))) findings.push({ file: rel(path), message: `promises ${JSON.stringify(said.slice(0, 200))} with no row in source/claims.json: find what shows it, or say less` });
    }
  },
});
