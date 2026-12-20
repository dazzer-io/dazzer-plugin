#!/usr/bin/env node
/**
 * @purpose Keeps every trigger pointing at a script that exists, addressed from the
 * folder the host hands us rather than from wherever the user happened to be standing.
 * A trigger naming a missing or wrongly-addressed script fails silently on somebody
 * else's machine, which is the one place we cannot see it.
 */

import { existsSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { REPO_ROOT, lines, read, readJson, rel, runGate, walk } from "./lib/gate.mjs";

/**
 * The variables tools set to this plugin's own folder. Named one by one on purpose: any
 * variable would pass a wildcard, including a made-up one that is never set, and a trigger
 * pointing at an unset variable fails silently on somebody else's machine.
 */
const PLUGIN_ROOT_VARS = ["${CLAUDE_PLUGIN_ROOT}", "${CURSOR_PLUGIN_ROOT}"];

/**
 * The person's project folder. A plugin's trigger may never run a script from it: a plugin runs
 * what it ships, never whatever sits in the project somebody happens to have open.
 */
const PROJECT_VAR = "CLAUDE_PROJECT_DIR";

/**
 * How a shipped script names a file its plugin ships: ${CLAUDE_PLUGIN_ROOT}/ and the file's fixed
 * path, nothing set at run time, no "..", no fallback. It is the one form Anthropic's plugin
 * directory can confirm stays the same after it is checked (its R7); a folder found from the
 * script's own place, or a root held in a variable of our own, is one it cannot.
 *
 * One fallback stands beside that form, and only beside it: the launcher and way-files.sh are run
 * by the person's AI through the Bash tool, where no host is known to name the plugin's folder, and
 * a setting put before their command keeps a saved "always allow" from ever matching it. So when
 * ${CLAUDE_PLUGIN_ROOT}/<the file> is not there, each reads its sibling as "${0%/*}/<the file's
 * name>", the script's own folder with no parent step. Nothing here needs to let that through: it
 * names no root variable and no shipped file's whole path, so no rule below reads it.
 */
const SHIPPED_ROOT = "${CLAUDE_PLUGIN_ROOT}/";
const SCRIPTED_PLUGIN = "plugins/dazzer";
/** The task's whole failure line, so a refusal here says what the proof for it says. */
const FAILS =
  "the icon is not at .claude-plugin/icon.png, a script names a shipped file other than at a fixed ${CLAUDE_PLUGIN_ROOT}/ path, or the save reminder no longer taps or reads the transcript in Claude Code, Cursor or Antigravity";
const PATH_CHAR = /[A-Za-z0-9._/-]/;
/** This task's failure line (y4), for what Anthropic's directory still refused after the line above held. */
const FAILS_ALONE = "the save reminder's script names the plugin's folder alone, or a finding a probe showed a change clears is back";
/**
 * The folder variables a host may hand a script. A shipped script names none of them, in code or in a
 * comment, except as ${CLAUDE_PLUGIN_ROOT}/ and a shipped file's whole path. Anthropic's directory kept
 * refusing capture-sweep.sh (its R7) while the script told the tool from these and its comments spelled
 * a root or a parent-folder step, and cleared it once both were gone (probes of 4 Dec 2026). The tool
 * is named instead by a literal DAZZER_TOOL in its own command.
 */
const ROOT_NAMES = ["CLAUDE_PLUGIN_ROOT", "CURSOR_PLUGIN_ROOT", "COPILOT_PLUGIN_ROOT", "PLUGIN_ROOT", "DEVIN_PROJECT_DIR"];
const NAMES = ROOT_NAMES.join("|");
/** Any mention of a root variable: ${NAME...}, $NAME, or the bare name (an assignment, a quoted word). */
const ROOT_MENTION = new RegExp(`\\$\\{(?:${NAMES})[^}]*\\}|\\$(?:${NAMES})(?![A-Za-z0-9_])|(?<![A-Za-z0-9_{$])(?:${NAMES})(?![A-Za-z0-9_])`, "g");
/**
 * Claude Code's hooks file, which Codex and Copilot read too and which cannot tell them apart; a
 * script it runs is labelled by the script's default, claude-code. Every other host's command names
 * its tool.
 */
const SHARED_HOOKS = "plugins/dazzer/hooks/hooks.json";
const NAMES_ITS_TOOL = /(^|\s)DAZZER_TOOL=[a-z][a-z-]*\s/;
/** What a shipped script's comment may not hold: the directory reads comments as it reads code. */
const COMMENT_WORDS = ["${", "$CLAUDE_", "CLAUDE_PLUGIN_ROOT", "CLAUDE_PLUGIN_DATA", ".."];

/** Every line of a shipped script that names a shipped file other than at ${CLAUDE_PLUGIN_ROOT}/<its path>. */
function looseReads(findings) {
  const plugin = join(REPO_ROOT, SCRIPTED_PLUGIN);
  // Longest first, so a path ending in a shorter one's name is judged as itself.
  const shipped = walk(plugin)
    .map((f) => relative(plugin, f).split(sep).join("/"))
    .sort((a, b) => b.length - a.length);
  const refuse = (file, n, why, fails = FAILS) => findings.push({ file: rel(file), line: n, message: `${fails}: ${why}` });
  for (const script of walk(join(plugin, "scripts"))) {
    for (const { n, text } of lines(read(script))) {
      if (text.trimStart().startsWith("#")) {
        // Words about a file, not a read of it; but the directory reads them all the same.
        if (!(n === 1 && text.startsWith("#!"))) {
          for (const word of COMMENT_WORDS.filter((word) => text.includes(word))) refuse(script, n, `a comment holds ${JSON.stringify(word)}; say it in plain words`, FAILS_ALONE);
        }
        continue;
      }
      for (const path of shipped) {
        for (let at = text.indexOf(path); at !== -1; at = text.indexOf(path, at + 1)) {
          const before = text[at - 1] ?? "";
          if (PATH_CHAR.test(text[at + path.length] ?? "") || (before !== "/" && PATH_CHAR.test(before))) continue; // part of another name
          if (text.slice(0, at).endsWith(SHIPPED_ROOT)) continue;
          // The tail of a longer shipped path at the same place is judged as that path.
          if (before === "/" && shipped.some((longer) => longer.endsWith(`/${path}`) && text.slice(at - longer.length + path.length, at + path.length) === longer)) continue;
          refuse(script, n, `names ${path} as ${JSON.stringify(text.slice(Math.max(0, text.lastIndexOf(" ", at) + 1), at + path.length).replace(/^["'(<]+/, ""))}, not as ${SHIPPED_ROOT}${path}`);
        }
      }
      // A root: only ever exactly ${CLAUDE_PLUGIN_ROOT}/ and a shipped file's whole path, never alone.
      for (const match of text.matchAll(ROOT_MENTION)) {
        const rest = text.slice(match.index + match[0].length);
        if (!rest.startsWith("/")) {
          refuse(script, n, `${match[0]} is read alone; a script names a root only as ${SHIPPED_ROOT}<a shipped file's path>, and a tool by DAZZER_TOOL in its command`, FAILS_ALONE);
          continue;
        }
        const named = shipped.find((path) => rest.startsWith(`/${path}`) && !PATH_CHAR.test(rest[path.length + 1] ?? ""));
        if (match[0] !== SHIPPED_ROOT.slice(0, -1) || named === undefined) {
          refuse(script, n, `${match[0]}${rest.match(/^[^\s"']*/)[0]} is not ${SHIPPED_ROOT} followed by the whole path of a file the plugin ships`);
        }
      }
    }
  }
}

/** Every command string declared anywhere in a trigger file. */
function commands(node, out = []) {
  if (node === null || typeof node !== "object") return out;
  if (Array.isArray(node)) {
    for (const child of node) commands(child, out);
    return out;
  }
  if (typeof node.command === "string") out.push(node.command);
  for (const child of Object.values(node)) commands(child, out);
  return out;
}

runGate({
  id: "trigger-paths",
  purpose: "Every trigger runs a script that is really there.",
  rule: "a trigger that runs a script must address it from the plugin folder variable its tool sets, and the script must exist; a shipped script reads each file its plugin ships at ${CLAUDE_PLUGIN_ROOT}/<its fixed path>, names no root alone in code or comment, and every host's command but Claude Code's names its tool",
  assert(findings) {
    looseReads(findings);

    const triggerFiles = walk(join(REPO_ROOT, "plugins")).filter((f) => /(^|\/)hooks\.json$/.test(f) || /\/hooks\/[^/]+\.json$/.test(f));

    if (triggerFiles.length === 0) {
      findings.push({ file: "plugins/", message: "no triggers are declared at all" });
      return;
    }

    for (const file of triggerFiles) {
      const parsed = readJson(file, findings);
      if (parsed === undefined) continue;

      for (const command of commands(parsed)) {
        if (command.includes(PROJECT_VAR)) {
          findings.push({
            file: rel(file),
            message:
              `addresses the person's project folder: ${command.trim()}. ` +
              `A plugin's trigger runs what the plugin ships, from ${PLUGIN_ROOT_VARS.join(" / ")}.`,
          });
          continue;
        }
        if (!command.includes(".sh")) continue; // a trigger that just prints text runs no script
        if (/\bcapture-sweep\.sh\b/.test(command) && rel(file) !== SHARED_HOOKS && !NAMES_ITS_TOOL.test(command)) {
          findings.push({ file: rel(file), message: `${FAILS_ALONE}: runs capture-sweep.sh without naming its tool as DAZZER_TOOL=<word>: ${command.trim()}` });
        }

        // A command must address its script from a variable holding the plugin's own
        // folder. It may carry a default for a tool that hands over no variable at all -
        // without one, that tool prints a shell error on every single reply instead of
        // quietly doing nothing. The default is read THROUGH rather than treated as a
        // reason to skip: bailing out on it is what left this check blind to the one
        // command in the file it most needed to see.
        // Matched without its closing brace, so `${VAR}` and `${VAR:-default}` both count.
        // Sliced rather than string-replaced: a replace only touches the first brace it
        // finds, which reads as sanitisation and is not what is meant here.
        const opensWith = (v) => v.slice(0, -1);
        // Every place a root variable opens: a command may set one root from another before it
        // runs its script, as the hosts that hand a script no CLAUDE_PLUGIN_ROOT do.
        const opens = [];
        for (const v of PLUGIN_ROOT_VARS) {
          for (let at = command.indexOf(opensWith(v)); at !== -1; at = command.indexOf(opensWith(v), at + 1)) opens.push(at);
        }
        opens.sort((a, b) => a - b);

        if (opens.length === 0) {
          findings.push({
            file: rel(file),
            message:
              `runs a script from a path that only works on the machine it was written on: ${command.trim()}. ` +
              `Address it from one of ${PLUGIN_ROOT_VARS.join(" / ")}.`,
          });
          continue;
        }

        // Read from whichever variable this command actually used. Spelled as its own pattern
        // over one hard-coded name, the file a second tool reads sat outside this check
        // entirely and a script that does not exist could ship in it; spelled as a pattern
        // over any name, an unset variable would pass - the same wildcard the list above
        // exists to refuse. The script is the one a root opens onto, wherever that root sits.
        const scriptPath = opens.map((at) => command.slice(command.indexOf("}", at) + 1).match(/^\/[^\s"']+\.sh/)?.[0]).find(Boolean);
        if (!scriptPath) continue;
        const opensAt = opens[0];

        // Normally a trigger's script sits in its own plugin. One does not, and cannot: a
        // tool that needs its reminders in a plugin of their own still shares the one
        // end-of-reply script rather than carrying a second copy of it. Where the default
        // spells out a sibling plugin by name, that is the folder to look in - taken from
        // the command itself rather than from a list here, so a command claiming a folder
        // that does not exist is still refused.
        const ownDir = join(REPO_ROOT, rel(file).split("/").slice(0, 2).join("/"));
        const named = command.slice(opensAt).match(/plugins\/([A-Za-z0-9._-]+)/)?.[1];
        const namedDir = named === undefined ? undefined : join(REPO_ROOT, "plugins", named);
        const lookedIn = [ownDir, ...(namedDir === undefined ? [] : [namedDir])];

        if (!lookedIn.some((dir) => existsSync(join(dir, scriptPath)))) {
          findings.push({
            file: rel(file),
            message: `names ${scriptPath}, which does not exist in ${lookedIn.map(rel).join(" or ")}`,
          });
        }
      }
    }
  },
});
