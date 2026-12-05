# How it works

The Dazzer plugin carries Dazzer's rules as skills, Dazzer's core skills, and hooks that act at set
points in a chat: when it starts, when you send a message, at the end of a reply, or after the chat is compacted. In Claude
Code the plugin's module asks Dazzer itself what applies before each message, and where the chat
stood after compaction, but only when a Dazzer connection is listed in the chat; when none is, it
adds one line telling your AI how you connect Dazzer, so no message shows you an error. In other
tools the hooks add short fixed notes, and Claude chat and Cowork run no hooks at all. Everything
else happens through the connection your tool holds: your AI reads from your Brain and saves to it
there.

## Words used in these docs

| Word | Meaning |
| --- | --- |
| Dazzer Brain | Your shared record, kept by Dazzer, of what you and your team know and decide. |
| Connection | How your tool reaches your Brain, signed in as you. On a Claude account it is the Dazzer connector; every other tool adds Dazzer by its address, `https://graph.dazzer.io/mcp`, in the tool itself. |
| Hook | A small command your tool runs at a set point in a chat. The plugins' hooks add the notes. |
| Module | Code a Claude Code plugin runs inside Claude Code, beside its hooks. The Dazzer plugin's module asks Dazzer before each message and draws the plate pane. |
| Reminders | The notes the hooks add: check before answering, prompt to save, note after compaction. |
| Prompt to save | The note asking your AI to save what was decided. It starts `Dazzer checkpoint`. |
| Compaction | When your tool shortens a long chat to make room. Your AI can lose what it was told earlier. |
| Saved progress | Where the work in a chat stands, which your AI saves to your Brain and restores after compaction. |
| Plate | Your open items in your Brain: what needs you, what waits on others, what is coming up, what can wait. |
| Skill | An instruction file your tool loads when a request matches its description. `dazzer` ships Dazzer's rulebook as seven of them. |
| Marketplace | The list of plugins in this repository that your tool installs from. Its name in your tool is `dazzer`. |

## The pieces

| Piece | What it is | Who needs it |
| --- | --- | --- |
| `dazzer` | Dazzer's rules as skills, Dazzer's core skills, the hooks, the prompt to save, and in Claude Code the module and the plate pane. Carries no connection. | Everyone |
| The Dazzer connector | The connection to your Brain, added on your Claude account. | Claude Code, Claude chat and Cowork |
| Dazzer by its address | The connection to your Brain, `https://graph.dazzer.io/mcp`, added in the tool itself. | Every other tool, and Claude Code without a Claude account |
| `dazzer-antigravity` | The same reminders in Antigravity's format. Carries no connection. | Antigravity only |

No plugin carries a connection, on purpose. In Claude Code a plugin's own connection outranks the
connector on your Claude account and asks you to sign in a second time, so there is one way in per
tool and you sign in once. Two plugins left the store on 2 Dec 2026: `dazzer-connect`, which was a
second connection, and `dazzer-plate`, the plate pane, now part of `dazzer`. Claude Code removes
both from your computer once your copy of the store updates. The decision records explain why:
[the first](decisions/0001-reminders-apart-from-the-connection.md),
[the account connector](decisions/0002-one-plugin-uses-the-account-connector.md),
[one way in](decisions/0003-one-way-in.md) and
[the core rides in the plugin](decisions/0004-the-core-rides-in-the-plugin.md).

## What reaches your AI

| Note | What your AI is told |
| --- | --- |
| Check before answering | In Claude Code: what Dazzer finds applies to your message, asked before each message when Dazzer is listed in the chat. If that ask fails, or Dazzer is still connecting, one fixed line: call Dazzer recall with the message before answering. If Dazzer waits for you to sign in, one line asking your AI to tell you to. If the chat has no Dazzer connection at all, from its second message on, one line saying Dazzer is not connected here and how you connect it, which your AI passes on once. Elsewhere: look in your Brain before answering anything it may already know, and say so plainly if the Brain cannot be reached. |
| Prompt to save | Save what was decided; say nothing if nothing was. |
| After compaction | In Claude Code: this chat's saved progress, asked of Dazzer, with your next message. Elsewhere: restore your saved progress before carrying on, and before asking you to repeat anything. |

When each note arrives, by tool:

| Tool | Check before answering | Prompt to save | After compaction |
| --- | --- | --- | --- |
| Claude Code | Before each message, from Dazzer | With your next message | Yes, from Dazzer, with your next message |
| Codex | Does not arrive | Not promised: not watched | Does not arrive |
| Claude chat and Cowork | Dazzer's rules arrive as skills | No | No |
| Copilot | Start of each conversation, from the instruction file | Does not arrive | Does not arrive |
| Cursor | Start of each chat | End of a reply, as a message in your chat | None |
| Antigravity | Every message | End of a reply | None |
| Devin | Every message | Does not run | Yes, without a label |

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

