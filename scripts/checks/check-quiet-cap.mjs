#!/usr/bin/env node
/**
 * @purpose Holds the text the plugin's generator writes for a message that has nothing to do with
 * the person's records under the cap. On quiet the module adds nothing there but the person's own
 * corrections, which Dazzer sizes (tests/dazzer-plate/quiet.test.ts holds the module to that), so
 * what is left is the save reminder with the next message in Claude Code, which capture-sweep.sh
 * holds whole (source/words.json's unsavedLine, scripts/generate.mjs holding the two alike). Until
 * docs/decisions/0010 its words stood in prompts/capture-tap.txt and the script put them in an
 * envelope, so a base before that is read from both files. The cap is that reminder as it stands
 * where this change starts (its merge base with origin/main), read, never typed, and it can only fall.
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
  // The first envelope with the next message is Claude Code's; its quotes are written \\\\" in the script.
  const envelope = read(SWEEP).match(/"additionalContext":"((?:\\\\"|[^"])*)"/)?.[1];
  const holes = envelope?.split("%s").length;
  if (holes !== 2 && holes !== 3) return undefined;
  const fills = holes === 3 ? [read(TAP).replace(/\n/g, ""), THREAD] : [THREAD];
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
    const longer = reminderChars((path) => (path === SWEEP ? here(path).replace('"additionalContext":"', '"additionalContext":"x') : here(path)));
    if (longer !== now + 1) findings.push({ file: SWEEP, message: "a reminder one character longer was not counted as longer, so the measure has gone blind" });
    if (now > cap) findings.push({ file: SWEEP, message: `the save reminder adds ${now} characters to a message, over the cap of ${cap}, what it added where this change starts` });
  },
});
