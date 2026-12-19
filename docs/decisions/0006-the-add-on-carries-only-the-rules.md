---
status: accepted
date: 2026-12-14
---

# The add-on carries only the rules: no core rides in the plugin

## Context and Problem Statement

[Decision 0005](0005-the-core-rides-in-the-plugin.md) put Dazzer's core skills in the plugin:
Dazzer's pipeline wrote `source/core/`, and `scripts/generate.mjs` copied each of its skills into
`plugins/dazzer/skills/` and recorded what it carried in `plugins/dazzer/hooks/core-carried.ts`.

Dazzer then chose to serve every skill a person gets from one place, Dazzer itself, so that each one
reaches exactly the people it is meant for and each use is seen and measured. The add-on was cut
back to Dazzer's seven rules, and `source/manifest.json`'s `rules` names them. But the machinery of
the core stayed: the generator still read `source/core/` and copied whatever it named, the record
stayed at version 0, and the core's tests still expected a core to be written. The next regenerated
pull request carried a set of five shelf skills back into the add-on.

What may ride in the add-on, and what reads `source/core/`?

## Decision Drivers

- **One place for every skill.** A skill that reaches a chat both from the add-on and from Dazzer
  is listed twice, the two copies can differ, and only one of them is measured.
- **Nothing left to bring a core back.** Code that copies a core is a way in for one, whatever a
  check says afterwards.
- **The rules still load where nothing is served.** Claude chat, Cowork and the phone run no hooks,
  and Claude Code asks Dazzer for served skills only when its telemetry is on. With it off, a chat
  has the seven rules from the add-on and no other skill from Dazzer.

## Considered Options

1. Keep the core machinery, and refuse any core skill that is not one of the seven rules.
2. Remove the core machinery: the add-on carries the seven rules and nothing reads `source/core/`.

## Decision Outcome

Chosen: **option 2**.

- `scripts/generate.mjs` never reads `source/core/`. The skills it writes into the add-on are the
  rulebook's, byte for byte, and `--check` refuses any skill folder that is not one of the rules
  `source/manifest.json` names.
- `plugins/dazzer/hooks/core-carried.ts` is gone, and nothing writes it again: a copy of it left in
  the plugin is a file nobody writes, which `--check` refuses.
- The report of what a chat loaded keeps its fields. `skills_carried` names the seven rules, with no
  version, since the add-on carries no skill that has one; `core_set_version` is never sent. Should a
  carried skill have a version again, it is sent as the whole number Dazzer keeps, never as text.
- A launcher run's version comes only from what Dazzer served in the chat.

### Consequences

- Good: every skill other than the rules reaches a person from Dazzer alone, measured there.
- Good: a regenerated pull request has no core to carry; a `source/core/` in the tree changes
  nothing in the plugin.
- Bad: with Claude Code's telemetry off, a chat gets no skill beyond the seven rules.

### Confirmation

`tests/core-in-plugin/generate.test.mjs` writes a made-up core into a copy of this tree, whole,
with an unreadable digest, and naming a skill that is not there, and finds the plugin generated
beside it byte for byte the plugin of a tree with none, the add-on's skills exactly the rules, and a
left-over `core-carried.ts` refused. `node scripts/baseline.mjs` runs that suite.