The plugin also carries Dazzer's core skills: the skills every person gets, each with the programs
it runs. They are kept in Dazzer. When the set changes there, the plugin is written again from it,
every file byte for byte and in full, and a check refuses a file that differs or that Dazzer did
not name. A change to the core reaches you with the next plugin version, so it reaches you by
itself only when the plugin updates itself. Added from your Claude account, it does. Installed by
typed lines, it does once you turn automatic updates on: type `/plugin`, go to **Marketplaces**,
choose **dazzer**, and select **Enable auto-update**. An admin can turn them on for everyone with
`"autoUpdate": true` on the `dazzer` entry of `extraKnownMarketplaces` in managed settings.
[The install guide](install.md) has the steps. Returning the set in Dazzer to an earlier version
brings the plugin back to that version's skills, for everyone.

### Before each message, in Claude Code

The plugin's module looks among the tools the chat has for Dazzer's `recall`. Dazzer is a
connection Claude Code reports at Dazzer's address, `https://graph.dazzer.io`, or, where Claude Code
states no address, the connector on your Claude account named Dazzer (`claude.ai Dazzer`), which is
asked first. A connection is never taken for Dazzer because its name holds "dazzer": nothing is sent
to it. Claude Code states a connection's address only once it has shown that connection's tools to
your AI, so one added in a terminal as `dazzer` is asked from a chat's second message on, and the
first gets the fixed line below.

Found, it sends your message to Dazzer inside one question, waits up to 30 seconds for the answer,
and puts the answer beside your message for your AI only. If the ask fails, it adds one fixed line
asking your AI to call Dazzer recall itself.

Not listed is not the same as not there. When Dazzer's `recall` is not listed, the module reads
Claude Code's own list of the chat's connections and how each stands. A Dazzer connection still
connecting, one whose address is not known yet, or no list at all, gets the same fixed line; one
waiting for you to sign in gets one line asking your AI to tell you to sign in. Only on a message
after the chat's first, when that list holds no connection that is or may be Dazzer, does it add one
line telling your AI that Dazzer is not connected here and how you connect it. Whatever happens,
your message goes on, and no message shows you a hook error.

Until 2 Dec 2026 this was a hook that called the connector by its name. A hook like that cannot look
first, and Claude Code shows a hook error whenever the server it names is not connected, so everyone
without that exact connector saw an error on every message. That is why it moved into the module.

### The first message of a chat

Claude Code lists the connector on your Claude account only after a new chat opens. In the timing
runs of 2 Dec 2026 (8 new chats, the plugin at f28d530) it finished connecting 2.4 to 3.6 seconds
in and was listed 1.0 to 1.6 seconds after that, 3.35 to 5.22 seconds in, so a first message sent
straight away found no Dazzer. So on a chat's first message only, when Dazzer is not listed yet, the
module holds the message and looks again every quarter second, for at most the **Startup hold**
(4 seconds unless you change it), and lets it go the moment Dazzer is listed, or as soon as Claude
Code says every Dazzer connection it lists waits for a sign-in, failed or is switched off. In those
8 chats a first message waited 0.28 to 3.36 seconds, and Dazzer answered it every time; a 1.5
second wait had missed the connector in 6 of 8 earlier runs.

