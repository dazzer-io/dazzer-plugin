#!/usr/bin/env node
/**
 * @purpose Keeps what we tell people matching what the code does. The settings we
 * document and the settings the scripts actually read are one set with two renderings;
 * when they drift, the instructions quietly become fiction.
 * The removal instructions are checked for the same reason - they were left naming
 * one installable piece after a release created a second.
 *
 * The settings table lives in docs/how-it-works.md and the removal steps in docs/install.md.
 *
 * Two vendor facts the pages once got wrong unseen are held too. Claude's plugin page says
 * "Plugins are available on all plans." (https://support.claude.com/en/articles/13837440-use-plugins-in-claude,
 * read 13 Dec 2026), so no page a person reads may say plugins need a paid plan. Cursor's plugin pages
 * now open as Grok Build's (https://docs.grok.com/build/agents-window/plugins, read 13 Dec 2026), so
 * where a person reads the tool's name it is shown as Grok Build (formerly Cursor); its id, commands
 * and file names stay cursor. Each of those rules is first seen refusing a planted fault, on every
 * run, so a rule gone blind fails rather than passing by finding nothing.
 */

import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT, read, rel, runGate, walk } from "./lib/gate.mjs";

const SETTINGS_DOC = join(REPO_ROOT, "docs", "how-it-works.md");
const INSTALL_DOC = join(REPO_ROOT, "docs", "install.md");

/** Every page a person reads about plans and the tool's name. */
const PAGES = ["README.md", "docs/install.md", "tools.manifest.json", "source/words.json", "plugins/dazzer/README.md"];
const PAID = /\bpaid\s+(?:Claude\s+)?plans?\b/i;
const RENAMED = "Grok Build (formerly Cursor)";
const ANCHOR = "grok-build-formerly-cursor";
/** [the file, where in it the tool's name is shown, whether that place shows it as RENAMED]. */
const NAME_PLACES = [
  ["README.md", "the install row", (t) => t.split("\n").some((l) => l.startsWith("**Install:**") && l.includes(`[${RENAMED}](docs/install.md#${ANCHOR})`))],
  ["README.md", "the Supported tools row", (t) => t.split("\n").some((l) => l.startsWith(`| ${RENAMED} |`) && l.includes(`(docs/install.md#${ANCHOR})`))],
  ["docs/install.md", "the contents entry", (t) => t.split("\n").includes(`- [${RENAMED}](#${ANCHOR})`)],
  ["docs/install.md", "the section heading", (t) => t.split("\n").includes(`## ${RENAMED}`)],
  ["tools.manifest.json", "the name of the tool whose id is cursor", (t) => {
    try {
      return JSON.parse(t).tools?.find((tool) => tool.id === "cursor")?.name === RENAMED;
    } catch {
      return false;
    }
  }],
];

/** The two vendor-fact rules' findings for pages given as { file: text }. */
function vendorFindings(pages) {
  const out = [];
  for (const file of PAGES) {
    if (pages[file] === undefined) {
      out.push({ file, message: "missing" });
      continue;
    }
    pages[file].split("\n").forEach((line, i) => {
      const hit = line.match(PAID);
      if (hit) out.push({ file, line: i + 1, message: `says "${hit[0]}": Claude's page says plugins are available on all plans (read 13 Dec 2026)` });
    });
  }
  for (const [file, place, shows] of NAME_PLACES) {
    if (pages[file] !== undefined && !shows(pages[file])) {
      out.push({ file, message: `${place} does not show the tool as ${RENAMED}: Cursor is shown alone, or the place is gone` });
    }
  }
  return out;
}

/** [the fault, how it is planted in the real pages, words the refusal must carry]. */
const PLANTS = [
  ["a paid-plan line", (p) => ({ ...p, "README.md": `${p["README.md"]}Plugins need a paid Claude plan.\n` }), "Claude's page says plugins are available on all plans"],
  ["a paid-plan line in the generated README", (p) => ({ ...p, "plugins/dazzer/README.md": `${p["plugins/dazzer/README.md"]}On any paid plan.\n` }), "Claude's page says plugins are available on all plans"],
  ...NAME_PLACES.map(([file, place]) => [
    `Cursor alone in ${place} of ${file}`,
    (p) => ({ ...p, [file]: p[file].split(RENAMED).join("Cursor") }),
    `${place} does not show the tool as ${RENAMED}`,
  ]),
];

const settingNames = (text) => new Set([...text.matchAll(/\bDAZZER_[A-Z0-9_]+\b/g)].map((m) => m[0]));

/** One `## Heading` section of a page, up to the next heading of that level. */
function section(text, heading) {
  const start = text.search(new RegExp(`^## ${heading}\\s*$`, "m"));
  if (start === -1) return "";
  const rest = text.slice(start);
  const end = rest.slice(1).search(/^## /m);
  return end === -1 ? rest : rest.slice(0, end + 1);
}

runGate({
  id: "docs-truth",
  purpose: "Documented settings and the code agree; removal names every piece; the pages say what Claude's and Grok Build's own pages say.",
  rule: "the settings we document and the settings we read must be one set; removal must name every installable piece; no page says plugins need a paid plan, and where a person reads the tool's name it shows as Grok Build (formerly Cursor)",
  assert(findings) {
    const pages = Object.fromEntries(PAGES.filter((file) => existsSync(join(REPO_ROOT, file))).map((file) => [file, read(join(REPO_ROOT, file))]));
    // A plant needs every page to plant in; a missing page is reported by the run below.
    if (Object.keys(pages).length === PAGES.length) {
      for (const [name, plant, expect] of PLANTS) {
        const said = vendorFindings(plant(pages)).map((f) => f.message).join("\n");
        if (!said.includes(expect)) findings.push({ file: "scripts/checks/check-docs-truth.mjs", message: `the planted fault "${name}" was not refused with "${expect}", so that rule is blind` });
      }
    }
    findings.push(...vendorFindings(pages));

    for (const doc of [SETTINGS_DOC, INSTALL_DOC]) {
      if (!existsSync(doc)) findings.push({ file: rel(doc), message: "missing" });
    }
    if (findings.length > 0) return;

    // Settings the shipped scripts actually read.
    const inCode = new Set();
    for (const file of walk(join(REPO_ROOT, "plugins"))) {
      if (!file.endsWith(".sh")) continue;
      for (const name of settingNames(read(file))) inCode.add(name);
    }

    // Settings we document, taken from the settings table only.
    const table = read(SETTINGS_DOC).match(/\|\s*Variable[\s\S]*?(?=\n#{1,6}\s|\n*$)/)?.[0] ?? "";
    const documented = settingNames(table);
    const where = rel(SETTINGS_DOC);

    for (const name of inCode) {
      if (!documented.has(name)) {
        findings.push({ file: where, message: `${name} changes behaviour but is not documented in the settings table` });
      }
    }
    for (const name of documented) {
      if (!inCode.has(name)) {
        findings.push({ file: where, message: `${name} is documented but nothing reads it` });
      }
    }

    // Removal must name every installable piece.
    const removal = section(read(INSTALL_DOC), "Remove");
    if (!removal) {
      findings.push({ file: rel(INSTALL_DOC), message: 'has no "## Remove" section' });
    } else {
      const plugins = readdirSync(join(REPO_ROOT, "plugins"), { withFileTypes: true })
        .filter((e) => e.isDirectory())
        .map((e) => e.name);
      for (const name of plugins) {
        if (!removal.includes(`${name}@`)) {
          findings.push({
            file: rel(INSTALL_DOC),
            message: `removal never mentions "${name}", so anyone following it removes only part of what they installed`,
          });
        }
      }
    }
  },
});
