---
status: superseded by 0006-the-add-on-carries-only-the-rules.md
date: 2026-12-05
---

> Superseded by [decision 0006](0006-the-add-on-carries-only-the-rules.md): the add-on carries only
> Dazzer's rules, and nothing reads `source/core/`.

# The core rides in the plugin: generated in full, never written by hand

## Context and Problem Statement

The plugin carries Dazzer's rulebook as skills, copied byte for byte from what Dazzer serves
([decision 0003](0003-one-way-in.md)). Dazzer also has a core: a small set of skills every person
gets, each a method with the programs it runs. The set is chosen in Dazzer's settings and changes
there, with no change to Dazzer's code.

The generator knew only the rulebook. So the core's skills had no place in the one plugin, and
nothing checked a copy of them.

How do the core's skills reach every person, in every app, as exactly what Dazzer holds?

## Decision Drivers

- **One route per kind of skill.** A skill that reaches a chat by two routes is listed twice, and
  the two can differ.
- **It works where serving is off.** Claude chat, Cowork and the phone run no hooks, and a company
  account may switch a served skill off. A skill carried in the plugin still loads there.
- **Nothing is fetched to be followed.** Anthropic's directory policy 2.F: "Instructional Software
  must not direct Claude to dynamically pull behavioral instructions from external sources for Claude
  to execute."
- **A change is a setting, not a pull request written by a person.**

## Considered Options

1. Dazzer serves the core's skills live through the connection, and the plugin carries a pointer.
2. Both: served live in Claude Code, carried in the plugin for the other apps.
3. The plugin carries the core's skills in full, in every app, regenerated when the set changes.

## Decision Outcome

Chosen: **option 3**. The core's skills ride in the one plugin, in every app, as their full text.

- **Generated, never written by hand.** Dazzer's own pipeline writes `source/core/`: one folder for
  each skill, holding its `SKILL.md` and its programs, and `digest.json`, which names the core's
  version and, for each skill, its version and every file's SHA-256. `scripts/generate.mjs` copies
  each folder to `plugins/dazzer/skills/<key>/`, every file byte for byte.
- **In full.** A core skill carries its whole method. No line in a skill, and no line at a chat's
  start, sends the AI to Dazzer for a rule or a method.
- **Regenerated from Dazzer's settings.** When the core's set changes in Dazzer's settings, the
  pipeline writes `source/core/` again and opens the pull request, which merges once this
  repository's checks pass. The change reaches a person with the plugin's next version.
- **Pulled back for everyone at once.** Returning the set to its earlier version regenerates the
  plugin at that version. Returning it to no core removes `source/core/`, and the generator then
  removes every core skill folder its last run wrote, so the plugin is the rulebook plugin again.
- **A record of what was carried.** The generator writes `plugins/dazzer/hooks/core-carried.ts`: the
  core's version, and for each skill its version, its manifest digest and every file's SHA-256. The
  manifest digest is the SHA-256 over the skill's `<path> <sha256>` lines, sorted, so a changed
  program with an unchanged `SKILL.md` is a different digest. The module reads this record to tell
  Dazzer which version of a skill a chat opened.
- **The plugin is one for every account.** A change to the core's set reaches everyone with the
  plugin together, never one person first.

### Consequences

- Good: a core skill is listed once, by one route, in every app.
- Good: the core loads in Claude chat, Cowork and the phone, which run no hooks.
- Good: what a person's AI reads is what Dazzer holds, to the byte, and a check says so.
- Bad: a change to the core reaches Claude Code with the next plugin version, slower than serving
  it live would.
- Bad: a typed install stays on the version it installed until auto-update is turned on, so it
  would keep an old core. [The install guide](../install.md) says how to turn it on: `/plugin`,
  **Marketplaces**, **dazzer**, **Enable auto-update**, or `"autoUpdate": true` in an admin's managed
  settings.

### Confirmation

- `node scripts/generate.mjs --check` fails, naming the file, when a core file under
  `plugins/dazzer/skills/` differs from `source/core/`, and when a file is there that nobody writes.
- The generator refuses a core skill named like a rulebook skill, a file that is not text, and a
  file over 512 KiB, each by name.
- `scripts/checks/check-rulebook-copy.mjs` accepts only the files the core's digest names: it
  refuses a file whose bytes differ from the digest, a named file that is missing, and a file the
  digest does not name, in `source/core/` and in the plugin.
- `scripts/checks/check-rules-not-restated.mjs` reads the core's skills too, so a core skill that
  repeats seven words of the rulebook fails before a release.
- `tests/core-in-plugin/generate.test.mjs` runs all of this on a made-up core of two skills, one
  with a program, and `node scripts/baseline.mjs` runs that suite.

## More Information

The first real core arrives by the first regenerated pull request. Until then `source/core/` is not
there, `core-carried.ts` says version 0 and no skills, and the plugin is exactly the rulebook plugin.
