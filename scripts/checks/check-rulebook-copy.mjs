#!/usr/bin/env node
/**
 * @purpose Keeps the rulebook's skills this package ships the same bytes Dazzer serves, because a
 * rule shipped as a file and the same rule served by the connection must never read differently.
 *
 * Dazzer's export (packages/graph/scripts/rulebook-skills-export.ts in the product) writes one
 * `<name>/SKILL.md` per rulebook skill and `digest.json` beside them: the pin, each skill's name, its
 * record and the SHA-256 of its bytes, and a SHA-256 over the pin and that list. That folder is
 * source/rulebook/; the generator copies each file to every destination below: the one plugin's
 * skills/ and each store copy's (store/dazzer/skills/ and store/claude/skills/, D136, D144).
 *
 * Refused here: a source or shipped skill whose bytes differ from the digest, a digest whose own
 * SHA-256 does not match what it lists, a skill folder in source/rulebook/ the digest does not name,
 * and a skill under plugins/ or store/ the digest does not name, or outside a destination. The last
 * is what keeps a skill written by hand from shipping as though it were Dazzer's.
 */

import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT, readJson, rel, runGate, walk } from "./lib/gate.mjs";

const SOURCE = join(REPO_ROOT, "source", "rulebook");
const DIGEST = join(SOURCE, "digest.json");
/** Every folder the generator copies the skills into: the one plugin's, and each store copy's. */
const STORES = Object.values(readJson(join(REPO_ROOT, "source", "manifest.json"))?.store?.folders ?? {});
const DESTINATIONS = [join(REPO_ROOT, "plugins", "dazzer", "skills"), ...STORES.map((folder) => join(REPO_ROOT, folder, "skills"))];

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

runGate({
  id: "rulebook-copy",
  purpose: "The rulebook's skills shipped here are byte for byte what Dazzer's export wrote.",
  rule: "every rulebook skill in source/rulebook/, plugins/ and store/ matches source/rulebook/digest.json, and every skill shipped is one it names",
  assert(findings) {
    const digest = readJson(DIGEST, findings);
    if (digest === undefined) return;
    const skills = Array.isArray(digest.skills) ? digest.skills : [];
    if (skills.length === 0) {
      findings.push({ file: rel(DIGEST), message: "names no skills; either the export wrote none or this check has stopped seeing them" });
      return;
    }

    // The digest's own SHA-256 is over the JSON of the pin and the list, as the export writes it.
    const listed = skills.map(({ name, key, sha256: sum }) => ({ name, key, sha256: sum }));
    if (sha256(JSON.stringify({ pin: digest.pin, skills: listed })) !== digest.sha256) {
      findings.push({ file: rel(DIGEST), message: "its sha256 is not the SHA-256 of its pin and skills: it was edited by hand, or the export changed how it writes one" });
    }

    const named = new Set(skills.map((skill) => skill.name));
    for (const skill of skills) {
      for (const where of [join(SOURCE, skill.name, "SKILL.md"), ...DESTINATIONS.map((dir) => join(dir, skill.name, "SKILL.md"))]) {
        if (!existsSync(where)) {
          findings.push({ file: rel(where), message: `is missing, and source/rulebook/digest.json names ${skill.name}` });
          continue;
        }
        const sum = sha256(readFileSync(where));
        if (sum !== skill.sha256) {
          findings.push({
            file: rel(where),
            message:
              `differs from what source/rulebook/digest.json names (${sum.slice(0, 12)} where it says ` +
              `${String(skill.sha256).slice(0, 12)}). Write source/rulebook/ with Dazzer's export, then run node scripts/generate.mjs`,
          });
        }
      }
    }

    for (const entry of readdirSync(SOURCE, { withFileTypes: true })) {
      if (entry.isDirectory() && !named.has(entry.name)) {
        findings.push({ file: rel(join(SOURCE, entry.name)), message: "is not in source/rulebook/digest.json, so nothing says it is Dazzer's" });
      }
    }

    // A skill is a SKILL.md anywhere under plugins/ or store/: each must be a rulebook skill the
    // digest names, in a destination.
    for (const file of [...walk(join(REPO_ROOT, "plugins")), ...walk(join(REPO_ROOT, "store"))]) {
      if (!file.endsWith("/SKILL.md")) continue;
      const name = file.split("/").at(-2);
      if (!DESTINATIONS.some((dir) => file === join(dir, name, "SKILL.md")) || !named.has(name)) {
        findings.push({ file: rel(file), message: "is a skill that is not in source/rulebook/digest.json, so it ships rules Dazzer does not serve" });
      }
    }
  },
});
