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

Chosen: **option 3**, since it is what the directory's rule allows. In chats of 29 messages with a small
model, in groups of five, every fact was saved in one of five with the reminder that gave orders, in
three of five with the skill and no reminder, and in two to five of five with the reminder as a fact,
by its wording. Groups this small do not tell the wordings apart, or a reminder from none.

- **What a hook may add is a closed list**, `source/hook-adds.json`: each fixed line, and each kind of
  the person's own record. `scripts/checks/check-hook-adds.mjs` refuses a line that is not on it, and
  one that gives an order.
- **Of Dazzer's answer only records pass** (`plugins/dazzer/hooks/facts.ts`): the person's records and
  their saved place. A sentence for the AI in the same answer is left out.
- **The save reminder counts from the last save.** It says nothing since then is saved, so any save
  starts its count again.
- **While Dazzer is off a skill's text stays whole**, under one line saying it is off. A hook that puts
  its own words in a skill's place takes its safety lines out too, which the directory does not allow.
- **The skill is `reading-dazzer-lines`**, in `source/own-skills/`. It ships only where the module
  does. This amends [decision 0006](0006-the-add-on-carries-only-the-rules.md): the add-on carries the
  seven rules and this one skill, which `source/manifest.json`'s `ownSkills` names.
- **Both Claude copies say the same words.** This replaces the two sentences of its own the store copy
  had under [decision 0008](0008-the-store-copy-carries-the-reminders.md).
- **Other tools keep their words.** They load no module and no such skill.

### Consequences

- Good: a person can read, in the skills list, everything the plugin asks of their AI.
- Good: a change to what Dazzer answers cannot add an order to a chat.
- Bad: a notice Dazzer adds to an answer for the person, such as that their plugin is old, no longer
  reaches a Claude Code chat this way.
- Bad: an AI that does not open the skill sees a fact and may do nothing with it.

### Confirmation

`scripts/checks/check-hook-adds.mjs`, `tests/dazzer-plate/facts.test.ts` and `remind.test.ts`, each
seen refusing the older text first.
