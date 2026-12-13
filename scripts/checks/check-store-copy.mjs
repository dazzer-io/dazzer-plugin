#!/usr/bin/env node
/**
 * @purpose Keeps the two store copies (written by scripts/generate.mjs from source/manifest.json's
 * `store`) what the stores that review by hand can take.
 *
 * store/dazzer/ is the open layout for OpenAI's plugin directory, VS Code's default list and Kiro's
 * registry: plugin.json and mcp.json at its root. OpenAI's directory refuses a plugin with hooks and
 * takes one remote server, so this copy never carries a hook or a script, and never Anthropic's layout.
 *
 * Four readers take store/dazzer by rules of their own, each named in source/manifest.json's
 * store.readers with the vendor pages its rule is read from, and each held here by one rule whose
 * refusal names it (READERS below): OpenAI, no lifecycle hooks and no app references
 * (./apps/.app.json); VS Code, a plugin.json whose $schema is exactly the Agent Plugins one and a name of
 * lowercase letters, numbers, hyphens and periods; Grok Build, at least one skills/<name>/SKILL.md and
 * mcp.json at the root; Perplexity, at least one skill or a connector it takes (an https server of type
 * streamable-http, http or sse with no fixed headers; it skips a server that requires them, as Dazzer's
 * does). A reader the manifest names with no rule here, or a rule whose reader it does not name, is
 * refused, so the two stay one set.
 *
 * store/claude/ is Anthropic's layout: .claude-plugin/plugin.json naming its icon, the icon file, and
 * .mcp.json. Anthropic ties a listing to its folder for good, so this copy has its own folder: it is
 * filed without the reminders now and MAY gain them after Verified, as an ordinary update in the same
 * folder. Until that update, a hook or a script here is refused as well; the update lifts the
 * refusal for store/claude only, here, and store/dazzer never gains them.
 *
 * Both copies agree on name, version and Dazzer's one server, each carries a licence and a README of
 * at least 40 words, each manifest carries the listing fields its directory reads (store/claude an
 * https privacyPolicyUrl, store/dazzer OpenAI's logo, composerIcon and https privacyPolicyURL), and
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

import { join } from "node:path";
import { REPO_ROOT, exists, read, readJson, rel, runGate, walk } from "./lib/gate.mjs";

/** A path that runs something: a hooks file or folder, a scripts folder, or a file a tool executes. */
const RUNS = /(^|\/)(hooks|scripts)\/|(^|\/)hooks\.json$|\.(sh|bash|zsh|js|mjs|cjs|ts|tsx|py)$/;

/** True if any object anywhere in this JSON names hooks. */
const namesHooks = (value) => value !== null && typeof value === "object" && (Object.hasOwn(value, "hooks") || Object.values(value).some(namesHooks));

/** The value of the field with this id anywhere in source/directory.json. */
const fieldValue = (node, id) =>
  node !== null && typeof node === "object" ? (node.id === id ? node.value : Object.values(node).reduce((found, child) => found ?? fieldValue(child, id), undefined)) : undefined;

/** README words outside code blocks, as Anthropic's directory counts them. */
const proseWords = (text) => text.replace(/```[\s\S]*?```/g, " ").split(/\s+/).filter((word) => /\w/.test(word)).length;
const README_WORDS = 40;
/** Anthropic's listing icon, as .claude-plugin/plugin.json names it. */
const ICON = "./.claude-plugin/icon.png";
/** A privacy policy link the directories take: an https address. */
const HTTPS = /^https:\/\/\S+$/;

