---
status: accepted
date: 2026-12-05
---

# Four things: the plugin keeps the check, the pick-up, the save reminder and the skills

> **Superseded in part, 21 Dec 2026, by [decision 0007](0007-one-control-in-the-chat.md):** the plugin draws one control in the chat again.
>
> **And 24 Dec 2026, by [decision 0009](0009-the-desktop-connector-is-known-by-its-tools.md):** a connector the desktop app describes with no address may be known by its tools.

## Context and Problem Statement

By 1.1.2 the Dazzer plugin carried five things: the check before each message, the pick-up after a
compaction, the save reminder, Dazzer's seven rulebook skills, and the plate pane, which
[decision 0003](0003-one-way-in.md) folded in from `dazzer-plate`. The pane was most of the code:
`hooks/plate.tsx`, and in `hooks/recall.tsx` its registration, its reads, its questions to the AI,
its timers and its drawing, about 2,000 of the 2,230 lines of hook code, with eight hook events,
six of the README's sends, an option, a help section and most of the module's tests.

Dazzer's decision (5 Dec 2026): the panel was a product nobody used, and the plugin should be
simple and efficient, doing only what Dazzer needs.

A second fault sat in the check itself. The Claude desktop app names each account connector by its
id and never describes a deferred tool, so its Dazzer is often listed with only `recall` loaded, or
none of its tools. The module judged such a connector "other", found no Dazzer, and told the AI on
every message after the first that Dazzer was not connected, in a chat where it worked. An earlier
fix had tried to cure the desktop app by sending the person's words to any id-named server the
engine listed that offered `recall` and a tool named as one of Dazzer's own, before any description; that cure
needed a disclosed risk, a lookalike under such a name being sent what Dazzer is sent, and it still
missed the connector with only `recall` loaded.

## Decision

Plugin 1.2 keeps four things, and cuts the rest:

- **Kept:** the check before each message, the pick-up after a compaction, the save reminder
  (`capture-sweep.sh` and `own-place.sh`, unchanged) and the seven skills.
- **Cut:** `hooks/plate.tsx`; every pane part of `hooks/recall.tsx` (the `/plate` command, its
  session-start, command, turn, tool-call and render hooks); the pane's types; its sends, sources,
  moments and hooks in `source/words.json`; the **Plate pane** option and the `plate` keyword in
  `source/manifest.json`; the panel block in `tools.manifest.json`; the pane's pages; and the
  generator's and checks' handling of the pane file. The retired `dazzer-plate` entry stays, so
  Claude Code keeps removing that old plugin. The helpers the check needs (which server is Dazzer)
  moved into `hooks/recall.tsx`, now the only hook code: 514 lines.
- **A desktop Dazzer is never called not connected.** A server named by a connector's id that the
  engine lists, with no address, is maybe Dazzer, described or not, whatever of its tools are loaded
  (unless its description vouches it as Dazzer): the message gets the fixed line asking the AI to
  call Dazzer recall itself, never the line saying Dazzer is not connected. A chat's first message
  stops waiting once every such connector the engine lists, and no other Dazzer, is connected.
- **The plugin calls only a Dazzer it positively knows**: by its address, the account
  connector's name, or a description in which the host vouches for its id and which offers Dazzer's
  own tools. The earlier fix's direct ask of an undescribed id-named server is dropped, and the lookalike text
  with it: no connection is ever sent the person's words because of its name's shape.
- **The pick-up waits for Dazzer.** A compaction is remembered until a message finds Dazzer,
  rather than being consumed by a message sent while Dazzer was not listed. That message asks
  `resume` once (or not at all when Dazzer offers none), and the compaction is then forgotten
  whatever `resume` answers, unless another compaction landed while the message was handled.

## Consequences

- Good: the hook code falls from 2,230 lines to 514, and the hook events from nine to three;
  nothing posts in the person's name any more.
- Good: a desktop user with a working Dazzer is never told it is not connected, and the privacy
  rule needs no exception: words go only to a connection known to be Dazzer.
- Bad: before the desktop app describes its Dazzer, the module does not put Dazzer's answer beside
  the message itself; the AI calls Dazzer through its own connection. A person whose desktop chat
  holds an id-named connector and no Dazzer is not told how to connect Dazzer.
- Bad: a `resume` that fails, answers an error or nothing, or times out is not asked again after
  that compaction, so the AI is not handed its saved place for it.
- People who used `/plate` lose it; the version is 1.2.0, a minor release, since the remaining
  behaviour only narrows.

## Confirmation

`tests/dazzer-plate/plate.test.ts` holds the module to it: an id-named server with only `recall`
loaded, and one listed with none of its tools, get the fixed line and are sent nothing; no `plate`
command is added at a session's start; a compaction while Dazzer is not listed still brings the
pick-up once it is; a described desktop connector without `recall` listed is never told Dazzer is
not connected; a failing `resume` is asked once only; a compaction during a message is kept for the
next; a ready desktop chat's first message does not wait the whole hold. `scripts/checks/check-readme-discloses.mjs` holds the README's sends to the
module, which now makes only `recall` and `resume`.
