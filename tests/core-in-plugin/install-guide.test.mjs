/**
 * @purpose Holds docs/install.md to each tool's own page on how a server added by hand signs in, and to
 * the two links a person needs beside the hand-written steps: the steps Dazzer has tried live, on
 * dazzer.io/connect, and the plugin files each release attaches. Each vendor's words were read on
 * 14 Dec 2026 from its own page:
 * - Claude Code, code.claude.com/docs/en/mcp: a startup notice when a server needs sign-in; `/mcp`, or
 *   `claude mcp login <name>` in a terminal.
 * - Codex, learn.chatgpt.com/docs/extend/mcp: `codex mcp login <name>`, with `--no-browser` where there
 *   is no browser.
 * - GitHub Copilot CLI, docs.github.com copilot-cli command reference: `/mcp auth <name>` opens a
 *   browser sign-in, and the server reconnects by itself afterwards.
 * - Grok Build, docs.grok.com/build/agents-window/mcp: no sign-in command for a server added by hand.
 * - Antigravity, antigravity.google/docs/mcp: `/mcp`, the server marked [Auth Needed], Authenticate,
 *   paste the code; or in the app, Customizations > Installed > MCP Servers > Authenticate, Submit.
 * - Devin, docs.devin.ai/cli/extensibility/mcp/configuration: asks the first time the server is used,
 *   or `devin mcp login <name>`.
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const PAGE = readFileSync(join(ROOT, "docs", "install.md"), "utf8");
const SIGN_IN_FACTS = JSON.parse(readFileSync(join(ROOT, "tools.manifest.json"), "utf8")).installConnection.signInByTool;
/** The task's failure sentence, opening every message, so a red run says what it was for. */
const FAILS =
  "a tool's sign-in in docs/install.md is not the vendor's documented action, or the guide does not link dazzer.io/connect and the latest release's plugin files; or the install guide shows a sign-in step its install facts do not name, a sign-in step not watched working is missing from that tool's Not yet confirmed, or Before you start states one tool's sign-in behaviour";

/** The text under a "## heading", up to the next "## " heading. */
function section(heading) {
  const lines = PAGE.split("\n");
  const start = lines.indexOf(`## ${heading}`);
  assert.notEqual(start, -1, `${FAILS}: docs/install.md has no "## ${heading}" section`);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith("## "));
  return rest.slice(0, end === -1 ? undefined : end).join("\n");
}

/** A section's **Sign in.** paragraph, with any command block under it, up to the next bold label. */
function signIn(heading) {
  const text = section(heading);
  const start = text.indexOf("**Sign in.**");
  assert.notEqual(start, -1, `${FAILS}: the ${heading} section of docs/install.md has no **Sign in.** paragraph`);
  const rest = text.slice(start + "**Sign in.**".length);
  const end = rest.search(/^\*\*/m);
  return rest.slice(0, end === -1 ? undefined : end);
}

/** A section's **Not yet confirmed:** paragraph, up to the next bold label. */
function notYetConfirmed(heading) {
  const text = section(heading);
  const start = text.indexOf("**Not yet confirmed:**");
  assert.notEqual(start, -1, `${FAILS}: the ${heading} section of docs/install.md has no **Not yet confirmed:** paragraph`);
  const rest = text.slice(start + "**Not yet confirmed:**".length);
  const end = rest.search(/^\*\*/m);
  return rest.slice(0, end === -1 ? undefined : end);
}

/** Text with each run of whitespace as one space, so a step wrapped across lines still reads as one. */
const flat = (text) => text.replace(/\s+/g, " ");

