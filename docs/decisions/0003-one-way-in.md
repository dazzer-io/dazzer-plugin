---
status: accepted, superseded in part by decision 0004
date: 2026-12-02
---

> **Superseded in part, 5 Dec 2026, by [decision 0004](0004-four-things.md).** One way in, no
> plugin carrying a connection, and the module that looks first stand. What changed: plugin 1.2 cut
> the plate pane, so where this record says the pane is part of `dazzer` (`hooks/plate.tsx`, its
> option and types), reads "not listed" its own way, or is refused for holding another address, it
> no longer holds: read 0004. The record below is kept as it was decided.

# One way in: no plugin is a connection, and the reminders are a module that looks first

## Context and Problem Statement

[Decision 0002](0002-one-plugin-uses-the-account-connector.md) gave a person on a Claude account
one plugin and the Dazzer connector, and kept `dazzer-connect`, a plugin that was only a connection,
for every other tool. It also kept a separate plugin, `dazzer-plate`, for the plate pane. Its
reminders in Claude Code were settings hooks of type `mcp_tool`: each named the account connector's
server, `claude.ai Dazzer`, and Claude Code called it before each message and after a compaction.

A review of that change read three faults:

- **A hook error on every message.** Claude Code counts an `mcp_tool` hook whose server is not
  connected as a hook failure and shows the person a hook error. A hook cannot look before it
  calls. So everyone without that exact connector, a person on `dazzer-connect`, one who named the
  connector anything else, or one who added Dazzer in a terminal, saw an error on every message.
  Decision 0002 had promised them none.
- **Two ways in.** A person could hold the account connector and `dazzer-connect` at once: two
  connections to one Brain, two sign-ins, and which one answered depended on Claude Code's order.
- **Words that were not true.** The pages said Cowork runs the hooks, and that Codex's prompt to
  save works. Neither has been watched.

How does every person reach Dazzer one way, in every tool, with no error shown to anyone?

## Decision Drivers

- One way in per tool, and one sign-in.
- No person ever sees a hook error from Dazzer.
- Each connection step is the tool's own, written from that tool's own page.
- Nothing a page says that has not been watched.

## Considered Options

1. Keep the hooks, and add `onFailure` or a second hook per server name.
2. Keep the hooks, and require everyone to name the connector exactly.
3. Move the reminders into a Claude Code module that lists the chat's tools first, and retire every
   second way in.

## Decision Outcome

Chosen option: 3. Dazzer decided on 2 Dec 2026 to retire every second way into Dazzer at once
(recorded internally as D113), and to remove Dazzer Connect for every tool (D114).

- **The store offers one Dazzer plugin**, `dazzer`, and Antigravity's format piece,
  `dazzer-antigravity`. `dazzer-connect` and `dazzer-plate` leave it. `source/manifest.json` keeps
  them in a `retired` list, with the day and why, and the generator writes each into the
  marketplace's `renames` as removed (`null`) with `"forceRemoveDeletedPlugins": true`, so Claude
  Code takes them off a person's computer once their copy of the store updates. `renames` only
  grows: a retired name is never offered again. Their folders are gone.
