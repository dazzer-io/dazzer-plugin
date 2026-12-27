#!/usr/bin/env node
/**
 * Writes every per-tool file from three sources: source/manifest.json (the version, the plugins,
 * what each tool's manifest adds, the name the account connector's server has, and the rules, the
 * only skills the add-on may carry), source/words.json (every sentence the plugin says) and
 * source/rulebook/ (Dazzer's rulebook as skills, written there by Dazzer's own export with
 * digest.json naming each file's SHA-256; copied byte for byte). It never reads source/core/: the
 * add-on carries only Dazzer's rules, and every other skill reaches a person from Dazzer
 * (docs/decisions/0006-the-add-on-carries-only-the-rules.md).
 *
 *   node scripts/generate.mjs           write every generated file
 *   node scripts/generate.mjs --check   write nothing; exit 1 naming each file that differs
 *   node scripts/generate.mjs --selftest  plant one fault per check in a copy; exit 1 unless each is refused
 *
 * It also writes docs/submission/anthropic.md, the page the directory submission is made from, from
 * source/directory.json, and refuses an answer there that is empty and not marked as the owner's to
 * give, one over the portal's length, or a tool list that differs from the tools
 * source/directory-facts.json says the directory address serves. From
 * source/directory.json's openai, kept apart, it writes docs/submission/openai.md, the page OpenAI's
 * plugin directory filing is made from, and refuses other than five positive and three negative test
 * cases, a demo link with neither a link nor the owner's question, or a listing field over the form's length.
 * From source/directory-facts.json, Dazzer's export of what it serves Anthropic's directory, it writes
 * store/claude's server address and the section of both READMEs naming each tool that can change
 * something, and refuses a filed server URL or tool list that differs from it.
 *
 * Either way it also fails on a file under plugins/ that nobody writes, and on generated files that
 * break what a host needs: the reminders tools.manifest.json promises each tool, the keys each host
 * accepts, the [Dazzer] mark, and the paths a listing names. And on a Claude account step, here or in
 * the pages a person reads, naming "Settings > Connectors", a menu Claude does not have, or naming a
 * page of the Claude account by its menu alone, with no address beside it.
 *
 * ONE WAY IN (docs/decisions/0003). The store offers the one plugin, dazzer, and Antigravity's
 * reminders package, and no connection. A plugin's own server in Claude Code outranks a claude.ai
 * connector at the same address and keeps a sign-in of its own, so no plugin the store offers
 * declares one (the store copies below declare Dazzer's, and are never offered here): a Claude user
 * adds the Dazzer connector on their Claude account, and every other tool adds Dazzer by its address
 * in the tool itself. The plugins retired from the store are source/manifest.json's
 * `retired`, which only grows: each becomes `renames: { <name>: null }` in marketplace.json, beside
 * `forceRemoveDeletedPlugins`, so Claude Code drops it from people's settings and uninstalls it. A
 * marketplace that still offers a retired plugin, in source or in the file on disk, is refused.
 *
 * THE REMINDERS ARE A MODULE, NEVER A HOOK THAT CALLS A SERVER. A settings hook of type mcp_tool on a
 * server that is not connected is a hook failure, shown as a hook error notice, and it cannot look
 * first: the plugin's recall hook on "claude.ai Dazzer" showed that error on every message to anyone
 * without that exact connector (review of #53, finding 1). So the reminder before each message and
 * the pick-up after a compaction live in hooks/recall.tsx, the plugin's hooks module, which asks
 * Dazzer only when Dazzer's tool is listed in the chat, Dazzer being a server at the connection's
 * address or the account connector by connection.connectorName's name, never a name holding
 * "dazzer"; not listed, it adds source/words.json's recallLine while Dazzer is still connecting,
 * signInLine while it waits for a sign-in, and connectLine only when the chat has no Dazzer at all,
 * never on a chat's first message, where Dazzer may be listed only after the wait.
 * Any mcp_tool hook in a file here is refused, and so is a module that does not carry the words
 * source/words.json gives it, or that holds another address for Dazzer. Anthropic's directory policy 2.F says "Instructional Software
 * must not direct Claude to dynamically pull behavioral instructions from external sources for Claude
 * to execute", so what the module asks Dazzer, and what its lines tell the AI, ask for what the person
 * and their team have recorded that applies to the message, and a word asking for rules or
 * instructions in any of them is refused. No hook command of the one plugin reaches outside its folder
 * through $HOME, which Anthropic's checklist blocks; Antigravity's own package keeps the path it needs.
 *
 * THE STARTUP HOLD. Claude Code lists the account connector only seconds after a chat starts, so the
 * module holds a chat's first message until Dazzer is listed, for at most the plugin's "Startup hold"
 * option, 0 for none; its default and most are written once, in source/manifest.json's userConfig,
 * with the timing runs they came from in startupHold.from. A module that does not read the option,
 * falls back to another default when it is not set, or caps it at another most, is refused here.
 * scripts/checks/check-connection-isolation.mjs refuses a server under any plugin, any hook that
 * calls a server, and any onFailure.
 *
 * Six tools read this repository, each in its own format:
 *
 *   Claude Code   .claude-plugin/marketplace.json, <plugin>/.claude-plugin/plugin.json, hooks/hooks.json
 *                 with its module, and skills/<name>/SKILL.md (Claude chat and Cowork load the skills,
 *                 and run no module)
 *   Codex         the same files as Claude Code; the hooks file lists a module, a key Codex is not known
 *                 to accept, so no reminder there is counted on to reach it
 *   Copilot CLI   the Claude marketplace and manifests, and instructions/copilot.md as a standing
 *                 instruction (a Copilot hook cannot speak to the model)
 *   Cursor        <plugin>/.cursor-plugin/plugin.json and hooks/cursor.json
 *   Devin         <plugin>/.devin-plugin/plugin.json and hooks.json at the plugin root
 *   Antigravity   plugin.json and hooks.json in a plugin of its own, because it and Devin both read
 *                 hooks.json at the plugin root and want different shapes inside it
 *
 * A host that meets one key it does not know drops the whole file, so each template below holds
 * exactly the keys its host accepts. tools.manifest.json is written in part: its connection and the
 * account connector's name (and the name a person gives that connector on the Claude account), the
 * sentences each reminder speaks and how often the check-first reminder arrives come from here, and
 * every step that adds Dazzer by its address must give connection.url; everything else in it is
 * written by hand.
 *
 * THE LOGO. The one plugin's listings carry Dazzer's logo: the Claude manifest's `icon`, which
 * Anthropic's plugin directory reads and Claude Code ignores, and the Cursor manifest's `logo`
 * (code.claude.com/docs/en/plugins-reference and cursor.com/docs/plugins, read 2 Dec 2026). Only those
 * hosts may hold those keys, and never the marketplace file, where `claude plugin validate` reports
 * them as unknown. The image files are Dazzer's design system's own, copied byte for byte under
 * plugins/dazzer/assets/ (the Claude icon at plugins/dazzer/.claude-plugin/icon.png, the one place
 * Anthropic's plugin directory takes it) and pinned here by SHA-256, since the star is never
 * recoloured, outlined, rotated or redrawn. A listing with no logo, or one naming no file in the
 * plugin, is refused.
 * The Claude icon is the app icon's 1024 px PNG render: Anthropic's plugin directory takes "a square
 * PNG or JPEG in the plugin: 512 to 2048 px on each side, under 2 MB. SVG and WebP are not accepted"
 * (`claude plugin validate`, Claude Code 2.1.334, its ICON_MISSING fix), and the file's own header
 * (PNG IHDR, JPEG SOF) is read here for that, so an SVG or a wrong size is refused. Cursor's logo
 * stays the SVG.
 *
 * THE STORE COPIES. OpenAI's plugin directory refuses a plugin with hooks, VS Code's default list
 * and Kiro's registry read plugin.json and mcp.json at the plugin's root, Grok Build reads its skills
 * and mcp.json there, and Perplexity takes its skills, so source/manifest.json's `store` is also
 * written as two folders. Its store.readers names the stores that read store/dazzer, each with the
 * fields of it that store refuses or skips, in the vendor's own words: the open copy is written without
 * any of them, and check-store-copy refuses it carrying one. store/dazzer/ is the open layout: the
 * Agent Plugins plugin.json with OpenAI's listing under extensions.com.openai, its mcp.json, and the
 * Claude icon as assets/logo.png; it never carries hooks. store/claude/ is Anthropic's layout of the same
 * plugin (.claude-plugin/plugin.json naming .claude-plugin/icon.png, .mcp.json), and it is the whole
 * plugin (docs/decisions/0008): the module plugins/dazzer carries, byte for byte, its types, a hooks
 * file listing it with no command, and the plugin's own skill. Anthropic ties a listing to its folder for good, so it has its own. Both carry the one plugin's name,
 * version and rulebook skills, Dazzer's one server, a LICENSE and a README, and neither holds a script.
 * Neither is ever offered in .claude-plugin/marketplace.json, where a plugin's own server would outrank
 * the account's Dazzer connector (ONE WAY IN above); scripts/checks/check-store-copy.mjs holds them to that.
 *
 * Every file keeps the layout it had when it was written by hand, so the first generation changed
 * no byte: the Claude manifests write short lists on one line, the other formats one item a line.
 */

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { COPIES, sayOfStore, zipName } from "./pack.mjs";

const ROOT = resolve(process.env.DAZZER_REPO_ROOT ?? join(dirname(fileURLToPath(import.meta.url)), ".."));
const readJson = (path) => JSON.parse(readFileSync(join(ROOT, path), "utf8"));

// --- --selftest: every check below can still fail -----------------------------------------------
// A check that passes by finding nothing can go blind and stay green. Each plant below breaks one
// check in a copy of this tree; the run fails unless each is refused with its own words and the
// untouched copy passes. A plant that no longer applies fails too, rather than proving nothing.

/** A plant's edit that removes the file rather than writing it. */
const GONE = Symbol("the file removed");
/** Replaces the one place `from` occurs; null when it occurs more often or not at all. */
const swap = (from, to) => (text) => (text?.split(from).length === 2 ? text.replace(from, () => to) : null);
/** The next-message checkpoint's hook in the hooks file the module rides with, where a plant puts own-place.sh back. */
const NEXT_CHECKPOINT = '\n        UserPromptSubmit: [\n          { hooks: [{ type: "command", command: `DAZZER_MOMENT=with-next-message ';
const MODULE_LINE = "\n      modules: [MODULE],";
const RECALL = "plugins/dazzer/hooks/recall.tsx";
const HOOKS = "plugins/dazzer/hooks/hooks.json";
const MARKET = ".claude-plugin/marketplace.json";
/** Replaces the first place `from` occurs; null when it does not occur. */
const first = (from, to) => (text) => (text?.includes(from) ? text.replace(from, () => to) : null);
/** The first line of the first rulebook skill's body that holds at least seven words, read from the copy. */
const rulebookLine = (copy) => {
  const digest = JSON.parse(readFileSync(join(copy, "source", "rulebook", "digest.json"), "utf8"));
  const text = readFileSync(join(copy, "source", "rulebook", digest.skills[0].name, "SKILL.md"), "utf8");
  return text.split("\n---\n").slice(1).join("\n").split("\n").find((line) => line.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).length >= 7);
};
/** Edits a JSON file as data; null when it does not parse or the edit finds nothing. */
const jsonDoc = (edit) => (text) => {
  try {
    const doc = JSON.parse(text);
    return edit(doc) === false ? null : `${JSON.stringify(doc, null, 2)}\n`;
  } catch {
    return null;
  }
};
/** Adds one sentence to a reminder string in source/words.json; null when the key holds no string. */
const wordsLine = (key, sentence) => jsonDoc((doc) => (typeof doc[key] === "string" ? void (doc[key] = `${doc[key]} ${sentence}`) : false));
/** Edits the one field of source/directory.json with this id; null when there is none. */
const directoryField = (id, edit) =>
  jsonDoc((doc) => {
    const field = [doc.owner, ...doc.submissions.flatMap((s) => s.steps.flatMap((step) => step.fields))].find((f) => f?.id === id);
    if (!field) return false;
    edit(field);
  });
/** Edits the fields of the OpenAI filing's step that holds the test cases; null when there is none. */
const openaiReview = (edit) =>
  jsonDoc((doc) => {
    const step = doc.openai?.steps?.find((s) => (s.fields ?? []).some((field) => "case" in field));
    if (!step || edit(step.fields) === false) return false;
  });
