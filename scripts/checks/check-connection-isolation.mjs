#!/usr/bin/env node
/**
 * @purpose Keeps every plugin free of any connection of its own, and every hook from calling a
 * server, because a plugin's own connection costs a person their sign-in and a hook on a server they
 * lack shows them an error on every message.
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
 * error on every message, 14 of 14, for everyone without Dazzer Connect, so the hooks named the
 * account connector's server alone.
 *
 * THE FIFTH TIME: a hook that calls a server cannot look before it calls, and Claude Code counts a
 * server that is not connected as that hook failing, shown as a hook error notice. So the hook on the
 * account connector showed the same error to everyone without that exact connector (review of #53,
 * finding 1). Dazzer Connect left the store (docs/decisions/0003), and Dazzer is asked from the
 * plugin's module, which looks first. So no plugin here declares a connection, no hook calls a server,
 * and none sets onFailure.
 *
 * The store copies (store/dazzer/ and store/claude/, D136, D144) are not plugins under plugins/ and are
 * not read here: they declare Dazzer's one server for the stores that review by hand, and
 * check-store-copy.mjs keeps them out of the Claude store, where that server would outrank the
 * account's Dazzer connector.
 */

import { basename, join } from "node:path";
import { REPO_ROOT, readJson, rel, runGate, walk } from "./lib/gate.mjs";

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
  purpose: "No plugin declares a connection, no hook calls a server, and none sets onFailure.",
  rule: "no plugin under plugins/ declares a connection; no hook is an mcp_tool hook; no hook sets onFailure",
  assert(findings) {
    for (const file of walk(join(REPO_ROOT, "plugins"))) {
      if (!file.endsWith(".json")) continue;

      const owner = owningPlugin(file);
      if (owner === undefined) continue;

      const named = basename(file) === ".mcp.json";
      const parsed = readJson(file, named ? undefined : findings);

      if (named || declaresServers(parsed)) {
        findings.push({
          file: rel(file),
          message:
            `plugins/${owner} declares a connection. A plugin's own connection carries its own ` +
            `sign-in: it replaced working connections once (commit 3c6fe7a), and in Claude Code it ` +
            `outranks the account's Dazzer connector and asks for a second sign-in. A Claude user adds ` +
            `the Dazzer connector on their account, and every other tool adds Dazzer by its address ` +
            `(docs/decisions/0003).`,
        });
      }
      if (named) continue;

      for (const hook of toolHooks(parsed)) {
        findings.push({
          file: rel(file),
          message:
            `a hook calls a server: ${JSON.stringify(hook.tool)} on ${JSON.stringify(hook.server)}. A server that is not ` +
            `connected is a hook failure, shown to the person as a hook error on every message. Ask Dazzer from the ` +
            `plugin's module, which asks only when Dazzer is listed.`,
        });
      }
      for (const hook of onFailures(parsed)) {
        findings.push({
          file: rel(file),
          message:
            `a hook sets onFailure (${JSON.stringify(hook.onFailure)}${hook.tool ? ` on ${JSON.stringify(hook.tool)}` : ""}): ` +
            `a failed hook must never stop or mark the chat. Remove it.`,
        });
      }
    }
  },
});
