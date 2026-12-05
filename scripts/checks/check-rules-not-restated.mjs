#!/usr/bin/env node
/**
 * @purpose Keeps the rules out of everything shipped here but the rulebook itself. The plugin ships
 * Dazzer's rulebook as skills, copied byte for byte from Dazzer's export (source/rulebook/, held by
 * check-rulebook-copy.mjs); every other file under plugins/ is a trigger, saying when to reach for
 * the memory, and a rule restated there survives a deploy and drifts from the one Dazzer keeps.
 *
 * It reads words: no file but a skill copy may repeat seven words in a row of a rulebook skill, the
 * server's own measure (packages/graph/src/mcp/__tests__/no-rule-said-outside-the-rulebook.test.ts in
 * the product): case, punctuation, markdown and backticks taken away.
 *
 * And it reads shape, because a rule restated in other words shares no seven words with the skill:
 * a file that defines what the verbs do, numbers the habits or fences the boundaries is teaching the
 * rules whatever sentences it uses, and so is a trigger grown long. A rule restated as one flowing
 * paragraph of ordinary length still walks past it; the shipped triggers are small enough to read
 * whole in review.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT, read, rel, runGate, walk } from "./lib/gate.mjs";

/**
 * The triggers shipped into somebody else's AI, each held to the shapes below. A prompt carries a
 * `budget`: a trigger names a moment and what to do, and is short; a restated rule is long. The save
 * reminder's budget sits above its own length today, so it moves only when the reminder grows into
 * prose about what to save.
 */
const SHIPPED = [
  { file: join(REPO_ROOT, "plugins", "dazzer", "instructions", "copilot.md") },
  { file: join(REPO_ROOT, "plugins", "dazzer", "prompts", "capture-tap.txt"), budget: 420 },
];

/** How many words in a row make a second copy: the server's own number. */
const RUN_WORDS = 7;
const RULEBOOK = join(REPO_ROOT, "source", "rulebook");
/** The plugin the rulebook's skills are copied into. */
const SKILLS = join(REPO_ROOT, "plugins", "dazzer", "skills");

/** Text as a sequence of words: case, punctuation, markdown, backticks and separators gone. */
const wordsOf = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").split(" ").filter(Boolean);

/** Every run of RUN_WORDS words a rulebook skill carries, to the skill carrying it; and the copies. */
function rulebookRuns(findings) {
  const runs = new Map();
  const copies = new Set();
  let digest;
  try {
    digest = JSON.parse(readFileSync(join(RULEBOOK, "digest.json"), "utf8"));
  } catch (error) {
    findings.push({ file: rel(join(RULEBOOK, "digest.json")), message: `cannot be read, so nothing here can be held to the rulebook: ${error.message}` });
    return { runs, copies };
  }
  for (const { name } of Array.isArray(digest.skills) ? digest.skills : []) {
    const source = join(RULEBOOK, name, "SKILL.md");
    if (!existsSync(source)) continue;
    copies.add(join(SKILLS, name, "SKILL.md"));
    const words = wordsOf(read(source));
    for (let at = 0; at + RUN_WORDS <= words.length; at += 1) {
      const run = words.slice(at, at + RUN_WORDS).join(" ");
      if (!runs.has(run)) runs.set(run, name);
    }
  }
  if (runs.size === 0) findings.push({ file: rel(RULEBOOK), message: "holds no rulebook skill words, so this check would pass by seeing nothing" });
  return { runs, copies };
}

/**
 * The shapes teaching takes. Each names what it catches so a failure reads as a reason rather
 * than a pattern, and each was present in a real shipped file when this gate was written.
 */
const TEACHING = [
  {
    what: "a list that defines what a verb does",
    // "- **recall** - ask in plain language..." — the verb, then its behaviour.
    find: /^\s*[-*]\s*\*\*(recall|remember|confirm|forget|track|repair|report_gap)\*\*/im,
    instead: "name no verbs: the rulebook's skills say what each one does",
  },
  {
    what: "a numbered list of habits",
    // "1. **Recall before you answer.**" — the rulebook's own habits, renumbered here.
    find: /^\s*\d+\.\s*\*\*[^*]+\*\*/m,
    instead: "say WHEN to reach for the memory; the habits are the rulebook's skills",
  },
  {
    what: "a section that fences the boundaries",
    find: /^#{1,6}\s*Boundaries\s*$/im,
    instead: "the boundaries are a rule the rulebook holds — point at its skill rather than restating it",
  },
  {
    what: "a section that teaches the verbs",
    find: /^#{1,6}\s*The\s+\w+\s+everyday\s+verbs?\s*$/im,
    instead: "drop the section: an AI learns the verbs from the rulebook's skills and the connection, not from this file",
  },
];

runGate({
  id: "rules-not-restated",
  purpose: "Everything shipped here but the rulebook's own skills is a trigger, never a rule.",
  rule: "a shipped file other than a rulebook skill may say WHEN to reach for the memory and which skill holds the rule, and nothing about what the rules say",
  assert(findings) {
    // No shipped file but the rulebook's own copies repeats seven words of the rulebook.
    const { runs, copies } = rulebookRuns(findings);
    for (const file of walk(join(REPO_ROOT, "plugins"))) {
      if (copies.has(file)) continue;
      const words = wordsOf(read(file));
      for (let at = 0; at + RUN_WORDS <= words.length; at += 1) {
        const run = words.slice(at, at + RUN_WORDS).join(" ");
        if (!runs.has(run)) continue;
        findings.push({
          file: rel(file),
          message: `restates a rule the rulebook holds — it repeats seven words of the ${runs.get(run)} skill: "${run}". Instead: leave the rule to the skill`,
        });
        break;
      }
    }

    for (const { file, budget } of SHIPPED) {
      let text;
      try {
        text = read(file);
      } catch {
        findings.push({ file: rel(file), message: "shipped file is missing" });
        continue;
      }
      const length = text.trim().length;
      if (budget !== undefined && length > budget) {
        findings.push({
          file: rel(file),
          message:
            `restates a rule the rulebook holds — ${length} characters where a trigger fits in ` +
            `${budget}. Instead: name the moment, and leave the rule to its skill`,
        });
      }
      for (const shape of TEACHING) {
        const hit = shape.find.exec(text);
        if (!hit) continue;
        findings.push({
          file: rel(file),
          line: text.slice(0, hit.index).split("\n").length,
          message: `restates a rule the rulebook holds — ${shape.what}. Instead: ${shape.instead}`,
        });
      }
    }
  },
});
