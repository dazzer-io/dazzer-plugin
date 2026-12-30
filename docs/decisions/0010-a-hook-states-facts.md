---
status: proposed
date: 2026-12-25
---

# What a hook adds states facts; what to do with them is a skill

## Context and Problem Statement

Anthropic's directory refused version 1.5.1 on 25 Dec 2026. Its policy says a plugin's instructions
belong in skills, where a person can read them, and a hook must not steer the AI. The lines the module
adds beside a message told the AI what to do: call recall, save what settled, pass a thread, tell the
person how to connect. The answers Dazzer gave went in as they came, so the server could add an order
too. And the README said some things the code does not do.

How does the plugin keep doing its work with nothing in a hook that gives an order?

## Decision Drivers

- **The store's rule, held by a program**, so no later version is refused for the same thing.
- **Nothing gets lost.** What a person decides still reaches their Dazzer.
- **What the page says is what the code does.**

## Considered Options

1. Remove the lines.
2. Keep the lines as facts and drop what they asked for.
3. Keep the lines as facts, and say what to do with each in one skill of the plugin's own.

## Decision Outcome

Chosen: **option 3**, since it is what the directory's rule allows.

One round compared the save reminder with none, its size and rule written down first: 20 chats a group
with a small model, four facts to save in each, so 80 facts a group. The reminder as a fact kept 75 or
67, by its wording; the skill alone kept 42. In chats of 12 messages all three were close (40, 35 and
38 of 40); in chats of 29 messages with long pasted notes they were not (35, 32 and 4 of 40). The test
copies gave the reminder after every three messages and tool calls, not after 29, so the round
overstates what the shipped reminder does. The skill's words differed between the groups too.

The store copy goes without the reminder all the same: two outside readings of the directory's rule
each called it borderline.

- **What a hook may add is a closed list**, `source/hook-adds.json`: each fixed line, and each kind of
  the person's own record. `scripts/checks/check-hook-adds.mjs` refuses a line that is not on it, and
  one that gives an order.
- **Of Dazzer's answer only records pass** (`plugins/dazzer/hooks/facts.ts`): the person's records and
  their saved place. A sentence for the AI in the same answer is left out.
- **The store copy gives no save reminder.** It was the one line left that a strict reader could call
  steering. The skill tells the AI to save when something settles. The copy from the public repository
  keeps the reminder, a fact its script gives: nothing since the last save is in Dazzer, so any save
  starts its count again. The module's own way of giving it is in the commit before this one.
- **Quiet still adds no line on the chat's thread.** The reminder named it, so without one an AI on
  quiet saves its place under a name of its own or under none, and the module, which asked only by the
  chat's id, never found it. It now notes where the chat last saved its place, and a hash of the words,
  and hands the place over only while it holds those very words. A line naming the thread on quiet too
  would have broken what quiet promises: nothing in a chat that has nothing to do with Dazzer.
- **While Dazzer is off a skill's text stays whole**, under one line saying it is off. A hook that puts
  its own words in a skill's place takes its safety lines out too, which the directory does not allow.
- **The skill is `reading-dazzer-lines`**, in `source/own-skills/`. It ships only where the module
  does. This amends [decision 0006](0006-the-add-on-carries-only-the-rules.md): the add-on carries the
  seven rules and this one skill, which `source/manifest.json`'s `ownSkills` names.
- **Both Claude copies say the same words**, but for that reminder. This replaces the two sentences of its own the store copy
  had under [decision 0008](0008-the-store-copy-carries-the-reminders.md).
- **Other tools keep their words.** They load no module and no such skill. One that reads Claude Code's
  own hooks file, as Codex may, gets the line Claude Code gets, and the skill comes in the same folder.

### Consequences

- Good: a person can read, in the skills list, everything the plugin asks of their AI.
- Good: a change to what Dazzer answers cannot add an order to a chat.
- Bad: a notice Dazzer adds to an answer for the person, such as that their plugin is old, no longer
  reaches a Claude Code chat this way.
- Bad: an AI that does not open the skill sees a fact and may do nothing with it.
- Bad: with no reminder, a small model in a long chat may save little of what settles there.

### Confirmation

`scripts/checks/check-hook-adds.mjs`, and `tests/dazzer-plate/facts.test.ts`, each seen refusing the
older text first.
