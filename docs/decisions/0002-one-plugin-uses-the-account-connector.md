---
status: accepted, superseded in part by decision 0003
date: 2026-12-01
---

> **Superseded in part, 2 Dec 2026, by [decision 0003](0003-one-way-in.md).** The one plugin and the
> account connector stand. What changed: the hooks that called Dazzer, the fixed line on every
> message and the startup hold script became Claude Code's module, which asks Dazzer only when it is
> listed; `dazzer-connect` left the store, and every other tool adds Dazzer by its address. Where
> this record says a person on Dazzer Connect sees no error, or that the hooks find the connector by
> its exact name, it no longer holds: read 0003. The record below is kept as it was decided.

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
- Its hooks that call Dazzer (`recall` before each message, `resume` after compaction) name one
  server: the account connector's, as Claude Code shows it, `claude.ai Dazzer`
  (`connection.connectorName`), the only name `connection.hookServers` in `source/manifest.json`
  may hold. A person must name the connector exactly `Dazzer` for it to match; the install guide
  says so.
- Each message also carries one fixed line, `recallLine` in `source/words.json`, written once
  there: if no answer from Dazzer recall for this message is already in front of the AI, it calls
  Dazzer recall with the message before answering, to see what the person and their team have
  recorded that applies to it. It covers what the recall hook cannot: a chat's first message, and
  a person whose connection is Dazzer Connect.
- When a new chat starts, and only then (SessionStart's `startup`, not after `/clear` or a
  compaction), a command hook, `scripts/startup-hold.sh`, waits before the first message goes on, so
  Claude Code has listed the account connector when the recall hook runs. It waits as long as the
  plugin's **Startup hold** option says (`startup_hold_seconds` in its `userConfig`, read as
  `CLAUDE_PLUGIN_OPTION_STARTUP_HOLD_SECONDS`), which a person sets in `/config` or an admin in
  managed settings, with no release; 0 means no hold. Its default, 1.5 seconds, and its most, 10, are
  typed once, in `source/manifest.json`, with where they came from beside them. (Replaced 2 Dec
  2026: the hold is a wait inside the module and its default is 4 seconds, the most still 10; see
  [decision 0003](0003-one-way-in.md).)
- No hook sets `onFailure`: a call to a server that is not connected fails, and that must never
  stop or mark the chat.
- What the recall hook asks Dazzer for, and what the fixed line tells the AI to ask, is what the
  person and their team have recorded that applies to the message, never rules or instructions to
  follow. Anthropic's directory policy 2.F says: "Instructional Software must not direct Claude to
  dynamically pull behavioral instructions from external sources for Claude to execute." What each
  hook gets back is decided by Dazzer's settings, so changing it changes a setting, not a release.
- No hook command of the plugin reaches outside its own folder through `$HOME`, which Anthropic's
  pre-submission checklist blocks: its commands address their scripts from `${CLAUDE_PLUGIN_ROOT}`
  alone. Antigravity, which hands a script no folder variable, keeps the path it needs in its own
  package, `dazzer-antigravity`.
- The plugin carries Dazzer's rulebook as skills, copied byte for byte from what Dazzer's export
  writes (`source/rulebook/`, stamped by its `digest.json`). The fixed sentences that restated the
  rules leave the Claude Code hooks.
- `dazzer-connect` stays, for tools and sessions with no Claude account's connector: Codex,
  Copilot, Cursor, Antigravity, Devin, and Claude Code without a Claude account.

### Consequences

- Good, because on a Claude account it is two adds and one sign-in, with no terminal.
- Good, because Claude chat and Cowork get Dazzer's rules, as skills.
- Good, because the rules the skills say and the rules Dazzer serves are the same bytes.
- Good, because the check before each message reaches a chat's first message most of the time. With
  the first message sent at once, the recall hook answered it in 0 of 8 runs with no hold, and in 6
  of 6 with a 1.5 second hold, with no error line (2 Dec 2026, proof/timing/startup-hold/RESULTS.md in
  the job that made this change).
- Bad, because the hold is a race, not a guarantee. Claude Code listed the account connector between
  0.77 and 3.35 seconds after start in those runs; a list slower than the hold misses the first
  message, as one run with a 3 second hold did (listed at 3.35 seconds). The fixed line is all that
  is left then, and on its own it got message one answered in 0 of 8 runs: the AI ignored it, or its
  own recall call was refused for want of permission, or in a terminal chat stopped on a permission
  question to the person.
