#!/usr/bin/env node
/**
 * @purpose Keeps the plugin's front page opening the way the org page at github.com/dazzer-io does:
 * the logo in both themes, the headline, the Monday/Thursday picture and one install row, with a
 * Made by Dazzer footer. Every picture is drawn from the organisation's one copy in
 * dazzer-io/.github brand/, which checks that each is safe to serve; this repository keeps no copy
 * of its own, so a change to the logo there shows here with nothing to update. Every install link
 * must land on a real heading of docs/install.md. The top block never names ChatGPT, where the
 * plugin does not work. The release workflow publishes notes for every version it tags, so the
 * page's Releases box is never left behind the tags.
 */

import { readdirSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT, exists, lines, read, rel, runGate } from "./lib/gate.mjs";

const README = join(REPO_ROOT, "README.md");
const INSTALL = join(REPO_ROOT, "docs", "install.md");
const RELEASE = join(REPO_ROOT, ".github", "workflows", "release.yml");
const ASSETS = join(REPO_ROOT, "assets");
/** The organisation's one copy of every brand picture, the same address the org page uses. */
const BRAND = "https://raw.githubusercontent.com/dazzer-io/.github/main/brand/";

/** The task's whole failure line, so a refusal here says what the proof for it says. */
const FAILS = "the plugin page lacks the logo, the headline, the picture or an install link, keeps its own copy of a brand picture, or a version ships with no release notes";

const HEADLINE = "**Your team's decisions, in the AI tools you already use.**";
/** Where the top block ends: the first section the front page leaves to the rest of the README. */
const TOP_END = "## What you install";
const FOOTER =
  '<p align="center"><sub>Made by <a href="https://dazzer.io">Dazzer</a> · <a href="https://github.com/dazzer-io">github.com/dazzer-io</a></sub></p>';
/** A text matched as itself inside a pattern: every character that means something there escaped. */
const literal = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A <picture> whose dark source and light image are exactly the two named addresses. */
const pictureOf = (dark, light) =>
  new RegExp(
    `<picture>\\s*<source[^>]*media="\\(prefers-color-scheme: dark\\)"[^>]*srcset="${literal(dark)}"[^>]*>\\s*<img[^>]*src="${literal(light)}"[^>]*>\\s*</picture>`,
  );

/** GitHub's anchor for a heading: lower case, punctuation dropped, spaces to hyphens. */
const anchorOf = (heading) =>
  heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N} _-]/gu, "")
    .replace(/ /g, "-");

runGate({
  id: "check-front-page",
  purpose: "The plugin page opens like the org page, with pictures from the org's one copy and install links that land.",
  rule: FAILS,
  assert(findings) {
    const say = (file, message, line) => findings.push({ file: rel(file), line, message: `${FAILS}: ${message}` });
    if (!exists(README)) return say(README, "README.md is missing");

    const text = read(README);
    const end = text.indexOf(TOP_END);
    const top = end < 0 ? text : text.slice(0, end);
    if (end < 0) say(README, `no "${TOP_END}" section, so the top block has no end`);

    if (!/^<div align="center">\s*<picture>/.test(top)) say(README, "does not open with the centred <picture> logo", 1);
    if (!pictureOf(`${BRAND}logo-dark.svg`, `${BRAND}logo-light.svg`).test(top))
      say(README, `the logo is not shown in both themes (dark source ${BRAND}logo-dark.svg, image ${BRAND}logo-light.svg)`);
    if (!top.includes(HEADLINE)) say(README, `the headline ${HEADLINE} is missing from the top block`);
    if (!pictureOf(`${BRAND}team-memory-dark.svg`, `${BRAND}team-memory-light.svg`).test(top))
      say(README, `the team-memory picture is not shown in both themes (${BRAND}team-memory-dark.svg, ${BRAND}team-memory-light.svg)`);

    for (const { n, text: line } of lines(text)) {
      for (const m of line.matchAll(/(?<![\w./-])assets\/[\w./-]*\w/g)) {
        say(README, `names its own copy ${m[0]}; draw it from ${BRAND} instead`, n);
      }
    }

    const anchors = exists(INSTALL)
      ? new Set(read(INSTALL).split("\n").filter((l) => /^#{1,6} /.test(l)).map((l) => anchorOf(l.replace(/^#+ /, ""))))
      : new Set();
    const installRow = lines(top).find(({ text: l }) => l.startsWith("**Install:**"));
    if (!installRow) say(README, "no **Install:** row in the top block");
    for (const { n, text: line } of lines(top)) {
      for (const m of line.matchAll(/\]\(docs\/install\.md(?:#([^)]*))?\)/g)) {
        if (!m[1]) say(README, `install link ${m[0].slice(2)} names no section`, n);
        else if (!anchors.has(m[1])) say(README, `install link #${m[1]} is not a heading in docs/install.md`, n);
      }
    }
    if (installRow && !/\]\(docs\/install\.md#/.test(installRow.text)) say(README, "the install row links to no install section", installRow.n);

    for (const { n, text: line } of lines(top)) {
      if (/chatgpt/i.test(line)) say(README, "the top block names ChatGPT, where the plugin does not work", n);
    }

    const tail = text.slice(text.lastIndexOf("## Licence") < 0 ? text.length : text.lastIndexOf("## Licence"));
    if (!tail.trimEnd().endsWith(FOOTER)) say(README, 'the "Made by Dazzer" footer is not the last line after "## Licence"');

    // Comment lines dropped first, so a step that survives only as a comment does not count.
    const release = (exists(RELEASE) ? read(RELEASE) : "").split("\n").filter((l) => !/^\s*#/.test(l)).join("\n");
    if (!/gh release create "v\$VERSION"[^\n]*--verify-tag[^\n]*--generate-notes/.test(release))
      say(RELEASE, 'no step runs gh release create "v$VERSION" --verify-tag --generate-notes, so a version can ship with no notes');

    if (exists(ASSETS)) {
      for (const name of readdirSync(ASSETS).filter((f) => f.endsWith(".svg") || f.endsWith(".png"))) {
        say(join(ASSETS, name), `a copy of a brand picture lives here; the org's one copy in ${BRAND} is the only one`);
      }
    }
  },
});
