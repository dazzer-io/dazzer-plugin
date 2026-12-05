#!/usr/bin/env node
/**
 * @purpose Keeps the plugin's front page opening the way the org page at github.com/dazzer-io does:
 * the logo in both themes, the headline, the Monday/Thursday picture and one install row, with a
 * Made by Dazzer footer. A picture the README names must ship beside it, every install link must
 * land on a real heading of docs/install.md, and a shipped picture may carry nothing that runs or
 * fetches: GitHub serves them from this repository to anyone who opens it. The top block never
 * names ChatGPT, where the plugin does not work.
 */

import { readdirSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT, exists, lines, read, rel, runGate } from "./lib/gate.mjs";

const README = join(REPO_ROOT, "README.md");
const INSTALL = join(REPO_ROOT, "docs", "install.md");
const ASSETS = join(REPO_ROOT, "assets");

/** The task's whole failure line, so a refusal here says what the proof for it says. */
const FAILS = "the plugin page lacks the logo, the headline, the picture or an install link";

const HEADLINE = "**Your team's decisions, in the AI tools you already use.**";
/** Where the top block ends: the first section the front page leaves to the rest of the README. */
const TOP_END = "## What you install";
const FOOTER =
  '<p align="center"><sub>Made by <a href="https://dazzer.io">Dazzer</a> · <a href="https://github.com/dazzer-io">github.com/dazzer-io</a></sub></p>';
/**
 * What a picture served from this repository may not hold: anything that runs, links or fetches.
 * Read across the whole text, since an attribute may open a line of its own.
 */
const UNSAFE_SVG = [
  [/chatgpt/gi, "the name ChatGPT (the plugin does not work there)"],
  [/<script/gi, "<script"],
  [/(^|\s)on[a-z]+\s*=/gim, "an on*= attribute"],
  [/href/gi, "href"],
  [/url\(/gi, "url("],
  [/@import/gi, "@import"],
  [/data:/gi, "data:"],
];

/** A <picture> whose dark source and light image are the two named files. */
const pictureOf = (dark, light) =>
  new RegExp(
    `<picture>\\s*<source[^>]*media="\\(prefers-color-scheme: dark\\)"[^>]*srcset="${dark}"[^>]*>\\s*<img[^>]*src="${light}"[^>]*>\\s*</picture>`,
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
  purpose: "The plugin page opens like the org page, with pictures that ship, are safe, and install links that land.",
  rule: FAILS,
  assert(findings) {
    const say = (file, message, line) => findings.push({ file: rel(file), line, message: `${FAILS}: ${message}` });
    if (!exists(README)) return say(README, "README.md is missing");

    const text = read(README);
    const end = text.indexOf(TOP_END);
    const top = end < 0 ? text : text.slice(0, end);
    if (end < 0) say(README, `no "${TOP_END}" section, so the top block has no end`);

    if (!/^<div align="center">\s*<picture>/.test(top)) say(README, "does not open with the centred <picture> logo", 1);
    if (!pictureOf("assets/logo-dark.svg", "assets/logo-light.svg").test(top))
      say(README, "the logo is not shown in both themes (dark source assets/logo-dark.svg, image assets/logo-light.svg)");
    if (!top.includes(HEADLINE)) say(README, `the headline ${HEADLINE} is missing from the top block`);
    if (!pictureOf("assets/team-memory-dark.svg", "assets/team-memory-light.svg").test(top))
      say(README, "the team-memory picture is not shown in both themes (assets/team-memory-dark.svg, assets/team-memory-light.svg)");

    for (const { n, text: line } of lines(text)) {
      for (const m of line.matchAll(/(?<![\w./-])assets\/[\w./-]*\w/g)) {
        if (!exists(join(REPO_ROOT, m[0]))) say(README, `names ${m[0]}, which does not exist`, n);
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

    const svgs = exists(ASSETS) ? readdirSync(ASSETS).filter((f) => f.endsWith(".svg")) : [];
    for (const name of svgs) {
      const file = join(ASSETS, name);
      const svg = read(file);
      for (const [pattern, what] of UNSAFE_SVG) {
        for (const m of svg.matchAll(pattern)) {
          const at = m.index + (m[1]?.length ?? 0);
          say(file, `the picture holds ${what}, which a picture served from this repository may not`, svg.slice(0, at).split("\n").length);
        }
      }
    }
  },
});
