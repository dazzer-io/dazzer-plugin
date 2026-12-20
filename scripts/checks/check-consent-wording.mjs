#!/usr/bin/env node
/**
 * @purpose Refuses a rule copy that tells the AI it may skip the person's yes, by the words Dazzer's
 * rules setting refuses (source/consent-wording.json, read by lib/consent.mjs). Anthropic's plugin
 * check refused copies saying a save "needs no fresh yes" on 19 Dec 2026.
 *
 * Every SKILL.md under source/rulebook, plugins/dazzer/skills, store/claude/skills and store/dazzer/skills
 * is read line by line: Dazzer splits sentences at every line break first, so a line holds whole
 * sentences, and the first refused sentence of each line is named with its file, line and the
 * pattern's why. Finding no SKILL.md at all is a finding, never a check that passes by reading nothing.
 */

import { basename, join } from "node:path";
import { REPO_ROOT, lines, read, rel, runGate, walk } from "./lib/gate.mjs";
import { consentSkipIn } from "./lib/consent.mjs";

const FOLDERS = ["source/rulebook", "plugins/dazzer/skills", "store/claude/skills", "store/dazzer/skills"];

runGate({
  id: "consent-wording",
  rule: "no rule copy tells the AI it may skip the person's yes, by Dazzer's consent wording",
  assert(findings) {
    const files = FOLDERS.flatMap((folder) => walk(join(REPO_ROOT, folder))).filter((file) => basename(file) === "SKILL.md");
    if (files.length === 0) findings.push({ file: FOLDERS.join(", "), message: "holds no SKILL.md, so no rule was read" });
    for (const file of files) {
      for (const { n, text } of lines(read(file))) {
        const found = consentSkipIn(text);
        if (found) findings.push({ file: rel(file), line: n, message: `"${found.sentence}" grants a skip of the person's yes (matched "${found.phrase}"; ${found.id}: ${found.why})` });
      }
    }
  },
});
