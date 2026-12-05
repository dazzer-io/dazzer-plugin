#!/usr/bin/env node
/**
 * @purpose Keeps the store copy (store/<name>/, written by scripts/generate.mjs from
 * source/manifest.json's `store`, D136) what the stores that review by hand can take: OpenAI's plugin
 * directory refuses a plugin with hooks and takes one remote server, VS Code's default list and Kiro's
 * registry read plugin.json and mcp.json at the plugin's root, and Anthropic's layout of the same
 * plugin reads .claude-plugin/plugin.json and .mcp.json. So the copy carries no hook and no script,
 * both layouts are there and agree on name, version and Dazzer's one server, Anthropic's names its icon
 * and carries the file, a licence and a README of at least 40 words, and it is never offered in
 * the Claude store, where a plugin's own server outranks the account's Dazzer connector and asks for a
 * second sign-in (docs/decisions/0003).
 *
 * Held elsewhere, not here: its skills are the rulebook's bytes (check-rulebook-copy.mjs), and every
 * file in it is one the generator writes (node scripts/generate.mjs --check).
 */

import { join } from "node:path";
import { REPO_ROOT, exists, read, readJson, rel, runGate, walk } from "./lib/gate.mjs";

/** A path that runs something: a hooks file or folder, a scripts folder, or a file a tool executes. */
const RUNS = /(^|\/)(hooks|scripts)\/|(^|\/)hooks\.json$|\.(sh|bash|zsh|js|mjs|cjs|ts|tsx|py)$/;

/** True if any object anywhere in this JSON names hooks. */
const namesHooks = (value) => value !== null && typeof value === "object" && (Object.hasOwn(value, "hooks") || Object.values(value).some(namesHooks));

/** README words outside code blocks, as Anthropic's directory counts them. */
const proseWords = (text) => text.replace(/```[\s\S]*?```/g, " ").split(/\s+/).filter((word) => /\w/.test(word)).length;
const README_WORDS = 40;
/** Anthropic's listing icon, as .claude-plugin/plugin.json names it. */
const ICON = "./.claude-plugin/icon.png";

runGate({
  id: "store-copy",
  purpose: "The store copy carries no reminders, holds both layouts with Dazzer's one server, and is never in the Claude store.",
  rule: "store/<name> holds no hook or script, plugin.json, mcp.json, .claude-plugin/plugin.json and .mcp.json each name the same plugin, version and one Dazzer server, and .claude-plugin/marketplace.json never offers it",
  assert(findings) {
    const manifest = readJson(join(REPO_ROOT, "source", "manifest.json"), findings);
    if (manifest === undefined) return;
    const name = manifest.store?.plugin;
    if (typeof name !== "string") {
      findings.push({ file: "source/manifest.json", message: "has no store.plugin, so there is no store copy to read" });
      return;
    }
    const dir = join(REPO_ROOT, "store", name);
    const at = (path) => join(dir, path);

    for (const file of walk(dir)) {
      const path = rel(file).slice(`store/${name}/`.length);
      if (RUNS.test(path)) {
        findings.push({ file: rel(file), message: "the store copy carries a hook or a script: OpenAI's plugin directory refuses a plugin with hooks, and the copy runs nothing on a person's computer" });
      }
    }

    // Each layout: its manifest and its one server.
    const layouts = [
      { manifest: "plugin.json", servers: "mcp.json", type: "streamable-http" },
      { manifest: ".claude-plugin/plugin.json", servers: ".mcp.json", type: "http" },
    ].map((layout) => {
      for (const path of [layout.manifest, layout.servers]) {
        if (!exists(at(path))) findings.push({ file: rel(at(path)), message: "is missing, so the store that reads this layout cannot take the copy" });
      }
      const doc = exists(at(layout.manifest)) ? readJson(at(layout.manifest), findings) : undefined;
      const servers = exists(at(layout.servers)) ? Object.entries(readJson(at(layout.servers), findings)?.mcpServers ?? {}) : [];
      if (doc !== undefined && namesHooks(doc)) findings.push({ file: rel(at(layout.manifest)), message: "names hooks: the store copy carries a hook or a script" });
      if (exists(at(layout.servers))) {
        if (servers.length !== 1) {
          findings.push({ file: rel(at(layout.servers)), message: `declares ${servers.length} servers; the store copy declares Dazzer's one, and OpenAI's directory takes one` });
        }
        for (const [key, server] of servers) {
          if (server?.url !== manifest.connection?.url || key !== manifest.connection?.name) {
            findings.push({ file: rel(at(layout.servers)), message: `declares ${server?.url} as "${key}", and source/manifest.json's connection is ${manifest.connection?.url} as "${manifest.connection?.name}"` });
          }
          if (server?.type !== layout.type) findings.push({ file: rel(at(layout.servers)), message: `gives its server type ${JSON.stringify(server?.type)}, and this layout's is "${layout.type}"` });
        }
      }
      return { ...layout, doc, server: servers.length === 1 ? `${servers[0][0]} ${servers[0][1]?.url}` : undefined };
    });

    // The two layouts are one plugin.
    const [open, claude] = layouts;
    if (open.doc && claude.doc) {
      for (const key of ["name", "version"]) {
        if (open.doc[key] !== claude.doc[key]) {
          findings.push({ file: rel(at(claude.manifest)), message: `the two layouts disagree on ${key}: ${JSON.stringify(claude.doc[key])} here, ${JSON.stringify(open.doc[key])} in ${open.manifest}` });
        }
      }
    }
    if (open.server && claude.server && open.server !== claude.server) {
      findings.push({ file: rel(at(claude.servers)), message: `the two layouts disagree on the server: ${claude.server} here, ${open.server} in ${open.servers}` });
    }

    // Anthropic's layout names its listing icon at .claude-plugin/icon.png, the one place its directory
    // takes it (code.claude.com/docs/en/plugins-reference), and the file is there.
    if (claude.doc && claude.doc.icon !== ICON) {
      findings.push({ file: rel(at(claude.manifest)), message: `Anthropic's layout names no icon at ${ICON} ("icon" is ${JSON.stringify(claude.doc.icon)}), so its directory lists the copy with no Dazzer logo` });
    }
    if (!exists(at(ICON))) findings.push({ file: rel(at(ICON)), message: "Anthropic's layout has no icon file, so its directory lists the copy with no Dazzer logo" });

    // Anthropic's layout needs a licence and a README of at least 40 words outside code blocks.
    if (!exists(at("LICENSE"))) findings.push({ file: rel(at("LICENSE")), message: "is missing, and Anthropic's directory lists no plugin without a licence" });
    const readme = exists(at("README.md")) ? proseWords(read(at("README.md"))) : 0;
    if (readme < README_WORDS) findings.push({ file: rel(at("README.md")), message: `holds ${readme} words outside code blocks, and Anthropic's directory needs at least ${README_WORDS}` });

    // Never offered in the Claude store.
    const market = join(REPO_ROOT, ".claude-plugin", "marketplace.json");
    for (const entry of readJson(market, findings)?.plugins ?? []) {
      if (JSON.stringify(entry?.source ?? "").includes("store/")) {
        findings.push({ file: rel(market), message: `the store copy is offered in the Claude store as ${JSON.stringify(entry?.name)}: there its own server outranks the account's Dazzer connector and asks for a second sign-in` });
      }
    }
  },
});
