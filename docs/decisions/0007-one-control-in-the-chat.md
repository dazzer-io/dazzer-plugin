---
status: accepted
date: 2026-12-21
---

# One control in the chat: Dazzer on or off, and which workspace

## Context and Problem Statement

[Decision 0004](0004-four-things.md) took the plate pane out of the plugin: a panel of work and
records nobody used, and most of the code. Since then the plugin has drawn nothing. A person in a
chat could not see whether Dazzer was working there, could not keep one chat out of it without
disconnecting it everywhere, and could not say which workspace a chat belongs to: an answer or a
save went to the home workspace, or to whichever one the AI named.

What should the chat itself show, and what must stay true of it?

## Decision Drivers

- **A person must be able to keep a chat out of Dazzer**, and to see that it is out.
- **A control that says one thing while another happens is worse than none.** Someone who reads
  "off" says things they would not say otherwise.
- **0004's reason still holds.** The pane went because nobody used it, so what returns must be
  small, and its use counted.
- **Claude Code reviews a call before it runs.** In auto mode, a call a plugin changes after that
  review is stopped, so a plugin cannot quietly put the workspace into the AI's calls.

## Considered Options

1. Draw nothing, and leave on, off and the workspace to the settings of the connection, for every
   chat at once.
2. One control that writes the chosen workspace into the AI's calls as they pass.
3. One control that refuses a call which does not match what it says, with the words to send.

## Decision Outcome

Chosen: **option 3**. In the Claude Code desktop app, one button in Claude's own row under the message
box and one line above it say whether Dazzer is on in this chat and which workspace it uses. The
button opens the line, and the line changes both, for that chat alone.

It replaces 0004 on one point, that the plugin draws nothing in the chat and runs only the hooks its
four things need. The pane stays gone: no `/plate`, no list of work, nothing sent in the person's
name. The other parts of 0004 stand, the rule on which connection is Dazzer among them.

**No drift.** What the button says is what happens. The rule in full:

- The button, the line and every guard read one value, the last press, kept with the conversation and
  in a small file of the chat's own. The guards read it as a call is made and again as it runs, since
  a press may come while the call waits for permission.
- **A press does what it says.** The button opens the line and never closes it; only the close mark does.
  Each look of the switch turns Dazzer the way it says, never to the opposite of what is stored, and both
  looks are always drawn, one hidden, since Claude Code drops a press on a button its newest drawing lacks.
- **Refuse, never rewrite.** Off, a call to Dazzer is refused. With a workspace chosen, a call that
  does not name it is refused, with its name, its number and how to name it. The plugin's own calls
  name it from the start.
- **The AI is told of a choice, once.** The next message after the person chooses a workspace carries one
  line with its name and number, and so does the next after a compaction or a restart. Without it, an AI
  asked which workspace it uses answered with the one from before.
- What cannot be read is off. A chosen workspace that cannot be reached makes calls wait, and none
  falls back to the home one.
- On again, each save the AI makes in that chat asks the person first, since what was said while
  Dazzer was off is still in the chat.
- Off does not lift the person's own computer rules: the report of what the chat loaded, which holds
  no word of it, still goes, so its answer brings them. What was already waiting when it was turned off
  goes too, with no word of the chat: counts, skills opened, verdicts.
- Dazzer says itself which of its tools takes a workspace, and as what, so the plugin keeps no list of
  tools that could fall behind.

### Consequences

- Good: a person sees whether Dazzer is on in a chat, and can keep one chat out of it or in another
  workspace.
- Good: no call is changed after it was reviewed, so auto mode keeps working with a workspace chosen.
- Bad: an AI's call that leaves the chosen workspace out is refused, then sent again.
- Bad: on a Claude Code older than 2.1.339, the version the control is tested on, there may be no button
  or line. 2.1.333 refuses a part of the line, so the plugin draws no button there either: one that opens
  nothing is worse than none. Dazzer is then simply on, and its reminders, reads and saves work as usual,
  as run on 2.1.333; the versions between were not run. Whether the line can be made is asked of Claude
  Code at each drawing, never read from its version. Updating Claude Code brings both.
- Bad: Claude Code refuses a whole module that names an event it does not know, and this one names
  `tool.run`, new in 2.1.326, and `session.load`, new in 2.1.333. Before 2.1.333 it loses the module,
  reminders included, until it is updated; the connection is not in the module and still works. No such
  version was run: 2.1.333 itself, given a made-up plugin that names an unknown event, dropped its
  module and kept its connection. The loss was accepted: `tool.run` is the only place where a press
  made while a call waits for permission can still stop that call, no other event hears it, and nobody
  seen using Dazzer was on an older version.
- Bad: the control reaches only calls Claude Code makes in that chat. A shell, a browser or another
  chat the AI opens is outside it, and so is a chat whose plugin is removed while it is open.
- Its use is counted as `control_act`, with no word of a chat and no workspace's name, so if nobody
  uses it either, that is known.

### Confirmation

`tests/dazzer-plate/control.test.tsx` holds what the button says to what each call does, in every
state. `scripts/checks/check-look.mjs` holds what is drawn to the approved pictures.
`scripts/checks/check-readme-discloses.mjs` refuses a README that leaves out a call the control makes,
the workspace it names or the `control_act` report.
