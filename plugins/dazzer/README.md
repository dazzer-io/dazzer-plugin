# Dazzer

Dazzer is a memory for your AI: what you and your team know and decide, kept in your Dazzer Brain. This plugin brings Dazzer to Claude Code, Claude chat and Cowork. It carries no connection of its own: it works through the Dazzer connector you add on your Claude account.

## What it runs

- **Reminders**, in Claude Code. Before each message, it asks Dazzer what you and your team have recorded that applies to that message, and hands your AI the answer. It asks only a connection it knows is your Dazzer, once it is listed in the chat: one Claude Code reports at Dazzer's address, `https://graph.dazzer.io`, the connector on your Claude account named Dazzer, or, in the Claude desktop app, your account's connector once Claude Code describes it with Dazzer's own tools (see What it sends, and where). Where it cannot tell yet, as in the desktop app before Claude Code describes your connectors, it sends nothing itself and adds one line asking your AI to call Dazzer recall itself. While Dazzer is still connecting, or waits for you to sign in with no other Dazzer connecting or connected (both win over a sign-in), it adds one line saying so to your AI; only when the chat has no Dazzer connection at all, and never on its first message, does it add one line telling your AI how you connect Dazzer; so no message shows you an error. A new chat's connections are still connecting when it starts, so your first message waits for Dazzer for at most 4 seconds, and goes on the moment Dazzer is listed, or, in the Claude desktop app, as soon as your connectors that may be Dazzer are connected; if Dazzer is not listed by then, the line beside it asks your AI to call Dazzer recall itself. Change the most, or set 0 for no wait, under **Startup hold** in `/config`. After a long chat is compacted, it asks Dazzer for your saved place once, with your first message that finds Dazzer, whatever Dazzer answers. As a chat grows, it prompts your AI to save what has settled.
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

Everything it asks Dazzer goes only to a connection Claude Code lists in the chat that it knows is your Dazzer, and only when one is listed: the connector on your Claude account named Dazzer; a connection Claude Code reports at Dazzer's address, `https://graph.dazzer.io`; and, in the Claude desktop app, a connector on your Claude account that Claude Code has described with an id the app vouches for and no address, offering Dazzer's `recall` and at least one tool only Dazzer has, such as `list_types` or `remember_many`. Once Claude Code describes a connection, the description decides: its address, by itself; with no address, the connector named Dazzer still counts by its name when Claude Code describes it as your Claude account's connector (`claudeai-proxy`); or the desktop app's vouching with the tools above. No other name counts, and no tools alone. It never takes a connection for Dazzer because its name contains dazzer, because it offers tool names Dazzer uses, or because it is named by a connector's id, as the desktop app names your connectors before Claude Code describes them (in the desktop app it may never do so): such a connection is sent nothing, and the line beside your message asks your AI to call Dazzer itself. It asks through Claude Code's own connection to Dazzer, with the sign-in you already gave it: the plugin holds no key and opens no connection of its own. What it hands your AI goes beside your message, for your AI only; it never sends a message in your name. Its module calls no other tool and runs no command. It sends only this:

- When you send a message, or when you send your first message that finds Dazzer after a long chat is compacted, it asks Dazzer what you and your team have recorded that applies to your message, and hands your AI the answer beside it. It calls Dazzer's `recall` with `query` set to "What I and my team have recorded that applies to this message: [your message]", `view` set to `answer`, `limit` set to `10` and `reply_as` set to `text`.
- When you send your first message that finds Dazzer after a long chat is compacted, it also asks Dazzer, once, for the place this chat saved, and hands your AI that answer too. It calls Dazzer's `resume` with `thread` set to this chat's session id and `reply_as` set to `text`.

When a call to Dazzer fails, one fixed line asks your AI to ask Dazzer itself. The wait on a new chat's first message sends nothing: it only waits. The prompt to save sends nothing: it only reminds your AI, and writes one line to a run log on your own computer saying when it ran and what it decided, never what was said.

What each of its hooks in Claude Code sees and changes:

- `prompt.submit` sees each message you send, and adds Dazzer's answer, or one fixed line saying why there is none, beside it for your AI only. It never changes your words, and leaves slash commands, hidden prompts and messages a plugin sends alone.
- `session.compact` notes that the main chat was compacted, so your first message after it that finds Dazzer also asks it, once, for your saved place. The compaction passes unchanged.
- `tool.describe` reads, as Claude Code describes each tool to your AI, the address and connector id of the server the tool comes from, to tell which one is Dazzer. Every description passes unchanged.

## How to add it

Plugins need a paid Claude plan: Pro, Max, Ultra, Team or Enterprise. In Claude, on the web or in the desktop app:

1. **Add the Dazzer connector.** Open **Customize > Connectors**, click **+ Add**, then **Add custom connector**. Name it exactly **Dazzer**, give it the address `https://graph.dazzer.io/mcp`, click **Add**, then **Connect**, and sign in. That is your one sign-in.
2. **Add this plugin.** Open **Customize > Plugins**, click **Add**, then **Add marketplace**, and enter `dazzer-io/dazzer-plugin`. Then open the **Discover** tab, choose **Dazzer**, and click **Add**.

On a Team or Enterprise plan, only an Owner can add a custom connector: under **Organization settings > Connectors**, click **Add**, choose **Custom**, then **Web**, name it exactly **Dazzer**, give it the same address, and click **Add**. Each member then opens **Customize > Connectors**, finds **Dazzer**, clicks **Connect** and signs in, and adds the plugin as in step 2, where the organization allows its marketplace.

That is all: one sign-in, and no terminal. The plugin then reaches Claude Code from your account and updates itself. You need a Dazzer account; access is by request at [dazzer.io](https://dazzer.io). The full guide, including other tools and how to switch on updates for a plugin added from a terminal, is in [docs/install.md](https://github.com/dazzer-io/dazzer-plugin/blob/main/docs/install.md).
