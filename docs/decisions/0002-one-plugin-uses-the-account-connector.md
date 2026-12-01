---
status: accepted
date: 2026-12-01
---

# One plugin, carrying Dazzer's rules and hooks, using the connector on the person's Claude account

## Context and Problem Statement

Until version 1.0.0 a person installed two plugins in every tool: `dazzer` for the reminders and
`dazzer-connect` for the connection ([decision 0001](0001-reminders-apart-from-the-connection.md)).
The reminders spoke fixed sentences that restated Dazzer's rules in words of their own, and nothing
brought Dazzer's rules to Claude chat or Cowork, where hooks do not run but a plugin's skills load.

Claude's own surfaces now share one account. A connector added on a Claude account reaches Claude
chat, Cowork and Claude Code, and a plugin added on the account reaches Claude Code and updates
itself. A live test of one plugin carrying its own connection beside the account's connector asked
the person to sign in twice: in Claude Code a plugin's own server outranks a claude.ai connector at
the same address, and keeps a sign-in of its own.

How does a person with a seat add Dazzer to Claude in one step and one sign-in, with no terminal,
and have their AI use Dazzer well from the first message?

## Decision Drivers

- One sign-in. A second one is where people stop.
- No step needs a terminal.
- Dazzer's rules said once, in Dazzer's rulebook, never restated in this package's own words.
- Installing must never disturb a connection someone already has (decision 0001's first driver).

## Considered Options

1. One plugin carrying the connection, the rules and the hooks.
2. One plugin carrying the rules and the hooks and no connection, its hooks calling the connector
   on the person's Claude account by its name.
3. Two plugins as before.

## Decision Outcome

Chosen option: 2, because it is the only one with one sign-in and no terminal on a Claude account.

- A person adds Dazzer's connector on their Claude account, then the Dazzer plugin, and signs in
  once, when the connector is added.
- The plugin declares no server: no `.mcp.json` and no `mcpServers` in any of its listings.
- Its hooks that call Dazzer (`recall` before each message, `resume` after compaction) name the
  account connector's server, as Claude Code shows it: `claude.ai Dazzer`. That name is typed once,
  as `connection.connectorName` in `source/manifest.json`, and every hook is written from it. A
  person must name the connector exactly `Dazzer` for the name to match; the install guide says so.
- The recall hook's question is, word for word, the one a Dazzer folder's own hook asks, so Dazzer
  can answer one message once when both run. What each hook gets back is decided by Dazzer's
  settings, so changing it changes a setting, not a release.
- The plugin carries Dazzer's rulebook as skills, copied byte for byte from what Dazzer's export
  writes (`source/rulebook/`, stamped by its `digest.json`). The fixed sentences that restated the
  rules leave the Claude Code hooks.
- `dazzer-connect` stays, for tools and sessions with no Claude account's connector: Codex,
  Copilot, Cursor, Antigravity, Devin, and Claude Code without a Claude account.

### Consequences

- Good, because on a Claude account it is two adds and one sign-in, with no terminal.
- Good, because Claude chat and Cowork get Dazzer's rules, as skills.
- Good, because the rules the skills say and the rules Dazzer serves are the same bytes.
- Bad, because the hooks find the connector by a name the person types. A connector named anything
  but `Dazzer` leaves the hooks reaching nothing, though the skills and the connector still work.
- Bad, because Codex reads the same hooks file as Claude Code and has no Claude account's
  connector, so the check before each message and the pick-up after compaction do not arrive in
  Codex. Whether Codex still loads the file's other hooks has not yet been watched.
- Bad, because a skill changed in Dazzer's rulebook reaches people only with the next plugin version.
- Bad, because whether a hook may call a claude.ai connector's server at all has not yet been read
  live. The pinned Claude Code's own messages include one telling a person to point an `mcp_tool`
  hook "at a tool that is not a claude.ai connector's" when its call is refused, so some calls may
  be refused. Until it is read, the skills and the connector carry Dazzer without the hooks.
- Bad, because the recall hook's question couples this package to a Dazzer folder's: if either
  changes its words, Dazzer answers both.

### Confirmation

`scripts/checks/check-connection-isolation.mjs` refuses a server declared under any plugin but
`dazzer-connect`, and a hook naming any server but `connection.connectorName`.
`scripts/checks/check-rulebook-copy.mjs` refuses a skill whose bytes differ from the digest, or one
the digest does not name. `scripts/checks/check-rules-not-restated.mjs` refuses any other shipped
file repeating seven words in a row of a rulebook skill. `node scripts/generate.mjs --selftest`
plants a fault for each and watches it refused.

## Pros and Cons of the Options

### One plugin carrying the connection

- Good, because it is one add.
- Bad, because in Claude Code its server outranks the account's connector and asks for a second
  sign-in, which a live test hit.
- Bad, because a bundled connection displaced working ones before (decision 0001).

### One plugin using the account connector

- Good, because it meets every decision driver on a Claude account.
- Bad, because of the consequences above.

### Two plugins as before

- Good, because it is proven in every tool it lists.
- Bad, because it needs a terminal in Claude Code, two installs everywhere, and brings no rules to
  Claude chat or Cowork.

## More Information

- This supersedes decision 0001's choice that the reminders carry no rules, and keeps its rule
  that the reminders plugin carries no connection.
- [How it works](../how-it-works.md) describes the current behaviour in each tool.
