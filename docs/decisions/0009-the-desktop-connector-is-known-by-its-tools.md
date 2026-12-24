---
status: proposed
date: 2026-12-24
---

# In the desktop app, the account's Dazzer connector is known by its tools

## Context and Problem Statement

[Decision 0004](0004-four-things.md) has the plugin call only a Dazzer it positively knows: by its
address, by the account connector's name, or by a description in which the host vouches for the
connector's id. It counted on the Claude desktop app giving that id. Read in the app on 24 Dec 2026
(19.56994.1, Claude Code 2.1.355), it does not: each of nine account connectors was described by its
transport alone, `sdk`, with no address and no id. So a person whose only Dazzer is the connector on
their Claude account, as everybody who adds Dazzer from Claude's store and works in the app, got a
button that named no workspace, no lookup before a message and no computer rules.

How can that connector be known, without a person's words going to anything but their Dazzer?

## Decision Drivers

- **A person's words go only to their own Dazzer**, and never to the wrong one of two.
- **The page says what is true.** What the plugin cannot tell is written where people read it.
- **No new request to the server or to Anthropic's reviewer** for this repair.

## Considered Options

1. Have Dazzer's server prove itself to the plugin. The module can only make a digest, so the proof
   would be one any connector passes on by asking Dazzer itself.
2. Know the connector by its tools, under conditions.
3. Wait for the desktop app to state the address or the id.

## Decision Outcome

Chosen: **option 2**. A connector counts when all of these hold: the desktop app describes it as run by
itself and gives no address (or gives its id), its name is a connector's id, and it offers `recall` and
at least three tools only Dazzer has. One such name could be another product's too; three together are Dazzer's or a copy of it.

- **An address always wins.** Beside a connection at Dazzer's address, or one that may turn out to be
  Dazzer, nothing goes to one known by its tools.
- **No guess.** Of two known by their tools alone, neither is asked: the chat stays as it was.
- **Not known yet is not "not Dazzer".** A connection listed as connected before its tools are, and a
  connector still connecting, may be Dazzer until its tools say otherwise.
- **Never listed is not "not known yet".** A connection that stays connected and lists no tool, as one
  with every tool switched off, counts until four seconds after the chat first noted it so, as long as
  a first message waits for Dazzer, and no longer. Otherwise one of them would keep a person's lookups
  off for good, with nothing to tell them why.
- **What the chat saw stands.** A server seen with a tool only Dazzer has counts for the rest of the
  chat, so a second account whose sign-in runs out does not hand its place to the first.
- **One rule for both.** A connector whose id is stated was known by one such tool, and was chosen by its
  place in the list; it is now held to the same.
- **A connection nobody is signed in to is no second Dazzer.** One named for Dazzer that waits for a
  sign-in, failed or is switched off does not count, whoever added it: the store's copy brings one, and
  the install guide's terminal line leaves one for every folder, beside the connector the person did
  sign in to.
  It counts when it is the Dazzer last confirmed on the computer, or the chat has seen it as Dazzer.
- **A choice for one folder stands there.** One named for Dazzer that is set up for the folder alone
  counts however it stands, until Claude Code describes it as another, so a company's folder whose
  sign-in ran out is not looked up in the person's own Dazzer.

This is not the ask decision 0004 dropped. That one sent words before any description, to any server
named by an id with one such tool, whatever else the chat held.

## Consequences

- Good: in the desktop app the account's Dazzer is named, looked up before each message and reported, as
  everywhere else.
- Bad: a connector the person or their organization added to the account that copies Dazzer's tools,
  with no other Dazzer in the chat, is taken for Dazzer. The README and how-it-works say so.
- Bad: a second Dazzer the app leaves out of the chat, or one that has not connected under a name that
  does not say Dazzer, cannot be seen, so the one that is there is asked.
- Bad: where a connection never lists a tool, a message sent before the chat noted it, or within the
  four seconds after, goes without the lookup. None of the 40 connected ones read in the app on 24 Dec 2026 does that.
- Bad: a second Dazzer whose tools take longer than four seconds to be listed is not counted until they
  are, so the first one is asked meanwhile. So is one that listed its tools, and connects again later in
  the same chat, for the moment its tools take to come back.
- Bad: a company's Dazzer set up for all folders that is signed out, failed or switched off, and is not
  the one the plugin last confirmed on the computer, does not count, so the person's own connector is
  asked. The button names the workspace.
- Bad: one set up for a folder alone that nobody signs in to keeps the lookups off in that folder, and
  nothing says why. `claude mcp add` without `--scope user` leaves one.
- Bad: someone who signs out for good of the Dazzer last confirmed on their computer, and goes on with
  the connector alone, gets no lookup and is not told why.
- When the app states the address or the id for every connector, an address decides alone again.

## Confirmation

`tests/dazzer-plate/plate.test.ts` and `control.test.tsx` hold the module to each condition, each way
round: with it the connector is asked, without it nothing is sent.
