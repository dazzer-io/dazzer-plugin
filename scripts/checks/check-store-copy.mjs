#!/usr/bin/env node
/**
 * @purpose Keeps the two store copies (written by scripts/generate.mjs from source/manifest.json's
 * `store`) what the stores that review by hand can take.
 *
 * store/dazzer/ is the open layout, an Agent Plugin (https://agent-plugins.org): plugin.json whose
 * $schema is exactly the Agent Plugins one, a name of lowercase letters, numbers, hyphens and periods,
 * at least one skills/<name>/SKILL.md, and mcp.json at its root. The directories that take it refuse a
 * plugin with hooks and take one remote server, so this copy never carries a hook or a script, and
 * never Anthropic's layout.
 *
 * The stores that read store/dazzer are settings, not code: each entry of source/manifest.json's
 * store.readers lists in refuses the fields of the open copy that store refuses or skips, each with the
 * vendor's own words (says) and the page they are on. A field is a file or folder from the copy's root
 * (hooks), or <json file>#<dotted key path> with * for any key (mcp.json#mcpServers.*.headers); the copy
 * carries it when that file or folder exists, or that key holds anything but an empty object, list or
 * string. Each one the copy carries is refused here, naming the store and quoting its words; a store
 * listed with no refuses list is refused too. A reader naming a copy (a key of store.folders) reads
 * that copy instead, and one naming a copy store.folders lacks is refused. A refusal with matches is a
 * text rule: every file under its field but images is read, a JSON file as its string values by key
 * path, any place its except list covers is skipped (a file, a folder, or a link field whose whole
 * value is one word), and each place a match (a regular expression, read with flags) finds is refused
 * naming the reader, the place and the match, quoting its words. A refusal without matches is a
 * presence rule, read in the open copy only. A new store, or a new rule of one, is one more entry
 * there and no code here.
 *
 * store/claude/ is Anthropic's layout: .claude-plugin/plugin.json naming its icon, the icon file, and
 * .mcp.json. Anthropic ties a listing to its folder for good, so this copy has its own folder, and it
 * is the whole plugin (docs/decisions/0008): the hooks module plugins/dazzer carries, each code file byte
 * for byte but for the sentences that say how to connect and sign in (source/words.json's
 * storeConnectLine and storeSignInLine in place of connectLine and signInLine), its types, a hooks
 * file that lists the module and nothing else, and the save reminder's words. Any other file that
 * runs something, a script, a command or code plugins/dazzer lacks, is refused here, and so is the
 * copy without its module. store/dazzer never gains any of it. Nor does any file of store/claude tell
 * a person to add a custom connector, or give the open address: beside the connection this copy
 * carries, either would make a second Dazzer.
 *
 * Both copies agree on name, version and the name of Dazzer's one server, which store/dazzer declares
 * at source/manifest.json's connection.url and store/claude at the address Dazzer serves Anthropic's
 * directory on, source/directory-facts.json's address (the same server and sign-in). Each carries a
 * licence and a README of at least 40 words, store/claude's with the example prompts and the
 * troubleshooting Anthropic's policy asks for, each manifest carries the listing fields its directory reads (store/claude an
 * https privacyPolicyUrl, store/dazzer the open listing's logo, composerIcon and https privacyPolicyURL), and
 * neither is ever offered in this repository's Claude store list, .claude-plugin/marketplace.json,
 * where a copy's own server would outrank the account's Dazzer connector and ask for a second sign-in
 * (docs/decisions/0003). The stores that review by hand list them; this repository's list never does.
 *
 * What is written about a copy says what the copy declares: while a copy declares Dazzer's server, its
 * README and manifest, and for the copy filed in Anthropic's directory (source/directory.json's
 * pluginPath) the filing page and its source, never say it declares, carries or has no server or
 * connection. The filing page once said the plugin declared no server of its own while store/claude's
 * .mcp.json declared Dazzer's (follow-up review of #69). Nor, while either copy declares it, do
 * README.md and the guides it links (docs/install.md, docs/how-it-works.md), nor any string in
 * tools.manifest.json (the install facts the web app reads), say no plugin here carries a connection:
 * they name the plugin that carries none. Each claim is read a paragraph at a time, so one wrapped
 * across lines is seen and reported at the line it starts on. The decision records keep the words of
 * their day and are not read.
 *
 * Held elsewhere, not here: their skills are the rulebook's bytes (check-rulebook-copy.mjs), and every
 * file in them is one the generator writes (node scripts/generate.mjs --check).
 */

