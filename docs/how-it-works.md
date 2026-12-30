# How it works

The Dazzer plugin carries Dazzer's rules as skills, and hooks that act at set
points in a chat: when it starts, when you send a message, at the end of a reply, or after the chat
is compacted. In Claude Code the plugin's module asks Dazzer itself what applies before each
message, and where the chat stood after compaction, but only when a connection that counts as Dazzer is
listed in the chat: one at
Dazzer's address; the connector on your Claude account named Dazzer; or, where Claude Code reports
no address, as in the desktop app, a connector on your Claude account known by its tools, when
nothing else in the chat is or may be Dazzer
([which connection counts](#before-each-message-in-claude-code)). A connection it cannot tell
yet, such as the desktop app's connectors before Claude Code describes them, is asked nothing: on full, one
fixed line says the lookup brought no answer. The one exception: in a chat Claude Code has not described
yet, as one an agent or a script starts, a connection with the name and exactly the tools of the
Dazzer this computer last confirmed gets the chat's reports once its first message has gone on; it
is never asked about your message, and nothing your AI reads changes
([A chat an agent starts](#a-chat-an-agent-starts)). Only when the chat has no connection that is or may be
Dazzer does it add one line saying Dazzer is not connected, so no message shows you an
error. In other tools the hooks
add short fixed notes. In Claude chat and Cowork the lookup and the button do not work, though Cowork
can run the prompt to save, as Anthropic describes it. Everything else happens
through the connection your tool holds: your AI reads from your Brain and saves to it there.

## Words used in these docs

| Word | Meaning |
| --- | --- |
| Dazzer Brain | Your shared record, kept by Dazzer, of what you and your team know and decide. |
| Connection | How your tool reaches your Brain, signed in as you. On a Claude account it is the Dazzer connector; every other tool adds Dazzer by its address, `https://graph.dazzer.io/mcp`, in the tool itself. |
| Hook | A small command your tool runs at a set point in a chat. The plugins' hooks add the notes. |
| Module | Code a Claude Code plugin runs inside Claude Code, beside its hooks. The Dazzer plugin's module asks Dazzer before each message and after compaction. |
| Reminders | The notes the hooks add: check before answering, prompt to save, note after compaction. |
| Prompt to save | The note asking your AI to save what was decided. It starts `[Dazzer]` in Claude Code and `Dazzer checkpoint` elsewhere. |
| Compaction | When your tool shortens a long chat to make room. Your AI can lose what it was told earlier. |
| Saved progress | Where the work in a chat stands, which your AI saves to your Brain and restores after compaction. |
| Skill | An instruction file your tool loads when a request matches its description. `dazzer` ships Dazzer's rulebook as seven of them, and one of its own. |
| Marketplace | The list of plugins in this repository that your tool installs from. Its name in your tool is `dazzer`. |

## The pieces

| Piece | What it is | Who needs it |
| --- | --- | --- |
| `dazzer` | Dazzer's rules as skills, the hooks, the prompt to save, and in Claude Code the module. Carries no connection. | Everyone |
| The Dazzer connector | The connection to your Brain, added on your Claude account. | Claude Code, Claude chat and Cowork |
| Dazzer by its address | The connection to your Brain, `https://graph.dazzer.io/mcp`, added in the tool itself. | Every other tool, and Claude Code where the plugin was typed in |
| Dazzer from Claude's store | The rules, the connection and the module in one, with no hooks that run commands and no scripts (`store/claude/`). | Anyone on a Claude account, in place of the first two |
| `dazzer-antigravity` | The same reminders in Antigravity's format. Carries no connection. | Antigravity only |

The plugin you install from this repository's Claude store carries no connection, on purpose; only
the store copies, Claude's among them, declare Dazzer's one server. In Claude
Code a plugin's own connection outranks the connector on your Claude account and asks you to sign in
a second time, so there is one way in per tool. The plugins that left the store, and how they are removed, are in the
[install guide](install.md#claude-code). The decision records explain why:
[the first](decisions/0001-reminders-apart-from-the-connection.md),
[the account connector](decisions/0002-one-plugin-uses-the-account-connector.md),
[one way in](decisions/0003-one-way-in.md),
[four things](decisions/0004-four-things.md),
[the core rides in the plugin](decisions/0005-the-core-rides-in-the-plugin.md), which the next replaced,
[the add-on carries only the rules](decisions/0006-the-add-on-carries-only-the-rules.md),
[one control in the chat](decisions/0007-one-control-in-the-chat.md),
[the store copy carries the reminders](decisions/0008-the-store-copy-carries-the-reminders.md),
[the desktop connector is known by its tools](decisions/0009-the-desktop-connector-is-known-by-its-tools.md), and
[a hook states facts](decisions/0010-a-hook-states-facts.md).

## What reaches your AI

| Note | What your AI is told |
| --- | --- |
| Check before answering | In Claude Code: what Dazzer finds applies to your message, asked before each message when Dazzer is listed in the chat. If that ask fails, Dazzer is still connecting, or a connection that may be Dazzer cannot be told yet, one fixed line saying the lookup brought no answer. On a chat's first message, a Dazzer present but not ready (still connecting, not yet confirmed, its tools not loaded, or no list of connections to tell) adds one line saying Dazzer is not confirmed yet and is asked from the next message; when nothing in the chat is or may be Dazzer, or a Dazzer is listed but none of the chat's calls has reached it yet, one line saying Dazzer is out of reach takes the fixed line's place, once a chat; on full, for a listed Dazzer, the line says instead that Dazzer's start-up lookup didn't run. If Dazzer waits for you to sign in and no other Dazzer is connecting or connected, one line saying Dazzer is added but not signed in, and on a first message nothing beside it; a Dazzer connecting, then one connected, wins over the sign-in and gets the fixed line, and so does any connection that may be Dazzer, connected with its `recall` listed, as one added in a terminal before Claude Code states its address, which on a first message also gets the not-confirmed line, never that Dazzer cannot be reached. If the chat has no Dazzer connection at all, from its second message on, one line saying Dazzer is not connected here. Elsewhere: look in your Brain before answering anything it may already know, and say so plainly if the Brain cannot be reached. |
| Prompt to save | In Claude Code: that nothing said in this chat since the last save is in Dazzer, and the name of the chat's own place there. Elsewhere: save what was decided. |
| After compaction | In Claude Code: this chat's saved progress, asked of Dazzer once, with your first message that finds Dazzer. Elsewhere: restore your saved progress before carrying on, and before asking you to repeat anything. |

In Claude Code each note states a fact. What your AI does with it is in one skill, `reading-dazzer-lines`,
which you can read in your skills list.

When each note arrives in each tool is the [Supported tools](../README.md#supported-tools) table.

Every fixed note the plugin adds starts with `[Dazzer]` or `Dazzer checkpoint`, so it cannot be
mistaken for your own words. In Copilot the same sentence sits in the instruction file. In Claude
Code, what the check before each message and the pick-up after compaction add is Dazzer's own
answer, decided by Dazzer's settings for you, not a sentence in the plugin. The notes go to your AI
model as part of the chat, like anything else in it.

Codex reads the same hooks file as Claude Code. That file lists the plugin's module, which Codex does
not run, and a tool that meets a key it does not know may drop the whole file. Whether Codex still
runs the file's prompt to save has not been watched, so nothing here promises it. Dazzer's rules
reach Codex as the plugin's skills.

The skills are Dazzer's rulebook: what Dazzer is, checking before answering, saving and correcting,
what is worth saving, keeping your place, handing over documents, and talking with you. They are
copied byte for byte from what Dazzer itself serves, and a check refuses a copy that differs, so
the rules a skill says and the rules Dazzer serves never disagree. A new rulebook reaches you with
the next plugin version; Dazzer also serves the current rules through the connection.

The plugin carries those seven rules and one skill of its own, `reading-dazzer-lines`, for the notes
above; only Claude Code gets those notes from the plugin's module. Every other skill, Dazzer's and your own,
comes from Dazzer through the connection, to the people it is meant for, in the apps that ask for
it: Claude Code asks only when its telemetry is on, so with it off a chat has the plugin's
own eight and no other skill from Dazzer. A change to the rules reaches you with the next plugin
version, so it reaches you by itself only when the plugin updates itself. Added from your Claude
account, it does. Installed by
typed lines, it does once you turn automatic updates on: type `/plugin`, go to **Marketplaces**,
choose **dazzer**, and select **Enable auto-update**. An admin can turn them on for everyone with
`"autoUpdate": true` on the `dazzer` entry of `extraKnownMarketplaces` in managed settings, and you
can for yourself with the same entry in your own settings file.
[The install guide](install.md) has the steps.

### Before each message, in Claude Code

The plugin's module looks among the tools the chat has for Dazzer's `recall`, and takes for Dazzer
only a connection Claude Code lists in the chat that is one of these:

- a connection Claude Code reports at Dazzer's address, `https://graph.dazzer.io`;
- in the copy from Claude's store, the connection that copy brings, which its own `.mcp.json` names at
  Dazzer's address: from when its `recall` is listed until Claude Code describes it, and only where
  Claude Code's own list of the chat's connections says it comes from a plugin and no other there has
  the name. Another plugin also named dazzer that takes its place there is taken for it until then.
  The copy from GitHub brings no connection, so beside it a connection of that name is asked nothing
  until Claude Code reports its address;
- where Claude Code states no address, the connector on your Claude account named Dazzer
  (`claude.ai Dazzer`), which is asked first. Any connection can be given that name, so before Claude
  Code describes it, it counts only where Claude Code's own list of the chat's connections says it
  comes from your account (scope `claudeai`) and no other there has the name. Where Claude Code gives
  no such list, it is asked nothing until it is described, as your first message is answered;
- where Claude Code describes a connector on your Claude account and reports no address for it, as
  in the Claude desktop app, one known by its tools: it offers `recall` and at least three tools only
  Dazzer has, such as `list_types`, `remember_many` and `report_gap`, and nothing else in the chat is
  or may be Dazzer.

An address, once Claude Code reports it, decides by itself. With no address, the connector
named Dazzer still counts by its name when Claude Code describes it as your Claude account's
connector (`claudeai-proxy`).

The third kind is told in the desktop app by how it is described there: run by the app itself
(`sdk`), named by a connector's id (any 8-4-4-4-12 hex name), and nothing more. While any of these
is in the chat, no connection is known by its tools, and nothing goes to one:

- a connection at Dazzer's address, listed now or earlier in the chat;
- another that offers a tool only Dazzer has, or all six of Dazzer's main tools, so of two Dazzer
  accounts neither is asked, since the plugin does not guess which one you mean;
- one seen earlier in the chat with a tool only Dazzer has, though its sign-in has run out or it has
  left the chat since: the plugin asks again without it in a new chat, once this one is cleared, or
  once it is closed and opened again, unless it is the one in the next line;
- the Dazzer this computer last confirmed, when it is another one;
- one Claude Code has not described yet that offers `recall`, or that is named for Dazzer and is
  connected or still connecting;
- one named for Dazzer that is set up for this folder alone, whether connected or not, until Claude
  Code describes it as another: it is the choice made for this folder. One nobody signs in to keeps the
  lookups off in that folder: sign in to it there, or remove it;
- one that is connected and lists none of its tools, until four seconds after the chat first noted it
  so, as it opens or with a message: its tools may still be on their way. One that lists none after
  that has none, as one with every tool switched off;
- a connector named by its id that is still connecting.

Any other connection named for Dazzer does not count among them while it waits for a sign-in, failed or
is switched off, unless it is the Dazzer this computer last confirmed or this chat has seen it as
Dazzer. This plugin's copy from Claude's store brings one, and the `claude mcp add` line in
[Install](install.md) leaves one for all your folders: people signed in on their Claude account never
sign in to it. Someone who did sign in to it once, signs out for good and goes on with the connector
alone gets no lookup by the plugin and no workspace name, and the plugin does not tell them why: signing
in there again brings both back. On full their AI gets the
fixed line with each message, and the plugin's skill on these lines says to call `recall` itself then.

**What this cannot tell apart.** A connector you or your organization added to your Claude account
that copies Dazzer's tools, with no other Dazzer in the chat, would be taken for Dazzer and sent what
Dazzer is sent. Nor can the plugin know of a second Dazzer that the desktop app leaves out of the chat, that
has not connected and has no name saying so, that lists none of its
tools for longer than those four seconds, or that has every tool only Dazzer has switched off and one of the
main six as well: the other one is then asked. And where your company's Dazzer is set up for all your
folders and is signed out, failed or switched off, and is not the one the plugin last confirmed on this
computer, the connector on your Claude account is asked, though it may be your own Dazzer. The button
names the workspace your messages are looked up in.

A connection is never taken for Dazzer because its name holds "dazzer", because it offers fewer of
Dazzer's tools than that, or because it is named by a connector's id: it is asked nothing, and sent
nothing but in the one exception ([A chat an agent starts](#a-chat-an-agent-starts)). Such a connection may be
Dazzer, so while one is listed on full the module adds the fixed line saying the lookup brought no
answer, and never the line saying Dazzer is not connected.

Claude Code states a connection's address only once it has shown that connection's tools to your
AI, so one added in a terminal as `dazzer` is asked from a chat's second message on. The first gets
the fixed line below and one more saying Dazzer is not confirmed yet in this chat and is asked from
the next message; never that Dazzer cannot be reached, and it is asked nothing. Nothing is reported
to it either, but in the one exception: it matches the Dazzer this computer last confirmed (see
[A chat an agent starts](#a-chat-an-agent-starts)). The same goes for any Dazzer present but not
ready on the first message (see below).

Found, it sends your message to Dazzer inside one question, waits up to 30 seconds for the answer,
and puts the answer beside your message for your AI only. Dazzer takes a question of at most 2,000
characters, the plugin's own words included: a message that fits is sent word for word, and a message
too long for one question is sent as its start and its end, cut between words where it can be, with
`[...]` for the part left out. It asks for the reply a hook adds
(`reply_as: "hook"`), so Dazzer can tell the plugin's question from your AI's own, and puts the facts
in that reply beside your message: each record, the headings over them, that none was found, that
more matched than the reply carries, and where they were read. Any other line of the reply is left out. If the
ask fails, on full it adds one fixed line saying the lookup brought no answer.

Some prompts are not looked up, and the module adds nothing to them: a slash command, a hidden prompt,
a prompt a plugin sends, a notice Claude Code marks as its own, such as the one saying a background
command finished (`task-notification`, `observer`, `observer-activity` and `auto-continuation`), and a
message another Claude chat sends (`peer` and `peer-send-message`).
What a chat says once, at its start or after compaction, waits for the next message that is looked up,
and so do waiting reports. Any other prompt is looked up, including one with no mark of where it came
from.

Not listed is not the same as not there. When Dazzer's `recall` is not listed, the module reads
Claude Code's own list of the chat's connections and how each stands. A Dazzer connection still
connecting, one that may be Dazzer (its address not known yet, or a desktop connector named by its
id, described or not, whatever of its tools are loaded), or no list at all, gets the same fixed line; one
waiting for you to sign in gets one line saying Dazzer is not signed in, unless another
Dazzer connection is still connecting or is connected, which needs no sign-in, or any connection
that may be Dazzer is connected with its `recall` listed, which your AI can call itself, as one
added in a terminal before Claude Code states its address: then the fixed line again. A connection
whose name holds "dazzer" and which Claude Code describes with no address stays one that may be
Dazzer, so while it is connected with its `recall` listed, the sign-in line does not come. Connecting wins first, then
connected, then the sign-in. The connection this plugin's copy from Claude's store brings has no address
until you sign in to it. While it waits for that, the line comes from your second message on, and only
when every other connection that may be Dazzer waits for a sign-in too, no Dazzer has answered in this
chat, and this computer last confirmed no other. Only on a message after the chat's
first, when that list holds no connection that is or may be Dazzer, does it add one line saying
that Dazzer is not connected here; the plugin's skill says how you connect it. Whatever happens, your message
goes on, and no message shows you a hook error.

Until 2 Dec 2026 this was a hook that called the connector by its name. A hook like that cannot look
first, and Claude Code shows a hook error whenever the server it names is not connected, so everyone
without that exact connector saw an error on every message. That is why it moved into the module.

### How much it says, in Claude Code

Dazzer keeps, for each person, how much it says in a chat: **quiet** or **full**. Each answer
Dazzer gives the module's question before a message says which, and that message obeys it, so a
change reaches your next message either way. The module keeps the last mode Dazzer said in the
plugin's store on your computer. When an answer says neither, or the question fails, runs out of its
30 seconds or is not asked, the module goes by that one; on a computer Dazzer never told, by the
default for everyone in your memory that Dazzer's answer at the chat's start named; and with
neither, quiet.

**Full** is everything this page describes. On a chat's first message, and on the first after the
chat starts again or is compacted, it also adds one line telling your AI the thread this chat keeps
its place under, made from the chat's id, so your AI saves under it and restores from it. Earlier
versions had `own-place.sh` say that line when the chat started.

**Quiet** adds only your own corrections Dazzer handed over and an answer from Dazzer that found
something:

- an answer saying no record came back adds nothing, and a question that failed adds nothing, not
  even the fixed line, save the out-of-reach line below; what failed is still counted in `chat_added`;
- a question that ran out of time adds one line saying Dazzer is not answering, once each time that
  starts, or the out-of-reach line below when nothing in the chat has reached Dazzer yet;
- from the chat's start, only the lines Dazzer wrote about your skills (below): no changes since
  your last chat, no line on rules or your own versions, and no line saying Dazzer is not
  confirmed yet;
- after compaction, your saved place only when the chat has one;
- the line on connecting Dazzer, or on signing in, once a chat;
- the line saying Dazzer is out of reach, once a chat, only when none is found or when the report of
  what the chat loaded does not reach it and neither does the question;
- no line on the chat's thread: the prompt to save names it when it runs, in the copies that carry one;
- what you changed on the line above the message box, Dazzer turned on again or a workspace chosen, as on
  full.

The prompt to save rides as before. What a release may add to a chat that has nothing to do with
your records is held by two checks: `check-quiet-cap.mjs` keeps the prompt to save no longer than
the one main carries, and `check-quiet-run.mjs`, one of the checks every change must pass, refuses a
change to anything the plugin can add to a chat until a quiet test run on real Claude Code chats,
bound to that change, reads green (`tests/quiet/runs.jsonl`). Green is the 11 cases the plugin
decides. The other five the server decides: whether a guess can replace your own words, whether a
past meeting shows as late work, whether work due beside a meeting still shows as late, whether an
item shown again and again is still pushed, and whether a late item stays listed however often it was
shown. They must be in the run too, and the check names each one that is not green without refusing
the change.

### The first message of a chat

Claude Code lists the connector on your Claude account only after a new chat opens. In the timing
runs of 2 Dec 2026 (8 new chats, the plugin at f28d530) it finished connecting 2.4 to 3.6 seconds
in and was listed 1.0 to 1.6 seconds after that, 3.35 to 5.22 seconds in, so a first message sent
straight away found no Dazzer. So on a chat's first message only, when Dazzer is not listed yet, the
module holds the message and looks again every quarter second, for at most the **Startup hold**
(4 seconds on the clock unless you change it), and lets it go the moment Dazzer is listed and known.
How Claude Code describes a connection while the message waits counts too, and so does each change of
its list of connections, which it announces as it happens (`state.set`). It also lets it go as soon as Claude
Code says every connection known as Dazzer waits for a sign-in, failed or is switched off. The one this
plugin's copy from Claude's store brings is not known as Dazzer until you sign in to it, so with that one
alone the message waits the whole hold. In the
desktop app it also lets it go as soon as every connection Claude Code lists that is or may be
Dazzer is a connector named by its id and connected: no wait makes such a connector known as Dazzer
before Claude Code describes it. With the store copy's connection beside them it waits for that
description, within the hold. The one exception:
Dazzer is described, and another connection has just connected with none of its tools listed yet. Then
the message waits for those tools, within the same hold, since they tell that the other is no Dazzer. In those
8 chats a first message waited 0.28 to 3.36 seconds, and Dazzer answered it every time; a 1.5
second wait had missed the connector in 6 of 8 earlier runs.

If Dazzer is still not listed when the wait ends, for any reason (it is slower than the hold, the
hold is 0, or there is no Dazzer connection at all), what the first message gets depends on the same
reading of Claude Code's list as any later message. If anything in the chat's tools or that list is
or may be Dazzer (one still connecting, one added in a terminal as `dazzer` before Claude Code states
its address, a desktop connector whose tools are not loaded yet), or Claude Code gives no list, the
first message gets the line any message would (on full the fixed line saying the lookup brought no answer, or the sign-in line) and, beside the fixed line, one line saying Dazzer is not confirmed yet
in this chat, so the plugin did not ask it about this message, and it is asked from the next message
once confirmed. Beside the sign-in line it gets no more. No name alone makes a connection Dazzer, so
it is asked nothing until then, and nothing is reported to it but in the one exception
([A chat an agent starts](#a-chat-an-agent-starts)). A first message is never told that Dazzer is not connected:
that line comes only on a later message, once Claude Code's list still holds no Dazzer. Since early
in a chat a Dazzer not listed yet cannot be told from none, a chat with no connection that is or
may be Dazzer waits the whole hold on its first message. The hold only waits; it sends nothing. To change it, see
[Settings](#settings).

Only when nothing in the chat's tools or Claude Code's list is or may be Dazzer when the wait ends
does the first message instead get one line saying that Dazzer is out of reach, so your skills are
missing here, and your rules are not checked. A Dazzer that is listed but that none of the chat's
calls has reached yet, neither the report of what the chat loaded nor the question to recall, gets
the same line with the message it was first asked about; one that answers with an error was reached,
and one that refused for a sign-in gets the sign-in line instead. The line takes the fixed line's
place, since your AI would otherwise be asked to call a recall it is told is out of reach, and comes
once a chat. The plugin notes that the line was shown and tells Dazzer once it answers. On full, a
listed Dazzer gets instead one line saying Dazzer's start-up lookup didn't run, once
a chat, or, when the question ran out of time, the line saying Dazzer is not answering, and nothing is noted: the plugin's lookup and your AI's own connection to
Dazzer are separate paths, so the plugin cannot tell that Dazzer is out of reach. Either way
the report of what the chat loaded waits in the chat and goes once Dazzer is found, or, in the one exception, once the first
message has gone on, to the connection matching the Dazzer this computer last confirmed. When
Dazzer is listed,
the report of what the chat loaded goes with the first message, beside the question to recall and
waiting no longer than it, and Dazzer's answer adds, on full, at most three lines: the skills changed
since your last chat, or, in place of that line, that your rules could not be read, so they are not
checked in that chat; where your own version of one of Dazzer's skills stands in for Dazzer's; and,
when the answer says so, that your own skills are not served in this chat. It adds
too, on quiet as well, each line Dazzer wrote itself about your skills, after `[Dazzer]` and on one
line: that they arrive in your next chat, when this is your first, or that one was taken away. When
that answer comes only after the first message, the next message that finds Dazzer carries these
lines, once; compaction never brings them back. A chat already open never gets a change, so a change
is named in your next chat. No line asks your AI to read a rule or a skill from Dazzer: Dazzer's rules ride in the plugin.

When Dazzer's answer hands over your own saved corrections, whether or not your memory uses Dazzer's core,
the first message also carries them under the heading `Your corrections:`, one to a line, each after
a fixed `- ` and with its name and summary as Dazzer handed it over and in its order: Dazzer chooses
and sizes the list, at most your twenty newest, and the plugin trims nothing, adds no other words of Dazzer's to them and tells
your AI nothing about them. The `- ` means no word handed over starts a line, where the plugin's own
words go. Line breaks and other control characters become spaces, so each stays on its own line;
direction controls (U+202A-U+202E, U+2066-U+2069) and marks (U+200E, U+200F, U+061C), zero-width
characters (U+200B-U+200D, U+2060, U+FEFF), the soft hyphen (U+00AD), hidden tag characters and
supplementary variation selectors (U+E0000-U+E007F, U+E0100-U+E01EF) are taken out, save a joiner
(U+200C, U+200D) a word or an emoji needs: one between two letters or marks, as in a Persian
half-space or a Devanagari half-form, or inside an emoji sequence, as in a family or a flag, stays,
so the words mean what you wrote. A backtick becomes an apostrophe, and half of a broken character
the replacement character (U+FFFD). Nothing else changes. One with no name is its summary alone,
and one with no summary is left out. With none, or from a Dazzer that hands over none, nothing is added. When that answer comes only
after the first message, the next message that finds Dazzer carries them, once. A later message
carries them again only after compaction, with the first message that finds Dazzer. Only a later answer
to the report of what the chat loaded that hands over none clears them, and so does choosing another
workspace, whose own then come; any other answer keeps them.

### A chat an agent starts

Claude Code describes a chat's connections only after its first message is handled, and a chat an
agent or a script starts (`claude -p`) may end with that one message, so its Dazzer, added in a
terminal, would never be confirmed and the chat would never report its start. So once a message has
gone on and the chat's reports go to a connection Claude Code described and the plugin knows as your
Dazzer, by its address or by its tools, the plugin keeps on your computer that connection's name and
a fingerprint of its tools: each tool's name and description. While the reports go to the connector
on your Claude account named Dazzer, which counts by its name, nothing is kept or changed.

The one exception: in a chat Claude Code has not described yet, as one an agent or a script starts,
a connection with the name and exactly the tools of the Dazzer this computer last confirmed gets the
chat's reports once its first message has gone on; it is never asked about your message, and
nothing your AI reads changes.

In full: a listed connection with the kept name, offering `computer_report`, whose tools give the
same fingerprint, gets every report the chat queues (what it loaded, skills opened, the check's
verdicts, launcher runs) from the timer after each message, for as long as Claude Code has not
described that name, and no Dazzer connection that takes reports or offers `recall` is described or
listed. One that its tools told gets them only while nothing else in the chat is or may be Dazzer, as
above. So no message
waits longer than it would without it. What Dazzer answers through it, about your rules, the
programs it served and your own skills, is kept aside, only its latest answer to the chat's load,
and becomes the chat's once Claude Code describes that connection as Dazzer: the check on your AI's
tool calls holds nothing sooner than it would without the kept address, and an open of one of your
own skills is not reported before then. If another Dazzer connection is confirmed first, Claude Code
describes the kept name as anything else, or it stops matching, every report it took is put back
with the chat's reports and goes to a confirmed Dazzer, as it would have with nothing kept; so with
the connector on your Claude account listed late, the check reads your rules from the first message
that finds it listed, as it did before there was a kept address. Any description of the kept name decides,
even with the same tools: one Claude Code describes at another address is sent nothing. A connection
whose name or tools differ, or nothing kept, and the chat goes as described above.

### The prompt to save

The prompt is a backstop for when your AI has not saved on its own. Each time it could run, the
plugin counts the lines in the record your tool keeps of the chat (in Claude Code, each message,
tool call and tool result adds lines). Once 250 new lines have built up since the last prompt, the
prompt goes out. In a busy chat that is roughly every six of your messages; in a quiet one, about
every twenty. Your AI judges what is worth keeping, saves it, and tells you in one line what it
saved. If nothing was decided, it says nothing.

In Claude Code the prompt rides with your next message, so nothing appears on screen.
Cursor and Antigravity offer no such point, so there it goes at the end of a reply. In Cursor it
appears in your chat as a message, as though you had typed it.

Dazzer from Claude's store carries no script and gives no such prompt: its skill `reading-dazzer-lines`
says to save when something settles ([why](decisions/0010-a-hook-states-facts.md)).

To keep a prompt from answering itself in Cursor and Antigravity, the plugin leaves a one-time note on disk that the very next reply reads
and deletes; the cost is that a genuine second reply straight after a prompt gets none. Devin tells
a plugin nothing about how long the chat has grown, so there the prompt never runs.

### After compaction

Your AI saves its progress in a chat as it goes. After compaction it is put back on track. In Claude
Code the module asks Dazzer for the chat's saved progress itself, by the name your AI last saved it
under in this chat, or else by the chat's id, when Dazzer lists
`resume`, once, with the next message you send that finds Dazzer listed, and adds the answer to it,
with your own corrections Dazzer handed over at the chat's start;
until one does, it keeps the compaction in mind rather than dropping it. Once Dazzer is found it
asks only that once, whatever Dazzer answers, and while Dazzer is not answering the question waits
until the plugin asks Dazzer again; a compaction that lands while that message is handled
is kept for the next. Where an organization manages Claude
Code, Claude Code passes a user's hooks on a compaction over, so there it does not arrive. The line
naming the chat's thread, on full, and the prompt to save use a label for the chat made from the same
id, so your AI saves under it and restores from it. On quiet no line names
one, so your AI may save under a name of its own or under none, where the next chat to do so saves over
it. A chat branched from this one can save under this one's name too. The module therefore hands over a
place it saw this chat save only when it still holds the very words this chat saved, which it knows by
their SHA-256 hash. It forgets where the place was saved when the chat is closed, and asks by the chat's
id again once it is reopened. The saved place comes only when the chat has one.
In Devin the note carries no label, so if several chats have saved progress your AI may be shown a
list to choose from.

### Turning Dazzer off, or changing its workspace, in one chat

In the Claude Code desktop app, one button under the message box says whether Dazzer is on in this
chat and which of your workspaces it uses, as in `Dazzer on · Northwind`. One line above the box
says the same, with a switch that turns Dazzer off or on, a menu of your workspaces and a mark that
closes the line. Only that mark closes it, and closing it changes nothing else. A press on the
button opens the line, and changes nothing when it is open. A press changes that chat alone; until
you press, Dazzer is on, in the workspace your calls go to anyway. With Dazzer not connected they
say so, and offer nothing to press but the close mark and the button. Nothing is drawn in the
terminal or any other tool.

The button and the line are tested on Claude Code 2.1.339. On an older one there may be neither: the
plugin draws the button only where Claude Code can draw the line it opens. Dazzer is then simply on,
unless you turned it off in that chat on a newer version, and its reminders, reads and saves work as
usual. That was run on 2.1.333; the versions between were not. Before 2.1.333 the question before each
message and the pick-up after compaction are missing too: Claude Code does not load a module that names an event it does not know, and this one
does. The connection and the skills are not in that module, so they still work. No version before
2.1.333 was run: that is how 2.1.333 treated a made-up plugin naming an event it does not know, which
lost its module and kept its connection and its skill. Update Claude Code to get what is missing.

What the button says is what happens: before a call to Dazzer goes, and again as it runs, the plugin
reads the last thing you pressed. When it cannot read what this chat chose, it takes Dazzer as off
there until you press again.

**Off stops, in that chat:**

- the question to Dazzer before each message, and the one after compaction;
- every call to Dazzer your AI, its helpers or another plugin makes, and every read of its resources:
  its tools leave the list your AI is given, and a call made anyway is refused with one sentence;
- every line the plugin adds, and the prompt to save.

**Off keeps running:**

- Dazzer's skills: each opens whole, with one line above it saying Dazzer is off in the chat;
- the report of what the chat loaded, sent as the chat starts and again each time you pick another
  workspace. It holds no word of the chat, and Dazzer's answer
  brings your computer rules, so the check on your AI's tool calls keeps holding them. The line above
  the message box says so while Dazzer is off: Your workspace's rules still apply;
- what was already waiting to be reported when you turned Dazzer off: counts, skills opened and
  verdicts, with no word of the chat;
- the counts of what you press ([What leaves your machine](#what-leaves-your-machine)).

What was said before you turned Dazzer off, and what your AI already read from it, stays in the chat.

**After off and on again**, for the rest of that chat, you are asked about each save your AI makes to
Dazzer, and you allow it or not: what was said while Dazzer was off is still in the chat, and a save
could hold it. In a chat where you set Claude Code to skip permission questions, this one is not asked
either. A read is not asked about. With your next message your AI is told, once, that what
was said meanwhile was not meant for Dazzer; the plugin's skill says to leave it out of lookups and
saves. The line saying nothing was saved counts only what came since.

**With a workspace chosen**, the plugin's own questions name it. Your next message tells your AI which
one, once, and again after a compaction or a restart. A call your AI makes to Dazzer that does not name
it is refused, with one sentence giving the workspace's name, its number and how to name it, so your AI
can send the call again. The plugin never changes the call itself. A Dazzer tool that
takes no workspace works only where calls that name none go, so it is refused while you have chosen
another. When the workspace you chose can no longer be reached, every call to Dazzer waits for you to
choose another; none goes to your home workspace instead. That workspace's computer rules then hold
beside your home one's, and a yes you gave your AI before the change no longer counts. A call they may
hold waits for them once, up to 30 seconds, and goes on by the rules already read when they do not come. If a save ever
lands elsewhere than the button says, one line beside its answer says where it went. If your home
workspace changes while a chat is open, that chat stays in the one its button shows.

**What a chat remembers.** The switch and the workspace are kept with the conversation and in one small
file per chat on your computer ([What is stored on your machine](#what-is-stored-on-your-machine)), so
a chat you open again, rewind or branch, one you clear in its window, and one the app was closed on
keep what you chose. A new chat starts with Dazzer on.

**What it cannot stop.** The control works on calls to Dazzer that Claude Code makes in that chat. It
does not see what a command your AI runs in a shell, a page it opens in a browser, or another chat it
starts sends to Dazzer. If you remove or turn off the plugin while a chat is open, nothing holds the
chat to what you chose: your connection to Dazzer is separate, and your AI can use it again.

## Each tool in its own format

Tools read hooks in different formats, and most ignore a whole file over one entry they do not
recognise. So each tool reads its own file, with the same words:

- **Claude Code and Codex** share one file. It lists the module that asks Dazzer, which only
  Claude Code runs, beside the hooks that run the plugin's scripts.
- **Cursor** and **Devin** each read a file of their own.
- **Antigravity** looks for the same file name as Devin but needs a different format inside it, so
  its hooks ship as the separate `dazzer-antigravity` plugin.
- **Copilot** runs a plugin's hooks but does not pass what they say to the AI. The check before
  answering goes in as an instruction file instead, which you copy in during the install.
- **Claude chats outside Claude Code** cannot run hooks; the plugin's skills reach them.

## What leaves your machine

- **Before each message, in Claude Code, the plugin sends your message to Dazzer**, inside one
  question asking what applies to it, only through a connection listed in the chat that counts as your
  Dazzer: see [which connection counts](#before-each-message-in-claude-code), and what the plugin
  cannot tell apart there.
  A message too long for one question is sent as its start and its end.
  A connection it cannot tell yet is sent nothing. The one exception: in a chat Claude Code has not
  described yet, as one an agent or a script starts, a connection with the name and exactly the
  tools of the Dazzer this computer last confirmed gets the chat's reports once its first message
  has gone on; it is never asked about your message, and nothing your AI reads changes
  ([A chat an agent starts](#a-chat-an-agent-starts)).
- **After compaction, in Claude Code, it sends Dazzer the name this chat's place was last saved
  under**, `@main` where it had none or the chat's id where the module saw no save, with the workspace
  you picked or else the one your AI named for it, to ask for that chat's saved progress, through a connection taken for Dazzer by the same rules.
- **In Claude Code, it reports to Dazzer what each chat loaded and each of its skills opened**,
  through the same connection, only when Dazzer lists its `computer_report`, or, in a chat Claude
  Code has not described yet, to a connection matching the Dazzer this computer kept
  ([A chat an agent starts](#a-chat-an-agent-starts)). What a chat loaded
  goes with its first message (in the desktop app, as the chat opens: see below), beside the question
  to recall and waiting no longer than it, so the
  lines from Dazzer's answer reach your AI with that message; every other report goes from a timer
  once a message has gone on or you press the control. What a message was given is queued before
  the plugin's step for that message ends, and whatever still waits from earlier messages also goes
  with your next message, beside its question to recall and waiting no longer than it, so a report
  whose timer never ran is not lost. Claude Code takes your next message only once a call the plugin
  made has ended, or a minute has passed, so a Dazzer that takes a call and does not answer it can hold
  the chat for up to about a minute. After 30 seconds with no answer the plugin sends that Dazzer nothing
  more, no question, report or saved place, whether Dazzer is on or off in the chat, for five minutes
  or until your AI gets an answer from it, so the messages after that do not wait; and when
  Dazzer is on, one line tells your AI, once, that Dazzer is not answering. Only an answer that begins
  and then stops keeps its call open longer, up to five minutes, and each message sent meanwhile can
  wait up to a minute; Dazzer's own server begins an answer only once it has all of it. The one exception to what goes with your next message is what the chat loaded, once a message or a call
  has waited its 30 seconds for it with no answer: nothing waits for it again until Dazzer answers or you
  pick another workspace, and it goes again after a message, at most once in five minutes, since Claude
  Code takes your next message only once a report under way has ended. A chat's report says the plugin's
  version, whether it was installed or loaded from a folder (`unknown` when Claude Code's own record
  of installed plugins, `installed_plugins.json` in Claude's plugins folder, does not name the folder
  it runs from; that folder is `CLAUDE_CODE_PLUGIN_CACHE_DIR`, else `plugins` in `CLAUDE_CONFIG_DIR`,
  else in `~/.claude`), for an installed copy the marketplace it came from and the copy it is, named
  by a hash of the random key below with its scope and project folder, so a copy for you and a copy
  for a project on one computer are two installs, how it reached that version (the
  first chat here, the same version, Claude Code's own refresh, after `/plugin` or
  `/reload-plugins`, or not known), Claude Code's version, when the chat started, and the names of
  the skills the plugin carries: carried, never said to be loaded, since a skill loads only when it is opened. Each open
  says which of the plugin's skills it was, and how it was
  opened: typed by you, through the Skill tool, before the chat's first message, or not known. An
  open of one of your own skills Dazzer served in the chat says Dazzer's key for it, never its name,
  with no version: Dazzer reads the version from what it served on that chat's connection. When the
  chat was told Dazzer is out of reach, that the line was shown is reported too. A chat's
  first report also says whether the folder the chat runs in holds the old Dazzer folder's marker
  files (`.dazzer/version.json`, `.dazzer/skills-in-dazzer` or `.dazzer/this-computer-only`) and
  the template version `version.json` names, read from that file alone; when the plugin cannot
  look, it says nothing, which Dazzer reads as not known, never as absent. What the plugin added to
  the chat is reported as `chat_added`, in counts: one for each message the module adds to, one for
  the saved place a compaction brings, one for each skill body opened and one for each run of the
  prompt to save, each with the characters and lines it added, whether the question to recall (or,
  for the saved place, its question) failed or ran out of its 30 seconds, how many of the hook's own
  steps failed, how many waiting reports were let go since the last such report, whether the chat
  was on quiet or full, and the plugin's version. Every report of what a chat loaded and every
  `chat_added` also says which Claude app ran the chat, as Claude Code names it in
  `CLAUDE_CODE_ENTRYPOINT` (`claude-desktop` in the desktop app's Code tab), sent as it came when it
  is lowercase letters, digits, `-` and `_`, at most 40, and `unknown` otherwise or when there is
  none: never guessed. The prompt to save leaves its
  counts on your computer (see [What is stored on your machine](#what-is-stored-on-your-machine))
  and the module reads them with your next message, since no hook calls a server; when it can find
  neither the folder Claude Code gives the plugin nor your home folder, it counts that as one of the
  hook's failed steps for that message. Dazzer keeps
  these whatever your memory uses. A chat is named only by a
  hash of its id, and your computer only by a hash of a random key the plugin made there. No words
  of a chat cross. Reports wait in the chat, at most 200, the oldest let go past that and counted;
  Dazzer keeps each once, one it could not keep goes again with the next message, a Dazzer without
  `computer_report` gets nothing, and one keeping nothing for your memory keeps only what the plugin
  added. Your AI cannot report in the
  plugin's place: its own call to `computer_report` is answered on your computer and sent nowhere.
  The same reports carry each verdict of the check on your AI's tool calls, with the tool's name but
  not its connection's, the rule and its strength, when it happened and, where the check could not
  tell for sure, a fixed word for why, never the call's input; that a check could not run, once a chat
  for each rule and reason; and, as `program_ran`, what each run of the plugin's launcher came to: run
  through it, a program
  of one of your skills runs as the version Dazzer served, checked by its SHA-256, or, when this chat
  was not given its version, as it is, reported with its version unknown. The plugin asks nothing of
  a run on its own; only a rule of yours that Dazzer serves can hold one. With no rules of yours
  read, nothing is checked, and when the plugin's own check fails, the call runs as it came.
- **In the Claude Code desktop app, what the chat loaded goes as the chat opens**, before any message
  and with no word of one, since Dazzer's answer also lists your workspaces for the menu. Each time
  you choose another workspace, with Dazzer on or off, the same report goes again, to that workspace.
  It goes there again too when you reopen a chat with a chosen workspace, or when your home
  workspace moves while the chat stays in the one it shows; and to your home workspace once more when
  the chosen one can no longer be reached. Each other Dazzer connection in the chat is sent it once,
  for its own list. Each verdict on a rule only a chosen workspace has goes to that workspace. The question before each message, and the one after compaction, then
  name that workspace by its number.
- **It counts each use of the control**, through the same `computer_report`, as `control_act`: that the
  button and the line were shown, once a day for each chat, with how many workspaces the menu could
  offer; that you closed the line or opened it again; that you turned Dazzer off or on; that you changed
  the workspace. Each says only which of these it was, when, the plugin's version and the hash of the
  chat's id, never a workspace's name and never a word of the chat. They go to your home workspace,
  not to one chosen for the chat, and nowhere when you have none. If you change your home workspace while
  a chat is open, that chat can go on sending them to the earlier one.
- **Everywhere else, the reminders and the prompt to save send nothing over the network.** They
  run on your machine and only add notes to the chat.
- **The connection** is how your tool talks to your Brain at `https://graph.dazzer.io/mcp`, signed
  in as you: the Dazzer connector on your Claude account, or Dazzer added by its address in your
  tool. What your AI looks up and saves travels this way.
- **The notes themselves** reach your AI model's provider as part of the chat, like everything else
  you send.

## What is stored on your machine

The prompt to save keeps its files in a `capture` folder, inside the folder your tool gives the
plugin, or in `~/.dazzer/capture/` where the tool gives it none:

| Tool | Folder |
| --- | --- |
| Claude Code | `~/.claude/plugins/data/dazzer-dazzer/capture/` |
| Claude Code, with Dazzer from Claude's store | `~/.claude/plugins/data/dazzer-synced/capture/`, holding only the run log and the control files |
| Codex | `~/.codex/plugins/data/dazzer-dazzer/capture/` |
| GitHub Copilot | `~/.copilot/plugin-data/dazzer/dazzer/capture/` |
| Cursor and Antigravity | `~/.dazzer/capture/` |
| Devin | None: the prompt to save does not run in Devin. |

In it:

- **`receipts.jsonl`**, the run log: one line each time the prompt to save runs, with the time, the
  tool, named by DAZZER_TOOL in that tool's own command, the plugin version, and what it decided and
  why. Never any of the chat. Cursor and Antigravity set it; Claude Code's hooks.json does not, so
  its runs are logged as claude-code. When it passes 262,144 bytes (256 KiB) it is renamed
  `receipts.jsonl.1`, replacing the previous one, and a new log starts.
- **One counter file per chat**, named after the chat's id, holding the line count at the last
  prompt. Files untouched for 30 days are deleted the next time a prompt goes out.
- **One spool per chat** (`<chat id>.added`), written when the prompt to save runs with your next
  message and either prompts or fails: one line per run with three whole numbers, the characters
  and lines it added and how many of its steps failed, never what was said. In Claude Code the
  plugin's module reads it with your next message, from the folder Claude Code gives the plugin or,
  when it gives none, from `~/.dazzer/capture/`, where the prompt to save then writes it, and
  reports each line once as `chat_added`; it keeps the file, and like the counter files it is
  deleted once untouched for 30 days.
- **A one-time note per chat** in Cursor and Antigravity, deleted by the next reply.
- **One control file per chat** (`<chat id>.control`), in the Claude Code desktop app, once you press
  the button or the line: whether Dazzer is on, the number of the workspace you chose, whether the
  line is open, whether Dazzer was off earlier, whether your AI knows which workspace you chose, and
  how many times you changed it. Never a workspace's name or a word of the chat. The module writes it,
  and the prompt to save reads its first line and keeps the last count it saw beside it
  (`<chat id>.seen`). Both are deleted, like the counter files, once untouched for 30 days; the
  conversation keeps its own copy. Dazzer from Claude's store keeps no `.seen` file, and nothing there
  deletes its control files.

Elsewhere:

- **The plugins themselves**, in your tool's own plugin folder, like any plugin.
- **In Claude Code, the plugin's own store** (Claude Code keeps it in your Claude Code folder):
  a random key made once on your computer, sent only as its hash, and, for installed and
  folder-loaded copies apart, the version and the hashed chat id of the last chat, with whether
  `/plugin` or `/reload-plugins` ran since; the name of the Dazzer this computer last
  confirmed, with a fingerprint of its tools ([A chat an agent starts](#a-chat-an-agent-starts));
  and the last mode Dazzer said, quiet or full
  ([How much it says](#how-much-it-says-in-claude-code)). The reports waiting in a chat are kept in that chat's
  own state, never on disk; so are the name and the workspace your AI last saved the chat's place
  under, with a hash of the words saved.
- **In Copilot**, the instruction file you copy in, at
  `~/.copilot/instructions/dazzer.instructions.md`. It stays after you remove the plugins, until you
  delete it.
- **In Antigravity**, the `dazzer-plugin` folder you downloaded.

The sign-in to your Brain is held by your Claude account or your tool, not by the plugins.

## Settings

**The startup hold**, in Claude Code: the most a new chat's first message waits for Dazzer to be
listed, in seconds. The default is 4 and the most is 10; 0 turns it off. Set it under **Startup
hold** in `/config`, the plugin's option `startup_hold_seconds`; when it is not set, the module waits
the default. An admin can set it for everyone in
managed settings, under `pluginConfigs`, `dazzer@dazzer`, `options`. A value that is not a number
waits not at all, and one over the most waits the most. Changing it needs no new plugin version.

The prompt to save's script reads the settings below; Dazzer from Claude's store carries no script and
reads none of them. Set any of these in your environment to override the
default. A value that is not a whole number never takes effect and never causes an error: the
default is used instead.

| Variable | Default | Effect |
| --- | --- | --- |
| `DAZZER_CAPTURE_THRESHOLD` | `250` | How many new lines of the chat record build up before the prompt to save. Raise it for fewer prompts, lower it to save more eagerly. |
| `DAZZER_CAPTURE_STATE_TTL_DAYS` | `30` | How many days an untouched counter file or spool is kept before it is deleted. |
| `DAZZER_CAPTURE_RECEIPTS_MAX_BYTES` | `262144` | How large the run log may grow, in bytes, before it is renamed and a new one started. |
| `DAZZER_CAPTURE_MAX_INPUT_BYTES` | `100000` | The most the plugin reads of what your tool hands it at once. A guard, not a tuning dial. |
| `DAZZER_TOOL` | `claude-code` | Which tool this is running inside. Cursor's and Antigravity's own hook commands set it to their names. Besides the label in the run log, it decides the prompt to save at the end of a reply, where a tool runs it there: `claude-code` and `codex` skip it, since they get it with your next message; `cursor` and `antigravity` get it in their own reply shape; any other value gets it in Claude Code's. |
| `DAZZER_MOMENT` | set by the hook | Whether the prompt to save is running with your next message or at the end of a reply. The plugin's own hook sets it; leave it unset. |
