---
status: accepted
date: 2026-12-22
---

# The copy in Claude's store carries the reminders, with no script

## Context and Problem Statement

`store/claude/` is the copy of the plugin filed in Anthropic's directory. It held Dazzer's connection
and rulebook skills and nothing that runs, on the plan that the reminders would follow as an update
once Anthropic had verified Dazzer. So someone who added Dazzer from Claude's store got no lookup
before a message, no save reminder and no button, and had to add a second plugin, from this
repository, to have them.

How can one add from Claude's store be the whole plugin, without each update waiting on a reviewer?

## Decision Drivers

- **One add.** Two adds were two places to stop, and a second add could bring a second connection.
- **An update must not wait.** Anthropic's pages (read 22 Dec 2026) block a hook command built from
  anything but the plugin's own root, and hold a script a hook runs for a human reviewer when it uses
  shell variables or command substitution, possibly on every update. The save reminder was such a script.
- **Nothing opens a chat's history.** Anthropic's directory policy 1.G keeps software out of Claude's
  chat history. The script counted the lines of Claude Code's own record of the chat.
- **One code base.** Two versions of the module would drift.

## Considered Options

1. Keep the store copy without reminders, and send people here for them.
2. Carry the module and the script as they are, and wait for a reviewer when one is asked for.
3. Carry the module alone, and have it give the save reminder where the script is not there.

## Decision Outcome

Chosen: **option 3**. `store/claude/` carries the module of `plugins/dazzer`, written by the one
generator, with its types, a hooks file that lists the module and no command, and the save reminder's
words. It holds no script.

- **The module gives the save reminder only where `scripts/capture-sweep.sh` is not in the plugin.**
  The words, the moment and the rules after a press on the line are the script's. What differs is
  the count: the module counts what it sees go by, each message it looks up and each tool call of the
  main chat, and never opens the chat's record. Where the script is there, or the module cannot tell,
  it says nothing, so nobody is reminded twice.
- **Two sentences differ, and nothing else does.** Told to add a connector at Dazzer's address, a
  person with this copy would make a second Dazzer. So the lines for someone not connected and not
  signed in say to connect the Dazzer they have. Both wordings sit side by side in `source/words.json`.
- **The open copy, `store/dazzer/`, never carries any of this.** The directories that take it refuse a
  plugin with hooks, and it is read by tools that run no module of Claude Code's.

### Consequences

- Good: one add brings the connection, the rules, the reminders, the lookup and the button.
- Good: no command and no script, so nothing in the copy is of the kind Anthropic blocks or holds.
- Bad: the two counts agree closely, not exactly, so a store user's reminder can come a message or
  more before or after the script's.
- Bad: the copy has no launcher, so a program of a person's own skill gets no version check and no
  report there.
- Bad: nothing in the copy deletes the small file kept for each chat whose button or line was pressed.

### Confirmation

`scripts/checks/check-store-copy.mjs` refuses a store copy without the module, a module file that
differs by more than the two sentences, any command, script or other code in it, and any words that
would have a person add a second Dazzer. `scripts/checks/check-readme-discloses.mjs` holds the copy's
README to its own code. Since 25 Dec 2026 the copy gives no save
reminder ([decision 0010](0010-a-hook-states-facts.md)). `tests/strict-validate/` holds the copy to Claude Code's strict directory check.