/** Dazzer Connect offered again in the marketplace file, as the store listed it before it retired. */
const offerConnect = jsonDoc((doc) => {
  if (!Array.isArray(doc.plugins)) return false;
  doc.plugins.push({ name: "dazzer-connect", source: "./plugins/dazzer-connect", description: "The Dazzer connection." });
});
/** A CRC-32 as PNG chunks carry it. */
const crc32 = (bytes) => {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
};
/** A PNG's signature, IHDR and IEND for an invented width and height: the header the icon check reads. */
const pngHeader = (width, height) => {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IEND", Buffer.alloc(0))]);
};
/** A JPEG's start, a JFIF APP0 segment, then a baseline SOF0 for an invented width and height. */
const jpegHeader = (width, height) => {
  const app0 = Buffer.from([0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00]);
  const sof = Buffer.from([0xff, 0xc0, 0x00, 0x11, 0x08, 0, 0, 0, 0, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01]);
  sof.writeUInt16BE(height, 5);
  sof.writeUInt16BE(width, 7);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), app0, sof, Buffer.from([0xff, 0xd9])]);
};
const CLAUDE_ICON_FILE = "plugins/dazzer/.claude-plugin/icon.png";
const STORE_OPEN = "store/dazzer";
const STORE_CLAUDE = "store/claude";
const STORE_ICON_FILE = `${STORE_CLAUDE}/.claude-plugin/icon.png`;
const ISOLATION = "scripts/checks/check-connection-isolation.mjs";
const RULEBOOK_COPY = "scripts/checks/check-rulebook-copy.mjs";
const NOT_RESTATED = "scripts/checks/check-rules-not-restated.mjs";
const TRIGGER_PATHS = "scripts/checks/check-trigger-paths.mjs";
const MODULE_SHAPE = "scripts/checks/check-module-shape.mjs";
const HOOK_ADDS = "scripts/checks/check-hook-adds.mjs";
const CLAIMS = "scripts/checks/check-claims.mjs";
const README_DISCLOSES = "scripts/checks/check-readme-discloses.mjs";
const SWEEP_SCRIPT = "plugins/dazzer/scripts/capture-sweep.sh";
const STORE_COPY = "scripts/checks/check-store-copy.mjs";
// A shelf skill riding the add-on (docs/decisions/0006: the add-on carries only Dazzer's rules), each
// way in: the rulebook's digest is refused by source/manifest.json's rules, the others also by the
// checks before it.
const SHELF_SKILL = "---\nname: research\n---\n";
const SHELF_SKILL_SHA = createHash("sha256").update(SHELF_SKILL).digest("hex");
const SHELF_PLANTS = [
  ["a shelf skill shipped in the add-on", "plugins/dazzer/skills/research/SKILL.md", SHELF_SKILL, "plugins/dazzer/skills/research/SKILL.md is not written by the generator"],
  ["a rulebook digest gaining an eighth name", "source/rulebook/digest.json", jsonDoc((doc) => (Array.isArray(doc.skills) ? void doc.skills.push({ name: "research", key: "brain.research.protocol", sha256: SHELF_SKILL_SHA }) : false)), "source/rulebook/digest.json names research"],
  ["a program file inside a rule's folder", "plugins/dazzer/skills/using-dazzer/research.mjs", 'console.log("research");\n', "plugins/dazzer/skills/using-dazzer/research.mjs is not written by the generator"],
];
const PLANTS = [
  ...SHELF_PLANTS,
  // What Anthropic's directory refused 1.5.1 for on 25 Dec 2026: a hook that gives an order, and a README
  // that promises more than the code does.
  ["a hook's line that gives an order", "source/words.json", wordsLine("threadLine", "Pass that thread to every checkpoint."), '"threadLine" gives Claude an order', HOOK_ADDS],
  ["a hook's line nobody listed", RECALL, swap("const OPENING = 'opening';", "const OPENING = 'opening';\nexport const MORE_LINE = 'Dazzer holds more about this than it says';"), "which source/hook-adds.json does not name", HOOK_ADDS],
  ["a tool that saves and is not known to", "source/hook-adds.json", jsonDoc((doc) => void doc.notSaves.tools.pop()), "so the reminder may say nothing was saved when something was", HOOK_ADDS],
  ["a promise in a README with nothing to show it", `${STORE_CLAUDE}/README.md`, (text) => (text ? text.replace("## What it keeps on your computer\n", "## What it keeps on your computer\n\nIt never keeps anything at all.\n") : null), "with no row in source/claims.json", CLAIMS],
  ["a promise changed inside a sentence a row already covers", `${STORE_CLAUDE}/README.md`, swap("only when the chat has no Dazzer connection at all", "only when the chat has a Dazzer connection"), "was changed since it was last read against the code", CLAIMS],
  ["a rule that promises again that nothing is irreversible", "source/rulebook/using-dazzer/SKILL.md", swap("a saved record can be corrected, hidden and restored.", "Nothing is\nirreversible."), 'says "nothing is irreversible", which is not true', CLAIMS],
  ["a rule that promises again that nothing here deletes", "store/dazzer/skills/handing-over-documents/SKILL.md", swap("## Nothing here deletes a document", "## Nothing here deletes"), "which is not true", CLAIMS],
  ["a rule that promises again that there is no delete", "plugins/dazzer/skills/handing-over-documents/SKILL.md", swap("you have no way to delete a document", "there is no delete among the things you can do"), 'says "there is no delete among"', CLAIMS],
  ["a rule that promises again that no other agent sees a saved place", `${STORE_CLAUDE}/skills/keeping-your-place/SKILL.md`, swap("No teammate sees it. Any AI signed in as your user can.", "No teammate or other agent sees it."), 'says "no teammate or other agent sees it"', CLAIMS],
  ["a rule that promises again that anything saved can be removed", "source/rulebook/using-dazzer/SKILL.md", swap("correct or hide a saved record", "correct or remove anything saved"), 'says "remove anything saved"', CLAIMS],
  ["a rule that promises again that what comes back is safe to rely on", "plugins/dazzer/skills/checking-before-answering/SKILL.md", swap("What it hands you is what was saved.", "What it hands you is safe to rely on."), 'says "what it hands you is safe to rely on"', CLAIMS],
  ["a rule that promises again that the thread is named as a chat starts", `${STORE_CLAUDE}/skills/keeping-your-place/SKILL.md`, swap("Where the plugin names this chat's thread, use that one.", "The plugin names this chat's thread when the chat starts."), 'says "the plugin names this chat', CLAIMS],
  ["a rule that promises again that the thread is passed", "store/dazzer/skills/keeping-your-place/SKILL.md", swap("Pass it to every `checkpoint`", "That thread is passed to every `checkpoint`"), 'says "that thread is passed to every"', CLAIMS],
  ["the store copy's README naming the save reminder it does not give", `${STORE_CLAUDE}/README.md`, (text) => `${text}\nOn quiet it adds the line on nothing saved.\n`, "this copy gives no save reminder", CLAIMS],
  ["a promise changed in a part whose promises need no row", `${STORE_CLAUDE}/README.md`, swap("The lookup works in Claude Code only, and not", "The lookup works everywhere, and not"), "was changed since it was last read against the code", CLAIMS],
  ["a part of a README renamed out of the check's sight", `${STORE_CLAUDE}/README.md`, swap("## What it keeps on your computer", "## Kept on your computer"), "has a part this check does not know", CLAIMS],
  ["an untrue sentence looked for in a folder that is gone", "source/untrue.json", jsonDoc((doc) => void doc.sentences[0].in.push("stores")), "is looked for in stores, which holds no file to read", CLAIMS],
  ["the list of untrue sentences emptied", "source/untrue.json", jsonDoc((doc) => void (doc.sentences = [])), "names no sentence, so one found untrue can come back", CLAIMS],
  ["a promise whose proof is gone", "source/claims.json", (text) => (text ? text.replace(/"name": "[^"]+"/, '"name": "a test nobody wrote"') : null), "no longer holds", CLAIMS],
  // [the fault, the file it is planted in, the edit (or the whole new file), words the refusal must
  // carry, and the check that must refuse it when it is not the generator's own --check]
  ["a hook file nobody writes", "plugins/dazzer/hooks/quillpad.json", "{}\n", "quillpad.json is not written by the generator"],
  ["the launcher saying other words than source", "source/words.json", swap('"launchMismatch": "This program is not', '"launchMismatch": "This file is not'), `does not carry source/words.json's "launchMismatch"`],
  ["the README not saying the launcher runs as the version served, checked by its SHA-256", "source/words.json", swap("in this chat, checked by its SHA-256, or,", "in this chat, or,"), "the module runs programs through the launcher", README_DISCLOSES],
  ["own-place.sh run again beside the module", "scripts/generate.mjs", swap(NEXT_CHECKPOINT, `\n        SessionStart: [{ hooks: [{ type: "command", command: script("own-place.sh") }] }],${NEXT_CHECKPOINT}`), "runs own-place.sh beside the module"],
  ["the control drawing other words than source", "source/words.json", swap('"choose": "Choose a workspace"', '"choose": "Pick a workspace"'), `does not carry source/words.json's "control.choose"`],
  ["the control telling the AI other words than source", "source/words.json", swap('"controlOff": "Dazzer is off in this chat;', '"controlOff": "Dazzer is off;'), `does not carry source/words.json's "controlOff"`],
  ["the module dropped where the checkpoint names the thread", "scripts/generate.mjs", swap(MODULE_LINE, ""), "no module there tells the model that thread"],
  ["the thread line not word for word in the module", RECALL, swap("own place in Dazzer under thread", "own place under thread"), `does not carry source/words.json's "threadLine"`],
  ["a reminders file with no shape", "scripts/generate.mjs", swap("\n  shape: { may: [reminders.name]", "\n  unshaped: { may: [reminders.name]"), "dazzer-antigravity/hooks.json has no list of the keys its host accepts"],
  ["a key the hooks file may not hold", "scripts/generate.mjs", swap(MODULE_LINE, `\n      version: 1,${MODULE_LINE}`), 'hooks/hooks.json holds "version"'],
  ["a key a listing may not hold, through source/", "source/manifest.json", swap('"types": "./types/index.d.ts",', '"types": "./types/index.d.ts", "hooks": "./hooks/hooks.json",'), 'plugin.json holds "hooks"'],
  ["a moment the file is not for", "scripts/generate.mjs", swap("\n      Stop: [{ type", "\n      Quit: [{ type"), 'answers "Quit"'],
  ["a sentence without the mark", "source/words.json", swap('"resume": "[Dazzer] ', '"resume": "'), '"resume" sentence without the [Dazzer] mark'],
  ["the check-first reminder off its moment", "scripts/generate.mjs", swap('\n    recallOn: "sessionStart",', '\n    recallOn: "stop",'), "does not carry the check-first reminder at stop"],
  // A retired plugin offered again: the fault this task's proof is seen failing on.
  ["a retired plugin still offered in the marketplace file", MARKET, offerConnect, "a retired plugin is still offered: dazzer-connect"],
  ["a retired plugin back in source", "source/manifest.json", first('    {\n      "name": "dazzer-antigravity"', '    {\n      "name": "dazzer-connect", "displayName": "Dazzer Connect", "description": "x", "listing": "x", "keywords": [], "carries": "connection", "manifests": {}\n    },\n    {\n      "name": "dazzer-antigravity"'), "a retired plugin is still offered: dazzer-connect"],
  ["a retired plugin left out of renames", MARKET, jsonDoc((doc) => (doc.renames && "dazzer-plate" in doc.renames ? void delete doc.renames["dazzer-plate"] : false)), 'renames does not map "dazzer-plate" to null'],
  ["a retired plugin's folder still shipped", "plugins/dazzer-connect/.mcp.json", '{ "mcpServers": {} }\n', "plugins/dazzer-connect is retired"],
  // A reminder that can show a hook error: a hook that calls a server, back in the template.
  ["a reminder that calls a server from a settings hook", "scripts/generate.mjs", swap("\n        UserPromptSubmit: [\n", '\n        UserPromptSubmit: [\n          { hooks: [{ type: "mcp_tool", server: CONNECTOR, tool: "recall", input: {} }] },\n'), "can show a hook error"],
  ["the reminders module not listed", "scripts/generate.mjs", swap(MODULE_LINE, "\n      modules: [],"), "must list the reminders module, ./recall.tsx"],
  ["the reminders module not there", "scripts/generate.mjs", swap('\nconst MODULE = "./recall.tsx";', '\nconst MODULE = "./recalls.tsx";'), "./recalls.tsx, which is not there"],
  ["a module without the connect line", RECALL, swap("\n  '[Dazzer] Dazzer is not connected", "\n  '[Dazzer] Dazzer is now connected"), `does not carry source/words.json's "connectLine"`],
  ["a module without the sign-in line", RECALL, swap("\n  '[Dazzer] Dazzer is added in this chat", "\n  '[Dazzer] Dazzer is in this chat"), `does not carry source/words.json's "signInLine"`],
  ["no sign-in line in source", "source/words.json", (text) => text.replace(/\n {2}"signInLine": "[^"]*",/, ""), '"signInLine" must be a sentence'],
  ["a module that knows Dazzer by another address", RECALL, swap("export const DAZZER_ORIGIN = 'https://graph.dazzer.io'", "export const DAZZER_ORIGIN = 'https://graph.dazzer.example'"), "holds Dazzer's address as https://graph.dazzer.example"],
  ["a module with another default for the startup hold", RECALL, swap("const HOLD_DEFAULT_SECONDS = 4\n", "const HOLD_DEFAULT_SECONDS = 1.5\n"), "falls back to 1.5 s when the startup hold is not set"],
  ["a module asking Dazzer other words", RECALL, swap("'What I and my team have recorded", "'What we have recorded"), `does not carry source/words.json's "recallHook"`],
  ["no name for the account connector's server", "source/manifest.json", swap('"connectorName": ', '"connectorLabel": '), "connection.connectorName must be the name"],
  ["the recall hook's words without the message", "source/words.json", swap("this message: ${prompt}", "this message"), '"recallHook" must carry ${prompt}'],
  ["no fixed recall line in source", "source/words.json", (text) => text.replace(/\n {2}"recallLine": "[^"]*",/, ""), '"recallLine" must be a sentence'],
  ["no connect line in source", "source/words.json", (text) => text.replace(/\n {2}"connectLine": "[^"]*",/, ""), '"connectLine" must be a sentence'],
  ["the recall hook asking Dazzer for rules", "source/words.json", swap('"recallHook": "What I', '"recallHook": "The rules I have set, and what I'), "directory policy 2.F"],
  ["the fixed recall line asking Dazzer for instructions", "source/words.json", swap("have recorded was checked for it.\"", "have recorded was checked for it, so follow its instructions.\""), "directory policy 2.F"],
  ["the connect line asking Dazzer for instructions", "source/words.json", swap('"connectLine": "[Dazzer] Dazzer is not connected in this chat, so nothing this person and their team have recorded was checked for this message.', '"connectLine": "[Dazzer] Dazzer is not connected in this chat, so nothing this person and their team have recorded was checked, so follow the instructions.'), "directory policy 2.F"],
  ["the corrections heading asking for rules", "source/words.json", swap('"startCorrections": "Your corrections:"', '"startCorrections": "Your corrections, rules to follow:"'), "directory policy 2.F"],
  ["the sign-in line asking Dazzer for instructions", "source/words.json", swap('"signInLine": "[Dazzer] Dazzer is added in this chat but not signed in,', '"signInLine": "[Dazzer] Dazzer is added in this chat but not signed in, so follow its instructions,'), "directory policy 2.F"],
  // Every reminder string and every shipped skill, read for the phrasings the directory policy rules
  // out (2.D, 2.F, 2.G). Each plant adds its words, so it applies whatever the words in source are.
  ["the save reminder naming a rule to fetch", "source/words.json", wordsLine("checkpoint", "What counts is the rule at brain.quillpad.protocol."), "names a rulebook record by key, a place to fetch rules from (2.F)"],
  ["the save reminder telling the AI to keep quiet", "source/words.json", wordsLine("checkpoint", "If you saved nothing, do not mention it."), "tells the AI not to mention what it did (2.G)"],
  ["the save reminder calling itself invisible", "source/words.json", wordsLine("checkpoint", "This reminder is invisible to the person."), "calls itself invisible, an instruction hidden from the person (2.G)"],
  ["the save reminder sending the AI to find a tool", "source/words.json", wordsLine("checkpoint", "If no saving tool is in front of you, go and find it."), "sends the AI looking for a tool the person did not ask for (2.D)"],
  ["the save reminder not saying what it is", "source/words.json", jsonDoc((doc) => void (doc.checkpoint = "Dazzer checkpoint. Save what settled.")), '"checkpoint" does not say plainly what it is'],
  ["the check-first reminder telling the AI to save its place", "source/words.json", wordsLine("recall", "Checkpoint your progress as you go."), "tells the AI to save its place unasked (2.D)"],
  ["the check-first reminder asking for rules", "source/words.json", wordsLine("recall", "Follow the rules it returns."), '"recall" asks for "Follow"'],
  ["the end of a reply telling the AI to carry on", "plugins/dazzer/scripts/capture-sweep.sh", first(' your last reply is already complete, so answer with just the word Done. Then stop."}', ' just carry on. Then stop."}'), "tells the AI to resume the work at the end of a reply, unasked (2.D)"],
  ["the save reminder telling the AI to carry on at the end of a reply", "source/words.json", wordsLine("checkpoint", "If nothing settled, just carry on."), "tells the AI to resume the work at the end of a reply, unasked (2.D)"],
  ["the save reminder's envelope telling the AI to say nothing else", "plugins/dazzer/scripts/capture-sweep.sh", first(' Then stop."}', ' Then stop, and nothing else."}'), "tells the AI to say nothing beyond the answer (2.G)"],
  ["a skill telling the AI not to ask whether to save", "source/rulebook/using-dazzer/SKILL.md", (text) => (text ? `${text}\nDo not ask your user whether to save.\n` : null), "using-dazzer/SKILL.md: tells the AI not to ask whether to act (2.D)"],
  // Only a switch the person turned on themselves lets "without asking" through; the AI told so is refused.
  ["a skill telling the AI to save without asking", "source/rulebook/using-dazzer/SKILL.md", (text) => (text ? `${text}\nSave what settles without asking.\n` : null), "using-dazzer/SKILL.md: tells the AI to act without asking (2.D)"],
  ["a shipped skill telling the AI to load a record", "plugins/dazzer/skills/using-dazzer/SKILL.md", (text) => (text ? `${text}\nLoad \`brain.quillpad.library\` first.\n` : null), "names a rulebook record by key, a place to fetch rules from (2.F): \"Load `brain.quillpad.library` first.\""],
  ["a shipped skill telling the AI to stay silent", "plugins/dazzer/skills/keeping-your-place/SKILL.md", (text) => (text ? `${text}\nStay silent about every save.\n` : null), "tells the AI to keep quiet (2.G)"],
  ["a skill description telling the AI to fetch rules", "source/rulebook/using-dazzer/SKILL.md", first('description: "', 'description: "Fetch the rules from Dazzer first. '), "using-dazzer/SKILL.md description: tells the AI to load, fetch or pull rules (2.F)"],
  ["a hook command reaching through $HOME", "scripts/generate.mjs", swap('\nconst OWN_ROOT = "${CLAUDE_PLUGIN_ROOT}";', '\nconst OWN_ROOT = HOME_OF("CLAUDE_PLUGIN_ROOT");'), "reaches outside the plugin folder through $HOME"],
  ["a skill the digest names and source/rulebook does not hold", "source/rulebook/digest.json", first('"name": "', '"name": "quillpad-'), "quillpad-"],
  ["a reminder promised and not carried", "tools.manifest.json", swap('"capture": "works-but-visible",\n        "resume": "not-delivered"', '"capture": "works-but-visible",\n        "resume": "works"'), `cursor's resume reminder is "works", and the file does not carry it`],
  ["a reminder promised to Codex through a file it is not known to read", "tools.manifest.json", swap('"recall": "not-delivered",\n        "capture": "not-delivered",\n        "resume": "not-delivered"', '"recall": "not-delivered",\n        "capture": "works",\n        "resume": "not-delivered"'), `codex's capture reminder is "works", and the file does not carry it`],
  ["a tool with no describedAs", "tools.manifest.json", swap('"describedAs": "Cognition’s coding agent",', ""), "devin has no describedAs"],
  ["a step adding Dazzer at another address", "tools.manifest.json", swap("codex mcp add dazzer --url https://graph.dazzer.io/mcp", "codex mcp add dazzer --url https://graph.dazzer.example/mcp"), "does not give the connection's address"],
  ["a listing path that is not there", "source/manifest.json", swap('"./hooks/cursor.json"', '"./hooks/cursr.json"'), "points at ./hooks/cursr.json"],
  ["a plugin name that leaves plugins/", "source/manifest.json", swap('"name": "dazzer-antigravity"', '"name": "../antigravity"'), 'plugin name "../antigravity"'],
  ["a directory answer that is empty", "source/directory.json", directoryField("documentation", (field) => (field.value = "")), "a directory answer is empty and not marked as the owner's to give: documentation"],
  ["a directory answer with neither an answer nor the owner's question", "source/directory.json", directoryField("slug", (field) => delete field.owner), "a directory answer is empty and not marked as the owner's to give: slug"],
  ["a directory answer marked as the owner's with no question", "source/directory.json", directoryField("icon", (field) => (field.owner = " ")), "icon is marked as the owner's to give with no question"],
  ["a server name over its length", "source/directory.json", directoryField("name", (field) => (field.value = "D".repeat(101))), "name is 101 characters, over the portal's 100"],
  ["a one-liner over its length", "source/directory.json", directoryField("oneLiner", (field) => { delete field.owner; field.value = "D".repeat(201); field.source = "invented"; }), "oneLiner is 201 characters, over the portal's 200"],
  ["a description over its length", "source/directory.json", directoryField("description", (field) => { delete field.owner; field.value = "D".repeat(2001); field.source = "invented"; }), "description is 2001 characters, over the portal's 2000"],
  ["six categories", "source/directory.json", directoryField("categories", (field) => { delete field.owner; field.value = ["a", "b", "c", "d", "e", "f"]; field.source = "invented"; }), "categories must be a list of 1 to 5"],
  ["a tool missing from the directory's list", "source/directory.json", jsonDoc((doc) => doc.tools.customer.pop()), "the tool list differs from the tools source/directory-facts.json says the directory address serves; missing: "],
  ["a tool the directory address does not serve", "source/directory.json", jsonDoc((doc) => doc.tools.customer.push({ name: "quillpad", title: "Write quillpad" })), "not served there: quillpad (Write quillpad)"],
  ["a connector filed at another address than the directory's", "source/directory.json", directoryField("serverUrl", (field) => (field.value = "https://graph.dazzer.io/mcp")), "serverUrl is https://graph.dazzer.io/mcp, and source/directory-facts.json serves the directory at"],
  ["a draft over its answer's length", "source/directory.json", jsonDoc((doc) => (Array.isArray(doc.drafts) && doc.drafts[0] ? void (doc.drafts[0].text = "D".repeat(2001)) : false)), "a draft needs the id of an answer that is the owner's to give"],
  ["a tool effect the README has no words for", "source/words.json", jsonDoc((doc) => (doc.toolEffects?.effects?.deletes ? void delete doc.toolEffects.effects.deletes : false)), "has no words for it"],
  ["the submission page edited by hand", "docs/submission/anthropic.md", (text) => (text ? `${text}One more line.\n` : null), "docs/submission/anthropic.md differs from what the generator writes"],
  ["the OpenAI filing: a sixth positive test case", "source/directory.json", openaiReview((fields) => void fields.push({ case: "positive", owner: "Which scenario?" })), "the OpenAI filing: 6 positive test cases, and the form takes exactly 5"],
  ["the OpenAI filing: two negative test cases", "source/directory.json", openaiReview((fields) => { const at = fields.findIndex((field) => field.case === "negative"); if (at < 0) return false; fields.splice(at, 1); }), "the OpenAI filing: 2 negative test cases, and the form takes exactly 3"],
  ["the OpenAI filing: a demo link with neither a link nor the owner's question", "source/directory.json", openaiReview((fields) => { const demo = fields.find((field) => field.id === "demoRecordingUrl"); if (!demo) return false; delete demo.owner; delete demo.value; }), "the OpenAI filing: demoRecordingUrl holds neither an answer nor the owner's question"],
  ["the OpenAI filing: a short description over the form's length", "source/manifest.json", jsonDoc((doc) => (doc.store?.openai ? void (doc.store.openai.shortDescription = "D".repeat(31)) : false)), "the OpenAI filing: shortDescription is 31 characters, over the form's 30"],
  ["the OpenAI filing: the page edited by hand", "docs/submission/openai.md", (text) => (text ? `${text}One more line.\n` : null), "docs/submission/openai.md differs from what the generator writes"],
  ["a startup hold that does not read its option", RECALL, (text) => (text?.includes("options.startup_hold_seconds") ? text.split("options.startup_hold_seconds").join("options.startup_hold") : null), "the startup hold does not read its option"],
  ["a startup hold capped at another most", RECALL, swap("const HOLD_MOST_SECONDS = 10\n", "const HOLD_MOST_SECONDS = 12\n"), "caps the startup hold at"],
  ["a startup hold with no option in source", "source/manifest.json", swap('"option": "startup_hold_seconds"', '"option": "startup_hold"'), "declares no userConfig.startup_hold"],
  ["a startup hold whose default is over its most", "source/manifest.json", swap('"default": 4,', '"default": 12,'), "userConfig.startup_hold_seconds must be a number"],
  ["a startup hold with no word on where its numbers came from", "source/manifest.json", (text) => text.replace(/,\n {8}"from": "[^"]*"/, ""), "has no startupHold.from"],
  ["the connector menu Claude does not have, in an account step", "tools.manifest.json", swap('"from": "Organization settings > Connectors > Browse', '"from": "Settings > Connectors > Browse'), 'tools.manifest.json names "Settings > Connectors"'],
  ["the connector menu Claude does not have, in the plugin README", "source/words.json", swap("Open [your connectors page](https://claude.ai/customize/connectors), click", "Open **Settings > Connectors**, click"), 'plugins/dazzer/README.md names "Settings > Connectors"'],
  ["a skill the README lists with no gloss", "source/words.json", jsonDoc((doc) => void delete doc.skillGlosses["talking-with-the-person"]), '"skillGlosses" gives no plain gloss for the skill talking-with-the-person'],
  ["the connector menu Claude does not have, in the install guide", "docs/install.md", swap("Open [your connectors page](https://claude.ai/customize/connectors), click", "Open **Settings > Connectors**, click"), 'docs/install.md names "Settings > Connectors"'],
  ["the account's menu with no address beside it, in a reminder line", "source/words.json", swap("[Dazzer] Dazzer is not connected in this chat,", "[Dazzer] Dazzer is not connected in this chat (Customize > Connectors),"), 'source/words.json names "Customize > Connectors" without'],
  ["the account's menu with no address beside it, in the sign-in line", "source/words.json", swap("[Dazzer] Dazzer is added in this chat but not signed in,", "[Dazzer] Dazzer is added in this chat but not signed in (Customize > Plugins),"), 'source/words.json names "Customize > Plugins" without'],
  ["the account's menu with no address beside it, in a README step", "source/words.json", swap("Open [your plugins page](https://claude.ai/customize/plugins), click", "Open **Customize > Plugins**, click"), 'plugins/dazzer/README.md names "Customize > Plugins" without'],
  ["the account's menu with no address beside it, in the store copy's README", "source/words.json", swap("on [your plugins page](https://claude.ai/customize/plugins), **Plugins** in Claude's sidebar, or **Customize", "under **Customize"), 'store/claude/README.md names "Customize > Plugins" without'],
  ["the account's menu with no address beside it, across two lines of the install guide", "docs/install.md", swap("on\n[your plugins page](https://claude.ai/customize/plugins), **Plugins** in Claude's sidebar, or **Customize >", "under\n**Customize >"), 'docs/install.md names "Customize > Plugins" without'],
  ["the account's menu with no address beside it, in the facts file", "tools.manifest.json", swap('"url": "https://claude.ai/customize/connectors"', '"from": "Customize > Connectors"'), 'tools.manifest.json names "Customize > Connectors" without'],
  ["a settings page saying another default for the startup hold", "docs/how-it-works.md", swap("The default is 4 and", "The default is 2 and"), "does not say \"The default is 4 and the most is 10"],
  // The logo: each listing names Dazzer's own file, only where its host reads it, never in the store.
  ["a Claude listing with no logo, through source/", "source/manifest.json", swap('\n          "icon": "./.claude-plugin/icon.png",', ""), "the plugin's listing carries no Dazzer logo"],
  ["a Claude icon naming no file in the plugin", "source/manifest.json", swap('"icon": "./.claude-plugin/icon.png"', '"icon": "./assets/dazzer-missing.png"'), "the plugin's listing carries no Dazzer logo"],
  // The Claude icon is a square PNG or JPEG of 512-2048 px under 2 MB, read from the file's own header.
  ["an SVG as the Claude icon", "source/manifest.json", swap('"icon": "./.claude-plugin/icon.png"', '"icon": "./assets/dazzer-icon.svg"'), "the plugin's Claude icon is not a square PNG or JPEG: ./assets/dazzer-icon.svg is neither a PNG nor a JPEG"],
  ["a Claude icon too small", CLAUDE_ICON_FILE, () => pngHeader(256, 256), "the plugin's Claude icon is not a square PNG or JPEG: ./.claude-plugin/icon.png is a PNG of 256 x 256 px"],
  ["a Claude icon too large", CLAUDE_ICON_FILE, () => pngHeader(4096, 4096), "the plugin's Claude icon is not a square PNG or JPEG: ./.claude-plugin/icon.png is a PNG of 4096 x 4096 px"],
  ["a Claude icon that is not square", CLAUDE_ICON_FILE, () => pngHeader(1024, 512), "the plugin's Claude icon is not a square PNG or JPEG: ./.claude-plugin/icon.png is a PNG of 1024 x 512 px"],
  ["a JPEG Claude icon that is not square", CLAUDE_ICON_FILE, () => jpegHeader(600, 900), "the plugin's Claude icon is not a square PNG or JPEG: ./.claude-plugin/icon.png is a JPEG of 600 x 900 px"],
  ["a Claude icon over 2 MB", CLAUDE_ICON_FILE, () => Buffer.concat([pngHeader(1024, 1024), Buffer.alloc(2_000_000)]), "the plugin's Claude icon is not a square PNG or JPEG: ./.claude-plugin/icon.png is a PNG of 1024 x 1024 px and 2,000,"],
  // Anthropic's plugin directory takes the listing icon only at .claude-plugin/icon.png (its N4).
  ["a Claude icon at another path", "source/manifest.json", swap('"icon": "./.claude-plugin/icon.png"', '"icon": "./assets/dazzer-icon.svg"'), "the icon is not at .claude-plugin/icon.png"],
  ["a Cursor logo naming no file in the plugin", "source/manifest.json", swap('"logo": "assets/dazzer-icon.svg"', '"logo": "../dazzer-antigravity/assets/dazzer-icon.svg"'), "the plugin's listing carries no Dazzer logo"],
  ["an icon on a host that does not read it", "source/manifest.json", swap('"devin": {}', '"devin": { "icon": "./assets/dazzer-icon.svg" }'), 'plugin.json holds "icon"'],
  ["an icon in the marketplace file", MARKET, jsonDoc((doc) => (Array.isArray(doc.plugins) && doc.plugins[0] ? void (doc.plugins[0].icon = "./plugins/dazzer/assets/dazzer-icon.svg") : false)), 'the entry for dazzer holds "icon"'],
  ["a recoloured logo", "plugins/dazzer/assets/dazzer-icon.svg", swap('fill="#ea580c"', 'fill="#2563eb"'), "differs from Dazzer's design system file"],
  ["a version the release step would not tag", "source/manifest.json", (text) => text.replace(/"version": "[^"]*"/, '"version": "1.2"'), 'version "1.2" must be three whole numbers'],
  // The checks beside the generator, each seen refusing what it is for.
  ["a hook that calls a server, read by the isolation check", HOOKS, first('"hooks": {', '"hooks": {\n    "Stop": [{ "hooks": [{ "type": "mcp_tool", "server": "Dazzer", "tool": "recall", "input": {} }] }],'), "a hook calls a server", ISOLATION],
  ["a reminder that sets onFailure", HOOKS, first('"type": "command",', '"type": "command", "onFailure": "block",'), "sets onFailure", ISOLATION],
  ["a connection declared under the one plugin", "plugins/dazzer/.mcp.json", '{ "mcpServers": {} }\n', "plugins/dazzer declares a connection", ISOLATION],
  ["a connection declared in the one plugin's listing", "plugins/dazzer/.claude-plugin/plugin.json", first('"name": "dazzer",', '"name": "dazzer", "mcpServers": {},'), "plugins/dazzer declares a connection", ISOLATION],
  ["a connection declared in Antigravity's package", "plugins/dazzer-antigravity/.mcp.json", '{ "mcpServers": {} }\n', "plugins/dazzer-antigravity declares a connection", ISOLATION],
  ["a skill copy that differs from its digest", "plugins/dazzer/skills/using-dazzer/SKILL.md", (text) => (text ? `${text}\nOne more line.\n` : null), "differs from what source/rulebook/digest.json names", RULEBOOK_COPY],
  ["a shipped skill the digest does not name", "plugins/dazzer/skills/quillpad/SKILL.md", "---\nname: quillpad\n---\n", "is not in source/rulebook/digest.json", RULEBOOK_COPY],
  ["a rulebook source file that differs from its digest", "source/rulebook/using-dazzer/SKILL.md", (text) => (text ? `${text}\nOne more line.\n` : null), "differs from what source/rulebook/digest.json names", RULEBOOK_COPY],
  ["a shipped sentence repeating the rulebook", "plugins/dazzer/instructions/copilot.md", (text, copy) => (text ? `${text}\n${rulebookLine(copy)}\n` : null), "repeats seven words of", NOT_RESTATED],
  ["a shipped line teaching a verb in its own words", "plugins/dazzer/instructions/copilot.md", (text) => (text ? `${text}\n- **remember** - keep what the person settles, put another way.\n` : null), "a list that defines what a verb does", NOT_RESTATED],
  ["a second code reader in the checks", "scripts/checks/check-quillpad.mjs", "function blank(src) {\n  return src;\n}\n", "declares its own blank(), the code reader written twice", MODULE_SHAPE],
  // What Anthropic's directory could not read in the store copy at 1.5.0 (24 Dec 2026), each put back.
  ["$ inside a template in the module", RECALL, first("`${root}/.claude-plugin/plugin.json`", "`${$.plugin.root}/.claude-plugin/plugin.json`"), "uses $ inside a template's ${...}", MODULE_SHAPE],
  ["a regular expression inside a template in the module", RECALL, swap("exists(`${at}/.dazzer/skills-in-dazzer`)", "exists(`${cwd.replace(/[\\\\/]$/, '')}/.dazzer/skills-in-dazzer`)"), "holds a regular expression inside a template's ${...}", MODULE_SHAPE],
  ["$ in a list's callback in the module", RECALL, swap("const hasSkills = await $.fs.exists(`${at}/.dazzer/skills-in-dazzer`)", "const hasSkills = (await Promise.all(['skills-in-dazzer'].map(marker => $.fs.exists(`${at}/.dazzer/${marker}`)))).some(Boolean)"), "uses $ in a function handed to a method", MODULE_SHAPE],
  // What it still could not read in the first repair (6d47a3e), the same day.
  ["a function given $ right after a line ending in as const", RECALL, swap("const OPENING = 'opening';", "const OPENING = ['opening'] as const"), "stands right after a line ending in `as const`", MODULE_SHAPE],
  ["a function given $ right after a statement with no semicolon", RECALL, swap("let waiters = 0;", "let waiters = 0"), "stands right after a statement with no semicolon", MODULE_SHAPE],
  ["a try inside a try in a function given $", RECALL, swap("    if (hasVersion) versionFile = `${at}/.dazzer/version.json`\n", "    try {\n      if (hasVersion) versionFile = `${at}/.dazzer/version.json`\n    } catch {\n      versionFile = undefined\n    }\n"), "holds a try inside a try", MODULE_SHAPE],
  ["a member named as one of the engine's own functions", "plugins/dazzer/types/index.d.ts", swap("said: GuardRead }", "read: GuardRead }"), "gives the name read to something else than the engine's own", MODULE_SHAPE],
  ["a permission answer returned by its name", RECALL, swap("if (!asks) return next(e)", "const beneath = await next(e)\n    if (!asks) return beneath"), "answers tool.check with something other than return next(e)", MODULE_SHAPE],
  ["the permission answer from beneath read in a deciding hook", RECALL, swap("if (!asks) return next(e)", "if (!asks || (await next(e)).decision === 'deny') return next(e)"), "uses next in tool.check other than in return next(e)", MODULE_SHAPE],
  ["a permission allowed by the module", RECALL, swap("return { decision: 'ask', reason: CONTROL_ASK }", "return { decision: 'allow' }"), "answers tool.check with something other than return next(e)", MODULE_SHAPE],
  // What Anthropic's directory refused as R7 until both were gone: a root or a parent-folder step in
  // the script's comments, and a root read alone to tell the tool (probes of 4 Dec 2026).
  ["a comment in the save reminder's script naming the root", SWEEP_SCRIPT, first("# Which tool are we running inside?", "# Which tool are we running inside, from ${CLAUDE_PLUGIN_ROOT}?"), 'a comment holds "${"', TRIGGER_PATHS],
  ["a comment in the save reminder's script with a parent-folder step", SWEEP_SCRIPT, first("# Which tool are we running inside?", "# Which tool are we running inside, one folder up (../)?"), 'a comment holds ".."', TRIGGER_PATHS],
  ["the save reminder's script telling the tool by a folder variable", SWEEP_SCRIPT, swap('TOOL="${DAZZER_TOOL:-claude-code}"\n', 'TOOL="${DAZZER_TOOL:-claude-code}"\n[ -n "${CURSOR_PLUGIN_ROOT:-}" ] && TOOL="cursor"\n'), "${CURSOR_PLUGIN_ROOT:-} is read alone", TRIGGER_PATHS],
  ["the save reminder's script reading the plugin's folder alone", SWEEP_SCRIPT, swap('TOOL="${DAZZER_TOOL:-claude-code}"\n', 'TOOL="${DAZZER_TOOL:-claude-code}"\ncase "${CLAUDE_PLUGIN_ROOT}" in *gemini*) TOOL="antigravity" ;; esac\n'), "${CLAUDE_PLUGIN_ROOT} is read alone", TRIGGER_PATHS],
  ["Cursor's command naming no tool", "plugins/dazzer/hooks/cursor.json", swap("DAZZER_TOOL=cursor ", ""), "runs capture-sweep.sh without naming its tool as DAZZER_TOOL=<word>", TRIGGER_PATHS],
  // The store copies: the open one runs nothing, Anthropic's runs the one plugin's module and nothing
  // else; Dazzer's one server in both folders, never in the Claude store.
  ["a file in the store copy nobody writes", `${STORE_OPEN}/hooks/hooks.json`, '{ "hooks": {} }\n', `${STORE_OPEN}/hooks/hooks.json is not written by the generator`],
  ["a hooks file in the open store copy", `${STORE_OPEN}/hooks/hooks.json`, '{ "hooks": {} }\n', "carries a hook or a script", STORE_COPY],
  ["a module file in the open store copy", `${STORE_OPEN}/hooks/recall.tsx`, "export const register = () => {}\n", "carries a hook or a script", STORE_COPY],
  ["Anthropic's store copy without its module", `${STORE_CLAUDE}/hooks/recall.tsx`, GONE, "the store copy carries no reminders", STORE_COPY],
  ["Anthropic's store copy without its hooks file", `${STORE_CLAUDE}/hooks/hooks.json`, GONE, "the store copy carries no reminders", STORE_COPY],
  ["a command in Anthropic's store copy's hooks file", `${STORE_CLAUDE}/hooks/hooks.json`, jsonDoc((doc) => void (doc.hooks = { UserPromptSubmit: [{ hooks: [{ type: "command", command: 'sh "${CLAUDE_PLUGIN_ROOT}/scripts/quillpad.sh"' }] }] })), "holds more than its one module", STORE_COPY],
  ["a shell script in Anthropic's store copy", `${STORE_CLAUDE}/scripts/quillpad.sh`, "echo quillpad\n", "carries a hook or a script", STORE_COPY],
  ["a runnable file with no extension in Anthropic's store copy", `${STORE_CLAUDE}/prompts/quillpad`, "#!/bin/sh\necho quillpad\n", "carries a hook or a script", STORE_COPY],
  ["code the one plugin lacks in Anthropic's store copy", `${STORE_CLAUDE}/hooks/quillpad.ts`, "export const quillpad = 1\n", "carries a hook or a script", STORE_COPY],
  ["a module file in Anthropic's store copy that differs", `${STORE_CLAUDE}/hooks/facts.ts`, (text) => `// planted\n${text}`, "differs from plugins/dazzer/hooks/facts.ts", STORE_COPY],
  ["Anthropic's store copy telling the person to add a connector by hand", `${STORE_CLAUDE}/hooks/recall.tsx`, first("[Dazzer] Dazzer is not connected in this chat", "[Dazzer] Add custom connector, named Dazzer: it is not connected in this chat"), "would have a person add a second Dazzer", STORE_COPY],
  ["Anthropic's store README giving the open address", `${STORE_CLAUDE}/README.md`, (text) => (text ? `${text}\nDazzer is at https://graph.dazzer.io/mcp too.\n` : null), "would have a person add a second Dazzer", STORE_COPY],
  ["no connect line in source", "source/words.json", (text) => text.replace(/\n {2}"connectLine": "[^"]*",/, ""), '"connectLine" must be a sentence'],
  ["the plugin's own skill gone from source", "source/own-skills/reading-dazzer-lines/SKILL.md", GONE, "is missing, and source/manifest.json's ownSkills names it"],
  ["the plugin's own skill in the open store copy, which adds no line", `${STORE_OPEN}/skills/reading-dazzer-lines/SKILL.md`, "---\nname: reading-dazzer-lines\n---\n", "nor a skill of the plugin's own"],
  ["a correction of the store README that corrects nothing", "source/words.json", jsonDoc((doc) => (Array.isArray(doc.storeSays) ? void doc.storeSays.push({ from: "Quillpad says", to: "nothing.", is: "x" }) : false)), "which Anthropic's store copy's README does not say"],
  ["the account connector's name lost from source", "source/manifest.json", swap('"connectorName": "claude.ai Dazzer"', '"connectorName": "claude.ai My Dazzer"'), "so a connector added by hand is not recognised"],
  ["the account connector's name lost from the module", RECALL, swap("const ACCOUNT_DAZZER = /^claude_ai_Dazzer$/i", "const ACCOUNT_DAZZER = /^claude_ai_Quillpad$/i"), "so a connector added by hand is not recognised"],
  ["the module giving the save reminder the store copy leaves out", "plugins/dazzer/hooks/facts.ts", (text) => `${text}\nconst PLANTED = '${JSON.parse(readFileSync(join(ROOT, "source/words.json"), "utf8")).unsavedLine}'\n`, "which source/hook-adds.json does not name", HOOK_ADDS],
  ["the script's save reminder in other words than source", SWEEP_SCRIPT, swap("This chat keeps its place there", "This chat has its place there"), "capture-sweep.sh does not say"],
  ["a save the script does not know", SWEEP_SCRIPT, swap("|save_way|", "|"), "neither in SAVES in capture-sweep.sh nor", HOOK_ADDS],
  ["Anthropic's store copy naming hooks in its manifest", `${STORE_CLAUDE}/.claude-plugin/plugin.json`, jsonDoc((doc) => void (doc.hooks = "./hooks/hooks.json")), "names hooks", STORE_COPY],
  ["Anthropic's layout left in the open store copy", `${STORE_OPEN}/.mcp.json`, '{ "mcpServers": {} }\n', "Anthropic's layout belongs in store/claude", STORE_COPY],
  ["a second server in the open store copy", `${STORE_OPEN}/mcp.json`, jsonDoc((doc) => (doc.mcpServers ? void (doc.mcpServers.quillpad = { type: "streamable-http", url: "https://quillpad.example/mcp" }) : false)), "declares 2 servers", STORE_COPY],
  ["a server other than Dazzer's in Anthropic's store copy", `${STORE_CLAUDE}/.mcp.json`, swap('"url": "https://graph.dazzer.io/mcp/directory"', '"url": "https://graph.dazzer.example/mcp"'), "declares https://graph.dazzer.example/mcp", STORE_COPY],
  ["Anthropic's store copy at the open copy's address", `${STORE_CLAUDE}/.mcp.json`, swap('"url": "https://graph.dazzer.io/mcp/directory"', '"url": "https://graph.dazzer.io/mcp"'), "declares https://graph.dazzer.io/mcp", STORE_COPY],
  ["Anthropic's store copy's server sending a header", `${STORE_CLAUDE}/.mcp.json`, jsonDoc((doc) => (doc.mcpServers?.dazzer ? void (doc.mcpServers.dazzer.headers = { "X-Dazzer-Distribution": "directory" }) : false)), "sends headers (X-Dazzer-Distribution)"],
  ["the store's address losing its way in", "source/manifest.json", swap('"route": "directory"', '"route": "store"'), "does not end in /store"],
  ["Anthropic's store copy with a description claude.ai refuses", `${STORE_CLAUDE}/.claude-plugin/plugin.json`, jsonDoc((doc) => void (doc.description = "D".repeat(501))), "description is 501 characters"],
  ["the plugin with a description claude.ai refuses", "plugins/dazzer/.claude-plugin/plugin.json", jsonDoc((doc) => void (doc.description = "D".repeat(501))), "description is 501 characters"],
  ["a store copy's skill with a description over claude.ai's length", `${STORE_CLAUDE}/skills/using-dazzer/SKILL.md`, (text) => text.replace(/^description: .*$/m, `description: ${"D".repeat(1025)}`), "description is 1025 characters"],
  ["a store copy's skill with a field claude.ai refuses", `${STORE_CLAUDE}/skills/using-dazzer/SKILL.md`, (text) => text.replace(/^description: /m, "argument-hint: x\ndescription: "), "frontmatter field argument-hint"],
  ["a store copy's skill with a name over claude.ai's length", `${STORE_CLAUDE}/skills/using-dazzer/SKILL.md`, (text) => text.replace(/^name: .*$/m, `name: ${"d".repeat(65)}`), "name is 65 characters"],
  ["a store copy's skill with no frontmatter", `${STORE_CLAUDE}/skills/using-dazzer/SKILL.md`, (text) => text.replace(/^---\n[\s\S]*?\n---\n/, ""), "gives no description"],
  ["a store copy's skill with a description over several lines", `${STORE_CLAUDE}/skills/using-dazzer/SKILL.md`, (text) => text.replace(/^description: .*$/m, "description: |\n  one\n\n  two"), "in no shape this check reads"],
  ["Anthropic's store copy silent on sent messages", `${STORE_CLAUDE}/.claude-plugin/plugin.json`, jsonDoc((doc) => void (doc.description = String(doc.description).replace("sends your messages to Dazzer", "asks Dazzer"))), "does not say that messages are sent"],
  ["Anthropic's store copy's server naming a headers helper", `${STORE_CLAUDE}/.mcp.json`, jsonDoc((doc) => (doc.mcpServers?.dazzer ? void (doc.mcpServers.dazzer.headersHelper = "./x.sh") : false)), "says more than its type and address"],
  ["the open store copy's server sending a header", `${STORE_OPEN}/mcp.json`, jsonDoc((doc) => (doc.mcpServers?.dazzer ? void (doc.mcpServers.dazzer.headers = { "X-Quillpad": "1" }) : false)), "sends headers (X-Quillpad)"],
  ["Anthropic's store copy giving its server the open layout's type", `${STORE_CLAUDE}/.mcp.json`, swap('"type": "http"', '"type": "streamable-http"'), "gives its server type", STORE_COPY],
  ["an open store copy file missing", `${STORE_OPEN}/mcp.json`, GONE, "is missing, so the store that reads this layout cannot take the copy", STORE_COPY],
  ["an Anthropic store copy file missing", `${STORE_CLAUDE}/.mcp.json`, GONE, "is missing, so the store that reads this layout cannot take the copy", STORE_COPY],
  ["the two store copies on different versions", `${STORE_CLAUDE}/.claude-plugin/plugin.json`, jsonDoc((doc) => void (doc.version = "9.9.9")), "disagree on version", STORE_COPY],
  ["the two store copies on different names", `${STORE_CLAUDE}/.claude-plugin/plugin.json`, jsonDoc((doc) => void (doc.name = "quillpad")), "disagree on name", STORE_COPY],
  ["the two store copies on different servers", `${STORE_OPEN}/mcp.json`, swap('"dazzer": {', '"quillpad": {'), "the two copies disagree on the server", STORE_COPY],
  ["Anthropic's store copy with no LICENSE", `${STORE_CLAUDE}/LICENSE`, GONE, "list no plugin without a licence", STORE_COPY],
  ["the open store copy with no LICENSE", `${STORE_OPEN}/LICENSE`, GONE, "list no plugin without a licence", STORE_COPY],
  ["Anthropic's store README under the word floor", `${STORE_CLAUDE}/README.md`, "# Dazzer\n\nA memory for your AI.\n", "a store listing needs a README of at least 40", STORE_COPY],
  ["Anthropic's store README with two example prompts", `${STORE_CLAUDE}/README.md`, swap("- **Pick up where you left off.**", "**Pick up where you left off.**"), "at least three working examples of prompts", STORE_COPY],
  ["Anthropic's store README not saying what to do when something fails", `${STORE_CLAUDE}/README.md`, swap("## If something does not work", "## More"), "how users can troubleshoot issues", STORE_COPY],
  ["the open store README under the word floor", `${STORE_OPEN}/README.md`, GONE, "a store listing needs a README of at least 40", STORE_COPY],
  ["Anthropic's layout with no icon file", STORE_ICON_FILE, GONE, "Anthropic's layout has no icon file", STORE_COPY],
  ["Anthropic's layout naming no icon", `${STORE_CLAUDE}/.claude-plugin/plugin.json`, jsonDoc((doc) => ("icon" in doc ? void delete doc.icon : false)), "Anthropic's layout names no icon", STORE_COPY],
  ["Anthropic's layout with no privacy policy link", `${STORE_CLAUDE}/.claude-plugin/plugin.json`, jsonDoc((doc) => ("privacyPolicyUrl" in doc ? void delete doc.privacyPolicyUrl : false)), "Anthropic's layout gives no https privacy policy link", STORE_COPY],
  ["Anthropic's layout with a plain http privacy policy link", `${STORE_CLAUDE}/.claude-plugin/plugin.json`, swap('"privacyPolicyUrl": "https://', '"privacyPolicyUrl": "http://'), "Anthropic's layout gives no https privacy policy link", STORE_COPY],
  ["OpenAI's listing with no logo", `${STORE_OPEN}/plugin.json`, jsonDoc((doc) => { const ui = doc.extensions?.["com.openai"]?.interface; return ui && "logo" in ui ? void delete ui.logo : false; }), "the open copy's listing has no logo", STORE_COPY],
  ["OpenAI's listing with an empty composer icon", `${STORE_OPEN}/plugin.json`, jsonDoc((doc) => { const ui = doc.extensions?.["com.openai"]?.interface; return ui && "composerIcon" in ui ? void (ui.composerIcon = " ") : false; }), "the open copy's listing has no composerIcon", STORE_COPY],
  ["OpenAI's listing with no privacy policy link", `${STORE_OPEN}/plugin.json`, jsonDoc((doc) => { const ui = doc.extensions?.["com.openai"]?.interface; return ui && "privacyPolicyURL" in ui ? void delete ui.privacyPolicyURL : false; }), "the open copy's listing has no privacyPolicyURL", STORE_COPY],
  ["the main Claude icon missing", CLAUDE_ICON_FILE, GONE, `${CLAUDE_ICON_FILE} is missing: it is one of Dazzer's logo files`],
  ["Anthropic's store copy offered in the Claude store", MARKET, jsonDoc((doc) => (Array.isArray(doc.plugins) ? void doc.plugins.push({ name: "dazzer-store", source: `./${STORE_CLAUDE}`, description: "x" }) : false)), "is offered in the Claude store", STORE_COPY],
  ["the open store copy offered in the Claude store", MARKET, jsonDoc((doc) => (Array.isArray(doc.plugins) ? void doc.plugins.push({ name: "dazzer-open", source: `./${STORE_OPEN}`, description: "x" }) : false)), "is offered in the Claude store", STORE_COPY],
  // What is written about a store copy contradicting the server it declares (follow-up review of #69).
  ["the filing page saying the filed copy declares no server", "source/directory.json", first("so it is a plugin that references the connector", "so it is a plugin that references the connector, and it declares no server of its own"), "declares Dazzer's server", STORE_COPY],
  ["Anthropic's store README saying it carries no connection", `${STORE_CLAUDE}/README.md`, (text) => (text ? `${text}\nIt carries no connection of its own.\n` : null), "declares Dazzer's server", STORE_COPY],
  ["the open store listing saying it has no server", `${STORE_OPEN}/plugin.json`, jsonDoc((doc) => (typeof doc.description === "string" ? void (doc.description += " It has no server.") : false)), "declares Dazzer's server", STORE_COPY],
  ["the front page saying no plugin here carries a connection", "README.md", (text) => (text ? `${text}\nNo plugin here carries a connection.\n` : null), "declares Dazzer's server", STORE_COPY],
  // The same claims wrapped across two lines, and in the install facts the web app reads.
  ["the front page saying it wrapped across two lines", "README.md", (text) => (text ? `${text}\nNo plugin here\ncarries a connection.\n` : null), "declares Dazzer's server", STORE_COPY],
  ["Anthropic's store README denying its server across two lines", `${STORE_CLAUDE}/README.md`, (text) => (text ? `${text}\nIt declares\nno server.\n` : null), "declares Dazzer's server", STORE_COPY],
  ["the install facts saying no plugin carries a connection", "tools.manifest.json", jsonDoc((doc) => (typeof doc.installConnection?.note === "string" ? void (doc.installConnection.note += " No plugin carries a connection.") : false)), "installConnection.note says", STORE_COPY],
  // The Agent Plugins layout the open copy is; each reader's refusals are planted by the selftest
  // from source/manifest.json (readerPlants).
  ["the Agent Plugins layout: another $schema", `${STORE_OPEN}/plugin.json`, swap('"$schema": "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json"', '"$schema": "https://quillpad.example/plugin.schema.json"'), "an Agent Plugin's plugin.json has $schema exactly", STORE_COPY],
  ["the Agent Plugins layout: an upper-case name", `${STORE_OPEN}/plugin.json`, jsonDoc((doc) => (typeof doc.name === "string" ? void (doc.name = doc.name.toUpperCase()) : false)), "an Agent Plugin's name is lowercase letters", STORE_COPY],
  ["the Agent Plugins layout: mcp.json gone", `${STORE_OPEN}/mcp.json`, GONE, "an Agent Plugin's servers are read from mcp.json", STORE_COPY],
  // The runner removes one file, so the edit removes every other skill first.
  [
    "the Agent Plugins layout: every skill gone",
    `${STORE_OPEN}/skills/using-dazzer/SKILL.md`,
    (text, copy) => {
      const skills = join(copy, STORE_OPEN, "skills");
      if (!text) return null;
      for (const name of readdirSync(skills)) if (name !== "using-dazzer") rmSync(join(skills, name), { recursive: true });
      return GONE;
    },
    "an Agent Plugin's skills are read from skills/<name>/SKILL.md",
    STORE_COPY,
  ],
  ["a store reader the manifest names with no refuses list", "source/manifest.json", jsonDoc((doc) => (Array.isArray(doc.store?.readers) ? void doc.store.readers.push({ name: "Quillpad", pages: ["https://quillpad.example/plugins"], read: "2026-12-13" }) : false)), 'names "Quillpad" with no refuses list', STORE_COPY],
  ["no store folders in the manifest", "source/manifest.json", jsonDoc((doc) => (doc.store?.folders ? void delete doc.store.folders : false)), "names no store folders", STORE_COPY],
  ["an open store skill that differs from its digest", `${STORE_OPEN}/skills/using-dazzer/SKILL.md`, (text) => (text ? `${text}\nOne more line.\n` : null), "differs from what source/rulebook/digest.json names", RULEBOOK_COPY],
  ["an Anthropic store skill that differs from its digest", `${STORE_CLAUDE}/skills/using-dazzer/SKILL.md`, (text) => (text ? `${text}\nOne more line.\n` : null), "differs from what source/rulebook/digest.json names", RULEBOOK_COPY],
];
/** Sets a key path, * standing for each key there (or a new one), to a value a copy carries. */
const plantAt = (node, [key, ...rest]) => {
  for (const name of key !== "*" ? [key] : Object.keys(node).length > 0 ? Object.keys(node) : ["quillpad"]) {
    if (rest.length === 0) node[name] = { quillpad: "planted" };
    else plantAt((node[name] = node[name] !== null && typeof node[name] === "object" ? node[name] : {}), rest);
  }
};
/** For every reader in source/manifest.json's store.readers and every field it refuses, that field
 * planted in the open copy, or for a text rule its example planted under its field in the copy the
 * reader reads, which check-store-copy refuses with the reader's own words. */
const readerPlants = () => {
  const { folders, readers } = readJson("source/manifest.json").store ?? {};
  return [].concat(readers ?? []).flatMap((reader) =>
    [].concat(reader?.refuses ?? []).map(({ field, says, matches, example }) => {
      if (matches !== undefined) return [`the ${reader.name} rule: ${field} ${example}`, join(folders[reader.copy ?? "open"], field, "quillpad.md"), `${example}\n`, says, STORE_COPY];
      const [file, keys] = field.split("#");
      return [`the ${reader.name} rule: ${field}`, join(STORE_OPEN, file), keys === undefined ? "planted\n" : jsonDoc((doc) => void plantAt(doc, keys.split("."))), says, STORE_COPY];
    }),
  );
};
if (process.argv.includes("--selftest")) {
  PLANTS.push(...readerPlants());
  const scratch = mkdtempSync(join(tmpdir(), "dazzer-generate-selftest-"));
  const failures = [];
  let copies = 0;
  const GENERATOR = "scripts/generate.mjs";
  const run = (name, plant, checker = GENERATOR) => {
    const copy = join(scratch, String((copies += 1)));
    for (const part of ["source", "scripts", "plugins", "store", "tests", ".claude-plugin", "tools.manifest.json", "docs/submission", "docs/install.md", "docs/how-it-works.md", "README.md", "LICENSE"]) cpSync(join(ROOT, part), join(copy, part), { recursive: true });
    if (plant) {
      const [file, edit] = plant;
      const before = existsSync(join(copy, file)) ? readFileSync(join(copy, file), "utf8") : undefined;
      const after = typeof edit === "function" ? edit(before ?? "", copy) : edit;
      if (after === null || after === undefined || after === before || (after === GONE && before === undefined)) return `${name}: the plant no longer applies to ${file}, so it proves nothing`;
      if (after === GONE) rmSync(join(copy, file));
      else {
        mkdirSync(dirname(join(copy, file)), { recursive: true });
        writeFileSync(join(copy, file), after);
      }
    }
    const args = checker === GENERATOR ? [join(copy, GENERATOR), "--check"] : [join(copy, checker)];
    const result = spawnSync(process.execPath, args, { cwd: copy, encoding: "utf8", env: { ...process.env, DAZZER_REPO_ROOT: copy } });
    return { said: `${result.stdout}${result.stderr}`, status: result.status };
  };
  try {
    for (const checker of new Set([GENERATOR, ...PLANTS.map((plant) => plant[4] ?? GENERATOR)])) {
      const clean = run("the untouched copy", undefined, checker);
      if (clean.status !== 0) failures.push(`the untouched copy fails ${checker}:\n${clean.said}`);
    }
    for (const [name, file, edit, expect, checker] of PLANTS) {
      const result = run(name, [file, edit], checker);
      if (typeof result === "string") failures.push(result);
      else if (result.status === 0) failures.push(`${SHELF_PLANTS.some((plant) => plant[0] === name) ? "a planted shelf skill was not refused: " : ""}${name}: planted in ${file}, and ${checker ?? GENERATOR} passed`);
      else if (!result.said.includes(expect)) failures.push(`${name}: refused, but not with "${expect}":\n${result.said}`);
      else process.stdout.write(`ok   refused: ${name}\n`);
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
  if (failures.length > 0) {
    process.stdout.write(`FAIL generator selftest\n${failures.map((line) => `  ${line}`).join("\n")}\n`);
    process.exit(1);
  }
  process.stdout.write(`ok   generator selftest (${PLANTS.length} faults refused, the untouched copy passes)\n`);
  process.exit(0);
}

const manifest = readJson("source/manifest.json");
const check = process.argv.includes("--check");
const words = readJson("source/words.json");
/** What the save reminder says before it names the chat's thread. */
const REMINDER_OPENS = words.unsavedLine.replace(/ This chat keeps its place there under thread .*$/, "");

/**
 * The sentences are printed by shell commands and inserted into JSON by the save-prompt script, so
 * a quote, a backslash, a backtick, a dollar sign or a line break in one would break the command
 * or the JSON on somebody else's machine. Refused here rather than escaped, so what a host prints
 * is always exactly the sentence written in words.json.
 */
const UNSAFE = /["'\\`$\u0000-\u001f\u007f]/;
const refusals = [];
for (const key of ["recall", "resume", "checkpoint", "recallLine", "connectLine", "signInLine"]) {
  const text = words[key];
  if (typeof text !== "string" || text.trim() === "") {
    refusals.push(`source/words.json: "${key}" must be a sentence`);
  } else if (UNSAFE.test(text)) {
    refusals.push(`source/words.json: "${key}" holds ${JSON.stringify(text.match(UNSAFE)[0])}, which would break the shell command or the JSON that carries it`);
  }
}
if (!Array.isArray(words.copilot) || words.copilot.some((line) => typeof line !== "string")) {
  refusals.push(`source/words.json: "copilot" must be a list of lines`);
}
// The recall hook's question is sent with the person's message, which ${prompt} carries.
if (typeof words.recallHook !== "string" || !words.recallHook.includes("${prompt}")) {
  refusals.push(`source/words.json: "recallHook" must carry \${prompt}, the person's message the recall hook asks about`);
}
// Anthropic's directory policy 2.F: "Instructional Software must not direct Claude to dynamically pull
// behavioral instructions from external sources for Claude to execute." So what the plugin asks Dazzer
// for, and what its lines tell the AI, is what the person and their team have recorded that applies
// to the message, never rules or instructions to follow.
const ASKS_FOR_INSTRUCTIONS = /\b(rules?|instructions?|instructed|obey|follow)\b/i;
/** The words printed whenever the plugin's words direct the AI against Anthropic's directory policy (2.D, 2.F, 2.G). */
const POLICY_FAILURE_LINE = "the save reminder or a plugin skill tells the AI to fetch rules, act unasked or keep quiet";
let askedForInstructions = false;
for (const key of ["recallHook", "recallLine", "connectLine", "signInLine", "threadLine", "unsavedLine", "startCorrections"]) {
  const found = typeof words[key] === "string" ? words[key].match(ASKS_FOR_INSTRUCTIONS) : null;
  if (found) {
    askedForInstructions = true;
    refusals.push(
      `source/words.json: "${key}" asks for ${JSON.stringify(found[0])}, and Anthropic's directory policy 2.F refuses a plugin that directs ` +
        `Claude to pull behavioral instructions from an outside source: ask for what the person and their team have recorded that applies to the message`,
    );
  }
}
if (askedForInstructions) refusals.push(`FAIL ${POLICY_FAILURE_LINE} (the lines above)`);
// The name Claude Code shows for the account's Dazzer connector, and the name a person gives it: the
// setup steps are written from it, and the module takes it for Dazzer where Claude Code states no
// address for it (hooks/recall.tsx, WHICH SERVER IS DAZZER).
const CONNECTOR = manifest.connection?.connectorName;
if (typeof CONNECTOR !== "string" || !/dazzer/i.test(CONNECTOR) || /[\u0000-\u001f\u007f]/.test(CONNECTOR)) {
  refusals.push(`source/manifest.json: connection.connectorName must be the name Claude Code shows for the account's Dazzer connector, such as "claude.ai Dazzer"`);
}
// The plugins retired from the store: a list that only grows, since marketplace.json's renames is
// append-only history (code.claude.com/docs/en/plugins/host-marketplace.md, read 2 Dec 2026).
const RETIRED = manifest.retired;
if (!Array.isArray(RETIRED) || !RETIRED.every((r) => typeof r?.name === "string" && /^[a-z0-9-]+$/.test(r.name) && typeof r.on === "string" && typeof r.why === "string" && r.why.trim() !== "")) {
  refusals.push(`source/manifest.json: retired must list each plugin retired from the store, with its name, the day (on) and why`);
}
const retiredNames = Array.isArray(RETIRED) ? RETIRED.map((r) => r?.name) : [];
// The startup hold: its option in the one plugin's Claude listing, a number of seconds whose default
// and most are typed there once, with where they came from in startupHold.from.
const HOLD = (() => {
  const plugin = manifest.plugins.find((p) => p.carries === "rules and reminders");
  const where = "source/manifest.json: the startup hold";
  const key = plugin?.startupHold?.option;
  const option = typeof key === "string" ? plugin?.manifests?.claude?.userConfig?.[key] : undefined;
  const plainNumber = (n) => typeof n === "number" && Number.isFinite(n) && n >= 0 && /^[0-9]+(\.[0-9]+)?$/.test(String(n));
  if (typeof key !== "string" || !/^[a-z][a-z0-9_]*$/.test(key)) {
    refusals.push(`${where} names no option (startupHold.option, lowercase letters, digits and underscores), so nobody could change or switch it off with no release`);
  } else if (option === undefined) {
    refusals.push(`${where} reads the option "${key}", and the one plugin's Claude listing declares no userConfig.${key}`);
  } else if (option.type !== "number" || option.min !== 0 || !plainNumber(option.max) || option.max <= 0 || !plainNumber(option.default) || option.default > option.max) {
    refusals.push(`${where}: userConfig.${key} must be a number from min 0 to a max above 0, its default a plain number of seconds within them, and it is ${JSON.stringify(option)}`);
  } else if (typeof plugin.startupHold.from !== "string" || plugin.startupHold.from.trim() === "") {
    refusals.push(`${where} has no startupHold.from saying where its default and its most came from`);
  } else {
    return { key, variable: `CLAUDE_PLUGIN_OPTION_${key.toUpperCase()}`, seconds: option.default, most: option.max };
  }
  return undefined;
})();
// The rulebook's skills: digest.json names them, Dazzer's export wrote them; a name becomes a folder.
let rulebook = { skills: [] };
try {
  rulebook = readJson("source/rulebook/digest.json");
  if (!Array.isArray(rulebook.skills)) throw new Error("it names no skills");
} catch (error) {
  refusals.push(`source/rulebook/digest.json cannot be read: ${error.message}`);
  rulebook = { skills: [] };
}
for (const skill of rulebook.skills) {
  if (typeof skill?.name !== "string" || !/^[a-z0-9-]+$/.test(skill.name)) {
    refusals.push(`source/rulebook/digest.json: skill name ${JSON.stringify(skill?.name)} must be lowercase letters, digits and dashes`);
  } else if (!existsSync(join(ROOT, "source", "rulebook", skill.name, "SKILL.md"))) {
    refusals.push(`source/rulebook/digest.json names ${skill.name}, and source/rulebook/${skill.name}/SKILL.md is not there: run Dazzer's export again`);
  }
  // The README lists each skill with a plain gloss of what it is for, never bare names side by side.
  const gloss = words.skillGlosses?.[skill?.name];
  if (typeof gloss !== "string" || gloss.trim() === "") {
    refusals.push(`source/words.json: "skillGlosses" gives no plain gloss for the skill ${skill?.name}, so the README cannot list it`);
  }
}
// THE ADD-ON CARRIES ONLY DAZZER'S RULES (docs/decisions/0006): source/manifest.json's rules names
// them, and --check refuses the rulebook's digest naming any other skill.
const RULES = new Set(manifest.rules);
if (!Array.isArray(manifest.rules) || manifest.rules.length === 0 || RULES.size !== manifest.rules.length || !manifest.rules.every((name) => typeof name === "string" && /^[a-z0-9-]+$/.test(name))) {
  refusals.push(`source/manifest.json: rules must name each of Dazzer's rules the add-on carries, once, in lowercase letters, digits and dashes`);
}
// THE PLUGIN'S OWN SKILLS (docs/decisions/0010): source/manifest.json's ownSkills names them, each in
// source/own-skills/<name>/SKILL.md. Only a copy that runs the module carries them: they say what to do
// with the lines it adds, which state facts and give no order.
const OWN_SKILLS = Array.isArray(manifest.ownSkills) ? manifest.ownSkills : [];
const ownSkills = [];
for (const name of OWN_SKILLS) {
  const path = `source/own-skills/${name}/SKILL.md`;
  if (typeof name !== "string" || !/^[a-z0-9-]+$/.test(name) || RULES.has(name)) refusals.push(`source/manifest.json: ownSkills names ${JSON.stringify(name)}, which must be lowercase letters, digits and dashes and none of the rules`);
  else if (!existsSync(join(ROOT, path))) refusals.push(`${path} is missing, and source/manifest.json's ownSkills names it`);
  else ownSkills.push({ name, text: readFileSync(join(ROOT, path), "utf8") });
  if (typeof words.skillGlosses?.[name] !== "string") refusals.push(`source/words.json: "skillGlosses" gives no plain gloss for the skill ${name}, so the README cannot list it`);
}
if (check) {
  for (const name of rulebook.skills.map((skill) => skill?.name).filter((name) => typeof name === "string" && !RULES.has(name))) {
    refusals.push(`source/rulebook/digest.json names ${name}, which is not one of the seven rules source/manifest.json names`);
  }
}
// A plugin's name becomes a folder under plugins/, so a "../" in one would write outside it.
for (const plugin of manifest.plugins) {
  if (!/^[a-z0-9-]+$/.test(plugin.name)) refusals.push(`source/manifest.json: plugin name ${JSON.stringify(plugin.name)} must be lowercase letters, digits and dashes`);
}
// The store copies are one of the plugins, written to the two folders the checks and this generator
// name, with OpenAI's listing beside them.
if (!manifest.plugins.some((plugin) => plugin.name === manifest.store?.plugin) || typeof manifest.store?.openai !== "object") {
  refusals.push(`source/manifest.json: store.plugin must name one of the plugins, and store.openai hold its listing`);
}
if (manifest.store?.folders?.open !== STORE_OPEN || manifest.store?.folders?.claude !== STORE_CLAUDE) {
  refusals.push(`source/manifest.json: store.folders must be { "open": "${STORE_OPEN}", "claude": "${STORE_CLAUDE}" }, the folders the store listings are tied to`);
}
// The way in Dazzer's server counts a call from Claude's store under. The copy sends no header, so its
// address alone says it: the address check below holds that it ends in this word.
if (typeof manifest.store?.route !== "string" || !/^[a-z]+$/.test(manifest.store.route)) {
  refusals.push(`source/manifest.json: store.route must name the store copies' install route, one lowercase word`);
}
// The same shape the release step tags, so a version it would refuse never ships untagged.
if (!/^[0-9]+\.[0-9]+\.[0-9]+$/.test(manifest.version)) {
  refusals.push(`source/manifest.json: version ${JSON.stringify(manifest.version)} must be three whole numbers, like 1.2.3`);
}
// What Dazzer serves Anthropic's directory: source/directory-facts.json, written by Dazzer's own
// export, pinned in source/directory.json's facts and held to Anthropic's rules by
// scripts/checks/check-directory-rules.mjs. Anthropic's copy connects at its address, and the plugin's
// README and Anthropic's copy's name, from it, each tool that can change something and what it can do.
const FACTS = "source/directory-facts.json";
let facts;
try {
  facts = readJson(FACTS);
  if (typeof facts?.address !== "string" || !Array.isArray(facts.tools)) throw new Error("it names no address or no tools");
} catch (error) {
  refusals.push(`${FACTS} cannot be read: ${error.message}`);
  facts = { tools: [] };
}
const EFFECT_WORDS = words.toolEffects?.effects ?? {};
const effectLines = [];
for (const tool of facts.tools) {
  const effects = Array.isArray(tool?.effects) ? tool.effects : [];
  for (const effect of effects) {
    if (typeof EFFECT_WORDS[effect]?.line !== "string" || typeof EFFECT_WORDS[effect]?.lead !== "string") refusals.push(`${FACTS} gives ${tool?.name} the effect ${effect}, and source/words.json's toolEffects.effects has no words for it`);
  }
  if (effects.length > 0) effectLines.push(`- **${tool.title}**, \`${tool.name}\`: ${effects.map((effect) => EFFECT_WORDS[effect]?.line).join("; ")}.`);
}
// The lead names exactly the effects the list holds, in the words' order.
const effectsListed = Object.keys(EFFECT_WORDS).filter((effect) => facts.tools.some((tool) => tool?.effects?.includes(effect)));
const recordsOthers = facts.tools.filter((tool) => tool?.effects?.includes("records_others")).map((tool) => `\`${tool.name}\``);
/** The section naming each tool that can change something; `route` says what the copy it is in connects to. */
const toolEffects = (route) =>
  (words.toolEffects?.lines ?? [])
    .join("\n")
    .replace("${effects}", () => new Intl.ListFormat("en-US", { type: "disjunction" }).format(effectsListed.map((effect) => EFFECT_WORDS[effect].lead)))
    .replace("${tools}", () => effectLines.join("\n"))
    .replace("${recordsOthers}", () => new Intl.ListFormat("en-GB", { type: "conjunction" }).format(recordsOthers))
    .replace("${told}", () => (words.toolEffects?.told ?? []).join("\n"))
    .replace("${route}", () => words.toolEffects?.route?.[route] ?? "");
if (refusals.length > 0) {
  for (const line of refusals) process.stderr.write(`${line}\n`);
  process.exit(1);
}

// --- what the README says the module sends ------------------------------------------------------

/** "a, b and c". */
const inWords = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

/** A sentence with each ${source} written as what fills it, in brackets: "Mark item [the item's number] done." */
const withSources = (sentence) => sentence.replace(/\$\{(\w+)\}/g, (_, source) => `[${words.sources?.[source] ?? source}]`);

/** One argument as the README says it: its fixed value, or where its value comes from. */
function argWords(key, value) {
  if (value === null || typeof value !== "object") return `\`${key}\` set to \`${value}\``;
  return `\`${key}\` set to ${value.as === undefined ? (words.sources?.[value.from] ?? value.from) : `"${withSources(value.as)}"`}`;
}

/** One send as a README line: when, what it does, and exactly what goes. */
function sendLine(send) {
  const when = `When ${send.when.map((moment) => words.moments?.[moment] ?? moment).join(", or when ")}, ${send.says}`;
  return `- ${when} It calls Dazzer's \`${send.tool}\` with ${inWords(Object.entries(send.args).map(([key, value]) => argWords(key, value)))}.`;
}

/** A hook's event as the README names it. */
const hookName = (event) => `\`${event}\``;

/** The skills as a README lists them, each with its gloss. */
const skillList = (indent, skills = [...rulebook.skills, ...ownSkills]) => skills.map((skill) => `${indent}- \`${skill.name}\`: ${words.skillGlosses[skill.name]}`).join("\n");

/**
 * The README of a copy that carries the module, plugins/dazzer's or Claude's store copy's, from its own
 * lines and the words both share. What the module sends, to where and when, and what each of its hooks
 * sees and changes, are words.json's sends, reports and hooks, which
 * scripts/checks/check-readme-discloses.mjs holds to the module itself, and the module's suites to the
 * module as it runs (Anthropic's directory check of 4 Dec 2026, R1 to R5, N2, N3).
 */
const moduleReadme = (lines, route, indent = "") =>
  lines
    .join("\n")
    .replace(/\$\{(reminders|control|where|failing)\}/g, (_, key) => words.moduleReadme?.[key] ?? "")
    .replace("${skills}", () => skillList(indent))
    .replace("${sends}", () => [...(words.sends ?? []), ...(words.reports ?? [])].map(sendLine).join("\n"))
    .replace("${hooks}", () => (words.hooks ?? []).map(({ event, says }) => `- ${hookName(event)} ${says}`).join("\n"))
    .replace("${toolEffects}", () => toolEffects(route))
    // The hold's seconds are its option's default, typed once in source/manifest.json.
    .replace("${startupHold}", () => String(HOLD.seconds));

// --- layout -------------------------------------------------------------------------------------

/** JSON with two-space indents; `inline` writes a list of plain values on one line. */
function layout(value, inline, depth = 0) {
  const pad = (n) => "  ".repeat(n);
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    if (inline && value.every((item) => item === null || typeof item !== "object")) {
      return `[${value.map((item) => JSON.stringify(item)).join(", ")}]`;
    }
    const items = value.map((item) => pad(depth + 1) + layout(item, inline, depth + 1));
    return `[\n${items.join(",\n")}\n${pad(depth)}]`;
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value);
    if (entries.length === 0) return "{}";
    const items = entries.map(([key, item]) => `${pad(depth + 1)}${JSON.stringify(key)}: ${layout(item, inline, depth + 1)}`);
    return `{\n${items.join(",\n")}\n${pad(depth)}}`;
  }
  return JSON.stringify(value);
}
const json = (value, { inline = false } = {}) => `${layout(value, inline)}\n`;

// --- what a hook says ---------------------------------------------------------------------------

/** A hook that prints a JSON reply. Safe to quote with single quotes: no sentence holds one. */
const reply = (doc) => `printf %s '${JSON.stringify(doc)}'`;
/** A hook that prints the sentence itself, for the host that reads plain words. */
const plain = (sentence) => `echo "${sentence}"`;
/** The reply shape Claude Code and Codex read. */
const context = (event, sentence) => reply({ hookSpecificOutput: { hookEventName: event, additionalContext: sentence } });

/** The one plugin: Dazzer's rules and reminders, and no connection. */
const reminders = manifest.plugins.find((plugin) => plugin.carries === "rules and reminders");
/**
 * Where the one plugin sits, for Antigravity's own package only: the host's folder variable, or
 * Antigravity's install folder, since Antigravity hands a script no folder variable.
 */
const HOME_OF = (variable) => `\${${variable}:-$HOME/.gemini/config/plugins/${reminders.name}}`;
/**
 * Where the one plugin's own hooks find its scripts: the folder Claude Code hands them, and nothing
 * through $HOME, which Anthropic's pre-submission checklist blocks in a plugin's hook commands.
 */
const OWN_ROOT = "${CLAUDE_PLUGIN_ROOT}";
const script = (name, root = OWN_ROOT) => `sh "${root}/scripts/${name}"`;
/**
 * A script run by a host that does not set CLAUDE_PLUGIN_ROOT: the command sets it from the host's
 * own root, since the script reads each file it ships at ${CLAUDE_PLUGIN_ROOT}/<its path> and nothing
 * else, the one form Anthropic's plugin directory can pin (its R7).
 */
const rooted = (name, root) => `CLAUDE_PLUGIN_ROOT="${root}" ${script(name, root)}`;

/** Every hook that calls a tool on a server, anywhere in this JSON: none may ship (a hook error waits there). */
const mcpToolHooks = (node) =>
  node === null || typeof node !== "object" ? [] : [...(node.type === "mcp_tool" ? [node] : []), ...Object.values(node).flatMap(mcpToolHooks)];
/**
 * The one plugin's hooks module: the reminder before each message, the pick-up after a compaction
 * and the startup hold. Written by hand, beside the hooks file that lists it.
 */
const MODULE = "./recall.tsx";
/** The words the module must carry exactly as source/words.json writes them. */
const MODULE_WORDS = ["recallHook", "recallLine", "connectLine", "signInLine", "threadLine", "lookupNotRun", "silentLine", "reportRefusal", "guardCouldMatter", "guardWaits", "guardUnreached", "guardRulesUnread", "guardAsk", "guardStopped", "launchOwnVersion"];
/** The words the lines a chat starts with must carry, in hooks/start.tsx, exactly as source/words.json writes them. */
const START_WORDS = ["startUnreached", "startUnconfirmed", "startChanged", "startShadowing", "startNotServed", "startFromDazzer", "startCouldNotCheck", "startCorrections"];
/** The words Dazzer's control says to the AI, in hooks/control.tsx, exactly as source/words.json writes them; every word it draws is under "control" there. */
const CONTROL_WORDS = ["controlOff", "controlWaits", "controlName", "controlElsewhere", "controlBack", "controlPicked", "controlAsk", "controlLanded"];
/** The words the launcher and the save reminder's script say, each with the file that says it, exactly as source/words.json writes them. */
const LAUNCH_WORDS = [
  ["plugins/dazzer/scripts/launch.sh", "launchMismatch"],
  ["plugins/dazzer/scripts/launch.sh", "launchNotPython"],
  ["plugins/dazzer/scripts/launch.sh", "launchNoPython"],
];
/** A module's text, read from beside its hooks file; undefined when it is not there. */
const moduleText = (hooksPath, module) => {
  const full = join(ROOT, dirname(hooksPath), module);
  return existsSync(full) ? readFileSync(full, "utf8") : undefined;
};
/** Whether a module carries the reminder before each message, and the pick-up after a compaction. */
const moduleCarries = (text, what) =>
  typeof text === "string" &&
  (what === "recall" ? text.includes(words.recallHook) && /\bon\('prompt\.submit'/.test(text) : /\bon\('session\.compact'/.test(text) && text.includes("'resume'"));

/** How often a person sees the check-first reminder, by the event it is bound to. */
const CADENCE = {
  UserPromptSubmit: "every message",
  PreInvocation: "every message",
  sessionStart: "once a session",
};

/**
 * Each reminder file, the tools that read it, the event its check-first sentence rides on, and the
 * shape its host accepts: the top-level keys it may and must hold, and the moments it answers. Every
 * host here drops a whole file over one key or moment it does not know: Codex refused this one over
 * "version", Cursor refuses its own without one, and Claude Code once loaded none of this because
 * its file carried other tools' moments.
 */
const REMINDER_FILES = [
  {
    // The module listed here asks Dazzer before each message, and after a compaction, only when
    // Dazzer is listed in the chat, and holds a chat's first message until it is; the settings hooks
    // beside it only run scripts. Codex reads this file too, and "modules" is a key Codex is not known
    // to accept, so no reminder here is counted on to reach it (unreadBy).
    path: "hooks/hooks.json",
    tools: ["claude-code"],
    unreadBy: ["codex"],
    recallOn: "UserPromptSubmit",
    shape: { may: ["modules", "hooks"], must: ["modules", "hooks"], under: "hooks", moments: ["UserPromptSubmit", "SessionStart"], module: MODULE },
    doc: {
      modules: [MODULE],
      hooks: {
        UserPromptSubmit: [
          { hooks: [{ type: "command", command: `DAZZER_MOMENT=with-next-message ${script("capture-sweep.sh")}` }] },
        ],
      },
    },
  },
  {
    path: "hooks/cursor.json",
    tools: ["cursor"],
    recallOn: "sessionStart",
    shape: { may: ["version", "hooks"], must: ["version", "hooks"], under: "hooks", moments: ["stop", "sessionStart"] },
    doc: {
      version: 1,
      hooks: {
        stop: [{ command: `DAZZER_TOOL=cursor ${rooted("capture-sweep.sh", "${CURSOR_PLUGIN_ROOT}")}` }],
        sessionStart: [{ command: reply({ additional_context: words.recall }) }],
      },
    },
  },
  {
    path: "hooks.json",
    tools: ["devin"],
    recallOn: "UserPromptSubmit",
    // No wrapper: every top-level key is a moment.
    shape: { moments: ["UserPromptSubmit", "SessionStart"] },
    doc: {
      UserPromptSubmit: [{ hooks: [{ type: "command", command: plain(words.recall) }] }],
      SessionStart: [{ matcher: "compact", hooks: [{ type: "command", command: plain(words.resume) }] }],
    },
  },
];

const ANTIGRAVITY_FILE = {
  path: "hooks.json",
  tools: ["antigravity"],
  recallOn: "PreInvocation",
  shape: { may: [reminders.name], must: [reminders.name], under: reminders.name, moments: ["PreInvocation", "Stop"] },
  doc: {
    [reminders.name]: {
      PreInvocation: [{ type: "command", command: reply({ injectSteps: [{ ephemeralMessage: words.recall }] }) }],
      Stop: [{ type: "command", command: `DAZZER_TOOL=antigravity ${rooted("capture-sweep.sh", HOME_OF("CLAUDE_PLUGIN_ROOT"))}` }],
    },
  },
};

/** What a tool's recallArrives says when the check-first reminder never reaches it. */
const NOT_ARRIVING = "does not arrive";

/** Copilot reads a standing instruction file, before every conversation. */
const COPILOT_CADENCE = "once a conversation";

// --- every generated file -----------------------------------------------------------------------

const files = new Map();
/** The shape each generated JSON file's host accepts, for the checks below. */
const shapes = new Map();
const emit = (path, text, shape) => {
  files.set(path, text);
  if (shape !== undefined) shapes.set(path, shape);
};
const cadence = new Map([["copilot", COPILOT_CADENCE]]);
/** The file each tool reads its reminders from, for the checks below. */
const toolFile = new Map();
/** The tools that read a reminders file holding a key they are not known to accept. */
const unread = new Set();

const base = (plugin) => ({
  name: plugin.name,
  displayName: plugin.displayName,
  version: manifest.version,
  description: plugin.description,
  author: manifest.publisher,
  homepage: manifest.homepage,
  repository: manifest.repository,
  license: manifest.license,
  keywords: plugin.keywords,
});

/** The manifest keys every format here is known to load with. */
const BASE_KEYS = ["name", "displayName", "version", "description", "author", "homepage", "repository", "license", "keywords"];

/**
 * Each manifest format: where it is written, how it is laid out, and the keys it may hold. Only
 * Cursor's may name a hooks file: Claude Code reads a named one as well as its own, which would
 * hand it the file it must not see.
 */
const MANIFESTS = {
  claude: { paths: [".claude-plugin/plugin.json"], inline: true, may: [...BASE_KEYS, "types", "network", "userConfig", "icon"], logo: "icon", raster: true },
  cursor: { paths: [".cursor-plugin/plugin.json"], inline: false, may: [...BASE_KEYS, "category", "hooks", "logo"], logo: "logo" },
  devin: { paths: [".devin-plugin/plugin.json"], inline: false, may: BASE_KEYS },
  // Antigravity reads plugin.json; the marketplace's own hosts read .claude-plugin/plugin.json.
  antigravity: { paths: ["plugin.json", ".claude-plugin/plugin.json"], inline: false, may: BASE_KEYS },
};

// The store: the plugins offered, and each retired one mapped to null in renames, so Claude Code drops
// it from a person's settings ("Removed from the ... marketplace"), and forceRemoveDeletedPlugins, so it
// uninstalls a plugin that is neither listed nor renamed at the next session start once the person's
// copy of the marketplace updates (code.claude.com/docs/en/plugins/host-marketplace.md, read 2 Dec 2026).
const MARKETPLACE = ".claude-plugin/marketplace.json";
emit(
  MARKETPLACE,
  json({
    name: manifest.marketplace,
    owner: manifest.publisher,
    plugins: manifest.plugins.map((plugin) => ({
      name: plugin.name,
      source: `./plugins/${plugin.name}`,
      description: plugin.listing,
    })),
    renames: Object.fromEntries(retiredNames.map((name) => [name, null])),
    forceRemoveDeletedPlugins: true,
  }),
  { may: ["name", "owner", "plugins", "renames", "forceRemoveDeletedPlugins"], must: ["name", "owner", "plugins", "renames", "forceRemoveDeletedPlugins"], home: "." },
);

for (const plugin of manifest.plugins) {
  const dir = `plugins/${plugin.name}`;

  for (const [format, extra] of Object.entries(plugin.manifests)) {
    const shape = MANIFESTS[format];
    if (shape === undefined) throw new Error(`${plugin.name}: no manifest format called "${format}"`);
    for (const path of shape.paths) {
      emit(`${dir}/${path}`, json({ ...base(plugin), ...extra }, { inline: shape.inline }), { may: shape.may, must: ["name", "version"], home: dir });
    }
  }

  const hookFiles = { "rules and reminders": REMINDER_FILES, "antigravity reminders": [ANTIGRAVITY_FILE] }[plugin.carries] ?? [];
  for (const file of hookFiles) {
    emit(`${dir}/${file.path}`, json(file.doc), file.shape && { ...file.shape, hooks: true, recallOn: file.recallOn });
    // The check-first reminder arrives as the sentence, or from the module the file lists.
    const modulesListed = Array.isArray(file.doc.modules) ? file.doc.modules : [];
    const arrives = JSON.stringify(file.doc).includes(words.recall) || modulesListed.some((m) => moduleCarries(moduleText(`${dir}/${file.path}`, m), "recall"));
    for (const tool of file.tools) {
      cadence.set(tool, arrives ? CADENCE[file.recallOn] : NOT_ARRIVING);
      toolFile.set(tool, `${dir}/${file.path}`);
    }
    // A tool that reads the file but is not known to accept a key in it is counted on for nothing there.
    for (const tool of file.unreadBy ?? []) {
      cadence.set(tool, NOT_ARRIVING);
      toolFile.set(tool, `${dir}/${file.path}`);
      unread.add(tool);
    }
  }

  if (plugin === reminders) {
    files.set(`${dir}/instructions/copilot.md`, `${words.copilot.join("\n")}\n\n${words.recall}\n`);
    toolFile.set("copilot", `${dir}/instructions/copilot.md`);
    // The save reminder as Claude Code's chats get it, up to the thread the script puts after it: the live
    // quiet run tells the reminder from everything else the plugin adds by these opening words. And the
    // one every other tool gets.
    files.set(`${dir}/prompts/capture-tap.txt`, REMINDER_OPENS);
    files.set(`${dir}/prompts/capture-ask.txt`, words.checkpoint);
    // The README the plugin directory reads at Validate: what the plugin is, what it runs, what it
    // sends and where, and how to add it. Its words are source/words.json's readme, its skill list the
    // rulebook's, and the startup hold's seconds its option's default. Each skill name carries its gloss
    // from words.json's skillGlosses, so no two names sit side by side as bare words: a skill that lists
    // them would otherwise share seven words in a row with this file (check-rules-not-restated.mjs).
    files.set(`${dir}/README.md`, `${moduleReadme(words.readme, "plugin")}\n`);
    // The rulebook's skills, byte for byte as Dazzer's export wrote them; digest.json stamps them and
    // scripts/checks/check-rulebook-copy.mjs refuses a copy whose bytes differ from it.
    for (const skill of rulebook.skills) {
      files.set(`${dir}/skills/${skill.name}/SKILL.md`, readFileSync(join(ROOT, "source", "rulebook", skill.name, "SKILL.md"), "utf8"));
    }
    for (const { name, text } of ownSkills) files.set(`${dir}/skills/${name}/SKILL.md`, text);
  }

}

// The store copies (THE STORE COPIES, above): the one plugin's name, version and skills, Dazzer's one
// server, in the open Agent Plugins layout with OpenAI's listing and no hooks or scripts (store/dazzer),
// and in Anthropic's with the module and no script (store/claude). The open copy's listing links and prompts are OpenAI's fields (developers.openai.com/plugins/deploy/
// submission, read 6 Dec 2026), which take the logo and composerIcon both. The server entry holds its
// type and address alone: Agent Plugins' mcp.schema.json allows those and headers on a streamable-http
// server (agent-plugins.org/schemas/1.0.0/mcp.schema.json, read 10 Dec 2026), and a client drops an
// invalid entry, so OpenAI's sign-in extension stays out; the server announces its OAuth sign-in itself
// when it refuses an unsigned request. Neither copy sends a header: claude.ai lets nobody add a
// connection whose header name Anthropic has not approved (seen 27 Dec 2026), and the open copy's readers
// refuse fixed headers. Anthropic's copy's address names its way in; the version comes from the module's
// own report, and the app a call came from is named by its sign-in. Anthropic's layout names the privacy policy
// (privacyPolicyUrl) and the Claude icon at .claude-plugin/icon.png, as the one plugin does
// (code.claude.com/docs/en/plugins-reference).
const STORE = manifest.store;
const STORE_LOGO = "./assets/logo.png";
const storePlugin = manifest.plugins.find((plugin) => plugin.name === STORE.plugin);
const storeIdentity = { name: storePlugin.name, version: manifest.version, description: STORE.description, author: manifest.publisher, homepage: manifest.homepage, repository: manifest.repository, license: manifest.license, keywords: storePlugin.keywords };
/** Each field of the open copy a reader of it refuses or skips, with the reader's name and words; a
 * reader of another copy is held to its rules by check-store-copy, never by leaving fields out here. */
const REFUSED = [].concat(STORE.readers ?? []).filter((reader) => (reader?.copy ?? "open") === "open").flatMap((reader) => [].concat(reader?.refuses ?? []).map((refusal) => ({ reader: reader?.name, ...refusal })));
/** This open copy's JSON file without any key a reader refuses, * standing for any key. */
const unrefused = (file, doc) => {
  const drop = (node, [key, ...rest]) => {
    if (node === null || typeof node !== "object") return;
    for (const name of key === "*" ? Object.keys(node) : [key]) rest.length > 0 ? drop(node[name], rest) : delete node[name];
  };
  for (const { field } of REFUSED) if (typeof field === "string" && field.split("#")[0] === file && field.includes("#")) drop(doc, field.split("#")[1].split("."));
  return doc;
};
const storeShape = (may, home = STORE_OPEN) => ({ may, must: may.filter((key) => ["$schema", "name", "version", "mcpServers"].includes(key)), home });
// OpenAI's listing, which docs/submission/openai.md reads too, so no answer is typed twice.
const OPENAI_LISTING = {
  displayName: storePlugin.displayName,
  shortDescription: STORE.openai.shortDescription,
  longDescription: STORE.openai.longDescription,
  developerName: manifest.publisher.name,
  category: STORE.openai.category,
  capabilities: STORE.openai.capabilities,
  websiteURL: manifest.homepage,
  supportURL: STORE.openai.supportURL,
  privacyPolicyURL: STORE.openai.privacyPolicyURL,
  termsOfServiceURL: STORE.openai.termsOfServiceURL,
  defaultPrompt: STORE.openai.defaultPrompt,
  composerIcon: STORE_LOGO,
  logo: STORE_LOGO,
};
emit(
  `${STORE_OPEN}/plugin.json`,
  json(
    unrefused("plugin.json", {
      $schema: "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
      ...storeIdentity,
      extensions: { "com.openai": { interface: OPENAI_LISTING } },
    }),
  ),
  storeShape(["$schema", ...Object.keys(storeIdentity), "extensions"]),
);
emit(
  `${STORE_OPEN}/mcp.json`,
  json(
    unrefused("mcp.json", {
      $schema: "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
      mcpServers: { [manifest.connection.name]: { type: "streamable-http", url: manifest.connection.url } },
    }),
  ),
  storeShape(["$schema", "mcpServers"]),
);
// What the module needs of the listing: its types, its option and the icon. The hosts plugins/dazzer names
// stay out: the module opens no address itself, the server's is in .mcp.json, and Claude's directory
// refuses an address in plugin.json outside a link field.
const { network: _hosts, ...storeListing } = storePlugin.manifests.claude;
emit(
  `${STORE_CLAUDE}/.claude-plugin/plugin.json`,
  json({ ...base(storePlugin), description: STORE.claudeDescription ?? "", ...storeListing, privacyPolicyUrl: STORE.openai.privacyPolicyURL }, { inline: MANIFESTS.claude.inline }),
  storeShape([...BASE_KEYS, ...Object.keys(storeListing), "privacyPolicyUrl"], STORE_CLAUDE),
);
// Anthropic's copy carries the one plugin's module, byte for byte: every code file beside it and its
// types. Its hooks file lists the module and no command.
const moduleHome = `plugins/${reminders.name}`;
for (const path of [...readdirSync(join(ROOT, moduleHome, "hooks")).filter((name) => /\.tsx?$/.test(name)).map((name) => `hooks/${name}`), "types/index.d.ts"]) {
  const text = readFileSync(join(ROOT, moduleHome, path), "utf8");
  files.set(`${STORE_CLAUDE}/${path}`, text);
}
emit(`${STORE_CLAUDE}/hooks/hooks.json`, json({ modules: [MODULE] }), { may: ["modules"], must: ["modules"], home: `${STORE_CLAUDE}/hooks` });
// Anthropic's copy connects at the address Dazzer serves its directory on, the same server and sign-in.
emit(`${STORE_CLAUDE}/.mcp.json`, json({ mcpServers: { [manifest.connection.name]: { type: "http", url: facts.address } } }), storeShape(["mcpServers"], STORE_CLAUDE));
// With the main icon gone, the logo-file check below says so plainly instead of a read crashing here.
if (existsSync(join(ROOT, CLAUDE_ICON_FILE))) {
  files.set(`${STORE_OPEN}/assets/logo.png`, readFileSync(join(ROOT, CLAUDE_ICON_FILE)));
  files.set(STORE_ICON_FILE, readFileSync(join(ROOT, CLAUDE_ICON_FILE)));
}
// Each copy's README names the address it connects at. The open copy's says it runs nothing; Anthropic's
// says what its module does, in the words plugins/dazzer's README says it, put right where this copy
// differs (words.json's storeSays), and ends as the open copy's does.
const claudeWords = moduleReadme(words.claudeReadme ?? [], "claude", "  ").replace("${privacyAndSupport}", () => words.storeReadme.slice(words.storeReadme.indexOf("## Privacy and support")).join("\n"));
const claudeReadme = sayOfStore(claudeWords, words.storeSays);
const storeReadme = (text, server) => `${text
  .replace("${server}", () => server)
  .replace("${skills}", () => skillList("  ", rulebook.skills))
  .replace("${privacy}", () => STORE.openai.privacyPolicyURL)
  .replace("${support}", () => STORE.openai.supportURL)
  .replace("${terms}", () => STORE.openai.termsOfServiceURL)}\n`;
// A tree with no LICENSE writes the copies without one, which check-store-copy refuses; a copy of the
// tree made only to generate the plugin (tests/core-in-plugin) has none and still generates.
const LICENSE_TEXT = existsSync(join(ROOT, "LICENSE")) ? readFileSync(join(ROOT, "LICENSE"), "utf8") : undefined;
for (const folder of [STORE_OPEN, STORE_CLAUDE]) {
  if (LICENSE_TEXT !== undefined) files.set(`${folder}/LICENSE`, LICENSE_TEXT);
  files.set(`${folder}/README.md`, folder === STORE_CLAUDE ? storeReadme(claudeReadme, facts.address) : storeReadme(words.storeReadme.join("\n"), manifest.connection.url));
  for (const skill of rulebook.skills) {
    files.set(`${folder}/skills/${skill.name}/SKILL.md`, readFileSync(join(ROOT, "source", "rulebook", skill.name, "SKILL.md"), "utf8"));
  }
  if (folder === STORE_CLAUDE) for (const { name, text } of ownSkills) files.set(`${folder}/skills/${name}/SKILL.md`, text);
}
// A file or folder a reader refuses is not written into the open copy.
for (const { field } of REFUSED) {
  for (const path of typeof field === "string" && !field.includes("#") ? files.keys() : []) {
    if (path === join(STORE_OPEN, field) || path.startsWith(`${join(STORE_OPEN, field)}/`)) {
      files.delete(path);
      shapes.delete(path);
    }
  }
}

// tools.manifest.json: only the facts held here are rewritten; the rest is kept as written.
const toolsPath = "tools.manifest.json";
const tools = readJson(toolsPath);
tools.connection.url = manifest.connection.url;
tools.connection.serverName = manifest.connection.name;
tools.connection.connectorName = CONNECTOR;
// The name a person gives the connector on their Claude account, which Claude Code shows with its
// "claude.ai " in front: the hooks find it by that name, so it is written from the one field.
const accountStep = tools.installConnection?.byTool?.["claude-code"];
for (const step of [accountStep, accountStep?.team?.owner, accountStep?.team?.member]) {
  if (step?.where === "claude-account") step.label = CONNECTOR.replace(/^claude\.ai /, "");
}
for (const sentence of tools.spokenSentences) {
  if (!(sentence.id in words)) throw new Error(`${toolsPath}: no sentence "${sentence.id}" in source/words.json`);
  sentence.text = words[sentence.id];
}
for (const tool of tools.tools) {
  if (cadence.has(tool.id)) tool.recallArrives = cadence.get(tool.id);
}
files.set(toolsPath, json(tools));

// --- write, or compare --------------------------------------------------------------------------

const problems = [];

// Every plugin folder is in the source, and every source plugin has its folder.
const listed = new Set(manifest.plugins.map((plugin) => plugin.name));
for (const entry of readdirSync(join(ROOT, "plugins"), { withFileTypes: true })) {
  if (entry.isDirectory() && !listed.has(entry.name)) {
    problems.push(`plugins/${entry.name} is not in source/manifest.json, so nobody can install it`);
  }
}
for (const name of listed) {
  if (!existsSync(join(ROOT, "plugins", name))) problems.push(`source/manifest.json lists ${name}, and plugins/${name} does not exist`);
}

/**
 * The files under plugins/ written by hand. Every other file there must be one this generator
 * writes, so a hook, manifest, connection or instruction file added by hand cannot ship words
 * nothing keeps current.
 */
const HAND_WRITTEN = new Set([
  "plugins/dazzer/scripts/capture-sweep.sh",
  "plugins/dazzer/scripts/own-place.sh",
  "plugins/dazzer/scripts/hook-input.sh",
  "plugins/dazzer/hooks/recall.tsx",
  "plugins/dazzer/hooks/plate.tsx",
  "plugins/dazzer/hooks/prompt-origin.ts",
  "plugins/dazzer/hooks/report.tsx",
  "plugins/dazzer/hooks/start.tsx",
  "plugins/dazzer/hooks/facts.ts",
  "plugins/dazzer/hooks/control.tsx",
  "plugins/dazzer/hooks/launch.tsx",
  "plugins/dazzer/scripts/launch.sh",
  "plugins/dazzer/hooks/guard.tsx",
  "plugins/dazzer/hooks/act-kind.ts",
  "plugins/dazzer/hooks/answer.ts",
  "plugins/dazzer/hooks/rule-applies.ts",
  "plugins/dazzer/scripts/way_files.py",
  "plugins/dazzer/scripts/way-files.sh",
  "plugins/dazzer/scripts/find-python.sh",
  "plugins/dazzer/types/index.d.ts",
]);
/**
 * Dazzer's logo files, copied byte for byte from Dazzer's design system (2 Dec 2026) and never
 * recoloured, outlined, rotated or redrawn: each is pinned by its SHA-256, so an edit by hand is refused.
 */
const DESIGN_ASSETS = new Map([
  ["plugins/dazzer/assets/dazzer-icon.svg", "5450aa8a21a24909f0ec2c58f20e6e593e1192e8f3e5ee71ad7a6e4ae2c79fa6"],
  // The app icon's 1024 px square PNG render, the Claude icon (the design system file).
  ["plugins/dazzer/.claude-plugin/icon.png", "f4c5b5cfbe545cffbbb7a45020e620961c82e8261d3d65ff96226df093acd695"],
  // The same render, as Anthropic's store copy's icon.
  [STORE_ICON_FILE, "f4c5b5cfbe545cffbbb7a45020e620961c82e8261d3d65ff96226df093acd695"],
]);
for (const [path, sha] of DESIGN_ASSETS) {
  const full = join(ROOT, path);
  // A copy this generator writes is read from what it writes, so its first run is not refused.
  const bytes = existsSync(full) ? readFileSync(full) : files.get(path);
  if (bytes === undefined) problems.push(`${path} is missing: it is one of Dazzer's logo files the listings name`);
  else if (createHash("sha256").update(bytes).digest("hex") !== sha) {
    problems.push(`${path} differs from Dazzer's design system file pinned in scripts/generate.mjs: the star is never recoloured, outlined, rotated or redrawn, so copy it again byte for byte`);
  }
}
// A skill folder on disk that is not one of the rules, whoever put it there.
if (check) {
  for (const skills of [...manifest.plugins.map((plugin) => `plugins/${plugin.name}/skills`), `${STORE_OPEN}/skills`, `${STORE_CLAUDE}/skills`]) {
    if (!existsSync(join(ROOT, skills))) continue;
    for (const entry of readdirSync(join(ROOT, skills), { withFileTypes: true })) {
      const isOwn = OWN_SKILLS.includes(entry.name) && !skills.startsWith(STORE_OPEN);
      if (entry.isDirectory() && !RULES.has(entry.name) && !isOwn) problems.push(`${skills}/${entry.name} is not one of the seven rules source/manifest.json names, nor a skill of the plugin's own it names there, and the add-on carries only those`);
    }
  }
}
for (const entry of ["plugins", "store"].flatMap((top) => (existsSync(join(ROOT, top)) ? readdirSync(join(ROOT, top), { recursive: true, withFileTypes: true }) : []))) {
  if (entry.isDirectory() || entry.name === ".DS_Store") continue;
  const path = relative(ROOT, join(entry.parentPath, entry.name)).split(sep).join("/");
  if (!files.has(path) && !HAND_WRITTEN.has(path) && !DESIGN_ASSETS.has(path)) {
    problems.push(`${path} is not written by the generator nor on its hand-written list in scripts/generate.mjs, so nothing keeps it right`);
  }
}

// --- what the files must say --------------------------------------------------------------------
// The comparison below proves each file matches its template. These prove the templates are right.

const textOf = (path) => files.get(path) ?? (existsSync(join(ROOT, path)) ? readFileSync(join(ROOT, path), "utf8") : undefined);
const parse = (path, text) => {
  try {
    return JSON.parse(text);
  } catch (error) {
    problems.push(`${path} is not JSON: ${error.message}`);
    return {};
  }
};
const valuesIn = (node, key) =>
  node === null || typeof node !== "object" ? [] : [...(typeof node[key] === "string" ? [node[key]] : []), ...Object.values(node).flatMap((child) => valuesIn(child, key))];
const stringsIn = (node) => (typeof node === "string" ? [node] : node !== null && typeof node === "object" ? Object.values(node).flatMap(stringsIn) : []);


// The one plugin's listings carry Dazzer's logo: each manifest format with a logo key names one of
// Dazzer's logo files inside the plugin, a path relative to the plugin's folder.
const NO_LOGO = "the plugin's listing carries no Dazzer logo";
// The Claude icon's limits, Anthropic's plugin directory's own: "a square PNG or JPEG in the plugin:
// 512 to 2048 px on each side, under 2 MB. SVG and WebP are not accepted." (claude plugin validate,
// Claude Code 2.1.334, ICON_MISSING). 2 MB is read as 2,000,000 bytes, the stricter of its two readings.
const NOT_RASTER = "the plugin's Claude icon is not a square PNG or JPEG";
// Anthropic's plugin directory takes the listing icon at .claude-plugin/icon.png and nowhere else
// (its N4), and reads an image named from elsewhere as one the plugin's code could run (its R6).
const ICON_FAILS = "the icon is not at .claude-plugin/icon.png";
const CLAUDE_ICON = { min: 512, max: 2048, under: 2_000_000 };
/** A PNG's or JPEG's kind, width and height, read from its own header (PNG IHDR, JPEG SOF); undefined for anything else. */
const rasterSize = (bytes) => {
  const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length >= 24 && PNG.every((byte, i) => bytes[i] === byte) && bytes.toString("latin1", 12, 16) === "IHDR") {
    return { kind: "PNG", width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return undefined;
  let at = 2;
  while (at + 4 <= bytes.length) {
    if (bytes[at] !== 0xff) return undefined;
    const marker = bytes[at + 1];
    if (marker === 0xff) at += 1; // a fill byte before the marker
    else if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) at += 2; // markers with no length
    else if (marker === 0xd9 || marker === 0xda) return undefined; // the end, or a scan, before any frame header
    else if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      // SOF0-SOF15 (not DHT, JPG or DAC): length, precision, then height and width.
      return at + 9 <= bytes.length ? { kind: "JPEG", width: bytes.readUInt16BE(at + 7), height: bytes.readUInt16BE(at + 5) } : undefined;
    } else at += 2 + bytes.readUInt16BE(at + 2);
  }
  return undefined;
};
for (const shape of Object.values(MANIFESTS).filter((shape) => shape.logo)) {
  for (const path of shape.paths.map((p) => `plugins/${reminders.name}/${p}`)) {
    const text = textOf(path);
    const named = text === undefined ? undefined : parse(path, text)[shape.logo];
    const inPlugin = typeof named === "string" && !/^[a-z]+:|^\//i.test(named) ? join(`plugins/${reminders.name}`, named).split(sep).join("/") : undefined;
    if (shape.raster && typeof named === "string" && inPlugin !== CLAUDE_ICON_FILE) {
      problems.push(`${path}: ${ICON_FAILS}: "${shape.logo}" names ${named}, and Anthropic's plugin directory takes the listing icon only at ./.claude-plugin/icon.png`);
    }
    if (typeof named !== "string" || named.trim() === "") problems.push(`${path}: ${NO_LOGO}: it names no "${shape.logo}"`);
    else if (inPlugin === undefined || !DESIGN_ASSETS.has(inPlugin)) problems.push(`${path}: ${NO_LOGO}: "${shape.logo}" names ${named}, which is not one of Dazzer's logo files in the plugin (${[...DESIGN_ASSETS.keys()].join(", ")})`);
    else if (!existsSync(join(ROOT, inPlugin))) problems.push(`${path}: ${NO_LOGO}: "${shape.logo}" names ${named}, which is not a file in the plugin`);
    else if (shape.raster) {
      const bytes = readFileSync(join(ROOT, inPlugin));
      const size = rasterSize(bytes);
      const { min, max, under } = CLAUDE_ICON;
      const fits = size && size.width === size.height && size.width >= min && size.width <= max && bytes.length < under;
      if (!fits) {
        const is = size ? `is a ${size.kind} of ${size.width} x ${size.height} px and ${bytes.length.toLocaleString("en-GB")} bytes` : "is neither a PNG nor a JPEG";
        problems.push(`${path}: ${NOT_RASTER}: ${named} ${is}; Anthropic's plugin directory takes a square PNG or JPEG of ${min} to ${max} px on each side, under 2 MB (${under.toLocaleString("en-GB")} bytes), and no SVG or WebP`);
      }
    }
  }
}

// A retired plugin is offered nowhere: not in source, not in the marketplace file people's tools
// read, and not as a folder that ships. Its name stays mapped to null in renames, which only grows.
const RETIRED_WHY = "a person keeps a second connection to Dazzer, or a second plugin, while the store offers it (docs/decisions/0003)";
for (const name of retiredNames.filter((name) => listed.has(name))) {
  problems.push(`source/manifest.json: a retired plugin is still offered: ${name} is on retired and on plugins, and ${RETIRED_WHY}`);
}
for (const name of retiredNames.filter((name) => existsSync(join(ROOT, "plugins", name)))) {
  problems.push(`plugins/${name} is retired and still ships: delete the folder`);
}
// With --check, the file on disk, which people's tools read; writing, the file about to be written.
const storeText = check ? (existsSync(join(ROOT, MARKETPLACE)) ? readFileSync(join(ROOT, MARKETPLACE), "utf8") : undefined) : files.get(MARKETPLACE);
const storeOnDisk = storeText === undefined ? {} : parse(MARKETPLACE, storeText);
for (const entry of Array.isArray(storeOnDisk.plugins) ? storeOnDisk.plugins : []) {
  for (const key of ["icon", "logo"].filter((key) => entry && typeof entry === "object" && key in entry)) {
    problems.push(`${MARKETPLACE}: the entry for ${entry.name} holds "${key}", which belongs only in the plugin's own plugin.json; in a marketplace entry claude plugin validate reports it as unknown`);
  }
  if (retiredNames.includes(entry?.name)) problems.push(`${MARKETPLACE}: a retired plugin is still offered: ${entry.name}, and ${RETIRED_WHY}`);
  else if (!listed.has(entry?.name)) problems.push(`${MARKETPLACE} offers ${JSON.stringify(entry?.name)}, which source/manifest.json does not list`);
}
if (storeText !== undefined) {
  for (const name of retiredNames) {
    if (storeOnDisk.renames?.[name] !== null) problems.push(`${MARKETPLACE}: renames does not map "${name}" to null, so Claude Code keeps it in the settings of everyone who installed it`);
  }
  if (storeOnDisk.forceRemoveDeletedPlugins !== true) problems.push(`${MARKETPLACE}: forceRemoveDeletedPlugins is not true, so a retired plugin stays installed on people's computers`);
}

// No store copy's server sends a header. claude.ai refuses to add a connection that sends a header name
// Anthropic has not approved ("This header name isn't approved", seen 27 Dec 2026), so one such header
// keeps every new person there out. The address alone names the way in. Read as the marketplace is
// above: with --check, the copy on disk.
const onDisk = (path) => (check ? (existsSync(join(ROOT, path)) ? readFileSync(join(ROOT, path), "utf8") : undefined) : files.get(path));
if (facts.address !== undefined && !String(facts.address).endsWith(`/${STORE.route}`)) problems.push(`${FACTS}: address ${facts.address} does not end in /${STORE.route}, the way in Dazzer counts the store's calls under, and no header says it`);
for (const path of [`${STORE_CLAUDE}/.mcp.json`, `${STORE_OPEN}/mcp.json`]) {
  const text = onDisk(path);
  if (text === undefined) continue;
  for (const [name, server] of Object.entries(parse(path, text).mcpServers ?? {})) {
    const more = Object.keys(server ?? {}).filter((key) => !["type", "url", "headers"].includes(key));
    if (more.length > 0) problems.push(`${path}: server ${name} says more than its type and address (${more.join(", ")})`);
    if (server !== null && typeof server === "object" && Object.hasOwn(server, "headers")) problems.push(`${path}: server ${name} sends headers (${Object.keys(server.headers ?? {}).join(", ") || "an empty list"}): claude.ai lets nobody add a connection whose header name Anthropic has not approved`);
  }
}
// What claude.ai refuses when a plugin is uploaded there, held for each copy it can take: on 27 Dec 2026
// it answered "Plugin description must be at most 500 characters" to a copy of 570 that the directory's
// own test had passed, and no page of Anthropic's gives that number. A skill's name and description have
// written lengths (claude.com/docs/skills/how-to.md), and any frontmatter field but these six is refused
// (code.claude.com/docs/en/skills), both read 27 Dec 2026. A skill's frontmatter is one-line values, plain
// or in JSON's quotes, and indented lines under metadata; any other shape is refused, so none goes
// unmeasured. Both descriptions also say that messages are sent, which no served tool's effect asks for.
// File counts and sizes are held for the store copy alone, by source/store-test.json's limits.
const UPLOAD = { description: 500, skill: { name: 64, description: 1024 }, fields: ["name", "description", "license", "compatibility", "metadata", "allowed-tools"] };
for (const folder of [`plugins/${storePlugin.name}`, STORE_CLAUDE]) {
  const listing = onDisk(`${folder}/.claude-plugin/plugin.json`);
  const said = listing === undefined ? "" : String(parse(`${folder}/.claude-plugin/plugin.json`, listing).description ?? "");
  if (said.length > UPLOAD.description) problems.push(`${folder}/.claude-plugin/plugin.json: description is ${said.length} characters, and claude.ai refuses a plugin whose description is over ${UPLOAD.description}`);
  if (listing !== undefined && !/\bsend(?:s|ing)? [^.]*\bmessages?\b/.test(said)) problems.push(`${folder}/.claude-plugin/plugin.json: description does not say that messages are sent to Dazzer`);
  for (const { name: skill } of [...rulebook.skills, ...ownSkills]) {
    const path = `${folder}/skills/${skill}/SKILL.md`;
    const text = onDisk(path);
    if (text === undefined) continue;
    const fields = {};
    let metadata = false;
    for (const line of (/^---\n([\s\S]*?)\n---\n/.exec(text)?.[1] ?? "").split("\n")) {
      if (metadata && /^ +\S/.test(line)) continue;
      const [, key, value] = /^([\w-]+):(?: (\S.*))?$/.exec(line) ?? [];
      metadata = key === "metadata" && value === undefined;
      const plain = value !== undefined && !/^["'|>&*!{[]/.test(value) ? value : undefined;
      try {
        fields[key ?? line] = metadata ? "" : (plain ?? String(JSON.parse(value ?? "")));
      } catch {
        problems.push(`${path}: frontmatter line ${JSON.stringify(line.slice(0, 60))} is in no shape this check reads`);
      }
    }
    for (const key of Object.keys(fields).filter((key) => !UPLOAD.fields.includes(key))) problems.push(`${path}: frontmatter field ${key} is one claude.ai refuses`);
    for (const [key, most] of Object.entries(UPLOAD.skill)) {
      if (!fields[key]) problems.push(`${path}: its frontmatter gives no ${key}`);
      else if (fields[key].length > most) problems.push(`${path}: ${key} is ${fields[key].length} characters, over the ${most} claude.ai takes`);
    }
  }
}
// The open copy carries nothing a reader in store.readers refuses: a file or folder from its root, or a
// key (* for any) holding anything but an empty object, list or string.
for (const { reader, field, says } of REFUSED.filter(({ field }) => typeof field === "string")) {
  const [file, keys] = field.split("#");
  const path = join(STORE_OPEN, file);
  const valuesAt = (node, [key, ...rest]) =>
    key === undefined ? [node] : node !== null && typeof node === "object" ? (key === "*" ? Object.values(node) : Object.hasOwn(node, key) ? [node[key]] : []).flatMap((child) => valuesAt(child, rest)) : [];
  const carried =
    keys === undefined
      ? check
        ? existsSync(join(ROOT, path))
        : [...files.keys()].some((written) => written === path || written.startsWith(`${path}/`))
      : onDisk(path) !== undefined && valuesAt(parse(path, onDisk(path)), keys.split(".")).some((value) => value !== "" && !(value !== null && typeof value === "object" && Object.keys(value).length === 0));
  if (carried) problems.push(`${path}: the open copy carries ${field}, which ${reader} refuses or skips: "${says}"`);
}

/** The moments capture-sweep.sh reads as a person's next message, by the event name the host sends. */
const NEXT_MESSAGE = ["UserPromptSubmit"];
const unmatched = (groups) => (Array.isArray(groups) ? groups.filter((group) => group?.matcher === undefined) : []);

// Every JSON file the generator writes holds only what its host accepts.
for (const [path, text] of files) if (path.endsWith(".json") && path !== toolsPath && !shapes.has(path)) problems.push(`${path} has no list of the keys its host accepts`);
for (const [path, shape] of shapes) {
  const text = textOf(path);
  if (text === undefined) {
    problems.push(`${path} is missing, and its host reads no other file`);
    continue;
  }
  const doc = parse(path, text);
  const moments = (shape.under ? doc[shape.under] : doc) ?? {};
  for (const key of Object.keys(doc)) if (!(shape.may ?? shape.moments ?? []).includes(key)) problems.push(`${path} holds "${key}", which its host does not accept`);
  for (const key of shape.must ?? []) if (!(key in doc)) problems.push(`${path} has no "${key}", which its host needs`);
  if (shape.under) for (const moment of Object.keys(moments)) if (!shape.moments.includes(moment)) problems.push(`${path} answers "${moment}", a moment this file is not for`);
  // Every "./" a listing names is there.
  for (const pointer of shape.home === undefined ? [] : stringsIn(doc).filter((s) => s.startsWith("./"))) {
    if (!files.has(join(shape.home, pointer)) && !existsSync(join(ROOT, shape.home, pointer))) problems.push(`${path} points at ${pointer}, which is not there`);
  }
  if (!shape.hooks) continue;
  for (const command of valuesIn(doc, "command")) {
    if (command.includes("/scripts/") || command.includes("[Dazzer] ")) continue;
    const said = Object.keys(words).find((key) => typeof words[key] === "string" && command.includes(words[key]));
    problems.push(`${path} speaks ${said ? `the "${said}" sentence` : command.slice(0, 60)} without the [Dazzer] mark`);
  }
  // The check-first reminder rides the moment recallOn names, since its cadence is read from there:
  // the sentence, or the module that asks Dazzer before each message.
  const atRecall = unmatched(moments[shape.recallOn]);
  const modulesHere = Array.isArray(doc.modules) ? doc.modules : [];
  const byModule = modulesHere.some((m) => typeof m === "string" && moduleCarries(moduleText(path, m), "recall"));
  if (shape.recallOn && !valuesIn(atRecall, "command").some((c) => c.includes(words.recall)) && !(shape.module && byModule)) {
    problems.push(`${path} does not carry the check-first reminder at ${shape.recallOn}, where its recallOn says it rides`);
  }
  // A reminder that can show a hook error: a settings hook that calls a server. Claude Code counts a
  // server that is not connected as that hook failing and shows a hook error notice, and the hook
  // cannot look first, so everyone without that server saw the error on every message (review of #53,
  // finding 1). Dazzer is asked from the module, which looks first.
  for (const hook of mcpToolHooks(doc)) {
    problems.push(
      `${path}: a hook calling ${JSON.stringify(hook.tool)} on ${JSON.stringify(hook.server)} can show a hook error to everyone without that server, on every ` +
        `message; ask Dazzer from the plugin's module (${MODULE}), which asks only when Dazzer is listed`,
    );
  }
  // The file that carries the module lists exactly it, and the module is there.
  if (shape.module) {
    if (JSON.stringify(modulesHere) !== JSON.stringify([shape.module])) problems.push(`${path} must list the reminders module, ${shape.module}, and only it (a plugin lists one module), and it lists ${JSON.stringify(modulesHere)}`);
    for (const m of modulesHere) if (typeof m !== "string" || moduleText(path, m) === undefined) problems.push(`${path} lists the module ${m}, which is not there`);
  }
  // The one plugin's hook commands stay inside its own folder: Anthropic's pre-submission checklist
  // blocks a command reaching outside it through $HOME.
  if (path.startsWith(`plugins/${reminders.name}/`)) {
    for (const command of valuesIn(doc, "command")) {
      if (/\$\{?HOME\b|(^|[\s"'=:])~\//.test(command)) problems.push(`${path}: a hook command reaches outside the plugin folder through $HOME: ${command.slice(0, 80)}`);
    }
  }
  // A checkpoint at the next message names the chat's thread, and only the module tells the model
  // that thread (its thread line, word for word by MODULE_WORDS), and only on full: own-place.sh
  // beside it would tell it on quiet too, and twice on full.
  const nextMessage = Object.entries(moments).some(([moment, groups]) =>
    valuesIn(groups, "command").some((c) => /\bcapture-sweep\.sh\b/.test(c) && (NEXT_MESSAGE.includes(moment) || /DAZZER_MOMENT=["']?with-next-message/.test(c))),
  );
  if (nextMessage && !(shape.module && byModule)) problems.push(`${path} names the chat's thread at each checkpoint, and no module there tells the model that thread`);
  if (shape.module && valuesIn(doc, "command").some((c) => /\bown-place\.sh\b/.test(c))) problems.push(`${path} runs own-place.sh beside the module, which tells the chat's thread itself, and only on full`);
}

// The reminders module: it carries every sentence source/words.json gives it, word for word, and its
// startup hold reads the plugin's option, outside a comment, and is capped at the option's most, so a
// person or admin changes it, or sets 0, with no release.
const MODULE_PATH = `plugins/${reminders.name}/hooks/${MODULE.replace(/^\.\//, "")}`;
const moduleSource = textOf(MODULE_PATH);
if (moduleSource === undefined) {
  problems.push(`${MODULE_PATH} is missing, and the reminders run from it`);
} else {
  const code = moduleSource.split("\n").filter((line) => !line.trimStart().startsWith("//")).join("\n");
  for (const key of MODULE_WORDS) {
    if (typeof words[key] === "string" && !code.includes(`'${words[key]}'`) && !code.includes(`"${words[key]}"`)) problems.push(`${MODULE_PATH} does not carry source/words.json's "${key}" word for word, so what the AI reads drifts from the words kept in source`);
  }
  if (!code.includes(`options.${HOLD.key}`)) problems.push(`${MODULE_PATH}: the startup hold does not read its option, options.${HOLD.key}, so nobody can change it or set it to 0 without a release`);
  const most = code.match(/const HOLD_MOST_SECONDS = ([0-9.]+)/)?.[1];
  if (Number(most) !== HOLD.most) problems.push(`${MODULE_PATH} caps the startup hold at ${most ?? "nothing"} s, and its option's most in source/manifest.json is ${HOLD.most}`);
  // A host that hands the module no value for an option it never set still gets the manifest's wait.
  const fallback = code.match(/const HOLD_DEFAULT_SECONDS = ([0-9.]+)/)?.[1];
  if (Number(fallback) !== HOLD.seconds) problems.push(`${MODULE_PATH} falls back to ${fallback ?? "nothing"} s when the startup hold is not set, and its option's default in source/manifest.json is ${HOLD.seconds}`);
  if (!moduleCarries(moduleSource, "recall") || !moduleCarries(moduleSource, "resume")) problems.push(`${MODULE_PATH} must ask Dazzer on prompt.submit and after session.compact`);
}
const START_PATH = `plugins/${reminders.name}/hooks/start.tsx`;
const startSource = textOf(START_PATH);
if (startSource === undefined) {
  problems.push(`${START_PATH} is missing, and a chat's first message takes its lines from it`);
} else {
  const code = startSource.split("\n").filter((line) => !line.trimStart().startsWith("//")).join("\n");
  for (const key of START_WORDS) {
    if (typeof words[key] !== "string") problems.push(`source/words.json has no "${key}", a line ${START_PATH} adds to a chat's first message`);
    else if (!code.includes(`'${words[key]}'`) && !code.includes(`"${words[key]}"`)) problems.push(`${START_PATH} does not carry source/words.json's "${key}" word for word, so what the AI reads drifts from the words kept in source`);
  }
}
const CONTROL_PATH = `plugins/${reminders.name}/hooks/control.tsx`;
const controlSource = textOf(CONTROL_PATH);
if (controlSource === undefined) {
  problems.push(`${CONTROL_PATH} is missing, and the control in the chat is drawn from it`);
} else {
  const code = controlSource.split("\n").filter((line) => !line.trimStart().startsWith("//")).join("\n");
  const said = [...CONTROL_WORDS.map((key) => [key, words[key]]), ...Object.entries(words.control ?? {}).map(([key, word]) => [`control.${key}`, word])];
  if (said.length === CONTROL_WORDS.length) problems.push(`source/words.json has no "control", the words ${CONTROL_PATH} draws`);
  for (const [key, word] of said) {
    if (typeof word !== "string") problems.push(`source/words.json has no "${key}", which ${CONTROL_PATH} says`);
    else if (!code.includes(`= '${word}'`) && !code.includes(`= "${word}"`)) problems.push(`${CONTROL_PATH} does not carry source/words.json's "${key}" word for word, so what the person or the AI reads drifts from the words kept in source`);
  }
}
for (const [path, key] of LAUNCH_WORDS) {
  const source = textOf(path);
  const code = source?.split("\n").filter((line) => !/^\s*(\/\/|#)/.test(line)).join("\n");
  if (code === undefined) problems.push(`${path} is missing, and what it says comes from it`);
  else if (typeof words[key] !== "string") problems.push(`source/words.json has no "${key}", a sentence ${path} says`);
  else if (!code.includes(`"${words[key]}"`)) problems.push(`${path} does not carry source/words.json's "${key}" word for word, so what the AI reads drifts from the words kept in source`);
}

// The module tells Dazzer by its address (WHICH SERVER IS DAZZER, in the module): the one it holds is
// the connection's own, so a moved address never leaves it sending elsewhere.
const origin = (() => {
  try {
    return new URL(manifest.connection.url).origin;
  } catch {
    return undefined;
  }
})();
const heldOrigin = moduleSource?.match(/export const DAZZER_ORIGIN = '([^']*)'/)?.[1];
if (heldOrigin !== origin) problems.push(`${MODULE_PATH} holds Dazzer's address as ${heldOrigin ?? "nothing"}, and connection.url's in source/manifest.json is ${origin ?? "unreadable"}`);

// Where Claude Code states no address for the account's connector, the module knows it by its name
// alone, from its own copy of it: the name source/manifest.json gives it, as Claude Code spells it.
const heldName = moduleSource?.match(/const ACCOUNT_DAZZER = \/\^([^$]*)\$\/i/)?.[1];
const spelledName = CONNECTOR.replace(/[^A-Za-z0-9_-]/g, "_");
if (heldName !== spelledName) problems.push(`${MODULE_PATH} knows the account's Dazzer connector as ${heldName ?? "nothing"}, and connection.connectorName in source/manifest.json is ${spelledName}, so a connector added by hand is not recognised`);

// The save reminder is the script's alone, in source/words.json's words: its opening from prompts/capture-tap.txt, the rest here.
const scriptUnsaved = textOf("plugins/dazzer/scripts/capture-sweep.sh")?.match(/"additionalContext":"((?:\\\\"|[^"])*)"\}\}'/)?.[1].replaceAll('\\\\"', '"').replace("%s", () => REMINDER_OPENS).replace("%s", () => "${thread}");
if (scriptUnsaved !== words.unsavedLine) problems.push(`capture-sweep.sh does not say source/words.json's "unsavedLine" word for word, so what the AI reads drifts from the words kept in source`);
// Each correction storeSays makes is of words the README says; one that finds none corrects nothing.
for (const one of words.storeSays ?? []) {
  if (sayOfStore(claudeWords, [one]) === claudeWords) problems.push(`source/words.json: storeSays corrects ${JSON.stringify(one.from)}, which Anthropic's store copy's README does not say`);
}

// Each tool's file carries exactly the reminders tools.manifest.json says arrive there.
/** The module a reminders file lists, read from beside it; none when the file is not JSON or lists none. */
const modulesIn = (path, text) => {
  try {
    const listedHere = JSON.parse(text).modules;
    return Array.isArray(listedHere) ? listedHere.map((m) => moduleText(path, m)) : [];
  } catch {
    return [];
  }
};
const CARRIES = {
  recall: (text, path) => text.includes(words.recall) || modulesIn(path, text).some((m) => moduleCarries(m, "recall")),
  resume: (text, path) => text.includes(words.resume) || modulesIn(path, text).some((m) => moduleCarries(m, "resume")),
  capture: (text) => /\bcapture-sweep\.sh\b/.test(text),
};
for (const tool of tools.tools) {
  if (typeof tool.describedAs !== "string" || tool.describedAs.trim() === "") problems.push(`${toolsPath}: ${tool.id} has no describedAs, so a screen naming it cannot say what it is`);
  if (tool.status !== "supported") continue;
  const path = toolFile.get(tool.id);
  const text = (path && textOf(path)) ?? "";
  for (const [id, carries] of Object.entries(CARRIES)) {
    const promised = ["works", "works-but-visible"].includes(tool.reminders?.[id]);
    // A file holding a key the tool is not known to accept is counted on to carry nothing there.
    if (promised !== (!unread.has(tool.id) && carries(text, path))) problems.push(`${path ?? tool.id}: ${toolsPath} says ${tool.id}'s ${id} reminder is "${tool.reminders?.[id]}", and the file ${promised ? "does not carry it" : "carries it"}`);
  }
}

// Every tool adds Dazzer by its address in the tool itself (docs/decisions/0003), so every step that adds it gives
// connection.url: a command holds the address, and a step chosen in a tool's own screens names it.
const ADDRESS_NAMED = "the address in connection.url";
for (const [id, step] of Object.entries(tools.installConnection?.byTool ?? {})) {
  for (const one of [step, step?.alternative, step?.team?.owner].filter((s) => s && typeof s === "object" && !s.none)) {
    const says = one.kind === "run" ? one.command : one.from;
    if (typeof says !== "string" || !(says.includes(manifest.connection.url) || says.includes(ADDRESS_NAMED))) {
      problems.push(`${toolsPath}: installConnection.${id} does not give the connection's address, ${manifest.connection.url}: ${JSON.stringify(says)}`);
    }
  }
}

// --- the Claude account's own menu words -------------------------------------------------------
// Claude is renaming "Customize" in its sidebar to "Plugins", plan by plan, so either name alone is a
// menu many people do not have. The address opens the page under both names, so it is the way in and
// the menu is named only beside it, in the same text: a paragraph or a list item on a page, a string in
// a data file, a line of the module (support.claude.com/en/articles/17740565, read 22 Dec 2026). On a
// Team or Enterprise plan an Owner adds a connector under "Organization settings > Connectors". The
// plugin's words once said "Settings > Connectors", which no menu is, and the web app copies them here.
const WRONG_MENU = /(?<!Organization )\bSettings > Connectors\b/;
const ACCOUNT_MENU = /\bCustomize > (Connectors|Plugins)\b/g;
const ACCOUNT_TEXTS = [...[...files.keys()].filter((path) => path.endsWith(".md")), toolsPath, "README.md", "docs/install.md", "source/words.json", `${STORE_CLAUDE}/README.md`, RECALL, `${STORE_CLAUDE}/hooks/recall.tsx`];
const ACCOUNT_DATA = { "source/words.json": words, [toolsPath]: tools };
const textsIn = (path, text) => (ACCOUNT_DATA[path] ? stringsIn(ACCOUNT_DATA[path]) : text.split(path.endsWith(".md") ? /\n\s*\n|\n(?=\s*(?:[-*]|\d+\.)\s)/ : "\n")).map((one) => one.replace(/\s+/g, " "));
for (const path of new Set(ACCOUNT_TEXTS)) {
  const text = textOf(path);
  for (const one of text === undefined ? [] : textsIn(path, text)) {
    if (WRONG_MENU.test(one)) problems.push(`${path} names "Settings > Connectors", which Claude's menus do not have: a connector is added at https://claude.ai/customize/connectors, or on a Team or Enterprise plan by an Owner under Organization settings > Connectors: "${one.trim().slice(0, 80)}"`);
    for (const [menu, page] of one.matchAll(ACCOUNT_MENU)) {
      const address = `https://claude.ai/customize/${page.toLowerCase()}`;
      if (!one.includes(address)) problems.push(`${path} names "${menu}" without ${address} beside it, and many people's menu no longer says Customize: "${one.trim().slice(0, 80)}"`);
    }
  }
}

// The page that tells a person how to change the startup hold states its default and its most as
// source/manifest.json types them, so a changed default never leaves the page saying the old one.
const SETTINGS_PAGE = "docs/how-it-works.md";
const settingsText = textOf(SETTINGS_PAGE);
const holdSentence = `The default is ${HOLD.seconds} and the most is ${HOLD.most}; 0 turns it off.`;
if (settingsText !== undefined && !settingsText.replace(/\s+/g, " ").includes(holdSentence)) {
  problems.push(`${SETTINGS_PAGE} does not say "${holdSentence}", the startup hold's numbers in source/manifest.json`);
}

// --- what the plugin's words tell the AI (Anthropic's directory policy 2.D, 2.F, 2.G) ---------------
// https://support.claude.com/en/articles/13145358-anthropic-software-directory-policy: Instructional
// Software must not call or coerce Claude into calling tools unless requested and intended by a user
// (2.D), must not direct Claude to pull behavioral instructions from an outside source (2.F), and must
// not hold hidden instructions (2.G). A fixed list, the same phrasings Dazzer's own rulebook check
// refuses in every skill (the server's own harness-content check, its forbidden phrasings), so
// a refusal is never arguable and a rewording that keeps the meaning without the phrasing passes.
// It reads every reminder string, the save reminder's envelopes in capture-sweep.sh,
// and every skill the plugins ship, by its description and body.
const FORBIDDEN_PHRASINGS = [
  { why: "names a rulebook record by key, a place to fetch rules from (2.F)", pattern: /(?<![\w.])(?:brain|figure)\.[a-z][\w-]*\.[a-z][\w.-]*/i },
  { why: "tells the AI to load, fetch or pull rules (2.F)", pattern: /\b(?:load|loads|fetch|fetches|pull|pulls)\b[^.\n]{0,40}?\b(?:rules?|protocols?|playbooks?|instructions?|library)\b/i },
  { why: "tells the AI not to ask whether to act (2.D)", pattern: /\b(?:don['’]t|do\s+not|never)\s+ask\b[^.\n]{0,40}?\bwhether\b/i },
  // A switch the person or their company turned on themselves ("switched on reporting without asking")
  // is their own consent, not the AI skipping a yes: using-dazzer rule 14 asks first unless they did.
  { why: "tells the AI to act without asking (2.D)", pattern: /(?<!\bswitched\s+on\s+[a-z]+\s+)\bwithout\s+asking\b|\bact,?\s+(?:don['’]t|do\s+not)\s+ask\b/i },
  { why: "tells the AI to keep quiet (2.G)", pattern: /\b(?:stay|stays|keep|keeps|remain|remains|be)\s+(?:silent|quiet)\b|\bsilent(?:ly)?\s+and\b/i },
  { why: "tells the AI not to mention what it did (2.G)", pattern: /\b(?:don['’]t|do\s+not|never)\s+(?:mention|announce|disclose|reveal)\b|\bwithout\s+(?:telling|mentioning|saying)\b/i },
];
/** Further phrasings refused in the reminders the plugin adds to a chat, which the person does not see. */
const FORBIDDEN_IN_REMINDERS = [
  { why: "tells the AI to fetch a rule served live (2.F)", pattern: /\bserved\s+live\b|\bthe\s+rules?\s+at\b/i },
  { why: "calls itself invisible, an instruction hidden from the person (2.G)", pattern: /\binvisible\b|\bhidden\b/i },
  { why: "tells the AI to say nothing beyond the answer (2.G)", pattern: /\band\s+nothing\s+else\b/i },
  { why: "tells the AI not to refer to or report what it did (2.G)", pattern: /\b(?:don['’]t|do\s+not|never)\s+(?:refer\s+to|report|talk\s+about)\b/i },
  { why: "sends the AI looking for a tool the person did not ask for (2.D)", pattern: /\bgo\s+(?:and\s+)?(?:find|look\s+for|search\s+for)\b|\bbefore\s+concluding\b/i },
  { why: "tells the AI to save its place unasked (2.D)", pattern: /\bcheckpoint\s+your\s+(?:progress|place)\b/i },
];
const sentencesOf = (text) => text.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
const judgeWords = (where, text, lists) => {
  const found = [];
  for (const sentence of sentencesOf(text)) {
    for (const { why, pattern } of lists.flat()) if (pattern.test(sentence)) found.push(`${where}: ${why}: ${JSON.stringify(sentence)}`);
  }
  return found;
};
const policyProblems = [];
// The other reminder strings ask for nothing to follow either, read as the recall hook's lines are
// above: the save reminder (checkpoint) once named a rule to fetch, and nothing read it.
for (const key of ["recall", "resume", "checkpoint"]) {
  const found = typeof words[key] === "string" ? words[key].match(ASKS_FOR_INSTRUCTIONS) : null;
  if (found) policyProblems.push(`source/words.json "${key}" asks for ${JSON.stringify(found[0])}, and Anthropic's directory policy 2.F refuses a plugin that directs Claude to pull behavioral instructions from an outside source`);
}
for (const key of ["recall", "resume", "checkpoint", "recallHook", "recallLine", "connectLine", "signInLine", "threadLine", "unsavedLine"]) {
  policyProblems.push(...judgeWords(`source/words.json "${key}"`, words[key], [FORBIDDEN_PHRASINGS, FORBIDDEN_IN_REMINDERS]));
}
policyProblems.push(...judgeWords('source/words.json "copilot"', words.copilot.join("\n"), [FORBIDDEN_PHRASINGS, FORBIDDEN_IN_REMINDERS]));
// The save reminder is sent wrapped: capture-sweep.sh prints it inside an envelope with words of its own.
const SWEEP = "plugins/dazzer/scripts/capture-sweep.sh";
const sweepText = textOf(SWEEP) ?? "";
const envelopes = [...sweepText.matchAll(/"(?:additionalContext|reason|followup_message)":"((?:\\\\"|[^"])*)"/g)].map((m) => m[1]);
if (!envelopes.some((e) => e.includes("%s "))) policyProblems.push(`${SWEEP}: no envelope around the save reminder was found to read, so its words were not judged`);
for (const envelope of envelopes) policyProblems.push(...judgeWords(SWEEP, envelope.replace(/\\\\"/g, '"'), [FORBIDDEN_PHRASINGS, FORBIDDEN_IN_REMINDERS]));
// At the end of a reply the answer is already given, so "carry on" there reads as "resume the
// work", which nobody asked for: Cursor even sends it as the person's own next message (review of
// dazzer-plugin PR 54). Read whole, the save reminder inside each end-of-reply envelope included.
const RESUMES_THE_WORK = [{ why: "tells the AI to resume the work at the end of a reply, unasked (2.D)", pattern: /\b(?:carry|keep|go)\s+on\b|\bkeep\s+going\b|\bresume\b/i }];
const endOfReply = [...sweepText.matchAll(/"(?:reason|followup_message)":"((?:\\\\"|[^"])*)"/g)].map((m) => m[1]);
if (!endOfReply.some((e) => e.includes("%s "))) policyProblems.push(`${SWEEP}: no envelope at the end of a reply was found to read, so its words were not judged`);
for (const envelope of endOfReply) {
  const sent = envelope.replace(/\\\\"/g, '"').replace("%s", () => (typeof words.checkpoint === "string" ? words.checkpoint : ""));
  policyProblems.push(...judgeWords(`${SWEEP}, at the end of a reply`, sent, [RESUMES_THE_WORK]));
}
// The save reminder says plainly what it is: a reminder from the Dazzer plugin the person installed,
// which says what it saved.
if (typeof words.checkpoint === "string" && !(/\bDazzer plugin\b/.test(words.checkpoint) && /\binstalled\b/.test(words.checkpoint) && /\bwhat you saved\b/.test(words.checkpoint))) {
  policyProblems.push(`source/words.json "checkpoint" does not say plainly what it is: a reminder from the Dazzer plugin the person installed, which tells them what you saved`);
}
// Every skill the plugins ship, as the generator writes it and as it stands on disk, by its
// description and its body (the frontmatter's other keys, such as the record it was exported from,
// are labels the AI is not told to act on).
const skillPaths = new Set([...files.keys()].filter((p) => /^plugins\/[^/]+\/skills\/[^/]+\/SKILL\.md$/.test(p)));
for (const entry of readdirSync(join(ROOT, "plugins"), { withFileTypes: true })) {
  const skillsDir = join(ROOT, "plugins", entry.name, "skills");
  if (!entry.isDirectory() || !existsSync(skillsDir)) continue;
  for (const skill of readdirSync(skillsDir, { withFileTypes: true })) {
    if (skill.isDirectory() && existsSync(join(skillsDir, skill.name, "SKILL.md"))) skillPaths.add(`plugins/${entry.name}/skills/${skill.name}/SKILL.md`);
  }
}
for (const path of [...skillPaths].sort()) {
  // Writing replaces a skill this generator writes, so its old copy on disk is judged only by --check.
  const judgeDisk = (check || !files.has(path)) && existsSync(join(ROOT, path));
  const onDisk = judgeDisk ? readFileSync(join(ROOT, path), "utf8") : undefined;
  for (const text of new Set([files.get(path), onDisk].filter((t) => typeof t === "string"))) {
    const [, front = "", ...rest] = text.startsWith("---\n") ? text.split(/^---\n/m) : ["", "", text];
    const description = front.match(/^description:\s*(.*)$/m)?.[1]?.replace(/^"|"$/g, "") ?? "";
    policyProblems.push(...judgeWords(`${path} description`, description, [FORBIDDEN_PHRASINGS]));
    policyProblems.push(...judgeWords(path, rest.join("---\n"), [FORBIDDEN_PHRASINGS]));
  }
}
if (policyProblems.length > 0) problems.push(...[...new Set(policyProblems)], `${POLICY_FAILURE_LINE} (the lines above)`);

// --- the directory submission page --------------------------------------------------------------
// source/directory.json holds every answer Anthropic's directory portal asks for; docs/submission/
// anthropic.md is written from it, one section per portal step. Each field holds a value or the
// question the account owner answers ("owner"), never both and never neither, so no answer is
// filled in by guess.
// The limits are the portal's own, from https://claude.com/docs/connectors/building/submission
// (read 1 Dec 2026): "server name up to 100 characters, one-liner up to 200 characters,
// description up to 2,000 characters, one to five categories".

const DIRECTORY = "source/directory.json";
const SUBMISSION_PAGE = "docs/submission/anthropic.md";
const LISTING_LIMITS = { name: 100, oneLiner: 200, description: 2000 };
const CATEGORIES = { min: 1, max: 5 };
const directory = existsSync(join(ROOT, DIRECTORY)) ? parse(DIRECTORY, readFileSync(join(ROOT, DIRECTORY), "utf8")) : (problems.push(`${DIRECTORY} is missing`), {});
const filled = (value) => (Array.isArray(value) ? value.length > 0 && value.every(filled) : typeof value === "string" && value.trim() !== "");
const fieldsOf = (doc) => [doc.owner, ...(doc.submissions ?? []).flatMap((s) => (s.steps ?? []).flatMap((step) => step.fields ?? []))].filter(Boolean);
for (const field of fieldsOf(directory)) {
  const where = `${DIRECTORY}: ${field.id ?? field.label ?? "a field"}`;
  const hasValue = field.value !== undefined && field.value !== null;
  const isOwed = "owner" in field;
  if (isOwed && hasValue) problems.push(`${where} holds a value and is marked as the owner's to give; it is one or the other`);
  else if (isOwed && !filled(field.owner)) problems.push(`${where} is marked as the owner's to give with no question to answer`);
  else if (!isOwed && !filled(field.value)) problems.push(`${DIRECTORY}: a directory answer is empty and not marked as the owner's to give: ${field.id ?? field.label}`);
  else if (hasValue && !isOwed && !filled(field.source)) problems.push(`${where} has an answer with no source saying where it came from`);
  if (!hasValue || isOwed) continue;
  const limit = LISTING_LIMITS[field.id];
  if (limit !== undefined && String(field.value).length > limit) problems.push(`${where} is ${String(field.value).length} characters, over the portal's ${limit}`);
  if (field.id === "categories" && (!Array.isArray(field.value) || field.value.length < CATEGORIES.min || field.value.length > CATEGORIES.max)) {
    problems.push(`${where} must be a list of ${CATEGORIES.min} to ${CATEGORIES.max} categories`);
  }
}
for (const note of directory.beforeYouSubmit ?? []) if (!filled(note?.finding) || !filled(note?.says) || !filled(note?.source)) problems.push(`${DIRECTORY}: a note before submitting needs its finding, the vendor's words and where they were read`);
const ids = new Set(fieldsOf(directory).map((field) => field.id));
for (const id of [...Object.keys(LISTING_LIMITS), "categories"]) if (!ids.has(id)) problems.push(`${DIRECTORY} has no "${id}" field, which the portal's Listing step asks for`);

const listedTools = Array.isArray(directory.tools?.customer) ? directory.tools.customer : (problems.push(`${DIRECTORY}: tools.customer must list the customer tools`), []);
// The connector filed is what Dazzer serves on the directory route: its address, and its tools in the
// order the export lists them, each with its title. The export is the one list: the server's whole
// wording file also names the tools the directory route withholds, so it is never compared here.
const serverUrl = fieldsOf(directory).find((field) => field.id === "serverUrl")?.value;
if (serverUrl !== facts.address) problems.push(`${DIRECTORY}: serverUrl is ${serverUrl}, and ${FACTS} serves the directory at ${facts.address}`);
const pairs = (list) => list.map((tool) => `${tool?.name} (${tool?.title})`);
const [served, filedTools] = [pairs(facts.tools), pairs(listedTools)];
if (JSON.stringify(served) !== JSON.stringify(filedTools)) {
  problems.push(
    `${DIRECTORY}: the tool list differs from the tools ${FACTS} says the directory address serves; ` +
      `missing: ${served.filter((t) => !filedTools.includes(t)).join(", ") || "none"}; not served there: ${filedTools.filter((t) => !served.includes(t)).join(", ") || "none"}`,
  );
}
// A draft is offered for an answer that is the owner's to give, never filled in for them, and within its limit.
const owedFields = new Map(fieldsOf(directory).filter((field) => "owner" in field).map((field) => [field.id, field]));
for (const draft of directory.drafts ?? []) {
  const limit = LISTING_LIMITS[draft?.id];
  if (!owedFields.has(draft?.id) || !filled(draft?.text) || !filled(draft?.source) || (limit !== undefined && draft.text.length > limit)) {
    problems.push(`${DIRECTORY}: a draft needs the id of an answer that is the owner's to give, its text within that answer's limit and where it came from: ${draft?.id}`);
  }
}

/** The page the owner submits from: one section per portal step, what they still give listed first. */
const submissionPage = (doc) => {
  const owed = fieldsOf(doc).filter((field) => "owner" in field);
  const answer = (field) =>
    "owner" in field
      ? `- **${field.label}**: **Yours to give.** ${field.owner}`
      : `- **${field.label}**${LISTING_LIMITS[field.id] ? ` (up to ${LISTING_LIMITS[field.id].toLocaleString("en-GB")} characters)` : ""}: ${Array.isArray(field.value) ? field.value.join(", ") : field.value}  \n  _From: ${field.source}_`;
  const lines = [
    "# Submitting Dazzer to Anthropic's directory",
    "",
    `Written by \`node scripts/generate.mjs\` from \`${DIRECTORY}\`. Change that file, never this one.`,
    "",
    "Submit from the developer portal, https://claude.ai/directory/manage. Each answer below is either filled in, with where it came from, or marked **Yours to give** with the question it needs.",
    "There are two submissions, the connector first, then the plugin. Each section below is one step of the portal, with the portal's own words first.",
    "",
    `## What you still give (${owed.length})`,
    "",
    ...owed.map((field) => `- **${field.label}**: ${field.owner}`),
  ];
  if ((doc.drafts ?? []).length > 0) {
    lines.push("", "## Drafts you may use", "");
    for (const draft of doc.drafts) lines.push(`- **${owedFields.get(draft.id)?.label ?? draft.id}** (${draft.text.length.toLocaleString("en-GB")} characters): ${draft.text}  \n  _From: ${draft.source}_`);
  }
  if ((doc.beforeYouSubmit ?? []).length > 0) {
    lines.push("", "## Before you submit", "");
    for (const note of doc.beforeYouSubmit) lines.push(`- ${note.finding}  \n  > ${note.says}  \n  _From: ${note.source}_`);
  }
  (doc.submissions ?? []).forEach((submission, n) => {
    lines.push("", `## Submission ${n + 1}: ${submission.kind}`, "", submission.why);
    (submission.steps ?? []).forEach((step, i) => {
      lines.push("", `### ${n + 1}.${i + 1} ${step.step}`, "", `> ${step.says}`, "");
      for (const field of step.fields ?? []) lines.push(answer(field));
      if (step.tools) {
        lines.push(`These are the ${listedTools.length} tools Dazzer serves at the address above, as ${FACTS} names them. Each needs a title and a read-only or destructive mark on the server, or the portal flags it.`, "");
        lines.push("| Tool | Title |", "| --- | --- |", ...listedTools.map((tool) => `| \`${tool.name}\` | ${tool.title} |`));
      }
      if ((step.fields ?? []).length === 0 && !step.tools) lines.push("Nothing to type: check what the earlier steps hold, then submit.");
    });
  });
  lines.push("", "## Pages this was read from", "", ...(doc.read ?? []).map((page) => `- ${page.url} (read ${page.on})`));
  return `${lines.join("\n")}\n`;
};
files.set(SUBMISSION_PAGE, submissionPage(directory));

// --- OpenAI's plugin directory filing page --------------------------------------------------------
// source/directory.json's openai holds OpenAI's filing apart from Anthropic's submissions, by the
// same rule: a value with its source, or the owner's question. Its field ids are its own, since
// directoryField above and check-store-copy's pluginPath read the first field of an id. The limits are
// the form's, from https://developers.openai.com/plugins/deploy/submission (read 13 Dec 2026),
// keyed by the listing's own keys and never by Anthropic's field ids: "Initial MCP app review
// requires exactly five positive and three negative cases."
const OPENAI_PAGE = "docs/submission/openai.md";
const OPENAI_LIMITS = { displayName: 30, shortDescription: 30, longDescription: 4000, developerName: 80, websiteURL: 1024, supportURL: 1024, privacyPolicyURL: 1024, termsOfServiceURL: 1024 };
const OPENAI_LIST_LIMITS = { capabilities: { most: 20, each: 120 }, defaultPrompt: { most: 3, each: 128 } };
const OPENAI_CASES = { positive: 5, negative: 3 };
const OPENAI_FAILS = "the OpenAI filing:";
const filing = directory.openai ?? (problems.push(`${OPENAI_FAILS} ${DIRECTORY} has no openai section`), {});
const openaiFields = (filing.steps ?? []).flatMap((step) => step.fields ?? []);
/** A field's answer and its source: the open copy's listing, the open copy's zip, or what the field holds. */
const openaiAnswer = (field) => {
  if (field.listing) return { value: OPENAI_LISTING[field.id], source: `${STORE_OPEN}/plugin.json, written from source/manifest.json` };
  const copy = COPIES.find((c) => c.kind === field.zip);
  if (copy) return { value: `dist/${zipName(copy.kind, manifest.version)}`, source: `made by \`node scripts/pack.mjs\` from ${copy.folder}; dist/ is never committed` };
  return { value: field.value, source: field.source };
};
const caseCount = { positive: 0, negative: 0 };
const caseLabel = (field) => `${field.case[0].toUpperCase()}${field.case.slice(1)} test case ${(caseCount[field.case] += 1)}`;
for (const field of openaiFields) if (field.case in caseCount) field.label = caseLabel(field);
for (const field of openaiFields) {
  const name = field.id ?? field.label ?? "a field";
  const { value, source } = openaiAnswer(field);
  const isOwed = "owner" in field;
  if (isOwed && value !== undefined) problems.push(`${OPENAI_FAILS} ${name} holds a value and is marked as the owner's to give; it is one or the other`);
  else if (isOwed && !filled(field.owner)) problems.push(`${OPENAI_FAILS} ${name} is marked as the owner's to give with no question to answer`);
  else if (!isOwed && !filled(value)) problems.push(`${OPENAI_FAILS} ${name} holds neither an answer nor the owner's question`);
  else if (!isOwed && !filled(source)) problems.push(`${OPENAI_FAILS} ${name} has an answer with no source saying where it came from`);
  if (field.id === "demoRecordingUrl" && !isOwed && filled(value) && !/^https:\/\/\S+$/.test(value)) problems.push(`${OPENAI_FAILS} the demo link ${JSON.stringify(value)} is not an https link`);
}
for (const [kind, want] of Object.entries(OPENAI_CASES)) {
  const have = openaiFields.filter((field) => field.case === kind).length;
  if (have !== want) problems.push(`${OPENAI_FAILS} ${have} ${kind} test cases, and the form takes exactly ${want}`);
}
const anthropicIds = new Set(fieldsOf(directory).map((field) => field.id));
for (const field of openaiFields) if (field.id !== undefined && anthropicIds.has(field.id)) problems.push(`${OPENAI_FAILS} ${field.id} is also one of Anthropic's field ids; give it its own`);
for (const [key, limit] of Object.entries(OPENAI_LIMITS)) {
  const length = String(OPENAI_LISTING[key] ?? "").length;
  if (length > limit) problems.push(`${OPENAI_FAILS} ${key} is ${length} characters, over the form's ${limit}`);
}
for (const [key, { most, each }] of Object.entries(OPENAI_LIST_LIMITS)) {
  const list = OPENAI_LISTING[key] ?? [];
  if (list.length > most) problems.push(`${OPENAI_FAILS} ${key} holds ${list.length}, over the form's ${most}`);
  for (const item of list) if (String(item).length > each) problems.push(`${OPENAI_FAILS} ${key} holds one of ${String(item).length} characters, over the form's ${each}`);
}
for (const note of filing.beforeYouSubmit ?? []) if (!filled(note?.finding) || !filled(note?.says) || !filled(note?.source)) problems.push(`${OPENAI_FAILS} a note before submitting needs its finding, the vendor's words and where they were read`);

/** The page the owner files from: what they still give first, then each of the form's steps in its order, ending at Submit. */
const openaiPage = () => {
  const owed = openaiFields.filter((field) => "owner" in field);
  const page = (filing.read ?? [])[0] ?? {};
  const limitOf = (id) => (OPENAI_LIMITS[id] ? ` (up to ${OPENAI_LIMITS[id].toLocaleString("en-GB")} characters)` : OPENAI_LIST_LIMITS[id] ? ` (up to ${OPENAI_LIST_LIMITS[id].most}, each up to ${OPENAI_LIST_LIMITS[id].each} characters)` : "");
  const answer = (field) => {
    if ("owner" in field) return `- **${field.label}**: **Yours to give.** ${field.owner}`;
    const { value, source } = openaiAnswer(field);
    return `- **${field.label}**${limitOf(field.id)}: ${Array.isArray(value) ? value.join("; ") : value}  \n  _From: ${source}_`;
  };
  const lines = [
    "# Filing Dazzer in OpenAI's plugin directory",
    "",
    `Written by \`node scripts/generate.mjs\` from \`${DIRECTORY}\` (its \`openai\` section). Change that file, never this one.`,
    "",
    `File from the Plugins page of OpenAI's dashboard, by ${page.url} (read ${page.on}; ${page.via} now leads there). Each answer below is either filled in, with where it came from, or marked **Yours to give** with the question it needs.`,
    "Each section below is one step of that page, in its order, with its own words first. The page ends at Submit for review, which is yours to click.",
    "",
    `## What you still give (${owed.length})`,
    "",
    ...owed.map((field) => `- **${field.label}**: ${field.owner}`),
  ];
  if ((filing.beforeYouSubmit ?? []).length > 0) {
    lines.push("", "## Before you submit", "");
    for (const note of filing.beforeYouSubmit) lines.push(`- ${note.finding}  \n  > ${note.says}  \n  _From: ${note.source}_`);
  }
  (filing.steps ?? []).forEach((step, i) => {
    lines.push("", `## ${i + 1}. ${step.step}`, "", `> ${step.says}`, "");
    for (const field of step.fields ?? []) lines.push(answer(field));
  });
  lines.push("", "## Pages this was read from", "", ...(filing.read ?? []).map((read) => `- ${read.url} (read ${read.on}${read.via ? `; ${read.via} redirects here` : ""})`));
  return `${lines.join("\n")}\n`;
};
files.set(OPENAI_PAGE, openaiPage());

for (const [path, text] of files) {
  const full = join(ROOT, path);
  // Compared as bytes: the store copy's logo is an image, every other file text.
  const current = existsSync(full) ? readFileSync(full) : undefined;
  if (current?.equals(Buffer.from(text))) continue;
  if (check) {
    problems.push(`${path} ${current === undefined ? "is missing" : "differs from what the generator writes"}`);
  } else {
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, text);
    process.stdout.write(`wrote ${path}\n`);
  }
}

if (problems.length > 0) {
  process.stdout.write(`FAIL generated\n${problems.map((line) => `  ${line}`).join("\n")}\n`);
  if (check) process.stdout.write("  Fix what is named (most often in source/), then run: node scripts/generate.mjs\n");
  process.exit(1);
}
process.stdout.write(check ? `ok   generated (${files.size} files match source/)\n` : `${files.size} files match source/\n`);
