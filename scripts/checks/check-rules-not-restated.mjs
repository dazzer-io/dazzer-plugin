#!/usr/bin/env node
/**
 * @purpose Keeps the rules out of this package. Everything shipped here is a TRIGGER — when to
 * reach for the memory, and where the rules are served — and never the rules themselves. A rule
 * written here survives a deploy: it needs a file edit, a published version, and every user to
 * update before it stops saying the old thing. Every other copy this product has removed lived on
 * something the engine serves, where a correction reaches people the moment it deploys. This
 * repository's own boundary already says why that is wrong: "a second copy will silently diverge
 * from the real one".
 *
 * WHY IT LOOKS AT SHAPE RATHER THAN WORDS. The engine has a fence that fingerprints canonical
 * rulebook content and refuses an exact copy. That fence would pass every file this gate was
 * written for, because what shipped here was never a copy — it was a PARAPHRASE. The sheet taught
 * four verbs in its own sentences and the product has seven; the saving prompt rewrote the capture
 * rule in its own words. Fingerprints cannot see either. So this gate refuses the SHAPE of
 * teaching: a file that defines what the verbs do, numbers the habits, or fences the boundaries is
 * teaching rules whatever sentences it uses.
 *
 * AND NOW IT ALSO READS WORDS. The package ships the rulebook itself, as skills copied byte for
 * byte from Dazzer's export (source/rulebook/, held by check-rulebook-copy.mjs). Those copies are
 * the rules; every other file under plugins/ is a trigger, and none may repeat seven words in a row
 * of a rulebook skill: the server's own measure (its no-rule-said-outside-the-rulebook test in the
 * product): case, punctuation, markdown and backticks taken away, a run is seven words both carry.
 *
 * THE CORE'S SKILLS ARE READ TOO. The plugin also carries Dazzer's core skills, generated from
 * source/core/ (docs/decisions/0005). They are methods, not the rulebook, so they are no copies: every
 * file of theirs under plugins/ is read like any other shipped file, and so is the hooks module, and
 * a core skill that repeats seven words of a rulebook skill fails here, before a release. This is the
 * plugin's one home of the measure; no second copy of it is written for the core.
 *
 * WHAT IT CANNOT REACH, said here rather than discovered later. It sees structure and borrowed
 * phrases. A rule restated in other words, as one flowing paragraph with no heading and no list,
 * walks past it. That is a real floor and the reason this gate is not the only thing holding the
 * line — the shipped files are small enough to be read whole in review, and the gate is what stops
 * the shape growing back while nobody is looking.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT, read, rel, runGate, walk } from "./lib/gate.mjs";

/**
 * Everything shipped into somebody else's AI. Each must be a trigger, never a rule.
 *
 * A prompt carries a `budget`: a trigger is short by nature — it names a moment and a record —
 * and a restated rule is long. The saving prompt stood at 709 characters when this gate was
 * written, and most of them paraphrased the capture rule: "skip anything merely floated,
 * explored or uncertain" is the rulebook's "Unsure it's settled? It isn't — wait", and "never
 * save speculation" is its "never capture half-thoughts".
 *
 * THE BUDGET IS NOT A ROUND NUMBER. It is what a moment, a pointer, and this delivery's OWN two
 * lines actually cost. Those two are not rules and do not belong in the rulebook: one says where
 * to find the saving tool when the harness has not loaded it yet, and one — "IF YOU SAVED
 * NOTHING, THIS CHECKPOINT IS INVISIBLE" — is measured behaviour of this delivery. Its own test
 * records why: "without these words the model reported the absence in every trial, with them in
 * none". A first pass at this gate set the budget below that line's cost and the suite caught it
 * immediately, which is the only reason it is still shipped.
 *
 * A length is a blunt instrument and is used here deliberately: this file has no headings and no
 * lists for the shapes above to catch, so length is the only structural thing left, and it is the
 * one that actually moves when prose turns into a rule.
 */