/** The Agent Plugins manifest schema, the one VS Code reads Agent Plugins semantics from. */
const AGENT_PLUGINS_SCHEMA = "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json";
/** OpenAI's app references file, from the plugin's root. */
const APP_REFERENCES = "./apps/.app.json";
/** The open copy's skills: each skills/<name>/SKILL.md. */
const skillsOf = (copy) => walk(copy.at("skills")).filter((file) => /\/skills\/[^/]+\/SKILL\.md$/.test(file));
/** Each reader of store/dazzer and its rule: the findings it makes on the open copy, each naming it. */
const READERS = {
  OpenAI: (open) => [
    ...walk(open.dir)
      .filter((file) => /(^|\/)hooks(\/|\.json$)/.test(rel(file).slice(rel(open.dir).length + 1)))
      .map((file) => ({ file: rel(file), message: "OpenAI cannot take a plugin with lifecycle hooks" })),
    ...(open.doc !== undefined && namesHooks(open.doc) ? [{ file: rel(open.at(open.manifest)), message: "OpenAI cannot take a plugin with lifecycle hooks" }] : []),
    ...(exists(open.at(APP_REFERENCES)) ? [{ file: rel(open.at(APP_REFERENCES)), message: `OpenAI cannot take a plugin with app references (${APP_REFERENCES})` }] : []),
  ],
  "VS Code": (open) => [
    ...(open.doc?.$schema !== AGENT_PLUGINS_SCHEMA
      ? [{ file: rel(open.at(open.manifest)), message: `VS Code reads Agent Plugins only from a plugin.json whose $schema is exactly ${AGENT_PLUGINS_SCHEMA}, and this one's is ${JSON.stringify(open.doc?.$schema)}` }]
      : []),
    ...(!/^[a-z0-9.-]+$/.test(typeof open.doc?.name === "string" ? open.doc.name : "")
      ? [{ file: rel(open.at(open.manifest)), message: `VS Code takes an Agent Plugins name of lowercase letters, numbers, hyphens and periods only, and this one is ${JSON.stringify(open.doc?.name)}` }]
      : []),
  ],
  "Grok Build": (open) => [
    ...(skillsOf(open).length === 0 ? [{ file: rel(open.at("skills")), message: "Grok Build reads an Agent Plugin's skills from skills/<name>/SKILL.md, and the copy has none" }] : []),
    ...(!exists(open.at(open.servers)) ? [{ file: rel(open.at(open.servers)), message: "Grok Build reads an Agent Plugin's servers from mcp.json at its root, and the copy has none" }] : []),
  ],
  Perplexity: (open) =>
    skillsOf(open).length === 0 &&
    !open.entries.some(([, server]) => HTTPS.test(server?.url ?? "") && ["streamable-http", "http", "sse"].includes(server?.type) && Object.keys(server?.headers ?? {}).length === 0)
      ? [{ file: rel(open.dir), message: "Perplexity takes a plugin only with at least one skill or a connector it takes (an https server of type streamable-http, http or sse with no fixed headers), and the copy has neither" }]
      : [],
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
  purpose: "The store copies carry no reminders today, each holds its layout with Dazzer's one server, what is written about each says so, and neither is in the Claude store list.",
  rule: "store/dazzer holds plugin.json and mcp.json and meets each reader's rule store.readers names (OpenAI, VS Code, Grok Build, Perplexity), store/claude holds .claude-plugin/plugin.json, its icon and .mcp.json, both name the same plugin, version and one Dazzer server, each names its directory's listing icon and https privacy link, neither holds a hook or script, no listing, filing page, README, guide or install fact says a copy, or every plugin here, has no server while one declares it, and .claude-plugin/marketplace.json offers neither",
  assert(findings) {
    const manifest = readJson(join(REPO_ROOT, "source", "manifest.json"), findings);
    if (manifest === undefined) return;
    const folders = manifest.store?.folders;
    if (typeof folders?.open !== "string" || typeof folders?.claude !== "string") {
      findings.push({ file: "source/manifest.json", message: "names no store folders (store.folders.open and store.folders.claude), so there is no store copy to read" });
      return;
    }

    // Each copy: its layout's manifest and its one server.
    const copies = [
      { dir: join(REPO_ROOT, folders.open), manifest: "plugin.json", servers: "mcp.json", type: "streamable-http" },
      { dir: join(REPO_ROOT, folders.claude), manifest: ".claude-plugin/plugin.json", servers: ".mcp.json", type: "http" },
    ].map((copy) => {
      const at = (path) => join(copy.dir, path);
      for (const file of walk(copy.dir)) {
        if (RUNS.test(rel(file).slice(rel(copy.dir).length + 1))) {
          findings.push({ file: rel(file), message: "the store copy carries a hook or a script: OpenAI's plugin directory refuses a plugin with hooks, and neither copy runs anything on a person's computer before Verified" });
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
      const doc = exists(at(copy.manifest)) ? readJson(at(copy.manifest), findings) : undefined;
      const servers = exists(at(copy.servers)) ? Object.entries(readJson(at(copy.servers), findings)?.mcpServers ?? {}) : [];
      if (doc !== undefined && namesHooks(doc)) findings.push({ file: rel(at(copy.manifest)), message: "names hooks: the store copy carries a hook or a script" });
      if (exists(at(copy.servers))) {
        if (servers.length !== 1) {
          findings.push({ file: rel(at(copy.servers)), message: `declares ${servers.length} servers; the store copy declares Dazzer's one, and OpenAI's directory takes one` });
        }
        for (const [key, server] of servers) {
          if (server?.url !== manifest.connection?.url || key !== manifest.connection?.name) {
            findings.push({ file: rel(at(copy.servers)), message: `declares ${server?.url} as "${key}", and source/manifest.json's connection is ${manifest.connection?.url} as "${manifest.connection?.name}"` });
          }
          if (server?.type !== copy.type) findings.push({ file: rel(at(copy.servers)), message: `gives its server type ${JSON.stringify(server?.type)}, and this layout's is "${copy.type}"` });
        }
      }
      return { ...copy, at, doc, entries: servers, server: servers.length === 1 ? `${servers[0][0]} ${servers[0][1]?.url}` : undefined };
    });
    const [open, claude] = copies;

    // Each reader of the open copy by its own rule, and the readers the manifest names and the rules
    // here one set.
    const named = [].concat(manifest.store?.readers ?? []).map((reader) => reader?.name);
    for (const name of named.filter((name) => !Object.hasOwn(READERS, name))) {
      findings.push({ file: "source/manifest.json", message: `store.readers names ${JSON.stringify(name)}, and check-store-copy holds no rule for that reader` });
    }
    for (const [name, rule] of Object.entries(READERS)) {
      if (!named.includes(name)) findings.push({ file: "source/manifest.json", message: `check-store-copy holds a rule for ${name}, and store.readers does not name that reader` });
      findings.push(...rule(open));
    }

    // Anthropic's layout lives in store/claude, whose listing may gain the reminders; left in the open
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
    if (open.server && claude.server && open.server !== claude.server) {
      findings.push({ file: rel(claude.at(claude.servers)), message: `the two copies disagree on the server: ${claude.server} here, ${open.server} in ${rel(open.at(open.servers))}` });
    }

    // Anthropic's layout names its listing icon at .claude-plugin/icon.png, the one place its directory
    // takes it (Anthropic's directory check of 4 Dec 2026, its N4), and the file is there.
    if (claude.doc && claude.doc.icon !== ICON) {
      findings.push({ file: rel(claude.at(claude.manifest)), message: `Anthropic's layout names no icon at ${ICON} ("icon" is ${JSON.stringify(claude.doc.icon)}), so its directory lists the copy with no Dazzer logo` });
    }
    if (!exists(claude.at(ICON))) findings.push({ file: rel(claude.at(ICON)), message: "Anthropic's layout has no icon file, so its directory lists the copy with no Dazzer logo" });

    // The listing fields each directory reads from the copy's own manifest: Anthropic's privacy link,
    // and OpenAI's logo, composer icon and privacy link.
    if (claude.doc && !HTTPS.test(claude.doc.privacyPolicyUrl ?? "")) {
      findings.push({ file: rel(claude.at(claude.manifest)), message: `Anthropic's layout gives no https privacy policy link ("privacyPolicyUrl" is ${JSON.stringify(claude.doc.privacyPolicyUrl)}), so its listing has no privacy policy to show` });
    }
    const listing = open.doc?.extensions?.["com.openai"]?.interface;
    for (const [key, shape] of [["logo", /\S/], ["composerIcon", /\S/], ["privacyPolicyURL", HTTPS]]) {
      if (open.doc && !shape.test(typeof listing?.[key] === "string" ? listing[key] : "")) {
        findings.push({ file: rel(open.at(open.manifest)), message: `OpenAI's listing has no ${key} (extensions."com.openai".interface.${key} is ${JSON.stringify(listing?.[key])}), and its directory reads it from there` });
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
