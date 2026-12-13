#!/usr/bin/env node
/**
 * @purpose Keeps what only the company can read out of this public repository's text. Its docs,
 * sources, comments and tests once cited internal decision numbers, a person's ruling and file paths
 * inside the private server, which a stranger can neither open nor should be shown; and they said
 * a required check guarded main when it did not, under a licence that named no company.
 *
 * Refused in every tracked text file but package-lock.json (whose hashes are not prose), naming file
 * and line: an internal decision number (D and one to three digits, standing alone, not a %-encoded byte), a person
 * .github/CODEOWNERS names (each owner's login up to its first hyphen, capitalised, as a whole word, so no
 * name is typed here), an internal task id (m, a number, then two or more hyphenated words), and a path
 * inside the private server (under its packages, apps or infra folders, or any path attributed to the
 * server by "dazzer:" or "the dazzer repository"; this repository's own paths stay allowed). A public decision record is cited by its four-digit number (decision 0003) and stays
 * allowed. Also refused: an AGENTS.md sentence on required checks that does not name all three main
 * requires (the status check Gates, the security scan workflow and CodeQL code scanning) or that calls
 * Engineer review required; a LICENSE without the company's copyright line; and a LICENSE, AGENTS.md or
 * .github/CODEOWNERS that is not a tracked file present in the working copy.
 *
 * Two decision records once shared the number 0004, so a citation of decision 0004 named two records.
 * Also refused: two decision records under docs/decisions/ whose names open with the same four digits;
 * a path to a decision record under docs/decisions/, or a link between two records, naming none
 * that is tracked; a bare citation (decision 0003, or a path ending decisions/0003) whose number no
 * tracked record under docs/decisions/ carries; and a README of the installed plugin or a store copy that does not say the Dazzer
 * name and logo are Dazzer Ltd.'s trademarks and not licensed under MIT, since each carries the icon
 * and a copy taken from the bundle would otherwise read the logo as MIT like the code.
 *
 * Each rule is first seen refusing a planted fault, on every run, so a rule gone blind fails rather
 * than passing by finding nothing. The plants are built from parts so this file holds none itself.
 */

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT, runGate } from "./lib/gate.mjs";

