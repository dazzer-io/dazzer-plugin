# Dazzer

Dazzer is a memory for your AI: what you and your team know and decide, kept in your Dazzer Brain. This plugin brings Dazzer to Claude chat, Cowork and Claude Code. It carries no connection of its own: it works through the Dazzer connector you add on your Claude account, or through Dazzer Connect where that is the connection you have.

## What it runs

- **Reminders**, in Claude Code and Cowork. Before each message, it asks Dazzer what you and your team have recorded that applies to that message, and adds one fixed line asking your AI to ask Dazzer itself when that answer is not already in front of it. When a chat starts, it holds your first message for 1.5 seconds, so the connector is ready and Dazzer is asked about that message too; in Claude Code, change the wait, or set 0 for none, under **Startup hold** in `/config`. After a long chat is compacted, it asks Dazzer to put your AI back where it was. As a chat grows, it prompts your AI to save what has settled.
- **Dazzer's rules, as seven skills**, copied word for word from Dazzer's own rulebook, in every Claude surface that loads skills:

- `capturing-what-settles`
- `checking-before-answering`
- `handing-over-documents`
- `keeping-your-place`
- `saving-and-correcting`
- `talking-with-the-person`
- `using-dazzer`

Ordinary Claude chats run no reminders; there the skills and the connector carry Dazzer.

## What it sends, and where

Before each reply, the reminder sends your message to Dazzer, and nowhere else, through the Dazzer connector on your Claude account. When that connector is not ready in time, or Dazzer Connect is the connection you have, the fixed line asks your AI to ask Dazzer itself, through whichever connection it has, and only when no answer for that message is already in front of it. After a compaction, the plugin asks Dazzer for your saved place. The hold when a chat starts sends nothing: it only waits. The prompt to save sends nothing: it only reminds your AI, and writes one line to a run log on your own computer saying when it ran and what it decided, never what was said.

## How to add it

Plugins need a paid Claude plan: Pro, Max, Ultra, Team or Enterprise. In Claude, on the web or in the desktop app:

1. **Add the Dazzer connector.** Open **Customize > Connectors**, click **+ Add**, then **Add custom connector**. Name it exactly **Dazzer**, give it the address `https://graph.dazzer.io/mcp`, click **Add**, then **Connect**, and sign in. That is your one sign-in.
2. **Add this plugin.** Open **Customize > Plugins**, click **Add**, then **Add marketplace**, and enter `dazzer-io/dazzer-plugin`. Then open the **Discover** tab, choose **Dazzer**, and click **Add**.

On a Team or Enterprise plan, only an Owner can add a custom connector: under **Organization settings > Connectors**, click **Add**, choose **Custom**, then **Web**, name it exactly **Dazzer**, give it the same address, and click **Add**. Each member then opens **Customize > Connectors**, finds **Dazzer**, clicks **Connect** and signs in, and adds the plugin as in step 2, where the organization allows its marketplace.

That is all: one sign-in, and no terminal. The plugin then reaches Claude Code from your account and updates itself. You need a Dazzer account; access is by request at [dazzer.io](https://dazzer.io). The full guide, including other tools, is in [docs/install.md](https://github.com/dazzer-io/dazzer-plugin/blob/main/docs/install.md).
