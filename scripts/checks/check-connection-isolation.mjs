#!/usr/bin/env node
/**
 * @purpose Keeps every plugin but the connection plugin free of any connection of its own, and
 * keeps every hook that calls Dazzer on the account connector's server alone, because a plugin's own
 * connection costs a person their sign-in and a hook on a server they lack shows them an error on
 * every message.
 *
 * THE FIRST TIME: bundling a connection displaced a user's already-signed-in connection with an
 * unauthenticated one and their memory went dark until they noticed (commit 3c6fe7a).
 *
 * THE SECOND TIME: in Claude Code a plugin's own server outranks a claude.ai connector at the same
 * address and keeps a sign-in of its own, so a person who had added Dazzer's connector on their
 * Claude account and signed in was asked to sign in again (docs/decisions/0002). So the one plugin
 * declares no server.
 *
 * THE THIRD TIME: read live on 1 Dec 2026, with the account connector switched off, Claude Code
 * logged "mcp_tool hook skipped - MCP server 'claude.ai Dazzer' not connected" and the chat went on,
 * so each hook that calls Dazzer was written a second time for Dazzer Connect's server.
 *
 * THE FOURTH TIME: the timing test of 2 Dec 2026 (14 runs) read that second hook returning a hook
 * error on every message, 14 of 14, for everyone without Dazzer Connect. So connection.hookServers
 * holds the account connector's server alone, a person on Dazzer Connect is reached by the plugin's
 * fixed recall line instead (scripts/generate.mjs), and none sets onFailure, so a failed call never
 * stops the chat. A list holding any other server, a hook naming one, and any onFailure are refused here.
 */

import { basename, join } from "node:path";
import { REPO_ROOT, readJson, rel, runGate, walk } from "./lib/gate.mjs";

/** The one plugin allowed to carry a connection. Everything else must carry none. */
const CONNECTION_OWNER = "dazzer-connect";
const MANIFEST = join(REPO_ROOT, "source", "manifest.json");

/** True if any object anywhere in this JSON declares MCP servers. */
function declaresServers(value) {
  if (value === null || typeof value !== "object") return false;
  if (!Array.isArray(value) && Object.hasOwn(value, "mcpServers")) return true;
  return Object.values(value).some(declaresServers);
}

/** Every hook anywhere in this JSON that calls a tool on a server. */
function toolHooks(value) {
  if (value === null || typeof value !== "object") return [];
  const own = !Array.isArray(value) && value.type === "mcp_tool" ? [value] : [];
  return [...own, ...Object.values(value).flatMap(toolHooks)];
}

/** The plugin directory a file belongs to, or undefined if it is outside plugins/. */
function owningPlugin(file) {
  const parts = rel(file).split("/");
  return parts[0] === "plugins" && parts.length > 2 ? parts[1] : undefined;
}

/** Every object anywhere in this JSON that holds onFailure. */
function onFailures(value) {
  if (value === null || typeof value !== "object") return [];
  const own = !Array.isArray(value) && Object.hasOwn(value, "onFailure") ? [value] : [];
  return [...own, ...Object.values(value).flatMap(onFailures)];
}

runGate({
  id: "connection-isolation",
  purpose:
    "Only the connection plugin may declare a connection, and every hook that calls Dazzer names the account connector's server alone, none setting onFailure.",
  rule:
    `only plugins/${CONNECTION_OWNER} may declare a connection; source/manifest.json's connection.hookServers holds the ` +
    `account connector (connection.connectorName) alone, every hook that calls a tool names it, and no hook sets onFailure`,
  assert(findings) {
    const connection = readJson(MANIFEST, findings)?.connection;
    const connector = connection?.connectorName;
    if (typeof connector !== "string" || connector.trim() === "") {
      findings.push({
        file: rel(MANIFEST),
        message: "connection.connectorName is not set, so no hook can be held to the account connector's server",
      });
    }
    const listed = connection?.hookServers;
    if (!Array.isArray(listed) || listed.length === 0 || !listed.every((name) => typeof name === "string" && name !== "")) {
      findings.push({
        file: rel(MANIFEST),
        message: "connection.hookServers is not a list of server names, so no hook can be held to the servers a person may have",
      });
    }
    const servers = Array.isArray(listed) ? listed : [];
    const others = servers.filter((name) => name !== connector);
    if (others.length > 0) {
      findings.push({
        file: rel(MANIFEST),
        message:
          `connection.hookServers must hold only the account connector (${JSON.stringify(connector)}), and it also lists ` +
          `${JSON.stringify(others)}: a hook on a server a person lacks shows them a hook error on every message (14 of 14 ` +
          `timing runs, 2 Dec 2026). A person on Dazzer Connect is reached by the fixed recall line.`,
      });
    }

    const parsedFiles = [];

    for (const file of walk(join(REPO_ROOT, "plugins"))) {
      if (!file.endsWith(".json")) continue;

      const owner = owningPlugin(file);
      if (owner === undefined) continue;

      const named = basename(file) === ".mcp.json";
      const parsed = readJson(file, named ? undefined : findings);

      if (owner !== CONNECTION_OWNER && (named || declaresServers(parsed))) {
        findings.push({
          file: rel(file),
          message:
            `plugins/${owner} declares a connection. A plugin's own connection carries its own ` +
            `sign-in: it replaced working connections once (commit 3c6fe7a), and in Claude Code it ` +
            `outranks the account's Dazzer connector and asks for a second sign-in. The one plugin ` +
            `reaches Dazzer through the account connector; a connection for tools without one ` +
            `belongs in plugins/${CONNECTION_OWNER}.`,
        });
      }
      if (!named) parsedFiles.push([file, parsed]);
    }

    for (const [file, parsed] of parsedFiles) {
      for (const hook of toolHooks(parsed)) {
        if (hook.server === connector && servers.includes(hook.server)) continue;
        findings.push({
          file: rel(file),
          message:
            `a hook names a server not on connection.hookServers: ${JSON.stringify(hook.server)} ` +
            `calling ${JSON.stringify(hook.tool)}, where only the account connector's, ${JSON.stringify(connector)}, is allowed: ` +
            `a hook on a server a person lacks shows them an error on every message. Write the hook from source/manifest.json's connection.hookServers.`,
        });
      }
      for (const hook of onFailures(parsed)) {
        findings.push({
          file: rel(file),
          message:
            `a hook sets onFailure (${JSON.stringify(hook.onFailure)}${hook.tool ? ` on ${JSON.stringify(hook.tool)}` : ""}): ` +
            `a hook on a server the person lacks fails, and that must never stop or mark the chat. Remove it.`,
        });
      }
    }
  },
});
