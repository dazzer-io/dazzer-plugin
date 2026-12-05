#!/usr/bin/env node
/**
 * @purpose Keeps what only the company can read out of this public repository's text. Its docs,
 * sources, comments and tests once cited internal decision numbers, a person's ruling and file paths
 * inside the private server, which a stranger can neither open nor should be shown; and they said
 * a required check guarded main when it did not, under a licence that named no company.
 *
 * Refused in every tracked text file but package-lock.json (whose hashes are not prose), naming file
 * and line: an internal decision number (D and one to three digits, standing alone), a person named
 * (or their ruling cited), and a path inside the private server. A public decision record is cited by
 * its four-digit number (decision 0003) and stays allowed. Also refused: an AGENTS.md sentence
 * calling anything but Gates a required check, and a LICENSE without the company's copyright line.
 *
 * Each rule is first seen refusing a planted fault, on every run, so a rule gone blind fails rather
 * than passing by finding nothing. The plants are built from parts so this file holds none itself.
 */

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT, runGate } from "./lib/gate.mjs";

const COPYRIGHT = "Copyright (c) 2026 Dazzer Ltd.";
const LINE_RULES = [
  { pattern: /\bD\d{1,3}\b/, message: "cites an internal decision number; say what was decided, or cite a public record by its four-digit number" },
  { pattern: /\bBen\b/, message: "names a person; say what was decided, not who ruled it" },
  { pattern: /\bpackages\//, message: "names a path inside the private server, which nobody reading here can open" },
];

const lineOf = (text, index) => text.slice(0, index).split("\n").length;

/** Every finding for a set of files, given as path and text. */
function findingsOf(files) {
  const findings = [];
  for (const [file, text] of files) {
    text.split("\n").forEach((line, i) => {
      for (const { pattern, message } of LINE_RULES) {
        const hit = line.match(pattern);
        if (hit) findings.push({ file, line: i + 1, message: `"${hit[0]}" ${message}` });
      }
    });
    if (file === "AGENTS.md") {
      // Sentence by sentence, so a required check named across a line break is still read.
      for (const sentence of text.matchAll(/[^.!?]+[.!?]?/g)) {
        const words = sentence[0].replace(/\s+/g, " ");
        if (/required check/i.test(words) && (!/\bGates\b/.test(words) || /engineer review/i.test(words))) {
          findings.push({ file, line: lineOf(text, sentence.index + sentence[0].search(/\S/)), message: "calls something other than Gates a required check; Gates is the one check main requires" });
        }
      }
    }
    if (file === "LICENSE" && !text.includes(COPYRIGHT)) {
      findings.push({ file, message: `has no "${COPYRIGHT}" line, so it names no company as the copyright holder` });
    }
  }
  return findings;
}

/** [the fault, the files it is planted in, words the refusal must carry]. */
const PLANTS = [
  ["an internal decision number", [["docs/x.md", `Decided as ${"D"}${"42"}.`]], "internal decision number"],
  ["a person's ruling", [["docs/x.md", `${"B"}${"en"}'s ruling, 1 Dec.`]], "names a person"],
  ["a private server path", [["scripts/x.mjs", `// read from ${"pack"}${"ages"}/graph/src/x.ts`]], "private server"],
  ["another required check", [["AGENTS.md", `The pull request also carries a required\ncheck named **Engineer review**.`]], "required check"],
  ["a licence naming no company", [["LICENSE", "MIT License\n\nCopyright (c) 2026 Dazzer\n"]], COPYRIGHT],
];
const CLEAN = [
  ["docs/x.md", "As decision 0003 says, Gates is the one required check. 2D shapes and abc1234 stay."],
  ["AGENTS.md", "Gates is the one required check on main."],
  ["LICENSE", `MIT License\n\n${COPYRIGHT}\n`],
];

runGate({
  id: "public-text",
  rule: "public text carries an internal reference (a decision number, a person or a private server path), AGENTS.md names a required check other than Gates, or LICENSE names no Dazzer Ltd.",
  assert(findings) {
    for (const [name, files, expect] of PLANTS) {
      const said = findingsOf(files).map((f) => f.message).join("\n");
      if (!said.includes(expect)) findings.push({ file: "scripts/checks/check-public-text.mjs", message: `the planted fault "${name}" was not refused with "${expect}", so that rule is blind` });
    }
    for (const f of findingsOf(CLEAN)) findings.push({ file: "scripts/checks/check-public-text.mjs", message: `the clean sample was refused: ${f.message}` });

    const listed = spawnSync("git", ["ls-files", "-z"], { cwd: REPO_ROOT, encoding: "utf8" });
    if (listed.status !== 0) {
      findings.push({ file: ".", message: `could not list the tracked files: ${listed.stderr || listed.error?.message}` });
      return;
    }
    const files = [];
    for (const file of listed.stdout.split("\0").filter(Boolean)) {
      if (file === "package-lock.json") continue;
      let bytes;
      try {
        bytes = readFileSync(join(REPO_ROOT, file));
      } catch {
        continue; // tracked but deleted in this working copy: nothing to publish
      }
      if (bytes.includes(0)) continue; // binary, such as the icon
      files.push([file, bytes.toString("utf8")]);
    }
    findings.push(...findingsOf(files));
  },
});