const SHIPPED = [
  { file: join(REPO_ROOT, "plugins", "dazzer", "instructions", "copilot.md") },
  { file: join(REPO_ROOT, "plugins", "dazzer", "prompts", "capture-tap.txt"), budget: 420 },
  { file: join(REPO_ROOT, "plugins", "dazzer", "prompts", "capture-ask.txt"), budget: 420 },
];

/** How many words in a row make a second copy: the server's own number. */
const RUN_WORDS = 7;
const RULEBOOK = join(REPO_ROOT, "source", "rulebook");
/** The plugin the rulebook's skills are copied into. */
const SKILLS = join(REPO_ROOT, "plugins", "dazzer", "skills");

/**
 * Text as a sequence of words: lower-cased, split on whatever is not a letter or a number of any
 * script, nothing dropped, so a run copied in Hebrew or Arabic is found. Dazzer's own reading
 * (its wordsOf, in the server's tokenising code) by the same rule; WORDS_OF holds both to
 * one fixture, kept in both repositories.
 */
const wordsOf = (text) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const WORDS_OF = join(REPO_ROOT, "scripts", "checks", "words-of.json");

/** Whether this reader gives the fixture's words for each of its texts; the first that differs is named. */
function readsAsDazzer(findings) {
  let cases;
  try {
    cases = JSON.parse(readFileSync(WORDS_OF, "utf8"));
  } catch (error) {
    findings.push({ file: rel(WORDS_OF), message: `cannot be read, so this reader cannot be held to Dazzer's: ${error.message}` });
    return false;
  }
  if (!Array.isArray(cases) || cases.length === 0) {
    findings.push({ file: rel(WORDS_OF), message: "holds no texts, so this reader is held to nothing" });
    return false;
  }
  for (const { text, words } of cases) {
    const read = typeof text === "string" ? wordsOf(text) : undefined;
    if (JSON.stringify(read) === JSON.stringify(words)) continue;
    findings.push({
      file: rel(WORDS_OF),
      message: `this reader's words differ from Dazzer's for ${JSON.stringify(text)}: ${JSON.stringify(read)}, where the fixture says ${JSON.stringify(words)}. Instead: one split rule on both sides`,
    });
    return false;
  }
  return true;
}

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
    instead: "name no verbs: the connection greeting already names all seven, live, from the one table",
  },
  {
    what: "a numbered list of habits",
    // "1. **Recall before you answer.**" — the rulebook's own habits, renumbered here.
    find: /^\s*\d+\.\s*\*\*[^*]+\*\*/m,
    instead: "say WHEN to reach for the memory; the habits are served live and read from there",
  },
  {
    what: "a section that fences the boundaries",
    find: /^#{1,6}\s*Boundaries\s*$/im,
    instead: "the boundaries are a rule the rulebook holds — point at it rather than restating it",
  },
  {
    what: "a section that teaches the verbs",
    find: /^#{1,6}\s*The\s+\w+\s+everyday\s+verbs?\s*$/im,
    instead: "drop the section: an AI learns the verbs from the connection, not from this file",
  },
];

runGate({
  id: "rules-not-restated",
  purpose: "Everything shipped here is a trigger. The rules are served live and never written down here.",
  rule: "a shipped file may say WHEN to reach for the memory and WHERE the rules are, and nothing about what they say",
  assert(findings) {
    // The words are read as Dazzer reads them, or no run found here means anything.
    if (!readsAsDazzer(findings)) return;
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
            `restates a rule the live rulebook holds — ${length} characters where a trigger fits in ` +
            `${budget}. Instead: name the moment and the record that holds the rule, and let it be read there`,
        });
      }
      for (const shape of TEACHING) {
        const hit = shape.find.exec(text);
        if (!hit) continue;
        findings.push({
          file: rel(file),
          line: text.slice(0, hit.index).split("\n").length,
          message: `restates a rule the live rulebook holds — ${shape.what}. Instead: ${shape.instead}`,
        });
      }
    }
  },
});
