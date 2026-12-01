#!/usr/bin/env node
/**
 * @purpose Keeps every plugin but the connection plugin free of any connection of its own, and
 * keeps every hook that calls Dazzer pointed at the account's Dazzer connector, because a plugin's
 * own connection costs a person their sign-in.
 *
 * THE FIRST TIME: bundling a connection displaced a user's already-signed-in connection with an
 * unauthenticated one and their memory went dark until they noticed (commit 3c6fe7a).
 *
 * THE SECOND TIME: in Claude Code a plugin's own server outranks a claude.ai connector at the same
 * address and keeps a sign-in of its own, so a person who had added Dazzer's connector on their
 * Claude account and signed in was asked to sign in again (docs/decisions/0002). So the one plugin
 * declares no server, and its hooks that call Dazzer name the account connector's server, as Claude
 * Code shows it: source/manifest.json's connection.connectorName. A hook naming any other server
 * would either reach nothing or bring the second sign-in back.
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

runGate({
  id: "connection-isolation",
  purpose: "Only the connection plugin may declare a connection, and every hook that calls Dazzer names the account connector.",
  rule: `only plugins/${CONNECTION_OWNER} may declare a connection; a hook that calls a tool names the account connector's server, source/manifest.json's connection.connectorName`,
  assert(findings) {
    const connector = readJson(MANIFEST, findings)?.connection?.connectorName;
    if (typeof connector !== "string" || connector.trim() === "") {
      findings.push({
        file: rel(MANIFEST),
        message: "connection.connectorName is not set, so no hook can be held to the account connector's server",
      });
    }

    for (const file of walk(join(REPO_ROOT, "plugins"))) {
      if (!file.endsWith(".json")) continue;

      const owner = owningPlugin(file);
      if (owner === undefined) continue;

      const named = basename(file) === ".mcp.json";
      const parsed = named ? undefined : readJson(file, findings);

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

      for (const hook of toolHooks(parsed)) {
        if (typeof connector === "string" && hook.server === connector) continue;
        findings.push({
          file: rel(file),
          message:
            `a hook names a server other than the account connector: ${JSON.stringify(hook.server)} ` +
            `calling ${JSON.stringify(hook.tool)}, where only ${JSON.stringify(connector)} is allowed. ` +
            `Write the hook from source/manifest.json's connection.connectorName.`,
        });
      }
    }
  },
});