If Dazzer is still not listed when the wait ends, for any reason (it is slower than the hold, the
hold is 0, or there is no Dazzer connection at all), the first message gets the fixed line asking
your AI to call Dazzer recall itself. A first message is never told that Dazzer is not connected:
that line comes only on a later message, once Claude Code's list still holds no Dazzer. Since early
in a chat a Dazzer not listed yet cannot be told from none, a chat without any Dazzer connection
waits the whole hold on its first message. The hold only waits; it sends nothing. To change it, see
[Settings](#settings).

That first message also says, in one line, that Dazzer cannot be reached in this chat: your own
skills are not here, and sends and first reads of your other tools will ask you first. The plugin
notes that the line was shown and tells Dazzer once it answers, once a chat. When Dazzer is listed,
the report of what the chat loaded goes with the first message, beside the question to recall and
waiting no longer than it, and Dazzer's answer adds at most three lines: the skills changed since
your last chat, or, in place of that line, that your rules could not be read; where your own version
of one of Dazzer's skills stands in for Dazzer's; and that your own skills are not served in this
chat. A chat already open never gets a change, so a change is named in your next chat. No line asks
your AI to read a rule or a skill from Dazzer: Dazzer's core skills ride in the plugin.

### The prompt to save

The prompt is a backstop for when your AI has not saved on its own. Each time it could run, the
plugin counts the lines in the record your tool keeps of the chat (in Claude Code, each message,
tool call and tool result adds lines). Once 250 new lines have built up since the last prompt, the
prompt goes out. In a busy chat that is roughly every six of your messages; in a quiet one, about
every twenty. Your AI judges what is worth keeping, saves it, and tells you in one line what it
saved. If nothing was decided, it says nothing.

In Claude Code the prompt rides with your next message, so nothing appears on screen.
Cursor and Antigravity offer no such point, so there it goes at the end of a reply. In Cursor it
appears in your chat as a message, as though you had typed it. To keep a prompt from answering
itself in these two tools, the plugin leaves a one-time note on disk that the very next reply reads
and deletes; the cost is that a genuine second reply straight after a prompt gets none. Devin tells
a plugin nothing about how long the chat has grown, so there the prompt never runs.

### After compaction

Your AI saves its progress in a chat as it goes. After compaction it is put back on track. In Claude
Code the module asks Dazzer for the chat's saved progress itself, by the chat's id, when Dazzer lists
`resume`, and adds the answer to the next message you send. Where an organization manages Claude
Code, Claude Code passes a user's hooks on a compaction over, so there it does not arrive. The note
at the start of the chat and the prompt to save use a label for the chat made from the same id, so
your AI saves under it and restores from it, never another chat's work.
In Devin the note carries no label, so if several chats have saved progress your AI may be shown a
list to choose from.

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

## The plate pane

Part of the Dazzer plugin, in Claude Code only. Type `/plate` to open it; nothing opens or reads
anything until you do. Until 2 Dec 2026 it was a plugin of its own, `dazzer-plate`. At the top: the
day and one line of counts. Below: four tabs, **Needs you**, **Waiting**, **Coming up** and
**Later**, each with its count.

Each item is a card. Its tag says why it is there, for example `8 DAYS LATE` or `DUE SAT 10 OCT`,
with `(A GUESS)` when Dazzer read it from the item's own words and is not sure. Then
its title, what it is part of, who it is from, and when it last moved. **Later** groups what can
wait by what it belongs to: the 30 largest groups, then how many more. **Refresh** reads your plate
again.

**What it sends to Dazzer.** Through the connection Claude Code already has, and only to a server
offering both of Dazzer's tools for reading your Brain (`recall`) and tracking work (`track`): the
words `what is on my plate`, your computer's time zone, the label `plate-pane`, and a group's number
when you open one in **Later**. Once open, it reads again when you press **Refresh** and after your
AI changes an item. A read with no answer after 20 seconds says it could not reach Dazzer.

**What it sends to your AI, as you.** Only when you press a button. A card's **Open** shows two:

- **Done** sends one sentence with the item's number, such as `Mark item 7240 done.` Your AI marks
  it done, and the pane updates on the next plate it reads.
- **Talk about it** sends `Tell me about item 7240.`, once per item until the pane reads your plate
  again.

An item's title never goes with either sentence: other people who share your Brain can write
titles, and these sentences go as your own words.

**In auto mode**, where Claude Code decides which actions to allow without asking you, it may
refuse the pane's own read. Then `/plate`, **Refresh** and opening a group in **Later** each send
your AI one question as your message instead: `What is on my plate? My time zone is <your time
zone>.`, or `Show my later items in plate group <the group's number>.` The pane draws what your AI
reads, one question at a time.

**What it keeps.** The last plate it read, and each group it opened, for that session only. Nothing
goes to disk, and nothing is shared with another session or account.

## What leaves your machine

- **Before each message, in Claude Code, the plugin sends your message to Dazzer**, inside one
  question asking what applies to it, through your Dazzer connection, and only when one is listed in
  the chat.
- **After compaction, in Claude Code, it sends the chat's id to Dazzer** to ask for that chat's
  saved progress.
- **In Claude Code, it reports to Dazzer what each chat loaded and each of its skills opened**,
  through the same connection, only when Dazzer lists its `computer_report`. What a chat loaded
  goes with its first message, beside the question to recall and waiting no longer than it, so the
  lines from Dazzer's answer reach your AI with that message; every other report goes from a timer
  once a message has gone on, so it never holds the chat. A chat's report says the plugin's
  version, the version of Dazzer's core it carries, whether it was installed or loaded from a folder (`unknown` when Claude Code's own record
  of installed plugins does not name the folder it runs from), how it reached that version (the
  first chat here, the same version, Claude Code's own refresh, after `/plugin` or
  `/reload-plugins`, or not known), Claude Code's version, when the chat started, and the names of
  the skills the plugin carries, each of Dazzer's core skills with its version and a digest of its
  files: carried, never said to be loaded, since a skill loads only when it is opened. Each open
  says which of the plugin's skills it was, with a core skill's version and digest, and how it was
  opened: typed by you, through the Skill tool, before the chat's first message, or not known. An
  open of one of your own skills Dazzer served in the chat says its name and Dazzer's key for it,
  with no version: Dazzer reads the version from what it served on that chat's connection. When the
  first message said Dazzer cannot be reached, that the line was shown is reported too. A chat is named only by a
  hash of its id, and your computer only by a hash of a random key the plugin made there. No words
  of a chat cross. Reports wait in the chat, at most 200, the oldest let go past that; Dazzer keeps
  each once, one it could not keep goes again with the next message, and a Dazzer without
  `computer_report`, or keeping nothing for your memory, gets nothing. Your AI cannot report in the
  plugin's place: its own call to `computer_report` is answered on your computer and sent nowhere.