/** What a paragraph shows a person to type or add: each fenced line and each code span. */
function stepsShown(paragraph) {
  const out = [];
  const prose = [];
  let fenced = false;
  for (const line of paragraph.split("\n")) {
    if (line.trimStart().startsWith("```")) {
      fenced = !fenced;
      continue;
    }
    if (!fenced) prose.push(line);
    else if (line.trim().length > 0) out.push(line.trim());
  }
  for (const [, span] of prose.join("\n").matchAll(/`([^`]+)`/g)) out.push(flat(span).trim());
  return out;
}

/**
 * Each tool's sign-in: its id in tools.manifest.json, the name a person reads, what its paragraph must
 * give, and what it must no longer say.
 */
const TOOLS = [
  {
    heading: "Claude Code",
    id: "claude-code",
    name: "Claude Code",
    gives: [
      ["`/mcp`", "typing /mcp in Claude Code"],
      ["claude mcp login dazzer", "the terminal command claude mcp login dazzer"],
      [/notice/i, "the notice Claude Code shows at start when a server needs sign-in"],
    ],
  },
  {
    heading: "Codex",
    id: "codex",
    name: "Codex",
    gives: [
      ["codex mcp login dazzer", "the command codex mcp login dazzer"],
      ["--no-browser", "the --no-browser option for a computer without a browser"],
    ],
  },
  {
    heading: "GitHub Copilot",
    id: "copilot",
    name: "Copilot",
    gives: [
      ["/mcp auth dazzer", "the command /mcp auth dazzer"],
      [/reconnects/i, "that the server reconnects by itself after the sign-in"],
    ],
    never: [[/restart Copilot/i, "the unbacked advice to restart Copilot"]],
  },
  {
    heading: "Grok Build (formerly Cursor)",
    id: "cursor",
    name: "Grok Build",
    gives: [[/names no sign-in command/i, "plainly that Grok Build's page names no sign-in command"]],
    never: [[/if it asks/i, "the unbacked advice to restart and sign in if it asks"]],
  },
  {
    heading: "Antigravity",
    id: "antigravity",
    name: "Antigravity",
    gives: [
      ["`/mcp`", "typing /mcp in Antigravity's terminal"],
      ["Auth Needed", "the server marked Auth Needed"],
      ["**Authenticate**", "the Authenticate choice"],
      [/paste the code/i, "pasting the code"],
      ["**Customizations**", "the app's Customizations route"],
      ["**Submit**", "the app's Submit button"],
    ],
    never: [[/on their own/i, "the claim that remote servers sign in on their own"]],
  },
  {
    heading: "Devin",
    id: "devin",
    name: "Devin",
    gives: [
      ["devin mcp login dazzer", "the command devin mcp login dazzer"],
      [/first time/i, "that Devin asks by itself the first time Dazzer is used"],
    ],
  },
];

for (const { heading, gives, never = [] } of TOOLS) {
  test(`${heading}: the sign-in is the one its own page documents`, () => {
    const paragraph = signIn(heading);
    for (const [want, what] of gives) {
      const found = typeof want === "string" ? paragraph.includes(want) : want.test(paragraph);
      assert.ok(found, `${FAILS}: the ${heading} sign-in in docs/install.md does not give ${what}`);
    }
    for (const [refused, what] of never) {
      assert.ok(!refused.test(paragraph), `${FAILS}: the ${heading} sign-in in docs/install.md still gives ${what}`);
    }
  });
}

test("every tool with install facts for its sign-in has a section held here", () => {
  assert.deepEqual(
    TOOLS.map((t) => t.id).sort(),
    Object.keys(SIGN_IN_FACTS).sort(),
    `${FAILS}: the tools held here are not the tools tools.manifest.json gives a sign-in for, so one tool's sign-in goes unchecked`,
  );
});

for (const { heading, id } of TOOLS) {
  test(`${heading}: every sign-in step the guide shows is named in its install facts`, () => {
    const facts = SIGN_IN_FACTS[id];
    assert.ok(facts, `${FAILS}: tools.manifest.json gives no sign-in for ${id}`);
    for (const step of stepsShown(signIn(heading))) {
      assert.ok(
        [facts.command, facts.note].some((said) => typeof said === "string" && flat(said).includes(step)),
        `${FAILS}: the ${heading} sign-in in docs/install.md shows "${step}", which signInByTool.${id} in tools.manifest.json names in neither its command nor its note`,
      );
    }
  });

  test(`${heading}: a sign-in step not watched working is named under Not yet confirmed`, () => {
    const facts = SIGN_IN_FACTS[id];
    const unconfirmed = flat(notYetConfirmed(heading));
    if (typeof facts?.proven !== "string" || facts.proven.length === 0) {
      assert.ok(
        unconfirmed.includes("the sign-in"),
        `${FAILS}: no ${heading} sign-in has been watched working (signInByTool.${id}.proven is ${JSON.stringify(facts?.proven)}), and its Not yet confirmed in docs/install.md does not name the sign-in`,
      );
      return;
    }
    // What was watched is the entry's command; any other step the guide shows beside it was not.
    for (const step of stepsShown(signIn(heading)).filter((s) => s !== facts.command)) {
      assert.ok(
        unconfirmed.includes(step),
        `${FAILS}: the ${heading} sign-in in docs/install.md shows "${step}", which was not watched working (only "${facts.command}" was), and its Not yet confirmed does not name it`,
      );
    }
  });
}

