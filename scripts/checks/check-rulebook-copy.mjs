#!/usr/bin/env node
/**
 * @purpose Keeps the rulebook's skills this package ships the same bytes Dazzer serves, because a
 * rule shipped as a file and the same rule served by the connection must never read differently.
 *
 * Dazzer's export (the rulebook skills export in the product) writes one
 * `<name>/SKILL.md` per rulebook skill and `digest.json` beside them: the pin, each skill's name, its
 * record and the SHA-256 of its bytes, and a SHA-256 over the pin and that list. That folder is
 * source/rulebook/; the generator copies each file to every destination below: the one plugin's
 * skills/ and each store copy's (store/dazzer/skills/ and store/claude/skills/, D136, D144).
 *
 * Refused here: a source or shipped skill whose bytes differ from the digest, a digest whose own
 * SHA-256 does not match what it lists, a skill folder in source/rulebook/ the digest does not name,
 * and a skill under plugins/ or store/ the digest does not name, or outside a destination. The last
 * is what keeps a skill written by hand from shipping as though it were Dazzer's.
 *
 * The core's skills are held the same way (docs/decisions/0004). Dazzer's core pipeline writes
 * source/core/<key>/ for each way, its SKILL.md and its programs, and source/core/digest.json naming
 * every file's SHA-256; the generator copies each to plugins/dazzer/skills/<key>/. Refused here: a
 * source or shipped core file whose bytes differ from that digest or that is missing, a file in
 * source/core/ it does not name, and a file under plugins/dazzer/skills/ that neither digest names.
 * With no source/core/ the plugin carries no core, and only the rulebook's skills may ship. The
 * store copies carry the rulebook's skills only, never the core.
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
/** The plugin's skills/, where the core ships beside the rulebook. */
const SHIPPED = DESTINATIONS[0];
const CORE = join(REPO_ROOT, "source", "core");
const CORE_DIGEST = join(CORE, "digest.json");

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

    // The core: every file its digest names is there, in source and as shipped, with those bytes.
    const core = existsSync(CORE_DIGEST) ? readJson(CORE_DIGEST, findings) : undefined;
    /** Every file the core's digest names, as "<key>/<path>". */
    const coreNamed = new Set();
    for (const way of Array.isArray(core?.ways) ? core.ways : []) {
      for (const file of Array.isArray(way?.files) ? way.files : []) {
        coreNamed.add(`${way.key}/${file?.path}`);
        for (const where of [join(CORE, String(way.key), String(file?.path)), join(SHIPPED, String(way.key), String(file?.path))]) {
          if (!existsSync(where)) {
            findings.push({ file: rel(where), message: `is missing, and source/core/digest.json names ${way.key}/${file?.path}` });
            continue;
          }
          const sum = sha256(readFileSync(where));
          if (sum !== file.sha256) {
            findings.push({
              file: rel(where),
              message:
                `differs from what source/core/digest.json names (${sum.slice(0, 12)} where it says ` +
                `${String(file.sha256).slice(0, 12)}). Write source/core/ with Dazzer's core pipeline, then run node scripts/generate.mjs`,
            });
          }
        }
      }
    }
    for (const file of walk(CORE)) {
      if (file !== CORE_DIGEST && !coreNamed.has(file.slice(CORE.length + 1))) {
        findings.push({ file: rel(file), message: "is not in source/core/digest.json, so nothing says it is Dazzer's" });
      }
    }

    // What ships as a skill is a rulebook skill's SKILL.md or a file the core's digest names, and
    // nothing else; and a SKILL.md anywhere else under plugins/ is a skill neither digest names.
    for (const file of walk(join(REPO_ROOT, "plugins"))) {
      const inSkills = file.startsWith(`${SHIPPED}/`);
      if (!inSkills && !file.endsWith("/SKILL.md")) continue;
      const within = inSkills ? file.slice(SHIPPED.length + 1) : "";
      const [name, ...rest] = within.split("/");
      if (inSkills && ((named.has(name) && rest.join("/") === "SKILL.md") || coreNamed.has(within))) continue;
      findings.push({
        file: rel(file),
        message: file.endsWith("/SKILL.md")
          ? "is a skill that is not in source/rulebook/digest.json nor source/core/digest.json, so it ships rules Dazzer does not serve"
          : "is a skill's file that source/core/digest.json does not name, so nothing says it is Dazzer's",
      });
    }

    // A store copy carries only the rulebook's skills: a SKILL.md under store/ is one the digest
    // names, in a store copy's skills/.
    for (const file of walk(join(REPO_ROOT, "store"))) {
      if (!file.endsWith("/SKILL.md")) continue;
      const name = file.split("/").at(-2);
      if (!DESTINATIONS.slice(1).some((dir) => file === join(dir, name, "SKILL.md")) || !named.has(name)) {
        findings.push({ file: rel(file), message: "is a skill that is not in source/rulebook/digest.json, so it ships rules Dazzer does not serve" });
      }
    }
  },
});