const COPYRIGHT = "Copyright (c) 2026 Dazzer Ltd.";
const OWNERS = ".github/CODEOWNERS";
const PERSON = "names a person; say what was decided, not who ruled it";
const LINE_RULES = [
  { pattern: /(?<![%\w])D\d{1,3}\b/, message: "cites an internal decision number; say what was decided, or cite a public record by its four-digit number" },
  { pattern: /\bm\d+(?:\.\d+)?-[a-z]+-[a-z0-9]+/, message: "cites an internal task id; say what the change does" },
  { pattern: /(?<![\w./-])(?:packages|apps|infra)\//, message: "names a path inside the private server, which nobody reading here can open" },
  // This repository's own scripts/, tests/ and docs/ paths stay allowed until they are said to be the server's.
  { pattern: /(?:\bdazzer:|\bthe dazzer repository(?:'s)?,?)\s*`?[\w.-]+\/[\w./-]*/i, message: "names a path inside the private server, which nobody reading here can open" },
];
// Each must be a tracked file present in the working copy: a rule reading a missing file finds nothing.
const READMES = ["plugins/dazzer/README.md", "store/claude/README.md", "store/dazzer/README.md"];
const MUST_EXIST = ["LICENSE", "AGENTS.md", OWNERS, ...READMES];
const TRADEMARK = ["trademarks of Dazzer Ltd.", "not licensed under MIT"];
const DECISIONS = "docs/decisions/";

const lineOf = (text, index) => text.slice(0, index).split("\n").length;

/** The people the owners file names, each a login's first segment capitalised (a team, org/name, is no person). */
function ownersOf(files) {
  const text = files.find(([file]) => file === OWNERS)?.[1] ?? "";
  const names = [...text.replace(/#.*$/gm, "").matchAll(/@([A-Za-z0-9]+)[\w-]*(?![\w/-])/g)].map(([, first]) => first[0].toUpperCase() + first.slice(1).toLowerCase());
  return [...new Set(names)].map((name) => ({ pattern: new RegExp(`\\b${name}\\b`), message: PERSON }));
}

/** Every finding for a set of files, given as path and text. */
function findingsOf(files) {
  const findings = [];
  for (const name of MUST_EXIST) {
    if (!files.some(([file]) => file === name)) findings.push({ file: name, message: `${name} is missing: it must be a tracked file present in the working copy` });
  }
  const records = files.map(([file]) => file).filter((file) => file.startsWith(DECISIONS) && /^\d{4}-/.test(file.slice(DECISIONS.length)));
  for (const file of records) {
    const others = records.filter((other) => other !== file && other.slice(DECISIONS.length, DECISIONS.length + 4) === file.slice(DECISIONS.length, DECISIONS.length + 4));
    if (others.length) findings.push({ file, message: `shares its number with another decision record: ${others.join(", ")}` });
  }
  const rules = [...LINE_RULES, ...ownersOf(files)];
  for (const [file, text] of files) {
    text.split("\n").forEach((line, i) => {
      for (const { pattern, message } of rules) {
        const hit = line.match(pattern);
        if (hit) findings.push({ file, line: i + 1, message: `"${hit[0]}" ${message}` });
      }
      // A path ending decisions/<record>, or a record's link to a sibling record.
      const cited = [...line.matchAll(/(?<=\bdecisions\/)\d{4}-[\w-]+\.md/g)];
      if (file.startsWith(DECISIONS)) cited.push(...line.matchAll(/(?<=\]\()\d{4}-[\w-]+\.md/g));
      for (const [name] of cited) {
        if (!records.includes(DECISIONS + name)) findings.push({ file, line: i + 1, message: `"${name}" names a decision record that does not exist` });
      }
      // A citation by number alone: decision 0003, decisions/0003, docs/decisions/0003.
      for (const [said, number] of line.matchAll(/\bdecisions?[ /](\d{4})(?![\w-])/gi)) {
        if (!records.some((record) => record.slice(DECISIONS.length, DECISIONS.length + 4) === number)) findings.push({ file, line: i + 1, message: `"${said}" names a decision record that does not exist` });
      }
    });
    if (READMES.includes(file)) {
      const flat = text.replace(/\s+/g, " ");
      if (!TRADEMARK.every((words) => flat.includes(words))) {
        findings.push({ file, message: `carries no trademark note: it ships the Dazzer icon, so it must say the name and logo are "${TRADEMARK[0]}" and "${TRADEMARK[1]}"` });
      }
    }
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
  ["a person the owners file names", [[OWNERS, `* @${"ave"}${"ry"}-example`], ["docs/x.md", `${"Ave"}${"ry"}'s ruling, 1 Dec.`]], "names a person"],
  ["an internal task id", [["docs/x.md", `As planned in ${"m4"}-example-plan.`]], "internal task id"],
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
  ["two decision records with one number", [[`${DECISIONS}0007-one.md`, "One."], [`${DECISIONS}0007-two.md`, "Two."]], "shares its number with another decision record"],
  ["a path to no decision record", [[`${DECISIONS}0007-one.md`, "One."], ["scripts/x.mjs", `// as docs/${"decisions"}/0007-gone.md says`]], "names a decision record that does not exist"],
  ["a link between records to no record", [[`${DECISIONS}0007-one.md`, `See [${"decision"} 0006](0006-gone.md).`]], "names a decision record that does not exist"],
  ["a bare citation of no decision record", [[`${DECISIONS}0007-one.md`, "One."], ["docs/x.md", `As ${"decision"} 0099 says.`]], "names a decision record that does not exist"],
  ["a bare path to no decision record", [[`${DECISIONS}0007-one.md`, "One."], ["scripts/x.mjs", `// as docs/${"decisions"}/0099 says`]], "names a decision record that does not exist"],
  ["a README with no trademark note", [["store/claude/README.md", "# Dazzer\n\nMIT licence."]], "carries no trademark note"],
];
const NOTE = "## Trademark\n\nThe Dazzer name and logo are trademarks of Dazzer Ltd. and are not licensed under MIT.\n";
const CLEAN = [
  ["docs/x.md", "As decision 0003 says, read scripts/checks/x.mjs, tests/x.test.sh, docs/x.md, source/x.json and plugins/dazzer/x. 2D shapes, abc1234 and https://github.com/apps/x stay. Dazzer: see the guide. A URL-encoded letter, %D7%93, stays."],
  ["AGENTS.md", "It all runs in the one job named **Gates**. GitHub's rules on `main` require the status check **Gates**, the required workflow `.github/workflows/security-scan.yml` (the organisation's security scan) and code scanning by **CodeQL**. **Engineer review** is a status set on every pull request, and `main` does not require it."],
  ["LICENSE", `MIT License\n\n${COPYRIGHT}\n`],
  [OWNERS, `# owners\n* @${"ave"}${"ry"}-example @dazzer-io/maintainers`],
  [`${DECISIONS}0003-three.md`, "Three."],
  [`${DECISIONS}0006-one.md`, "One."],
  [`${DECISIONS}0007-two.md`, `Read [${"decision"} 0006](0006-one.md).`],
  ["scripts/x.mjs", `// as docs/${"decisions"}/0007-two.md and docs/${"decisions"}/0006 say`],
  ...READMES.map((file) => [file, `# Dazzer\n\n${NOTE}`]),
];

runGate({
  id: "public-text",
  rule: "public text carries an internal reference (a decision number, a person the owners file names, a task id or a private server path), AGENTS.md misstates the checks main requires, or LICENSE names no Dazzer Ltd., or it, AGENTS.md or the owners file is missing, or two decision records share a number, or a path or citation names no decision record, or a README carries no trademark note",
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
