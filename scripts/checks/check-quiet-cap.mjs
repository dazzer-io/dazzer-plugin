#!/usr/bin/env node
/**
 * @purpose Holds the text the plugin's generator writes for a message that has nothing to do with
 * the person's records under the cap. On quiet the module adds nothing there but the person's own
 * corrections, which Dazzer sizes (tests/dazzer-plate/quiet.test.ts holds the module to that), so
 * what is left is the save reminder: source/words.json's checkpoint, written into
 * prompts/capture-tap.txt, in the envelope capture-sweep.sh puts around it with the next message. It
 * stays until its replacement is proven, held at or below the first quiet reading's count, which
 * read the reminder main carries: so the cap is that reminder as it stands where this change starts
 * (its merge base with origin/main), read, never typed, and it can only fall.
 *
 * Counted as the quiet test counts what a hook added: every character the AI reads but line breaks,
 * with a thread of 36 characters, the length of Claude Code's chat ids. The rule is first seen
 * refusing a reminder one character longer, on every run, so a measure gone blind fails rather than
 * passing; and no base that can be read fails too.
 */

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT, runGate } from "./lib/gate.mjs";
import { baseCommit } from "./check-quiet-run.mjs";

const TAP = "plugins/dazzer/prompts/capture-tap.txt";
const SWEEP = "plugins/dazzer/scripts/capture-sweep.sh";
/** A chat id's length in Claude Code, as the thread the reminder names. */
const THREAD = "0".repeat(36);

/** The characters the save reminder adds to a message, read through `read`; undefined when its envelope cannot be read. */
function reminderChars(read) {
  // The one envelope with the next message; its quotes are written \\" in the script.
  const envelope = read(SWEEP).match(/"additionalContext":"((?:\\\\"|[^"])*)"/)?.[1];
  if (envelope === undefined || envelope.split("%s").length !== 3) return undefined;
  const fills = [read(TAP).replace(/\n/g, ""), THREAD];
  const said = envelope.replace(/\\\\"/g, '"').replace(/%s/g, () => fills.shift());
  return [...said].filter((ch) => ch !== "\n").length;
}

runGate({
  id: "quiet-cap",
  rule: "the save reminder, all the generated text an unrelated message gets on quiet, runs over the cap",
  assert(findings) {
    const base = baseCommit();
    if (base === undefined) {
      findings.push({ file: ".", message: "where this change starts cannot be read (no merge base with origin/main), so the cap is not known: fetch origin/main and run this again" });
      return;
    }
    const here = (path) => readFileSync(join(REPO_ROOT, path), "utf8");
    const cap = reminderChars((path) => execFileSync("git", ["-C", REPO_ROOT, "show", `${base}:${path}`], { encoding: "utf8" }));
    const now = reminderChars(here);
    if (cap === undefined || now === undefined) {
      findings.push({ file: SWEEP, message: `the save reminder's envelope with the next message cannot be read ${cap === undefined ? `at ${base}` : "here"}, so its size is not known` });
      return;
    }
    const longer = reminderChars((path) => (path === TAP ? `${here(path)}x` : here(path)));
    if (!(longer > cap || now < cap)) findings.push({ file: TAP, message: "a reminder one character longer was not refused, so the measure has gone blind" });
    if (now > cap) findings.push({ file: TAP, message: `the save reminder adds ${now} characters to a message, over the cap of ${cap}, what it added where this change starts` });
  },
});
