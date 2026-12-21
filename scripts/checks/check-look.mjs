#!/usr/bin/env node
/**
 * @purpose Keeps the look of Dazzer's control the approved one. A build once passed every test and
 * still looked wrong, so tests/look/approved.json holds, for each approved state, the elements its
 * pictures were painted from, and a fingerprint of each picture. This draws the states again and
 * refuses any other element, colour, word or size: a new look needs new approved pictures. No picture
 * of the Claude app is kept here, only fingerprints.
 *
 *   node scripts/checks/check-look.mjs                                   draws and compares, on any machine
 *   node scripts/checks/check-look.mjs --trees <candidate>               writes each state's two trees into a
 *                                                                        folder, <state>-button.json and <state>-line.json
 *   node scripts/checks/check-look.mjs --record <candidate> <approved>   writes the record, on a Mac with the Claude app
 *
 * To approve a new look: write the trees, paint each state from them, dark and light, into the same
 * folder as <state>-dark.png and <state>-light.png, have the pictures approved, and record them
 * against the folder of approved ones, painted by the same version of the app. It never paints. The
 * app's own drawing of one tree can change by one shade in a few pixels from run to run: one such
 * picture is painted again, and the comparison stays exact.
 */

import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { REPO_ROOT, readJson, rel, runGate } from "./lib/gate.mjs";
import { differences, drawStates, fileOf, recordOf } from "./lib/look.mjs";

const RECORD = join(REPO_ROOT, "tests", "look", "approved.json");
const CONTROL = join(REPO_ROOT, "plugins", "dazzer", "hooks", "control.tsx");
const [asked, ...folders] = process.argv.slice(2);
/** How many folders each thing asked for takes; the check alone takes none. */
const TAKES = { "--trees": 1, "--record": 2 };

/** The version of the Claude app on this Mac. */
function appVersion() {
  try {
    return execFileSync("plutil", ["-extract", "CFBundleShortVersionString", "raw", "/Applications/Claude.app/Contents/Info.plist"], { encoding: "utf8" }).trim();
  } catch {
    throw new Error("the record is written on a Mac with the Claude app, since its version is part of it");
  }
}

runGate({
  id: "approved-look",
  rule: "what the control draws is what its approved pictures were painted from",
  assert(findings) {
    if (asked !== undefined && folders.length !== TAKES[asked]) {
      findings.push({ file: "scripts/checks/check-look.mjs", message: "takes nothing, --trees <candidate> or --record <candidate> <approved>" });
      return;
    }
    try {
      const drawn = drawStates(join(REPO_ROOT, "plugins", "dazzer"));
      if (asked === "--trees") {
        for (const [state, trees] of Object.entries(drawn)) {
          for (const [part, tree] of Object.entries(trees)) writeFileSync(join(folders[0], fileOf.tree(state, part)), `${JSON.stringify(tree)}\n`);
        }
      } else if (asked === "--record") {
        const { record, problems } = recordOf(drawn, ...folders.map((folder) => resolve(folder)), appVersion());
        for (const message of problems) findings.push({ file: rel(RECORD), message: `not written: ${message}` });
        if (problems.length === 0) writeFileSync(RECORD, `${JSON.stringify(record, null, 2)}\n`);
      } else {
        for (const [state, what] of differences(drawn, readJson(RECORD, findings))) {
          findings.push({ file: rel(CONTROL), message: `the state "${state}" does not match the approved look: ${what}; put it back, or have new pictures of it approved and record them (scripts/checks/check-look.mjs says how)` });
        }
      }
    } catch (error) {
      findings.push({ file: rel(CONTROL), message: error.message });
    }
  },
});