import { statSync } from "node:fs";
import { join, relative } from "node:path";
import { REPO_ROOT, exists, read, readJson, rel, runGate, walk } from "./lib/gate.mjs";

/** A path that runs something: a hooks file or folder, a scripts folder, or a file a tool executes. */
const RUNS = /(^|\/)(hooks|scripts|bin)\/|(^|\/)hooks\.json$|\.(sh|bash|zsh|js|mjs|cjs|ts|tsx|jsx|py|rb|pl|ps1|bat|cmd)$/;
/** A file that names the program to run it, whatever its name. */
const SHEBANG = /^#!/;

/** The one plugin, whose module Anthropic's copy carries, and the module as a hooks file lists it. */
const PLUGIN = join(REPO_ROOT, "plugins", "dazzer");
const MODULE = "./recall.tsx";
/** The sentences the copy's module says in words of its own, by their names in source/words.json. */
const STORE_WORDS = [["connectLine", "storeConnectLine"], ["signInLine", "storeSignInLine"]];
/** What would give a person who added this copy a second Dazzer: a connector added by hand, or the open address. */
const SECOND_DAZZER = /custom connector|https:\/\/graph\.dazzer\.io\/mcp(?!\/directory\b)[^\s'"`)]*/i;
/** What Anthropic's copy carries of the plugin's module, against plugins/dazzer: the findings, and the files that may run. */
const wholePlugin = (copy, words, findings) => {
  const own = [...walk(join(PLUGIN, "hooks")).filter((file) => /\.tsx?$/.test(file)), join(PLUGIN, "types", "index.d.ts")].map((file) => relative(PLUGIN, file));
  const hooks = "hooks/hooks.json";
  if (!exists(copy.at(hooks)) || !exists(copy.at("hooks/recall.tsx"))) {
    findings.push({ file: rel(copy.dir), message: "the store copy carries no reminders: it holds no hooks module, so whoever adds Dazzer from Claude's store gets no reminder, no lookup before a message and no button" });
  }
  for (const path of own) {
    const said = STORE_WORDS.reduce((text, [here, store]) => text.replace(`'${words[here]}'`, () => `'${words[store]}'`), read(join(PLUGIN, path)));
    if (!exists(copy.at(path))) findings.push({ file: rel(copy.at(path)), message: "is missing, and plugins/dazzer's module needs it" });
    else if (read(copy.at(path)) !== said) findings.push({ file: rel(copy.at(path)), message: `differs from plugins/dazzer/${path} by more than the sentences on connecting and signing in (${STORE_WORDS.map(([, store]) => store).join(" and ")} in source/words.json)` });
  }
  if (exists(copy.at(hooks)) && JSON.stringify(readJson(copy.at(hooks), findings)) !== JSON.stringify({ modules: [MODULE] })) {
    findings.push({ file: rel(copy.at(hooks)), message: `holds more than its one module, ${MODULE}: the store copy runs no command, which Anthropic blocks or holds for a reviewer on every update` });
  }
  if (!exists(copy.at("prompts/capture-tap.txt"))) findings.push({ file: rel(copy.at("prompts/capture-tap.txt")), message: "is missing, and the module gives the save reminder from it" });
  for (const file of walk(copy.dir)) {
    const found = /\.(?:png|jpe?g)$/i.test(file) ? null : read(file).match(SECOND_DAZZER);
    if (found) findings.push({ file: rel(file), message: `says ${JSON.stringify(found[0])}, which would have a person add a second Dazzer beside the connection this copy carries` });
  }
  return new Set([hooks, ...own]);
};

/** True if any object anywhere in this JSON names hooks. */
const namesHooks = (value) => value !== null && typeof value === "object" && (Object.hasOwn(value, "hooks") || Object.values(value).some(namesHooks));

/** The value of the field with this id anywhere in source/directory.json. */
const fieldValue = (node, id) =>
  node !== null && typeof node === "object" ? (node.id === id ? node.value : Object.values(node).reduce((found, child) => found ?? fieldValue(child, id), undefined)) : undefined;

/** README words outside code blocks, as Anthropic's directory counts them. */
const proseWords = (text) => text.replace(/```[\s\S]*?```/g, " ").split(/\s+/).filter((word) => /\w/.test(word)).length;
const README_WORDS = 40;
/**
 * What Anthropic's Software Directory Policy asks a listing to say and no check of the directory's
 * reads: at least three working example prompts (its 3E), and how to troubleshoot (3C). Each section
 * of the README by its heading, and the fewest items it lists.
 */
const POLICY = "https://support.claude.com/en/articles/13145358-anthropic-software-directory-policy";
const README_SECTIONS = [
  { heading: "## Three things to try", items: 3, asks: "at least three working examples of prompts" },
  { heading: "## If something does not work", items: 1, asks: "how users can troubleshoot issues" },
];
const itemsUnder = (text, heading) => (text.split(`\n${heading}\n`)[1]?.split("\n## ")[0].match(/^- \S/gm) ?? []).length;
/** Anthropic's listing icon, as .claude-plugin/plugin.json names it. */
const ICON = "./.claude-plugin/icon.png";
/** A privacy policy link the directories take: an https address. */
const HTTPS = /^https:\/\/\S+$/;

/** The Agent Plugins manifest schema, the one a reader of the layout takes its semantics from. */
const AGENT_PLUGINS_SCHEMA = "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json";
/** The open copy's skills: each skills/<name>/SKILL.md. */
const skillsOf = (copy) => walk(copy.at("skills")).filter((file) => /\/skills\/[^/]+\/SKILL\.md$/.test(file));
/** The Agent Plugins layout the open copy is (https://agent-plugins.org): the findings it makes on it. */
const agentPlugin = (open) => [
  ...(open.doc?.$schema !== AGENT_PLUGINS_SCHEMA
    ? [{ file: rel(open.at(open.manifest)), message: `an Agent Plugin's plugin.json has $schema exactly ${AGENT_PLUGINS_SCHEMA}, and this one's is ${JSON.stringify(open.doc?.$schema)}` }]
    : []),
  ...(!/^[a-z0-9.-]+$/.test(typeof open.doc?.name === "string" ? open.doc.name : "")
    ? [{ file: rel(open.at(open.manifest)), message: `an Agent Plugin's name is lowercase letters, numbers, hyphens and periods only, and this one is ${JSON.stringify(open.doc?.name)}` }]
    : []),
  ...(skillsOf(open).length === 0 ? [{ file: rel(open.at("skills")), message: "an Agent Plugin's skills are read from skills/<name>/SKILL.md, and the copy has none" }] : []),
  ...(!exists(open.at(open.servers)) ? [{ file: rel(open.at(open.servers)), message: "an Agent Plugin's servers are read from mcp.json at its root, and the copy has none" }] : []),
];
/** The values at a dotted key path, * standing for any key. */
const valuesAt = (node, [key, ...rest]) =>
  key === undefined ? [node] : node !== null && typeof node === "object" ? (key === "*" ? Object.values(node) : Object.hasOwn(node, key) ? [node[key]] : []).flatMap((child) => valuesAt(child, rest)) : [];
/** What a copy carries in a key: anything but an empty object, list or string. */
const held = (value) => value !== "" && !(value !== null && typeof value === "object" && Object.keys(value).length === 0);
/** Whether the copy in this folder carries the field: a file or folder from its root, or <json file>#<key path>. */
const carries = (dir, field) => {
  const [path, keys] = field.split("#");
  if (keys === undefined) return exists(join(dir, path));
  return exists(join(dir, path)) && valuesAt(readJson(join(dir, path)), keys.split(".")).some(held);
};
/** Each text under a field of a copy, with where it is: a file's whole text, or each string of a JSON
 * file by its key path, keys not being text. Images are not text. */
const textsOf = (dir, field) => {
  const base = join(dir, field);
  const files = !exists(base) ? [] : statSync(base).isDirectory() ? walk(base) : [base];
  return files
    .filter((file) => !/\.(?:png|jpe?g|gif|webp|ico|svg)$/i.test(file))
    .flatMap((file) => (file.endsWith(".json") ? strings(readJson(file) ?? {}).map(([at, text]) => [`${relative(dir, file)}#${at}`, text]) : [[relative(dir, file), read(file)]]));
};
/** Whether an exception covers this place: a file or folder, or <json file>#<key path> with * for any
 * key, which covers a link field only while its whole value is one word, the address. */
const covers = (spot, where, text) => {
  const [[file, keys], [at, path = ""]] = [spot.split("#"), where.split("#")];
  if (at !== file && !at.startsWith(`${file}/`)) return false;
  if (keys === undefined) return true;
  const [want, got] = [keys.split("."), path.split(".")];
  return want.length === got.length && want.every((key, i) => key === "*" || key === got[i]) && !/\s/.test(text);
};
/** A sentence saying a plugin has no server or connection of its own. */
const DENIES_SERVER =
  /\b(?:declares|carries|contains|has|holds|adds|opens|ships|includes)\s+no\s+(?:(?:MCP|remote|connector)\s+)?(?:server|connection|connector)s?\b|\b(?:does\s+not|doesn['’]t)\s+(?:declare|carry|have|include|add)\s+(?:a|any)\s+(?:(?:MCP|remote|connector)\s+)?(?:server|connection|connector)s?\b|\bno\s+(?:server|connection|connector)\s+of\s+its\s+own\b|\bwithout\s+(?:a|any|its\s+own)\s+(?:MCP\s+)?(?:server|connection|connector)\b/i;

/** An unqualified claim that no plugin in this repository has a server or connection. */
const NO_PLUGIN_SERVER = /\bno\s+plugins?(?:\s+here)?\s+(?:carries|carry|declares|declare|touches|touch|has|have|holds|adds|opens|ships)\s+(?:a|any)\s+(?:MCP\s+)?(?:server|connection|connector)s?\b/i;
/** README.md and the guides it links, which speak of every plugin here. */
const GUIDES = ["README.md", "docs/install.md", "docs/how-it-works.md"];
/** The install facts the web app reads. */
const INSTALL_FACTS = "tools.manifest.json";

/** Each place this claim is made, read a paragraph at a time so one wrapped across lines is still
 * seen, with the line it starts on. */
const claims = (text, claim) => {
  const found = [];
  const anywhere = new RegExp(claim.source, `${claim.flags}g`);
  let at = 0;
  // Split keeps the blank-line separators, so `at` stays the paragraph's offset in the whole text.
  for (const part of text.split(/(\n[ \t]*\n)/)) {
    for (const match of part.matchAll(anywhere)) found.push({ n: text.slice(0, at + match.index).split("\n").length, said: match[0].replace(/\s+/g, " ") });
    at += part.length;
  }
  return found;
};

/** Every string in this JSON, with the path of keys that holds it. */
const strings = (value, at = "") =>
  typeof value === "string" ? [[at, value]] : value !== null && typeof value === "object" ? Object.entries(value).flatMap(([key, child]) => strings(child, at ? `${at}.${key}` : key)) : [];

runGate({
  id: "store-copy",
  purpose: "Anthropic's store copy is the whole plugin with no script and no command, the open copy runs nothing, each holds its layout with Dazzer's one server, what is written about each says so, and neither is in the Claude store list.",
  rule: "store/dazzer holds plugin.json and mcp.json as an Agent Plugin and carries no field a reader in store.readers refuses, no copy holds text a reader of it refuses, every reader there lists what it refuses and reads a copy store.folders names, store/claude holds .claude-plugin/plugin.json, its icon and .mcp.json, both name the same plugin, version and one Dazzer server, each names its directory's listing icon and https privacy link, store/claude holds plugins/dazzer's module but for the sentences on connecting and signing in, lists it alone, and holds no other file that runs and no way to a second Dazzer, store/dazzer holds no hook or script, no listing, filing page, README, guide or install fact says a copy, or every plugin here, has no server while one declares it, and .claude-plugin/marketplace.json offers neither",
  assert(findings) {
    const manifest = readJson(join(REPO_ROOT, "source", "manifest.json"), findings);
    if (manifest === undefined) return;
    const folders = manifest.store?.folders;
    if (typeof folders?.open !== "string" || typeof folders?.claude !== "string") {
      findings.push({ file: "source/manifest.json", message: "names no store folders (store.folders.open and store.folders.claude), so there is no store copy to read" });
      return;
    }

    // Each copy: its layout's manifest and its one server, at the address that copy is filed for.
    const factsFile = join(REPO_ROOT, "source", "directory-facts.json");
    const directoryAddress = exists(factsFile) ? readJson(factsFile, findings)?.address : undefined;
    const words = readJson(join(REPO_ROOT, "source", "words.json"), findings) ?? {};
    const copies = [
      { dir: join(REPO_ROOT, folders.open), manifest: "plugin.json", servers: "mcp.json", type: "streamable-http", url: manifest.connection?.url, from: "source/manifest.json's connection" },
      { dir: join(REPO_ROOT, folders.claude), manifest: ".claude-plugin/plugin.json", servers: ".mcp.json", type: "http", url: directoryAddress, from: "source/directory-facts.json's directory address" },
    ].map((copy) => {
      const at = (path) => join(copy.dir, path);
      const isClaude = copy.dir === join(REPO_ROOT, folders.claude);
      const module = isClaude ? wholePlugin({ ...copy, at }, words, findings) : new Set();
      for (const file of walk(copy.dir)) {
        const path = relative(copy.dir, file);
        if (!module.has(path) && (RUNS.test(path) || SHEBANG.test(read(file).slice(0, 2)))) {
          const why = isClaude ? "Anthropic's copy runs plugins/dazzer's module and nothing else" : "the directories that take the open copy refuse a plugin with hooks";
          findings.push({ file: rel(file), message: `the store copy carries a hook or a script: ${why}` });
        }
      }
      for (const path of [copy.manifest, copy.servers, "LICENSE"]) {
        if (!exists(at(path))) {
          findings.push({ file: rel(at(path)), message: path === "LICENSE" ? "is missing, and the stores list no plugin without a licence" : "is missing, so the store that reads this layout cannot take the copy" });
        }
      }
      const readme = exists(at("README.md")) ? proseWords(read(at("README.md"))) : 0;
      if (readme < README_WORDS) {
        findings.push({ file: rel(at("README.md")), message: `holds ${readme} words outside code blocks, and a store listing needs a README of at least ${README_WORDS}, the floor of Anthropic's directory` });
      }
      for (const { heading, items, asks } of isClaude && exists(at("README.md")) ? README_SECTIONS : []) {
        const listed = itemsUnder(read(at("README.md")), heading);
        if (listed < items) findings.push({ file: rel(at("README.md")), message: `lists ${listed} under "${heading}", not at least ${items}: Anthropic's directory asks for ${asks} (${POLICY})` });
      }
      const doc = exists(at(copy.manifest)) ? readJson(at(copy.manifest), findings) : undefined;
      const servers = exists(at(copy.servers)) ? Object.entries(readJson(at(copy.servers), findings)?.mcpServers ?? {}) : [];
      if (doc !== undefined && namesHooks(doc)) findings.push({ file: rel(at(copy.manifest)), message: "names hooks, and a copy's manifest names none: Claude Code finds hooks/hooks.json by itself, and the open copy has no hooks" });
      if (exists(at(copy.servers))) {
        if (servers.length !== 1) {
          findings.push({ file: rel(at(copy.servers)), message: `declares ${servers.length} servers; the store copy declares Dazzer's one, and the directories take one` });
        }
        for (const [key, server] of servers) {
          if (server?.url !== copy.url || key !== manifest.connection?.name) {
            findings.push({ file: rel(at(copy.servers)), message: `declares ${server?.url} as "${key}", and ${copy.from} is ${copy.url} as "${manifest.connection?.name}"` });
          }
          if (server?.type !== copy.type) findings.push({ file: rel(at(copy.servers)), message: `gives its server type ${JSON.stringify(server?.type)}, and this layout's is "${copy.type}"` });
        }
      }
      return { ...copy, at, doc, entries: servers, server: servers.length === 1 ? `${servers[0][0]} ${servers[0][1]?.url}` : undefined };
    });
    const [open, claude] = copies;

    // The Agent Plugins layout, and each field a reader in store.readers refuses or skips, refused in
    // the open copy with that reader's own words.
    findings.push(...agentPlugin(open));
    for (const reader of [].concat(manifest.store?.readers ?? [])) {
      const refuses = [].concat(reader?.refuses ?? []);
      const copy = reader?.copy ?? "open";
      if (typeof folders[copy] !== "string") {
        findings.push({ file: "source/manifest.json", message: `store.readers gives ${JSON.stringify(reader?.name)} the copy ${JSON.stringify(reader?.copy)}, which store.folders does not name, so nothing says what that reader reads` });
        continue;
      }
      if (refuses.length === 0) findings.push({ file: "source/manifest.json", message: `store.readers names ${JSON.stringify(reader?.name)} with no refuses list, so nothing says what of the open copy it refuses` });
      for (const refusal of refuses) {
        if (typeof refusal?.field !== "string" || typeof refusal?.says !== "string" || !HTTPS.test(refusal?.page ?? "")) {
          findings.push({ file: "source/manifest.json", message: `store.readers gives ${JSON.stringify(reader?.name)} a refusal without its field, the vendor's words or its https page: ${JSON.stringify(refusal)}` });
        } else if (refusal.matches !== undefined) {
          for (const [where, text] of textsOf(join(REPO_ROOT, folders[copy]), refusal.field)) {
            if ([].concat(refusal.except ?? []).some((spot) => covers(spot, where, text))) continue;
            const found = [].concat(refusal.matches).map((source) => text.match(new RegExp(source, refusal.flags ?? ""))).find(Boolean);
            if (found) findings.push({ file: rel(join(REPO_ROOT, folders[copy], where.split("#")[0])), message: `${reader.name} refuses ${JSON.stringify(found[0])} in ${where}: "${refusal.says}" (${refusal.page})` });
          }
        } else if (copy === "open" && carries(open.dir, refusal.field)) {
          findings.push({ file: rel(open.at(refusal.field.split("#")[0])), message: `${reader.name} refuses or skips ${refusal.field} in the open copy: "${refusal.says}" (${refusal.page})` });
        }
      }
    }

    // Anthropic's layout lives in store/claude, whose listing carries the reminders; left in the open
    // copy it would tie Anthropic's listing to a folder that never may.
    for (const path of [".claude-plugin", ".mcp.json"]) {
      if (exists(open.at(path))) findings.push({ file: rel(open.at(path)), message: `Anthropic's layout belongs in ${folders.claude}, the folder its listing is tied to; the open copy never holds it` });
    }

    // The two copies are one plugin.
    if (open.doc && claude.doc) {
      for (const key of ["name", "version"]) {
        if (open.doc[key] !== claude.doc[key]) {
          findings.push({ file: rel(claude.at(claude.manifest)), message: `the two copies disagree on ${key}: ${JSON.stringify(claude.doc[key])} here, ${JSON.stringify(open.doc[key])} in ${rel(open.at(open.manifest))}` });
        }
      }
    }
    // One server by name; each copy's address is held above.
    if (open.server && claude.server && open.entries[0][0] !== claude.entries[0][0]) {
      findings.push({ file: rel(claude.at(claude.servers)), message: `the two copies disagree on the server: ${claude.server} here, ${open.server} in ${rel(open.at(open.servers))}` });
    }

    // Anthropic's layout names its listing icon at .claude-plugin/icon.png, the one place its directory
    // takes it (Anthropic's directory check of 4 Dec 2026, its N4), and the file is there.
    if (claude.doc && claude.doc.icon !== ICON) {
      findings.push({ file: rel(claude.at(claude.manifest)), message: `Anthropic's layout names no icon at ${ICON} ("icon" is ${JSON.stringify(claude.doc.icon)}), so its directory lists the copy with no Dazzer logo` });
    }
    if (!exists(claude.at(ICON))) findings.push({ file: rel(claude.at(ICON)), message: "Anthropic's layout has no icon file, so its directory lists the copy with no Dazzer logo" });

    // The listing fields each directory reads from the copy's own manifest: Anthropic's privacy link,
    // and the open listing's logo, composer icon and privacy link.
    if (claude.doc && !HTTPS.test(claude.doc.privacyPolicyUrl ?? "")) {
      findings.push({ file: rel(claude.at(claude.manifest)), message: `Anthropic's layout gives no https privacy policy link ("privacyPolicyUrl" is ${JSON.stringify(claude.doc.privacyPolicyUrl)}), so its listing has no privacy policy to show` });
    }
    const listing = open.doc?.extensions?.["com.openai"]?.interface;
    for (const [key, shape] of [["logo", /\S/], ["composerIcon", /\S/], ["privacyPolicyURL", HTTPS]]) {
      if (open.doc && !shape.test(typeof listing?.[key] === "string" ? listing[key] : "")) {
        findings.push({ file: rel(open.at(open.manifest)), message: `the open copy's listing has no ${key} (extensions."com.openai".interface.${key} is ${JSON.stringify(listing?.[key])}), and its directory reads it from there` });
      }
    }

    // What is written about a copy never denies the server it declares.
    const directory = join(REPO_ROOT, "source", "directory.json");
    const filedAt = exists(directory) ? fieldValue(readJson(directory, findings), "pluginPath") : undefined;
    const filed = copies.find((copy) => rel(copy.dir) === filedAt);
    const writings = copies.flatMap((copy) => [[copy, copy.at("README.md")], [copy, copy.at(copy.manifest)]]);
    if (filed) writings.push([filed, directory], [filed, join(REPO_ROOT, "docs", "submission", "anthropic.md")]);
    for (const [copy, file] of writings) {
      if (copy.server === undefined || !exists(file)) continue;
      for (const { n, said } of claims(read(file), DENIES_SERVER)) {
        findings.push({ file: rel(file), line: n, message: `says "${said}" of the plugin, and ${rel(copy.at(copy.servers))} declares Dazzer's server (${copy.server}): say what the copy declares` });
      }
    }

    // The front page and its guides never say no plugin here has a connection while a copy declares one.
    const declaring = copies.find((copy) => copy.server !== undefined);
    for (const path of declaring ? GUIDES : []) {
      const file = join(REPO_ROOT, path);
      if (!exists(file)) continue;
      for (const { n, said } of claims(read(file), NO_PLUGIN_SERVER)) {
        findings.push({ file: path, line: n, message: `says "${said}", and ${rel(declaring.at(declaring.servers))} declares Dazzer's server (${declaring.server}): name the plugin that carries none` });
      }
    }
    const facts = join(REPO_ROOT, INSTALL_FACTS);
    for (const [key, text] of declaring && exists(facts) ? strings(readJson(facts, findings)) : []) {
      for (const { said } of claims(text, NO_PLUGIN_SERVER)) {
        findings.push({ file: INSTALL_FACTS, message: `${key} says "${said}", and ${rel(declaring.at(declaring.servers))} declares Dazzer's server (${declaring.server}): name the plugin that carries none` });
      }
    }

    // Never offered in this repository's Claude store list.
    const market = join(REPO_ROOT, ".claude-plugin", "marketplace.json");
    for (const entry of readJson(market, findings)?.plugins ?? []) {
      if (JSON.stringify(entry?.source ?? "").includes("store/")) {
        findings.push({ file: rel(market), message: `a store copy is offered in the Claude store list as ${JSON.stringify(entry?.name)}: there its own server would outrank the account's Dazzer connector and ask for a second sign-in` });
      }
    }
  },
});