- **No plugin carries a connection.** Every tool adds Dazzer by its address,
  `https://graph.dazzer.io/mcp`, in the tool itself, in that tool's own words, read from its own
  page on 2 Dec 2026:
  - Claude Code without a Claude account: `claude mcp add --transport http dazzer --scope user
    https://graph.dazzer.io/mcp` (https://code.claude.com/docs/en/mcp.md).
  - Codex: `codex mcp add dazzer --url https://graph.dazzer.io/mcp`, then `codex mcp login dazzer`
    (https://developers.openai.com/codex/mcp).
  - GitHub Copilot: `copilot mcp add --transport http dazzer https://graph.dazzer.io/mcp`
    (https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-mcp-servers).
  - Antigravity: an entry `dazzer` with `serverUrl` in `~/.gemini/config/mcp_config.json`, reached
    from **Manage MCP Servers > View raw config** (https://antigravity.google/docs/mcp).
  - Cursor: an entry `dazzer` with `url` in `~/.cursor/mcp.json`
    (https://cursor.com/docs/context/mcp, which on that day was served from
    docs.grok.com/build/agents-window/mcp).
  - Devin: `devin mcp add -s user dazzer https://graph.dazzer.io/mcp`, then `devin mcp login dazzer`
    (https://docs.devin.ai/cli/extensibility/mcp/configuration.md).

  None of these steps has been run yet; each tool's install section says so.
- **The reminders are a Claude Code module**, `plugins/dazzer/hooks/recall.tsx`, listed in
  `hooks/hooks.json` under `modules`. On each message the person sends, it lists the chat's tools
  and looks for Dazzer's `recall` on a server Claude Code describes at Dazzer's address,
  `https://graph.dazzer.io`, or, where Claude Code states no address, on the account connector
  named Dazzer, which is asked first; a server whose name merely holds "dazzer" is never sent
  anything (second review of PR 53, finding 2). Found, it asks Dazzer what the person and their
  team have recorded that applies to the message, as plain text, and adds the answer beside the
  message. If the ask fails or takes over 30 seconds, it adds `recallLine`, the fixed line asking the
  AI to call recall itself, and the 30 second timer is cleared once the ask answers. Not found, it
  asks nothing and reads Claude Code's own list of the session's servers: a Dazzer server still
  connecting, one that may be Dazzer whose address is not known yet, or no list at all, gets
  `recallLine`; one waiting for a sign-in gets `signInLine`; only a list with no server that is or
  may be Dazzer gets `connectLine`, telling the AI that Dazzer is not connected and how the person
  connects it (finding 1: "not listed yet" had been read as "not connected"), and never on a chat's
  first message, which gets `recallLine` instead, since the connector may be listed only after the
  wait (third review of PR 53). The plate pane reads "not listed" the same way, saying Dazzer is not
  ready yet rather than not found until the person has sent the chat a message, and reads only a
  Dazzer board. The message always goes on. No settings hook calls a server, so no hook error
  can come from Dazzer; the fixed line no longer rides on every message, and `once_within_ms` and
  the `mcp_tool` hooks are gone.
- **After a compaction** of the main conversation, the module adds Dazzer's `resume` answer for this
  chat to the next message the person sends, when Dazzer lists `resume`.
- **The startup hold moved into the module.** Claude Code lists the account connector seconds
  after a chat starts. The hold was a `SessionStart` command hook that slept for the
  **Startup hold** option. A module's handler for a message may run before that sleep ends, so only
  a wait inside the module is sure to come first. On a chat's first message only, when Dazzer is
  not listed yet, the module looks again every quarter second for at most `startup_hold_seconds`
  (4 by default, at most 10, 0 for none; the default too when the option is not set) and goes on the
  moment Dazzer is listed, or once every Dazzer server the engine lists waits for a sign-in, failed
  or is switched off. `scripts/startup-hold.sh` is gone. The default rose from 1.5 when a 1.5 s
  wait in the module missed the connector in 6 of 8 timing runs; the most is unchanged. Its stated
  basis is when the connector was listed, not when it connected: in 8 new chats with the plugin at
  f28d530 the connector connected 2.4 to 3.6 s after the start and was listed 1.0 to 1.6 s after
  that, 3.35 to 5.22 s in; a first message waited 0.28 to 3.36 s (3.65 s in one further chat), so
  4 s is above the longest wait seen, and Dazzer answered the first message in all 8. A connector
  listed after the hold, or a hold of 0, gets `recallLine` on the first message, never
  `connectLine` (`startupHold.from` in `source/manifest.json`).
- **The plate pane is part of `dazzer`**: `hooks/plate.tsx` holds only its words and pure helpers,
  and the pane and its registration are in `hooks/recall.tsx`, with its types in `types/index.d.ts` and its **Plate pane** option on the same plugin.
- **The pages say only what was watched.** Cowork and Claude chat run no hooks and get Dazzer's
  rules as skills. Codex does not run the module, and whether it runs the hooks file's prompt to
  save has not been watched, so nothing promises it there. The install guide no longer promises that
  nothing errors.

### Consequences

- Good, because a person without a Dazzer connection sees no hook error, and their AI is told once
  how to connect.
- Good, because there is one way in per tool, so one sign-in.
- Good, because the connector's name only has to hold "Dazzer".
- Good, because the first message waits only until Dazzer is listed, not a fixed time.
- Bad, because the module's wait has been timed only in 8 terminal chats on one test account
  (plugin at f28d530, Claude Code 2.1.334), not in the desktop app; the 6 of 6 count of decision
  0002 was read with the sleeping hook.
- Bad, because a person with no Dazzer connection waits the whole hold on each chat's first message.
- Bad, because where an organization manages Claude Code (Team or Enterprise logins, or managed
  settings), Claude Code's own guard passes a user's hooks on a compaction over, so the pick-up
  after compaction does not arrive there. The skills and `own-place.sh`'s note carry it.
- Bad, because Codex reads the same hooks file, which now lists a module Codex does not know; a tool
  that drops a file over a key it does not know would lose the prompt to save too.
- Bad, because `renames` with `forceRemoveDeletedPlugins` reaches only a person whose copy of the
  store updates: a store added by typed lines updates only with auto-update on or a manual update.
  The install guide says how, and how to remove the retired plugins by hand.
- Bad, because the connection steps for Codex, Copilot, Antigravity, Cursor and Devin are read from
  their pages, not run.

### Confirmation

`scripts/generate.mjs` refuses: a retired plugin still offered in the marketplace file ("a retired
plugin is still offered"), still in `source/manifest.json`'s plugins, left out of `renames`, or
with its folder still in `plugins/`; a store file without `forceRemoveDeletedPlugins`; any hook
that calls a server ("can show a hook error"); a hooks file that does not list the module, or a
module missing from disk; a module whose sentences, hold option, default or most differ from
source; no `connectLine` or `signInLine`; a plate pane that holds another address for Dazzer than
the connection's; and a connection step that does not give the connection's address.
`scripts/checks/check-connection-isolation.mjs` refuses a connection in any plugin and any hook
that calls a server. `scripts/checks/check-connection-coverage.mjs` refuses a connection step that
installs a plugin. `node scripts/generate.mjs --selftest` plants each fault and watches it refused.
`tests/dazzer-plate/plate.test.ts`, in its own block, runs the module: Dazzer listed, not there,
still connecting (on the first message and a later one), waiting for a sign-in, with no server list
from the engine, under other names and addresses, refused, the first message's wait with the option
set and unset, a first message never given `connectLine` (no Dazzer, a hold of 0, or the connector
listed only after the hold) while a later one is, and after a compaction.

## More Information

- This supersedes, in part, [decision 0002](0002-one-plugin-uses-the-account-connector.md): its one
  plugin and the account connector stand; its hooks, fixed line on every message, startup hold
  script and `dazzer-connect` do not.
- It keeps [decision 0001](0001-reminders-apart-from-the-connection.md)'s rule that the reminders
  carry no connection, and extends it to every plugin.
- [How it works](../how-it-works.md) describes the current behaviour in each tool.
