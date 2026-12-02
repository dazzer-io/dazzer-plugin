#!/usr/bin/env node
/**
 * Writes every per-tool file from three sources: source/manifest.json (the version, the plugins,
 * what each tool's manifest adds, and the name the account connector's server has), source/words.json
 * (every sentence the plugin says) and source/rulebook/ (Dazzer's rulebook as skills, written there by
 * Dazzer's own export with digest.json naming each file's SHA-256; copied byte for byte).
 *
 *   node scripts/generate.mjs           write every generated file
 *   node scripts/generate.mjs --check   write nothing; exit 1 naming each file that differs
 *   node scripts/generate.mjs --selftest  plant one fault per check in a copy; exit 1 unless each is refused
 *
 * It also writes docs/submission/anthropic.md, the page the directory submission is made from, from
 * source/directory.json, and refuses an answer there that is empty and not marked as the owner's to
 * give, one over the portal's length, or a tool list that differs from the server's own wording file
 * (found through DAZZER_TOOL_WORDING or a server checkout beside this repository; absent, the result
 * says the list was not compared).
 *
 * Either way it also fails on a file under plugins/ that nobody writes, and on generated files that
 * break what a host needs: the reminders tools.manifest.json promises each tool, the keys each host
 * accepts, the [Dazzer] mark, and the paths a listing names. And on a Claude account step, here or in
 * the pages a person reads, naming "Settings > Connectors", a menu Claude does not have.
 *
 * THE ONE PLUGIN CARRIES NO CONNECTION (docs/decisions/0002). In Claude Code a plugin's own server
 * outranks a claude.ai connector at the same address and keeps a sign-in of its own, so a plugin
 * carrying one asks a person to sign in a second time. The plugin called Dazzer therefore declares no
 * server, and each of its hooks that calls Dazzer names one server: the account connector's, which
 * Claude Code shows as connection.connectorName, the only name connection.hookServers may hold. A hook
 * on Dazzer Connect's server showed a hook error on every message for everyone without Dazzer Connect
 * (14 of 14 timing runs, 2 Dec 2026), so it is refused here.
 *
 * THE FIXED RECALL LINE. Claude Code fires the recall hook about 0.3 s after a chat starts and lists
 * the account connector only at 0.7 to 1.2 s, so on a chat's first message the hook is skipped with no
 * wait (it answered message one in 1 of 8 timing runs). So the same moment carries one fixed line,
 * source/words.json's recallLine, telling the AI to call Dazzer recall itself when no recall answer
 * for the message is already in front of it; that also covers a person on Dazzer Connect. A hook set
 * that asks Dazzer without the line is refused here. Anthropic's directory policy 2.F says
 * "Instructional Software must not direct Claude to dynamically pull behavioral instructions from
 * external sources for Claude to execute", so the recall hook's question and the line ask for what the
 * person and their team have recorded that applies to the message, and a word asking for rules or
 * instructions in either is refused. No hook command of the one plugin reaches outside its folder
 * through $HOME, which Anthropic's checklist blocks; Antigravity's own package keeps the path it needs.
 *
 * THE STARTUP HOLD. The fixed line alone did not get message one answered: sent at once, it was
 * answered in 0 of 8 timing runs, since the AI either skipped the line or had its own recall call
 * refused for want of permission. A message sent while start-of-chat hooks run waits for them, so a
 * command hook on SessionStart's "startup" that only waits (scripts/startup-hold.sh) holds it until
 * the connector is listed: with 1.5 s the recall hook answered message one in 6 of 6 runs. It stays a
 * race, since the list took 0.77 to 3.35 s. The seconds are the plugin's "Startup hold" option, which
 * a person sets in /config or an admin in managed settings, 0 for none; its default and most are
 * written once, in source/manifest.json's userConfig, with where they came from in startupHold.from.
 * A hook set that asks Dazzer with no startup hold, a hold that also runs after /clear or a compaction,
 * and a hold script that does not read the option are refused here.
 * scripts/checks/check-connection-isolation.mjs refuses a server under the plugin, a hook naming any
 * server but the account connector's, and any onFailure.
 *
 * Six tools read this repository, each in its own format:
 *
 *   Claude Code   .claude-plugin/marketplace.json, <plugin>/.claude-plugin/plugin.json, hooks/hooks.json,
 *                 and skills/<name>/SKILL.md (Claude chat and Cowork load the skills, and run no hooks)
 *   Codex         the same files as Claude Code; its hooks that call Dazzer reach nothing there, since
 *                 Codex has no Claude account's connector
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
 * sentences each reminder speaks and how often the check-first reminder arrives come from here;
 * everything else in it is written by hand.
 *
 * Every file keeps the layout it had when it was written by hand, so the first generation changed
 * no byte: the Claude manifests write short lists on one line, the other formats one item a line.
 */

import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(process.env.DAZZER_REPO_ROOT ?? join(dirname(fileURLToPath(import.meta.url)), ".."));
const readJson = (path) => JSON.parse(readFileSync(join(ROOT, path), "utf8"));

// --- --selftest: every check below can still fail -----------------------------------------------
// A check that passes by finding nothing can go blind and stay green. Each plant below breaks one
// check in a copy of this tree; the run fails unless each is refused with its own words and the
// untouched copy passes. A plant that no longer applies fails too, rather than proving nothing.

