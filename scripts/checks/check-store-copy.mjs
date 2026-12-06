#!/usr/bin/env node
/**
 * @purpose Keeps the two store copies (written by scripts/generate.mjs from source/manifest.json's
 * `store`, D136, D144) what the stores that review by hand can take.
 *
 * store/dazzer/ is the open layout for OpenAI's plugin directory, VS Code's default list and Kiro's
 * registry: plugin.json and mcp.json at its root. OpenAI's directory refuses a plugin with hooks and
 * takes one remote server, so this copy never carries a hook or a script, and never Anthropic's layout.
 *
 * store/claude/ is Anthropic's layout: .claude-plugin/plugin.json naming its icon, the icon file, and
 * .mcp.json. Anthropic ties a listing to its folder for good, so this copy has its own folder: it is
 * filed without the reminders now and MAY gain them after Verified, as an ordinary update in the same
 * folder (D143). Until that update, a hook or a script here is refused as well; the update lifts the
 * refusal for store/claude only, here, and store/dazzer never gains them.
 *
 * Both copies agree on name, version and Dazzer's one server, each carries a licence and a README of
 * at least 40 words, each manifest carries the listing fields its directory reads (store/claude an
 * https privacyPolicyUrl, store/dazzer OpenAI's logo, composerIcon and https privacyPolicyURL), and
 * neither is ever offered in the Claude store, where a plugin's own server outranks the account's
 * Dazzer connector and asks for a second sign-in (docs/decisions/0003).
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

/** README words outside code blocks, as Anthropic's directory counts them. */
const proseWords = (text) => text.replace(/```[\s\S]*?```/g, " ").split(/\s+/).filter((word) => /\w/.test(word)).length;
const README_WORDS = 40;
/** Anthropic's listing icon, as .claude-plugin/plugin.json names it. */
const ICON = "./.claude-plugin/icon.png";
/** A privacy policy link the directories take: an https address. */
const HTTPS = /^https:\/\/\S+$/;

runGate({
  id: "store-copy",
  purpose: "The store copies carry no reminders today, each holds its layout with Dazzer's one server, and neither is in the Claude store.",
  rule: "store/dazzer holds plugin.json and mcp.json, store/claude holds .claude-plugin/plugin.json, its icon and .mcp.json, both name the same plugin, version and one Dazzer server, each names its directory's listing icon and https privacy link, neither holds a hook or script, and .claude-plugin/marketplace.json offers neither",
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
          findings.push({ file: rel(file), message: "the store copy carries a hook or a script: OpenAI's plugin directory refuses a plugin with hooks, and neither copy runs anything on a person's computer before Verified (D143)" });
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
      return { ...copy, at, doc, server: servers.length === 1 ? `${servers[0][0]} ${servers[0][1]?.url}` : undefined };
    });
    const [open, claude] = copies;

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

    // Never offered in the Claude store.
    const market = join(REPO_ROOT, ".claude-plugin", "marketplace.json");
    for (const entry of readJson(market, findings)?.plugins ?? []) {
      if (JSON.stringify(entry?.source ?? "").includes("store/")) {
        findings.push({ file: rel(market), message: `a store copy is offered in the Claude store as ${JSON.stringify(entry?.name)}: there its own server outranks the account's Dazzer connector and asks for a second sign-in` });
      }
    }
  },
});