- **Everywhere else, the reminders and the prompt to save send nothing over the network.** They
  run on your machine and only add notes to the chat.
- **The connection** is how your tool talks to your Brain at `https://graph.dazzer.io/mcp`, signed
  in as you: the Dazzer connector on your Claude account, or Dazzer added by its address in your
  tool. What your AI looks up and saves travels this way.
- **The plate pane** sends what is listed above, through the same connection.
- **The notes themselves** reach your AI model's provider as part of the chat, like everything else
  you send.

## What is stored on your machine

The prompt to save keeps its files in a `capture` folder, inside the folder your tool gives the
plugin, or in `~/.dazzer/capture/` where the tool gives it none:

| Tool | Folder |
| --- | --- |
| Claude Code | `~/.claude/plugins/data/dazzer-dazzer/capture/` |
| Codex | `~/.codex/plugins/data/dazzer-dazzer/capture/` |
| GitHub Copilot | `~/.copilot/plugin-data/dazzer/dazzer/capture/` |
| Cursor and Antigravity | `~/.dazzer/capture/` |
| Devin | None: the prompt to save does not run in Devin. |

In it:

- **`receipts.jsonl`**, the run log: one line each time the prompt to save runs, with the time, the
  tool, named by DAZZER_TOOL in that tool's own command, the plugin version, and what it decided and
  why. Never any of the chat. Cursor and Antigravity set it; Claude Code's hooks.json does not, so
  its runs are logged as Claude Code. When it passes
  262,144 bytes (256 KiB) it is renamed `receipts.jsonl.1`, replacing the previous one, and a new
  log starts.
- **One counter file per chat**, named after the chat's id, holding the line count at the last
  prompt. Files untouched for 30 days are deleted the next time a prompt goes out.
- **A one-time note per chat** in Cursor and Antigravity, deleted by the next reply.

Elsewhere:

- **The plugins themselves**, in your tool's own plugin folder, like any plugin.
- **In Claude Code, the plugin's own store** (Claude Code keeps it in your Claude Code folder):
  a random key made once on your computer, sent only as its hash, and, for installed and
  folder-loaded copies apart, the version and the hashed chat id of the last chat, with whether
  `/plugin` or `/reload-plugins` ran since. The reports waiting in a chat are kept in that chat's
  own state, never on disk.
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

**The plate pane**, in Claude Code: `command` (the default) offers `/plate`; `off` removes it. Set
it under **Plate pane** in `/config`, the plugin's option `plate`.

The prompt to save reads the settings below. Set any of these in your environment to override the
shipped value. A value that is not a whole number never takes effect and never causes an error: the shipped default is used instead.

| Variable | Default | Effect |
| --- | --- | --- |
| `DAZZER_CAPTURE_THRESHOLD` | `250` | How many new lines of the chat record build up before the prompt to save. Raise it for fewer prompts, lower it to save more eagerly. |
| `DAZZER_CAPTURE_STATE_TTL_DAYS` | `30` | How many days an untouched counter file is kept before it is deleted. |
| `DAZZER_CAPTURE_RECEIPTS_MAX_BYTES` | `262144` | How large the run log may grow, in bytes, before it is renamed and a new one started. |
| `DAZZER_CAPTURE_MAX_INPUT_BYTES` | `100000` | The most the plugin reads of what your tool hands it at once. A guard, not a tuning dial. |
| `DAZZER_TOOL` | `claude-code` | Which tool this is running inside, recorded in the run log. Cursor's and Antigravity's own hook commands set it to their names. Setting it anywhere else changes only the label in the run log. |
| `DAZZER_MOMENT` | set by the hook | Whether the prompt to save is running with your next message or at the end of a reply. The plugin's own hook sets it; leave it unset. |