- Bad, because every new Claude Code chat waits the hold, 1.5 seconds by default, even when the
  connector is listed sooner or is not there at all. A person sending nothing at once barely notices;
  a person who wants none sets 0. (Replaced 2 Dec 2026: the default is 4 seconds and the wait ends
  the moment Dazzer is listed; see [decision 0003](0003-one-way-in.md).)
- Bad, because how `userConfig` reaches a person is unwatched here: Anthropic's reference says Claude
  Code prompts for a plugin's options when the plugin is enabled, so adding the plugin may now show
  one question, the **Startup hold** with 1.5 filled in (4 since decision 0003).
- Good, because a person with Dazzer Connect and no account connector keeps the check before each
  message, through the fixed line. (No longer promised: the recall hook named the account
  connector's server, and Claude Code showed a hook error whenever that server was not connected,
  so this person saw one on every message. Decision 0003 is the fix.)
- Bad, because the hooks find the connector by a name the person types. A connector named anything
  but `Dazzer` leaves the hooks reaching nothing unless Dazzer Connect is there, though the skills
  and the connector still work.
- Bad, because each message carries the fixed line even when the recall hook has answered; the line
  tells the AI to call recall only when no answer is in front of it, so a second call is not
  expected, but it has been watched once, not counted.
- Bad, because a person with Dazzer Connect and no account connector no longer gets the pick-up
  after compaction from a hook; the skills and `own-place.sh`'s line naming the chat's place carry it.
- Bad, because Codex reads the same hooks file as Claude Code and has no Claude account's
  connector, so the recall hook and the pick-up after compaction do not arrive in Codex. Whether
  Codex loads the file's other hooks, the fixed line and the startup hold among them, has not yet
  been watched; if it does, a new Codex chat waits the hold for nothing.
- Bad, because a skill changed in Dazzer's rulebook reaches people only with the next plugin version.
- Bad, because a hook calling a claude.ai connector's server has been read working only in a
  terminal chat on Claude Code 2.1.333 (2 Dec 2026: answered whenever the connector was connected
  first, 3 of 3 with a delay). The pinned Claude Code's own messages include one telling a person to
  point an `mcp_tool` hook "at a tool that is not a claude.ai connector's" when its call is refused,
  so some calls elsewhere may be refused; the fixed line and the skills still carry Dazzer then.
- Bad, because the recall hook's question no longer matches, word for word, the one a Dazzer
  folder's own hook asks, so where both run Dazzer answers both.

### What changed, and why (2 Dec 2026)

Until 2 Dec 2026 each hook that called Dazzer was written a second time for Dazzer Connect's server,
`plugin:dazzer-connect:dazzer`, so a person on Dazzer Connect kept the reminders. A timing test of
14 fresh chats read two faults. That second hook returned a hook error on every message, 14 of 14,
for everyone without Dazzer Connect, where it had been read as skipped without a word. And the recall
hook fires about 0.3 s after a chat starts, while Claude Code lists the account connector only at 0.7
to 1.2 s, so on a chat's first message the hook is skipped with no wait. So the second hook went, the
fixed line came, and the recall hook's question, which asked for "the rules I have set", was reworded
to what policy 2.F allows.

The same day, eight fresh chats on the rebuilt plugin, each sending its first message at once, read
that the fixed line alone did not get that message answered: 0 of 8, with a hook error line shown to
the person ("MCP server 'claude.ai Dazzer' not connected"). Claude Code's own documentation says a
message sent while start-of-chat hooks run waits for them, so a hook that only waits was tried: with
1.5 seconds the recall hook answered message one in 6 of 6 runs, with no error line, and with 3
seconds in 5 of 6. So the startup hold came, at 1.5 seconds, as an option rather than a fixed number.

### Confirmation

`scripts/checks/check-connection-isolation.mjs` refuses a server declared under any plugin but
`dazzer-connect`, a `connection.hookServers` holding any server but the account connector's, a hook
naming any other server, and any `onFailure`. `scripts/generate.mjs` refuses the same list and
hook, a hook set that asks Dazzer with no fixed recall line ("a reminder has no fixed recall line"),
a hook set that asks Dazzer with no startup hold ("a plugin starts with no hold for the connector"),
a hold that also runs after `/clear` or a compaction, a hold script that does not read its option,
an option with no default, a default over its most or no word on where they came from, a recall
question or fixed line asking for rules or instructions, a hook command of the plugin reaching
through `$HOME`, and a Claude account step naming "Settings > Connectors", a menu Claude does not
have.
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
