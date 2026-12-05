# Dazzer

Dazzer is a memory for your AI: what you and your team know and decide, kept in your Dazzer Brain. This plugin brings Dazzer to Claude Code, Claude chat and Cowork. It carries no connection of its own: it works through the Dazzer connector you add on your Claude account.

## What it runs

- **Reminders**, in Claude Code. Before each message, it asks Dazzer what you and your team have recorded that applies to that message, and hands your AI the answer. It asks only Dazzer, once it is listed in the chat: a connection Claude Code reports at Dazzer's address, `https://graph.dazzer.io`, the connector on your Claude account named Dazzer, or, in the Claude desktop app, your account's connector known by Dazzer's own tools (see What it sends, and where). While Dazzer is still connecting, or waits for you to sign in with no other Dazzer connecting or connected (both win over a sign-in), it adds one line saying so to your AI; only when the chat has no Dazzer connection at all, and never on its first message, does it add one line telling your AI how you connect Dazzer; so no message shows you an error. A new chat's connections are still connecting when it starts, so your first message waits for Dazzer for at most 4 seconds, and goes on the moment Dazzer is listed; if Dazzer is not listed by then, the line beside it asks your AI to call Dazzer recall itself. Change the most, or set 0 for no wait, under **Startup hold** in `/config`. After a long chat is compacted, it asks Dazzer for your saved place with your next message. As a chat grows, it prompts your AI to save what has settled.
- **The plate pane**, in Claude Code. Type `/plate` to see your open items beside the chat: what needs you, what waits on someone else, what is coming up and what can wait. Nothing opens or reads anything until you do; set **Plate pane** to off in `/config` to hide it.
- **Dazzer's rules, as seven skills**, copied word for word from Dazzer's own rulebook, in every Claude surface that loads skills:

- `capturing-what-settles`: when your AI keeps what was decided or learned
- `checking-before-answering`: how your AI answers from what you have recorded
- `handing-over-documents`: how a whole document goes into your Dazzer Brain and comes back
- `keeping-your-place`: how your AI picks up where it left off
- `saving-and-correcting`: how a record is kept, and changed when it is wrong
- `talking-with-the-person`: how your AI writes for you
- `using-dazzer`: where Dazzer starts, and what its tools do

Claude chat and Cowork run no reminders; there the skills and the connector carry Dazzer.

## What it sends, and where

Everything it asks Dazzer goes only to a connection Claude Code lists in the chat that it takes for your Dazzer, and only when one is listed: the connector on your Claude account named Dazzer; a connection Claude Code reports at Dazzer's address, `https://graph.dazzer.io`; in the Claude desktop app, a connector on your Claude account that the app vouches for by its id, with no address, offering Dazzer's `recall` and at least one tool only Dazzer has, such as `list_types` or `remember_many`; and, before Claude Code has described a connection at all (in the desktop app it may never do so), a connection named by a connector's id (any 8-4-4-4-12 hex name, a UUID's shape), that Claude Code's own list of the chat's connections holds by that name, offering the same. Once Claude Code describes a connection, the description decides: its address, by itself; with no address, the connector named Dazzer still counts by its name when Claude Code describes it as your Claude account's connector (`claudeai-proxy`); or the desktop app's vouching with the tools above. No other name counts, and no tools alone. It never takes a connection for Dazzer because its name contains dazzer, or because it offers only tool names other services also use. The last rule cannot tell Dazzer from another connection named in that shape that offers `recall` and a tool named as one of Dazzer's own, such as one in a project's `.mcp.json` you approved, or another service's connector on your Claude account: until Claude Code describes it, that connection is sent what Dazzer is sent. It asks through Claude Code's own connection to Dazzer, with the sign-in you already gave it: the plugin holds no key and opens no connection of its own. What it sends your AI goes into this chat as your own message, where you see it. Its module calls no other tool and runs no command. It sends only this:

- When you send a message, or when you send your first message after a long chat is compacted, it asks Dazzer what you and your team have recorded that applies to your message, and hands your AI the answer beside it. It calls Dazzer's `recall` with `query` set to "What I and my team have recorded that applies to this message: [your message]", `view` set to `answer`, `limit` set to `10` and `reply_as` set to `text`.
- When you send your first message after a long chat is compacted, it also asks Dazzer for the place this chat saved, and hands your AI that answer too. It calls Dazzer's `resume` with `thread` set to this chat's session id and `reply_as` set to `text`.
- When you open the plate pane with /plate, or when you press Refresh in the pane, or when your AI's own call to Dazzer's track ends while the pane is open, the plate pane asks Dazzer for your plate, in your computer's time zone when it reports one. When Dazzer is not ready yet after you open the pane or press Refresh, it asks again by itself a few times over about 12 seconds. It calls Dazzer's `recall` with `query` set to `what is on my plate`, `view` set to `plate`, `time_zone` set to your computer's time zone and `conversation` set to `plate-pane`.
- When you open a group under Later in the pane, the plate pane asks Dazzer for that group's items, in your computer's time zone when it reports one. It calls Dazzer's `recall` with `query` set to `what can wait until later`, `view` set to `plate`, `part` set to the group's number (or unfiled, or none), `time_zone` set to your computer's time zone and `conversation` set to `plate-pane`.
- When you open the plate pane with /plate, or when you press Refresh in the pane, and Claude Code's auto mode refuses the pane its own read, the pane sends your AI a question as your own message, so your AI reads your plate for you; the shorter form when your computer reports no time zone. The words are "What is on my plate? My time zone is [your computer's time zone]." or "What is on my plate?"
- When you open a group under Later in the pane, and auto mode refuses the pane its own read of that group, the pane sends your AI a question as your own message, carrying the group's number and never its name. The words are "Show my later items in plate group [the group's number (or unfiled, or none)]."
- When you press Done on an item, the pane sends your AI a request as your own message, carrying only the item's number: your AI marks it done with Dazzer, and the pane itself changes nothing. The words are "Mark item [the item's number] done."
- When you press Talk about it on an item, the pane sends your AI a request as your own message, carrying only the item's number. The words are "Tell me about item [the item's number]."

When a call to Dazzer fails, one fixed line asks your AI to ask Dazzer itself. The wait on a new chat's first message sends nothing: it only waits. The prompt to save sends nothing: it only reminds your AI, and writes one line to a run log on your own computer saying when it ran and what it decided, never what was said.

What each of its hooks in Claude Code sees and changes:

- `prompt.submit` sees each message you send, and adds Dazzer's answer, or one fixed line saying why there is none, beside it for your AI only. It never changes your words, and leaves slash commands, hidden prompts and messages a plugin sends alone.
- `session.compact` notes that the main chat was compacted, so your next message also asks Dazzer for your saved place. The compaction passes unchanged.
- `tool.describe` reads, as Claude Code describes each tool to your AI, the address and connector id of the server the tool comes from, to tell which one is Dazzer. Every description passes unchanged.
- `session.start` adds the /plate command, unless the plate pane is set to off.
- `command.run`, for `/plate`, opens the pane.
- `tool.call` sees each tool call your AI makes, a subagent's included, and acts only on calls to Dazzer's recall and track: once one has answered, the pane draws the plate or group a recall brought back, or, after a track, reads your plate again. Every call and its answer pass unchanged.
- `turn.start` reads the words each turn of the chat opens with, only to tell whether it is the pane's own question, so the pane can say when your AI answers it. The turn passes unchanged.
- `turn.complete` notes when a turn ends, so a question the pane sent stops waiting once its turn is over. The turn passes unchanged.
- `ui.render` draws the pane from what it last read.

## How to add it

Plugins need a paid Claude plan: Pro, Max, Ultra, Team or Enterprise. In Claude, on the web or in the desktop app:

1. **Add the Dazzer connector.** Open **Customize > Connectors**, click **+ Add**, then **Add custom connector**. Name it exactly **Dazzer**, give it the address `https://graph.dazzer.io/mcp`, click **Add**, then **Connect**, and sign in. That is your one sign-in.
2. **Add this plugin.** Open **Customize > Plugins**, click **Add**, then **Add marketplace**, and enter `dazzer-io/dazzer-plugin`. Then open the **Discover** tab, choose **Dazzer**, and click **Add**.

On a Team or Enterprise plan, only an Owner can add a custom connector: under **Organization settings > Connectors**, click **Add**, choose **Custom**, then **Web**, name it exactly **Dazzer**, give it the same address, and click **Add**. Each member then opens **Customize > Connectors**, finds **Dazzer**, clicks **Connect** and signs in, and adds the plugin as in step 2, where the organization allows its marketplace.

That is all: one sign-in, and no terminal. The plugin then reaches Claude Code from your account and updates itself. You need a Dazzer account; access is by request at [dazzer.io](https://dazzer.io). The full guide, including other tools and how to switch on updates for a plugin added from a terminal, is in [docs/install.md](https://github.com/dazzer-io/dazzer-plugin/blob/main/docs/install.md).
