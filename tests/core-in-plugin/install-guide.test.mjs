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
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const PAGE = readFileSync(join(ROOT, "docs", "install.md"), "utf8");
/** The task's failure sentence, opening every message, so a red run says what it was for. */
const FAILS =
  "a tool's sign-in in docs/install.md is not the vendor's documented action, or the guide does not link dazzer.io/connect and the latest release's plugin files";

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

/** Each tool's sign-in: what its paragraph must give, and what it must no longer say. */
const TOOLS = [
  {
    heading: "Claude Code",
    gives: [
      ["`/mcp`", "typing /mcp in Claude Code"],
      ["claude mcp login dazzer", "the terminal command claude mcp login dazzer"],
      [/notice/i, "the notice Claude Code shows at start when a server needs sign-in"],
    ],
  },
  {
    heading: "Codex",
    gives: [
      ["codex mcp login dazzer", "the command codex mcp login dazzer"],
      ["--no-browser", "the --no-browser option for a computer without a browser"],
    ],
  },
  {
    heading: "GitHub Copilot",
    gives: [
      ["/mcp auth dazzer", "the command /mcp auth dazzer"],
      [/reconnects/i, "that the server reconnects by itself after the sign-in"],
    ],
    never: [[/restart Copilot/i, "the unbacked advice to restart Copilot"]],
  },
  {
    heading: "Grok Build (formerly Cursor)",
    gives: [[/names no sign-in command/i, "plainly that Grok Build's page names no sign-in command"]],
    never: [[/if it asks/i, "the unbacked advice to restart and sign in if it asks"]],
  },
  {
    heading: "Antigravity",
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