/** Replaces the one place `from` occurs; null when it occurs more often or not at all. */
const swap = (from, to) => (text) => (text?.split(from).length === 2 ? text.replace(from, () => to) : null);
const OWN_PLACE = '\n              { type: "command", command: script("own-place.sh") },';
const HOLD_GROUP = '\n          { matcher: "startup", hooks: [{ type: "command", command: `${script("startup-hold.sh")} ${HOLD.seconds} ${HOLD.most}` }] },';
const FIXED_LINE = '\n          { hooks: [{ type: "command", command: context("UserPromptSubmit", words.recallLine) }] },';
/** Replaces the first place `from` occurs; null when it does not occur. */
const first = (from, to) => (text) => (text?.includes(from) ? text.replace(from, () => to) : null);
/** The first line of the first rulebook skill's body that holds at least seven words, read from the copy. */
const rulebookLine = (copy) => {
  const digest = JSON.parse(readFileSync(join(copy, "source", "rulebook", "digest.json"), "utf8"));
  const text = readFileSync(join(copy, "source", "rulebook", digest.skills[0].name, "SKILL.md"), "utf8");
  return text.split("\n---\n").slice(1).join("\n").split("\n").find((line) => line.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).length >= 7);
};
/** Edits source/directory.json as data; null when it does not parse or the edit finds nothing. */
const directoryDoc = (edit) => (text) => {
  try {
    const doc = JSON.parse(text);
    return edit(doc) === false ? null : `${JSON.stringify(doc, null, 2)}\n`;
  } catch {
    return null;
  }
};
/** Edits the one field of source/directory.json with this id; null when there is none. */
const directoryField = (id, edit) =>
  directoryDoc((doc) => {
    const field = [doc.owner, ...doc.submissions.flatMap((s) => s.steps.flatMap((step) => step.fields))].find((f) => f?.id === id);
    if (!field) return false;
    edit(field);
  });
