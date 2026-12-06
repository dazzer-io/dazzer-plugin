#!/usr/bin/env node
/**
 * @purpose Keeps what only the company can read out of this public repository's text. Its docs,
 * sources, comments and tests once cited internal decision numbers, a person's ruling and file paths
 * inside the private server, which a stranger can neither open nor should be shown; and they said
 * a required check guarded main when it did not, under a licence that named no company.
 *
 * Refused in every tracked text file but package-lock.json (whose hashes are not prose), naming file
 * and line: an internal decision number (D and one to three digits, standing alone, not a %-encoded byte), a person named
 * (or their ruling cited), and a path inside the private server (under its packages, apps or infra folders, or any path
 * attributed to the server by "dazzer:" or "the dazzer repository"; this repository's own paths stay
 * allowed). A public decision record is cited by its four-digit number (decision 0003) and stays
 * allowed. Also refused: an AGENTS.md sentence on required checks that does not name all three main
 * requires (the status check Gates, the security scan workflow and CodeQL code scanning) or that calls
 * Engineer review required; a LICENSE without the company's copyright line; and a LICENSE or AGENTS.md
 * that is not a tracked file present in the working copy.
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
  { pattern: /(?<![%\w])D\d{1,3}\b/, message: "cites an internal decision number; say what was decided, or cite a public record by its four-digit number" },
  { pattern: /\bBen\b/, message: "names a person; say what was decided, not who ruled it" },
  { pattern: /(?<![\w./-])(?:packages|apps|infra)\//, message: "names a path inside the private server, which nobody reading here can open" },
  // This repository's own scripts/, tests/ and docs/ paths stay allowed until they are said to be the server's.
  { pattern: /(?:\bdazzer:|\bthe dazzer repository(?:'s)?,?)\s*`?[\w.-]+\/[\w./-]*/i, message: "names a path inside the private server, which nobody reading here can open" },
];
// Each must be a tracked file present in the working copy: a rule reading a missing file finds nothing.
const MUST_EXIST = ["LICENSE", "AGENTS.md"];

const lineOf = (text, index) => text.slice(0, index).split("\n").length;

/** Every finding for a set of files, given as path and text. */
function findingsOf(files) {
  const findings = [];
  for (const name of MUST_EXIST) {
    if (!files.some(([file]) => file === name)) findings.push({ file: name, message: `${name} is missing: it must be a tracked file present in the working copy` });
  }
  for (const [file, text] of files) {
    text.split("\n").forEach((line, i) => {
      for (const { pattern, message } of LINE_RULES) {
        const hit = line.match(pattern);
        if (hit) findings.push({ file, line: i + 1, message: `"${hit[0]}" ${message}` });
      }
    });
    if (file === "AGENTS.md") {
      // Sentence by sentence, so a required check named across a line break is still read. A sentence
      // ends at a stop followed by a space, so a path such as .github/workflows/x.yml stays whole.
      for (const sentence of text.matchAll(/(?:[^.!?]|[.!?](?=\S))+[.!?]?/g)) {
        const words = sentence[0].replace(/\s+/g, " ");
        const line = lineOf(text, sentence.index + sentence[0].search(/\S/));
        if (/\brequired\b/i.test(words) && /engineer review/i.test(words)) {
          findings.push({ file, line, message: "names Engineer review as required; it is a status set on every pull request, and main does not require it" });
        } else if (/\brequired\b/i.test(words) && /\bcheck/i.test(words) && !(/\bGates\b/.test(words) && /security.scan/i.test(words) && /\bCodeQL\b/.test(words))) {
          findings.push({ file, line, message: "names what main requires without all three: the status check Gates, the security scan workflow and CodeQL code scanning" });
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
  ["another required check", [["AGENTS.md", `The pull request also carries a required\ncheck named **Engineer review**.`]], "Engineer review as required"],
  ["a path named as the server's", [["scripts/x.mjs", `// as the server refuses (${"dazz"}${"er"}: scripts/checks/x.mjs)`]], "private server"],
  ["a path in the server's repository", [["docs/x.md", `See ${"the dazz"}${"er repository"}'s scripts/checks/x.mjs.`]], "private server"],
  ["a server app path", [["docs/x.md", `Built in ${"ap"}${"ps"}/web/src/x.ts.`]], "private server"],
  ["a server infrastructure path", [["docs/x.md", `Set in ${"inf"}${"ra"}/cloud/x.tf.`]], "private server"],
  ["a required check sentence naming Gates alone", [["AGENTS.md", "All of it runs in the job named **Gates**, the one required\ncheck on `main`."]], "the security scan workflow and CodeQL"],
  ["Engineer review called required", [["AGENTS.md", "**Engineer review** is required on every pull request."]], "Engineer review as required"],
  ["a missing LICENSE", [["AGENTS.md", "Nothing here."]], "LICENSE is missing"],
  ["a missing AGENTS.md", [["LICENSE", `MIT License\n\n${COPYRIGHT}\n`]], "AGENTS.md is missing"],
];
const CLEAN = [
  ["docs/x.md", "As decision 0003 says, read scripts/checks/x.mjs, tests/x.test.sh, docs/x.md, source/x.json and plugins/dazzer/x. 2D shapes, abc1234 and https://github.com/apps/x stay. Dazzer: see the guide. A URL-encoded letter, %D7%93, stays."],
  ["AGENTS.md", "It all runs in the one job named **Gates**. GitHub's rules on `main` require the status check **Gates**, the required workflow `.github/workflows/security-scan.yml` (the organisation's security scan) and code scanning by **CodeQL**. **Engineer review** is a status set on every pull request, and `main` does not require it."],
  ["LICENSE", `MIT License\n\n${COPYRIGHT}\n`],
];

runGate({
  id: "public-text",
  rule: "public text carries an internal reference (a decision number, a person or a private server path), AGENTS.md misstates the checks main requires, or LICENSE names no Dazzer Ltd., or either is missing",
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