test("Before you start's Signing in names no single tool, so each tool's sign-in lives in its own section", () => {
  const text = section("Before you start");
  const start = text.indexOf("**Signing in.**");
  assert.notEqual(start, -1, `${FAILS}: Before you start in docs/install.md has no **Signing in.** paragraph`);
  const paragraph = flat(text.slice(start).split(/\n\s*\n/)[0]);
  for (const { name } of TOOLS) {
    assert.ok(
      !paragraph.includes(name),
      `${FAILS}: Before you start's Signing in paragraph in docs/install.md names ${name}; that tool's sign-in belongs in its own section, where it can be held to its install facts`,
    );
  }
});

test("Before you start links the steps Dazzer has tried live", () => {
  assert.ok(
    section("Before you start").includes("](https://dazzer.io/connect)"),
    `${FAILS}: Before you start in docs/install.md does not link https://dazzer.io/connect`,
  );
});

test("The store copy links the latest release and names both plugin files by pattern", () => {
  const text = section("The store copy");
  assert.ok(
    text.includes("](https://github.com/dazzer-io/dazzer-plugin/releases/latest)"),
    `${FAILS}: The store copy in docs/install.md does not link https://github.com/dazzer-io/dazzer-plugin/releases/latest`,
  );
  for (const file of ["dazzer-claude-<version>.zip", "dazzer-open-<version>.zip"]) {
    assert.ok(text.includes(file), `${FAILS}: The store copy in docs/install.md does not name the plugin file ${file}`);
  }
  const fixed = text.match(/dazzer-(?:claude|open)-\d[\w.-]*\.zip/);
  assert.equal(fixed, null, `${FAILS}: The store copy in docs/install.md names a fixed version, ${fixed?.[0]}, which goes stale with the next release`);
});

/** check-install-parity run on a copy of this tree, its guide edited by `edit`. */
function parityOnCopy(edit) {
  const copy = mkdtempSync(join(tmpdir(), "dazzer-install-parity-"));
  try {
    for (const part of ["docs", "source", "store", "scripts", "tools.manifest.json"]) cpSync(join(ROOT, part), join(copy, part), { recursive: true });
    const guide = join(copy, "docs", "install.md");
    writeFileSync(guide, edit(readFileSync(guide, "utf8")));
    const run = spawnSync(process.execPath, [join(copy, "scripts", "checks", "check-install-parity.mjs")], { cwd: copy, encoding: "utf8", env: { ...process.env, DAZZER_REPO_ROOT: copy } });
    return { status: run.status, said: `${run.stdout}${run.stderr}` };
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
}

test("The store copy states each copy's server as that copy declares it, and a guide stating another is refused", () => {
  const clean = parityOnCopy((text) => text);
  assert.equal(clean.status, 0, clean.said);
  const declared = JSON.parse(readFileSync(join(ROOT, "store", "claude", ".mcp.json"), "utf8")).mcpServers.dazzer.url;
  const planted = parityOnCopy((text) => text.replace(`\`${declared}\``, "`https://graph.dazzer.example/mcp`"));
  assert.equal(planted.status, 1, `the guide stating another server for store/claude/ passed check-install-parity:\n${planted.said}`);
  assert.ok(planted.said.includes("The store copy says store/claude/ is at https://graph.dazzer.example/mcp"), planted.said);
});