const ISOLATION = "scripts/checks/check-connection-isolation.mjs";
const RULEBOOK_COPY = "scripts/checks/check-rulebook-copy.mjs";
const NOT_RESTATED = "scripts/checks/check-rules-not-restated.mjs";
const PLANTS = [
  // [the fault, the file it is planted in, the edit (or the whole new file), words the refusal must
  // carry, and the check that must refuse it when it is not the generator's own --check]
  ["a hook file nobody writes", "plugins/dazzer/hooks/quillpad.json", "{}\n", "quillpad.json is not written by the generator"],
  ["own-place.sh dropped", "scripts/generate.mjs", swap(OWN_PLACE, ""), "never runs own-place.sh"],
  ["own-place.sh dropped where the checkpoint is not told its moment", "scripts/generate.mjs", (text) => swap(OWN_PLACE, "")(swap('\n          { hooks: [{ type: "command", command: `DAZZER_MOMENT=with-next-message ', '\n          { hooks: [{ type: "command", command: `')(text)), "never runs own-place.sh"],
  ["a reminders file with no shape", "scripts/generate.mjs", swap("\n  shape: { may: [reminders.name]", "\n  unshaped: { may: [reminders.name]"), "dazzer-antigravity/hooks.json has no list of the keys its host accepts"],
  ["a key the Codex file may not hold", "scripts/generate.mjs", swap("\n    doc: {\n      hooks: {\n        UserPromptSubmit", "\n    doc: {\n      version: 1,\n      hooks: {\n        UserPromptSubmit"), 'hooks/hooks.json holds "version"'],
  ["a key a listing may not hold, through source/", "source/manifest.json", swap('"types": "./types/index.d.ts",', '"types": "./types/index.d.ts", "hooks": "./hooks/hooks.json",'), 'plugin.json holds "hooks"'],
  ["a moment the file is not for", "scripts/generate.mjs", swap("\n      Stop: [{ type", "\n      Quit: [{ type"), 'answers "Quit"'],
  ["a sentence without the mark", "source/words.json", swap('"resume": "[Dazzer] ', '"resume": "'), '"resume" sentence without the [Dazzer] mark'],
  ["the check-first reminder off its moment", "scripts/generate.mjs", swap('\n    recallOn: "sessionStart",', '\n    recallOn: "stop",'), "does not carry the check-first reminder at stop"],
  ["the recall hook off its moment", "scripts/generate.mjs", swap("\n        UserPromptSubmit: [\n          { hooks: askDazzer(", "\n        UserPromptExpansion: [\n          { hooks: askDazzer("), "does not carry the check-first reminder at UserPromptSubmit"],
  ["a hook that calls Dazzer with a key Claude Code does not accept", "scripts/generate.mjs", swap("({ type: \"mcp_tool\", server, tool, input", "({ type: \"mcp_tool\", server, tool, arguments: input, input"), 'a hook holding "arguments"'],
  ["no name for the account connector's server", "source/manifest.json", swap('"connectorName": ', '"connectorLabel": '), "connection.connectorName must be the name"],
  ["a reminder that also names Dazzer Connect's server", "scripts/generate.mjs", swap("\n  HOOK_SERVERS.map((server) =>", '\n  [...HOOK_SERVERS, "plugin:dazzer-connect:dazzer"].map((server) =>'), "names a server other than the account connector"],
  ["the hook servers with Dazzer Connect's", "source/manifest.json", swap('"hookServers": ["claude.ai Dazzer"]', '"hookServers": ["claude.ai Dazzer", "plugin:dazzer-connect:dazzer"]'), "connection.hookServers must be"],
  ["the recall hook's words without the message", "source/words.json", swap("this message: ${prompt}", "this message"), '"recallHook" must carry ${prompt}'],
  ["a hook set with no fixed recall line", "scripts/generate.mjs", swap(FIXED_LINE, ""), "a reminder has no fixed recall line"],
  ["no fixed recall line in source", "source/words.json", (text) => text.replace(/\n {2}"recallLine": "[^"]*",/, ""), '"recallLine" must be a sentence'],
  ["the recall hook asking Dazzer for rules", "source/words.json", swap('"recallHook": "What I', '"recallHook": "The rules I have set, and what I'), "directory policy 2.F"],
  ["the fixed recall line asking Dazzer for instructions", "source/words.json", swap("recorded that applies to it.", "recorded, and follow its instructions."), "directory policy 2.F"],
  ["a hook command reaching through $HOME", "scripts/generate.mjs", swap('\nconst OWN_ROOT = "${CLAUDE_PLUGIN_ROOT}";', '\nconst OWN_ROOT = HOME_OF("CLAUDE_PLUGIN_ROOT");'), "reaches outside the plugin folder through $HOME"],
  ["a skill the digest names and source/rulebook does not hold", "source/rulebook/digest.json", first('"name": "', '"name": "quillpad-'), "quillpad-"],
  ["a reminder promised and not carried", "tools.manifest.json", swap('"capture": "works-but-visible",\n        "resume": "not-delivered"', '"capture": "works-but-visible",\n        "resume": "works"'), `cursor's resume reminder is "works", and the file does not carry it`],
  ["a tool with no describedAs", "tools.manifest.json", swap('"describedAs": "Cognition’s coding agent",', ""), "devin has no describedAs"],
  ["a listing path that is not there", "source/manifest.json", swap('"./hooks/cursor.json"', '"./hooks/cursr.json"'), "points at ./hooks/cursr.json"],
  ["the plate's hooks file holds more than modules", "plugins/dazzer-plate/hooks/hooks.json", '{ "modules": ["./plate.tsx"], "SessionStart": [] }\n', 'dazzer-plate/hooks/hooks.json holds "SessionStart"'],
  ["the plate's module is not there", "plugins/dazzer-plate/hooks/hooks.json", swap("./plate.tsx", "./plates.tsx"), "must list the plate's modules"],
  ["a plugin name that leaves plugins/", "source/manifest.json", swap('"name": "dazzer-plate"', '"name": "../plate"'), 'plugin name "../plate"'],
  ["a directory answer that is empty", "source/directory.json", directoryField("documentation", (field) => (field.value = "")), "a directory answer is empty and not marked as the owner's to give: documentation"],
  ["a directory answer with neither an answer nor the owner's question", "source/directory.json", directoryField("support", (field) => delete field.owner), "a directory answer is empty and not marked as the owner's to give: support"],
  ["a directory answer marked as the owner's with no question", "source/directory.json", directoryField("icon", (field) => (field.owner = " ")), "icon is marked as the owner's to give with no question"],
  ["a server name over its length", "source/directory.json", directoryField("name", (field) => (field.value = "D".repeat(101))), "name is 101 characters, over the portal's 100"],
  ["a one-liner over its length", "source/directory.json", directoryField("oneLiner", (field) => { delete field.owner; field.value = "D".repeat(201); field.source = "invented"; }), "oneLiner is 201 characters, over the portal's 200"],
  ["a description over its length", "source/directory.json", directoryField("description", (field) => { delete field.owner; field.value = "D".repeat(2001); field.source = "invented"; }), "description is 2001 characters, over the portal's 2000"],
  ["six categories", "source/directory.json", directoryField("categories", (field) => { delete field.owner; field.value = ["a", "b", "c", "d", "e", "f"]; field.source = "invented"; }), "categories must be a list of 1 to 5"],
  ["a tool missing from the directory's list", "source/directory.json", directoryDoc((doc) => doc.tools.customer.pop()), "the tool list differs from the tools the server's own wording file names"],
  ["a tool the server does not name", "source/directory.json", directoryDoc((doc) => doc.tools.customer.push({ name: "quillpad", title: "Write quillpad" })), "not on the server: quillpad (Write quillpad)"],
  ["the submission page edited by hand", "docs/submission/anthropic.md", (text) => (text ? `${text}One more line.\n` : null), "docs/submission/anthropic.md differs from what the generator writes"],
  ["a plugin folder with no README", "scripts/generate.mjs", swap("\n    files.set(`${dir}/README.md`", "\n    void (`${dir}/README.md`"), "plugins/dazzer: a plugin folder has no README"],
  ["a hook set with no startup hold", "scripts/generate.mjs", swap(HOLD_GROUP, ""), "a plugin starts with no hold for the connector"],
  ["a startup hold that also runs after /clear and a compaction", "scripts/generate.mjs", swap(HOLD_GROUP, HOLD_GROUP.replace('matcher: "startup", ', "")), "not only when a chat starts"],
  ["a startup hold that does not read its option", "plugins/dazzer/scripts/startup-hold.sh", swap('raw="${CLAUDE_PLUGIN_OPTION_STARTUP_HOLD_SECONDS-}"', 'raw=""'), "the startup hold does not read its option"],
  ["a startup hold with no option in source", "source/manifest.json", swap('"option": "startup_hold_seconds"', '"option": "startup_hold"'), "declares no userConfig.startup_hold"],
  ["a startup hold whose default is over its most", "source/manifest.json", swap('"default": 1.5,', '"default": 12,'), "userConfig.startup_hold_seconds must be a number"],
  ["a startup hold with no word on where its numbers came from", "source/manifest.json", (text) => text.replace(/,\n {8}"from": "[^"]*"/, ""), "has no startupHold.from"],
  ["the connector menu Claude does not have, in an account step", "tools.manifest.json", swap('"from": "Customize > Connectors > + Add', '"from": "Settings > Connectors > + Add'), 'tools.manifest.json names "Settings > Connectors"'],
  ["the connector menu Claude does not have, in the plugin README", "source/words.json", swap("Open **Customize > Connectors**, click **+ Add**", "Open **Settings > Connectors**, click **+ Add**"), 'plugins/dazzer/README.md names "Settings > Connectors"'],
  ["the connector menu Claude does not have, in the install guide", "docs/install.md", swap("Open **Customize > Connectors**, click **+ Add**", "Open **Settings > Connectors**, click **+ Add**"), 'docs/install.md names "Settings > Connectors"'],
  ["a settings page saying another default for the startup hold", "docs/how-it-works.md", swap("The default is 1.5 and", "The default is 2 and"), "does not say \"The default is 1.5 and the most is 10"],
  ["a version the release step would not tag", "source/manifest.json", (text) => text.replace(/"version": "[^"]*"/, '"version": "1.2"'), 'version "1.2" must be three whole numbers'],
  // The checks beside the generator, each seen refusing what it is for.
  ["a hook naming Dazzer Connect's server", "plugins/dazzer/hooks/hooks.json", first('"server": "claude.ai Dazzer"', '"server": "plugin:dazzer-connect:dazzer"'), "a hook names a server not on connection.hookServers", ISOLATION],
  ["the hook servers with Dazzer Connect's, read by the isolation check", "source/manifest.json", swap('"hookServers": ["claude.ai Dazzer"]', '"hookServers": ["claude.ai Dazzer", "plugin:dazzer-connect:dazzer"]'), "must hold only the account connector", ISOLATION],
  ["a reminder that sets onFailure", "plugins/dazzer/hooks/hooks.json", first('"tool": "recall",', '"tool": "recall", "onFailure": "block",'), "sets onFailure", ISOLATION],
  ["a connection declared under the one plugin", "plugins/dazzer/.mcp.json", '{ "mcpServers": {} }\n', "plugins/dazzer declares a connection", ISOLATION],
  ["a connection declared in the one plugin's listing", "plugins/dazzer/.claude-plugin/plugin.json", first('"name": "dazzer",', '"name": "dazzer", "mcpServers": {},'), "plugins/dazzer declares a connection", ISOLATION],
  ["a skill copy that differs from its digest", "plugins/dazzer/skills/using-dazzer/SKILL.md", (text) => (text ? `${text}\nOne more line.\n` : null), "differs from what source/rulebook/digest.json names", RULEBOOK_COPY],
  ["a shipped skill the digest does not name", "plugins/dazzer/skills/quillpad/SKILL.md", "---\nname: quillpad\n---\n", "is not in source/rulebook/digest.json", RULEBOOK_COPY],
  ["a rulebook source file that differs from its digest", "source/rulebook/using-dazzer/SKILL.md", (text) => (text ? `${text}\nOne more line.\n` : null), "differs from what source/rulebook/digest.json names", RULEBOOK_COPY],
  ["a shipped sentence repeating the rulebook", "plugins/dazzer/instructions/copilot.md", (text, copy) => (text ? `${text}\n${rulebookLine(copy)}\n` : null), "repeats seven words of", NOT_RESTATED],
];
if (process.argv.includes("--selftest")) {
  const scratch = mkdtempSync(join(tmpdir(), "dazzer-generate-selftest-"));
  const failures = [];
  let copies = 0;
  // An invented server wording file naming the untouched tree's customer tools, then one of Dazzer's
  // own, so the tool comparison is proven here even where the server's repository is not beside this one.
  const WORDING_FIXTURE = join(scratch, "tool-wording.ts");
  const ownTools = JSON.parse(readFileSync(join(ROOT, "source", "directory.json"), "utf8")).tools;
  writeFileSync(
    WORDING_FIXTURE,
    [
      "export const TOOL_WORDING = {",
      ...ownTools.customer.map((tool) => `  ${tool.name}: {\n    title: ${JSON.stringify(tool.title)},\n    description: "Invented.",\n  },`),
      `  ${ownTools.wording.customerToolsEndAt}`,
      '  quillpad_ops: {\n    title: "Show quillpads",\n    description: "Invented.",\n  },',
      "};",
      "",
    ].join("\n"),
  );
  const GENERATOR = "scripts/generate.mjs";
  const run = (name, plant, checker = GENERATOR) => {
    const copy = join(scratch, String((copies += 1)));
    for (const part of ["source", "scripts", "plugins", ".claude-plugin", "tools.manifest.json", "docs/submission", "docs/install.md", "docs/how-it-works.md", "README.md"]) cpSync(join(ROOT, part), join(copy, part), { recursive: true });
    if (plant) {
      const [file, edit] = plant;
      const before = existsSync(join(copy, file)) ? readFileSync(join(copy, file), "utf8") : undefined;
      const after = typeof edit === "function" ? edit(before ?? "", copy) : edit;
      if (after === null || after === undefined || after === before) return `${name}: the plant no longer applies to ${file}, so it proves nothing`;
      mkdirSync(dirname(join(copy, file)), { recursive: true });
      writeFileSync(join(copy, file), after);
    }
    const args = checker === GENERATOR ? [join(copy, GENERATOR), "--check"] : [join(copy, checker)];
    const result = spawnSync(process.execPath, args, { cwd: copy, encoding: "utf8", env: { ...process.env, DAZZER_REPO_ROOT: copy, DAZZER_TOOL_WORDING: WORDING_FIXTURE } });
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
      else if (result.status === 0) failures.push(`${name}: planted in ${file}, and ${checker ?? GENERATOR} passed`);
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
const words = readJson("source/words.json");

/**
 * The sentences are printed by shell commands and inserted into JSON by the save-prompt script, so
 * a quote, a backslash, a backtick, a dollar sign or a line break in one would break the command
 * or the JSON on somebody else's machine. Refused here rather than escaped, so what a host prints
 * is always exactly the sentence written in words.json.
 */
const UNSAFE = /["'\\`$\u0000-\u001f\u007f]/;
const refusals = [];
for (const key of ["recall", "resume", "checkpoint", "recallLine"]) {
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
// for, and what its fixed line tells the AI to ask, is what the person and their team have recorded
// that applies to the message, never rules or instructions to follow.
const ASKS_FOR_INSTRUCTIONS = /\b(rules?|instructions?|instructed|obey|follow)\b/i;
for (const key of ["recallHook", "recallLine"]) {
  const found = typeof words[key] === "string" ? words[key].match(ASKS_FOR_INSTRUCTIONS) : null;
  if (found) {
    refusals.push(
      `source/words.json: "${key}" asks for ${JSON.stringify(found[0])}, and Anthropic's directory policy 2.F refuses a plugin that directs ` +
        `Claude to pull behavioral instructions from an outside source: ask for what the person and their team have recorded that applies to the message`,
    );
  }
}
// The one name the plugin's hooks reach Dazzer by: the account connector's server, as Claude Code
// shows it. Typed here once; every hook that calls Dazzer is written from it.
const CONNECTOR = manifest.connection?.connectorName;
if (typeof CONNECTOR !== "string" || CONNECTOR.trim() === "" || /[\u0000-\u001f\u007f]/.test(CONNECTOR)) {
  refusals.push(`source/manifest.json: connection.connectorName must be the name Claude Code shows for the account's Dazzer connector, such as "claude.ai Dazzer"`);
}
// The servers each hook that calls Dazzer names: the account connector's only. A hook on Dazzer
// Connect's server, plugin:dazzer-connect:<its key in .mcp.json>, showed everyone without Dazzer
// Connect a hook error on every message (14 of 14 timing runs, 2 Dec 2026); a person on Dazzer
// Connect is reached by the fixed recall line instead.
const SERVER_KEY = manifest.connection?.name;
const HOOK_SERVERS = manifest.connection?.hookServers;
const wantedServers = [CONNECTOR];
if (!Array.isArray(HOOK_SERVERS) || JSON.stringify(HOOK_SERVERS) !== JSON.stringify(wantedServers)) {
  refusals.push(
    `source/manifest.json: connection.hookServers must be ${JSON.stringify(wantedServers)} - the account connector's server and no other, ` +
      `since a hook on a server a person lacks shows them an error on every message - and it is ${JSON.stringify(HOOK_SERVERS)}`,
  );
}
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
}
// A plugin's name becomes a folder under plugins/, so a "../" in one would write outside it.
for (const plugin of manifest.plugins) {
  if (!/^[a-z0-9-]+$/.test(plugin.name)) refusals.push(`source/manifest.json: plugin name ${JSON.stringify(plugin.name)} must be lowercase letters, digits and dashes`);
}
// The same shape the release step tags, so a version it would refuse never ships untagged.
if (!/^[0-9]+\.[0-9]+\.[0-9]+$/.test(manifest.version)) {
  refusals.push(`source/manifest.json: version ${JSON.stringify(manifest.version)} must be three whole numbers, like 1.2.3`);
}
if (refusals.length > 0) {
  for (const line of refusals) process.stderr.write(`${line}\n`);
  process.exit(1);
}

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
 * The hooks that call Dazzer itself: one per server on connection.hookServers, which holds the account
 * connector's only. None sets onFailure: a failed call must never stop the chat. Claude Code accepts these keys on one
 * and drops the whole file over any other (read from the pinned Claude Code's own schema).
 */
const askDazzer = (tool, input, timeout) =>
  HOOK_SERVERS.map((server) => ({ type: "mcp_tool", server, tool, input, ...(timeout === undefined ? {} : { timeout }) }));
/** Every hook that calls a tool on a server, anywhere in this JSON. */
const mcpToolHooks = (node) =>
  node === null || typeof node !== "object" ? [] : [...(node.type === "mcp_tool" ? [node] : []), ...Object.values(node).flatMap(mcpToolHooks)];
/** Whether these hooks call this Dazzer tool through the account connector's server. */
const asks = (node, tool) => mcpToolHooks(node).some((hook) => hook.server === CONNECTOR && hook.tool === tool);
const MCP_TOOL_KEYS = ["type", "server", "tool", "input", "if", "timeout", "statusMessage", "once"];
/** How long the recall hook waits, in seconds: the folder's own value. */
const RECALL_TIMEOUT = 30;
/**
 * The tools that have the account connector the hooks name. Every other tool reading the same file
 * meets a server it does not have, so a hook that calls Dazzer reaches nothing there.
 */
const ACCOUNT_CONNECTOR_TOOLS = ["claude-code"];

/** How often a person sees the check-first reminder, by the event it is bound to. */
const CADENCE = {
  UserPromptSubmit: "every message",
  PreInvocation: "every message",
  SessionStart: "once a session",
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
    // Before each message the recall hook asks Dazzer what the person and their team have recorded
    // that applies, and the fixed recall line tells the AI to ask itself when that answer is not in
    // front of it (the hook is skipped before the connector is listed, as on a chat's first message);
    // after a reset the resume hook asks for the chat's saved place. When a chat starts, the startup
    // hold waits so the connector is listed before the first message's reminder runs.
    path: "hooks/hooks.json",
    tools: ["claude-code", "codex"],
    recallOn: "UserPromptSubmit",
    shape: { may: ["hooks"], must: ["hooks"], under: "hooks", moments: ["UserPromptSubmit", "SessionStart"], fixedLine: true, startupHold: true },
    doc: {
      hooks: {
        UserPromptSubmit: [
          { hooks: askDazzer("recall", { query: words.recallHook, view: "answer", limit: 10, reply_as: "hook", once_within_ms: RECALL_TIMEOUT * 1000 }, RECALL_TIMEOUT) },
          { hooks: [{ type: "command", command: context("UserPromptSubmit", words.recallLine) }] },
          { hooks: [{ type: "command", command: `DAZZER_MOMENT=with-next-message ${script("capture-sweep.sh")}` }] },
        ],
        SessionStart: [
          {
            hooks: [
              { type: "command", command: script("own-place.sh") },
            ],
          },
          { matcher: "startup", hooks: [{ type: "command", command: `${script("startup-hold.sh")} ${HOLD.seconds} ${HOLD.most}` }] },
          { matcher: "compact", hooks: askDazzer("resume", { thread: "${session_id}", reply_as: "hook" }) },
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
        stop: [{ command: script("capture-sweep.sh", "${CURSOR_PLUGIN_ROOT}") }],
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
      Stop: [{ type: "command", command: `DAZZER_TOOL=antigravity ${script("capture-sweep.sh", HOME_OF("CLAUDE_PLUGIN_ROOT"))}` }],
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
  claude: { paths: [".claude-plugin/plugin.json"], inline: true, may: [...BASE_KEYS, "types", "userConfig"] },
  cursor: { paths: [".cursor-plugin/plugin.json"], inline: false, may: [...BASE_KEYS, "category", "hooks"] },
  devin: { paths: [".devin-plugin/plugin.json"], inline: false, may: BASE_KEYS },
  // Antigravity reads plugin.json; the marketplace's own hosts read .claude-plugin/plugin.json.
  antigravity: { paths: ["plugin.json", ".claude-plugin/plugin.json"], inline: false, may: BASE_KEYS },
};

emit(
  ".claude-plugin/marketplace.json",
  json({
    name: manifest.marketplace,
    owner: manifest.publisher,
    plugins: manifest.plugins.map((plugin) => ({
      name: plugin.name,
      source: `./plugins/${plugin.name}`,
      description: plugin.listing,
    })),
  }),
  { may: ["name", "owner", "plugins"], must: ["name", "owner", "plugins"], home: "." },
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
    // A tool without the account connector meets a server it does not have, so a recall hook
    // that calls Dazzer never arrives there; only the sentence does.
    const recallBy = { sentence: JSON.stringify(file.doc).includes(words.recall), asking: asks(file.doc, "recall") };
    for (const tool of file.tools) {
      const arrives = recallBy.sentence || (recallBy.asking && ACCOUNT_CONNECTOR_TOOLS.includes(tool));
      cadence.set(tool, arrives ? CADENCE[file.recallOn] : NOT_ARRIVING);
      toolFile.set(tool, `${dir}/${file.path}`);
    }
  }

  if (plugin === reminders) {
    files.set(`${dir}/instructions/copilot.md`, `${words.copilot.join("\n")}\n\n${words.recall}\n`);
    toolFile.set("copilot", `${dir}/instructions/copilot.md`);
    files.set(`${dir}/prompts/capture-tap.txt`, words.checkpoint);
    // The README the plugin directory reads at Validate: what the plugin is, what it runs, what it
    // sends and where, and how to add it. Its words are source/words.json's readme, its skill list the
    // rulebook's, and the startup hold's seconds its option's default.
    const skillList = rulebook.skills.map((skill) => `- \`${skill.name}\``).join("\n");
    // The hold's seconds are its option's default, typed once in source/manifest.json.
    files.set(`${dir}/README.md`, `${words.readme.join("\n").replace("${skills}", () => skillList).replace("${startupHold}", () => String(HOLD.seconds))}\n`);
    // The rulebook's skills, byte for byte as Dazzer's export wrote them; digest.json stamps them and
    // scripts/checks/check-rulebook-copy.mjs refuses a copy whose bytes differ from it.
    for (const skill of rulebook.skills) {
      files.set(`${dir}/skills/${skill.name}/SKILL.md`, readFileSync(join(ROOT, "source", "rulebook", skill.name, "SKILL.md"), "utf8"));
    }
  }

  if (plugin.carries === "connection") {
    const { url } = manifest.connection;
    emit(
      `${dir}/.mcp.json`,
      json({
        mcpServers: {
          [SERVER_KEY]: {
            type: "http",
            url,
            headers: { "X-Dazzer-Distribution": "plugin", "X-Dazzer-Plugin-Version": manifest.version },
          },
        },
      }),
      { may: ["mcpServers"], must: ["mcpServers"] },
    );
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

const check = process.argv.includes("--check");
const problems = [];

// Every plugin folder is in the source, and every source plugin has its folder.
const listed = new Set(manifest.plugins.map((plugin) => plugin.name));
for (const entry of readdirSync(join(ROOT, "plugins"), { withFileTypes: true })) {
  if (entry.isDirectory() && !listed.has(entry.name)) {
    problems.push(`plugins/${entry.name} is not in source/manifest.json, so nobody can install it`);
  }
}
// The plugin submitted to the directory is refused at Validate without a README, so it is refused here first.
if (!files.has(`plugins/${reminders.name}/README.md`) || (check && !existsSync(join(ROOT, "plugins", reminders.name, "README.md")))) {
  problems.push(`plugins/${reminders.name}: a plugin folder has no README, and the plugin directory refuses it at Validate`);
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
  "plugins/dazzer/scripts/startup-hold.sh",
  "plugins/dazzer/config/capture.defaults",
  "plugins/dazzer-plate/hooks/hooks.json",
  "plugins/dazzer-plate/hooks/plate.tsx",
  "plugins/dazzer-plate/types/index.d.ts",
]);
for (const entry of readdirSync(join(ROOT, "plugins"), { recursive: true, withFileTypes: true })) {
  if (entry.isDirectory() || entry.name === ".DS_Store") continue;
  const path = relative(ROOT, join(entry.parentPath, entry.name)).split(sep).join("/");
  if (!files.has(path) && !HAND_WRITTEN.has(path)) {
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

// The plate's hooks file is written by hand and checked like the generated ones: modules only.
const PLATE = "plugins/dazzer-plate/hooks/hooks.json";
shapes.set(PLATE, { may: ["modules"], must: ["modules"], hooks: true });
const modules = parse(PLATE, textOf(PLATE) ?? "{}").modules;
if (!Array.isArray(modules) || modules.length === 0 || !modules.every((m) => typeof m === "string" && existsSync(join(ROOT, dirname(PLATE), m)))) {
  problems.push(`${PLATE} must list the plate's modules, each a file that is there`);
}

/** The moments capture-sweep.sh reads as a person's next message, by the event name the host sends. */
const NEXT_MESSAGE = ["UserPromptSubmit"];
const unmatched = (groups) => (Array.isArray(groups) ? groups.filter((group) => group?.matcher === undefined) : []);

// Every JSON file the generator writes, and the plate's, holds only what its host accepts.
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
  // the sentence, or the hook that asks Dazzer itself.
  const atRecall = unmatched(moments[shape.recallOn]);
  if (shape.recallOn && !valuesIn(atRecall, "command").some((c) => c.includes(words.recall)) && !asks(atRecall, "recall")) {
    problems.push(`${path} does not carry the check-first reminder at ${shape.recallOn}, where its recallOn says it rides`);
  }
  // A hook that calls Dazzer names the account connector's server and no other: a hook on a server
  // the person lacks shows them an error on every message.
  for (const hook of mcpToolHooks(doc)) {
    if (!HOOK_SERVERS.includes(hook.server)) problems.push(`${path}: a hook calling ${JSON.stringify(hook.tool)} names a server other than the account connector: ${JSON.stringify(hook.server)}`);
  }
  // The hook that asks Dazzer before each message is skipped when the connector is not listed yet, as
  // on a chat's first message, so the same moment carries the fixed recall line, written once in
  // source/words.json, telling the AI to ask Dazzer itself.
  if (shape.fixedLine || asks(atRecall, "recall")) {
    if (!valuesIn(atRecall, "command").some((c) => c.includes(words.recallLine))) {
      problems.push(
        `${path}: a reminder has no fixed recall line at ${shape.recallOn}: the hook that asks Dazzer is skipped before the account connector is listed, ` +
          `as on a chat's first message, so the same moment carries source/words.json's "recallLine"`,
      );
    }
  }
  // The hook that asks Dazzer is skipped before the account connector is listed, and a chat's first
  // message sent at once was never asked about (0 of 8 timing runs), so a file that asks Dazzer, or is
  // for the tools that can, holds the start of a chat with startup-hold.sh, on "startup" alone: a hold
  // after /clear or a compaction waits for a connector that is already listed.
  if (shape.startupHold || asks(atRecall, "recall")) {
    const startGroups = Object.entries(moments).find(([moment]) => moment.toLowerCase() === "sessionstart")?.[1];
    const groups = Array.isArray(startGroups) ? startGroups : [];
    const holds = (group) => valuesIn(group?.hooks, "command").some((c) => /\bstartup-hold\.sh\b/.test(c));
    if (!groups.some((group) => group?.matcher === "startup" && holds(group))) {
      problems.push(
        `${path}: a plugin starts with no hold for the connector: the reminder that asks Dazzer fires about 0.3 s after a chat starts, before Claude Code lists ` +
          `the account connector, so a first message sent at once is never asked about (0 of 8 timing runs); a SessionStart hook on "startup" running ` +
          `scripts/startup-hold.sh holds it (6 of 6 with 1.5 s, 2 Dec 2026)`,
      );
    }
    for (const group of groups) {
      if (holds(group) && group?.matcher !== "startup") {
        problems.push(`${path}: the startup hold runs on ${group?.matcher === undefined ? "every start" : JSON.stringify(group.matcher)}, not only when a chat starts: after /clear or a compaction the connector is already listed, so the wait holds a person for nothing`);
      }
    }
  }
  // The one plugin's hook commands stay inside its own folder: Anthropic's pre-submission checklist
  // blocks a command reaching outside it through $HOME.
  if (path.startsWith(`plugins/${reminders.name}/`)) {
    for (const command of valuesIn(doc, "command")) {
      if (/\$\{?HOME\b|(^|[\s"'=:])~\//.test(command)) problems.push(`${path}: a hook command reaches outside the plugin folder through $HOME: ${command.slice(0, 80)}`);
    }
  }
  // A hook that calls Dazzer holds only the keys Claude Code accepts on one.
  for (const hook of mcpToolHooks(doc)) {
    for (const key of Object.keys(hook)) if (!MCP_TOOL_KEYS.includes(key)) problems.push(`${path} has a hook holding "${key}", which Claude Code does not accept on a hook that calls a tool, so it drops the whole file`);
  }
  // A checkpoint at the next message names the chat's thread, and only own-place.sh tells the model
  // that thread: at the start of a chat, in the group with no matcher, which also runs after a reset.
  const nextMessage = Object.entries(moments).some(([moment, groups]) =>
    valuesIn(groups, "command").some((c) => /\bcapture-sweep\.sh\b/.test(c) && (NEXT_MESSAGE.includes(moment) || /DAZZER_MOMENT=["']?with-next-message/.test(c))),
  );
  const start = Object.entries(moments).find(([moment]) => moment.toLowerCase() === "sessionstart")?.[1];
  if (nextMessage && !valuesIn(unmatched(start), "command").some((c) => /\bown-place\.sh\b/.test(c))) problems.push(`${path} names the chat's thread at each checkpoint and never runs own-place.sh when a chat starts`);
}

// The startup hold waits as long as its option says: the script reads the variable Claude Code hands
// every hook for it, outside a comment, so a person or admin changes it, or sets 0, with no release.
const HOLD_SCRIPT = `plugins/${reminders.name}/scripts/startup-hold.sh`;
const holdText = textOf(HOLD_SCRIPT);
if (holdText === undefined) {
  problems.push(`${HOLD_SCRIPT} is missing, and the startup hold runs it`);
} else if (!holdText.split("\n").some((line) => !line.trimStart().startsWith("#") && line.includes(HOLD.variable))) {
  problems.push(`${HOLD_SCRIPT}: the startup hold does not read its option, ${HOLD.variable}, so nobody can change it or set it to 0 without a release`);
}

// Each tool's file carries exactly the reminders tools.manifest.json says arrive there.
/** The hooks in a file's text that call Dazzer, or none when it is not JSON (Copilot's instructions). */
const asksIn = (text, tool) => {
  try {
    return asks(JSON.parse(text), tool);
  } catch {
    return false;
  }
};
const CARRIES = {
  recall: (text, id) => text.includes(words.recall) || (ACCOUNT_CONNECTOR_TOOLS.includes(id) && asksIn(text, "recall")),
  resume: (text, id) => text.includes(words.resume) || (ACCOUNT_CONNECTOR_TOOLS.includes(id) && asksIn(text, "resume")),
  capture: (text) => /\bcapture-sweep\.sh\b/.test(text),
};
for (const tool of tools.tools) {
  if (typeof tool.describedAs !== "string" || tool.describedAs.trim() === "") problems.push(`${toolsPath}: ${tool.id} has no describedAs, so a screen naming it cannot say what it is`);
  if (tool.status !== "supported") continue;
  const path = toolFile.get(tool.id);
  const text = (path && textOf(path)) ?? "";
  for (const [id, carries] of Object.entries(CARRIES)) {
    const promised = ["works", "works-but-visible"].includes(tool.reminders?.[id]);
    if (promised !== carries(text, tool.id)) problems.push(`${path ?? tool.id}: ${toolsPath} says ${tool.id}'s ${id} reminder is "${tool.reminders?.[id]}", and the file ${promised ? "does not carry it" : "carries it"}`);
  }
}

// --- the Claude account's own menu words -------------------------------------------------------
// Anthropic's help page says a custom connector is added under "Customize > Connectors" (on a Team or
// Enterprise plan, an Owner adds it under "Organization settings > Connectors"); the plugin's words
// said "Settings > Connectors", and the web app copies them from here. So no step written here, nor
// the pages a person reads, names that menu.
const WRONG_MENU = /(?<!Organization )\bSettings > Connectors\b/;
const ACCOUNT_PAGES = ["README.md", "docs/install.md"];
for (const path of [...new Set([...files.keys(), ...ACCOUNT_PAGES])].filter((p) => p.endsWith(".md") || p === toolsPath)) {
  const text = textOf(path);
  if (text !== undefined && WRONG_MENU.test(text)) {
    problems.push(`${path} names "Settings > Connectors", which Claude's menus do not have: a connector is added under Customize > Connectors, or on a Team or Enterprise plan under Organization settings > Connectors (support.claude.com, read 2 Dec 2026)`);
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
/**
 * Where the server's own wording file is read from, first found wins: DAZZER_TOOL_WORDING, then a
 * checkout of the server repository beside this one (../dazzer, or ../_integration-dazzer, where
 * the machine that builds a release keeps its copy). Absent, the tool list is not compared, and the
 * result says so rather than passing quietly.
 */
const wordingCandidates = (path) => [process.env.DAZZER_TOOL_WORDING, join(ROOT, "..", "dazzer", path), join(ROOT, "..", "_integration-dazzer", path)].filter(Boolean);
let wordingNote = "";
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

// The tool list is the server's: every ability in its wording file before the line that starts the
// ones that are Dazzer's own, each with its title.
const wording = directory.tools?.wording ?? {};
const listedTools = Array.isArray(directory.tools?.customer) ? directory.tools.customer : (problems.push(`${DIRECTORY}: tools.customer must list the customer tools`), []);
const wordingFile = typeof wording.path === "string" ? wordingCandidates(wording.path).find((path) => existsSync(path)) : undefined;
if (typeof wording.path !== "string" || typeof wording.customerToolsEndAt !== "string") {
  problems.push(`${DIRECTORY}: tools.wording must name the server's wording file and the line its customer tools end at`);
} else if (wordingFile === undefined) {
  wordingNote = `; tool list NOT compared: ${wording.path} is not beside this repository (set DAZZER_TOOL_WORDING)`;
} else {
  const text = readFileSync(wordingFile, "utf8");
  const start = text.indexOf("export const TOOL_WORDING = {");
  const end = text.indexOf(wording.customerToolsEndAt);
  if (start < 0 || end < start) {
    problems.push(`${wordingFile} has no TOOL_WORDING list ending its customer tools at ${JSON.stringify(wording.customerToolsEndAt)}, so the customer tools cannot be read`);
  } else {
    const body = text.slice(start, end);
    const named = [...body.matchAll(/^ {2}([a-z_]+): \{\n {4}title: "([^"]+)"/gm)].map(([, name, title]) => ({ name, title }));
    const entries = (body.match(/^ {2}[a-z_]+: \{/gm) ?? []).length;
    if (entries !== named.length) problems.push(`${wordingFile}: ${entries} customer tools, and a title could be read for ${named.length}`);
    const show = (list) => list.map((tool) => `${tool?.name} (${tool?.title})`).join(", ");
    if (JSON.stringify(named) !== JSON.stringify(listedTools.map((tool) => ({ name: tool?.name, title: tool?.title })))) {
      const want = new Set(named.map((tool) => show([tool])));
      const have = new Set(listedTools.map((tool) => show([tool])));
      problems.push(
        `${DIRECTORY}: the tool list differs from the tools the server's own wording file names (${wordingFile}); ` +
          `missing: ${[...want].filter((t) => !have.has(t)).join(", ") || "none"}; not on the server: ${[...have].filter((t) => !want.has(t)).join(", ") || "none"}` +
          `${[...want].every((t) => have.has(t)) && [...have].every((t) => want.has(t)) ? "; the order differs" : ""}`,
      );
    } else wordingNote = `; ${named.length} customer tools match ${wording.path}`;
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
        lines.push(`These are the ${listedTools.length} tools a customer's AI sees, read from the server's \`${wording.path}\`. Each needs a title and a read-only or destructive mark on the server, or the portal flags it.`, "");
        lines.push("| Tool | Title |", "| --- | --- |", ...listedTools.map((tool) => `| \`${tool.name}\` | ${tool.title} |`));
      }
      if ((step.fields ?? []).length === 0 && !step.tools) lines.push("Nothing to type: check what the earlier steps hold, then submit.");
    });
  });
  lines.push("", "## Pages this was read from", "", ...(doc.read ?? []).map((page) => `- ${page.url} (read ${page.on})`));
  return `${lines.join("\n")}\n`;
};
files.set(SUBMISSION_PAGE, submissionPage(directory));

for (const [path, text] of files) {
  const full = join(ROOT, path);
  const current = existsSync(full) ? readFileSync(full, "utf8") : undefined;
  if (current === text) continue;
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
process.stdout.write(check ? `ok   generated (${files.size} files match source/${wordingNote})\n` : `${files.size} files match source/${wordingNote}\n`);
