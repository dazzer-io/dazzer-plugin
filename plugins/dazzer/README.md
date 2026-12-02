# Dazzer

Dazzer is a memory for your AI: what you and your team know and decide, kept in your Dazzer Brain. This plugin brings Dazzer to Claude Code, Claude chat and Cowork. It carries no connection of its own: it works through the Dazzer connector you add on your Claude account.

## What it runs

- **Reminders**, in Claude Code. Before each message, it asks Dazzer what you and your team have recorded that applies to that message, and hands your AI the answer. It asks only when a Dazzer connection is listed in the chat; when none is, it adds one line telling your AI how you connect Dazzer, so no message shows you an error. When a chat starts, it holds your first message for 1.5 seconds, so the connector is ready and Dazzer is asked about that message too; change the wait, or set 0 for none, under **Startup hold** in `/config`. After a long chat is compacted, it asks Dazzer for your saved place with your next message. As a chat grows, it prompts your AI to save what has settled.
- **The plate pane**, in Claude Code. Type `/plate` to see your open items beside the chat: what needs you, what waits on someone else, what is coming up and what can wait. Nothing opens or reads anything until you do; set **Plate pane** to off in `/config` to hide it.
- **Dazzer's rules, as seven skills**, copied word for word from Dazzer's own rulebook, in every Claude surface that loads skills:

- `capturing-what-settles`
- `checking-before-answering`
- `handing-over-documents`
- `keeping-your-place`
- `saving-and-correcting`
- `talking-with-the-person`
- `using-dazzer`

Claude chat and Cowork run no reminders; there the skills and the connector carry Dazzer.

## What it sends, and where

Before each reply in Claude Code, the reminder sends your message to Dazzer, and nowhere else, through your Dazzer connection, and only when one is listed in the chat. When that call fails, one fixed line asks your AI to ask Dazzer itself. After a compaction, the plugin asks Dazzer for your saved place. The plate pane asks Dazzer for your plate only when you open it or press Refresh. The hold when a chat starts sends nothing: it only waits. The prompt to save sends nothing: it only reminds your AI, and writes one line to a run log on your own computer saying when it ran and what it decided, never what was said.

## How to add it

Plugins need a paid Claude plan: Pro, Max, Ultra, Team or Enterprise. In Claude, on the web or in the desktop app:

1. **Add the Dazzer connector.** Open **Customize > Connectors**, click **+ Add**, then **Add custom connector**. Name it exactly **Dazzer**, give it the address `https://graph.dazzer.io/mcp`, click **Add**, then **Connect**, and sign in. That is your one sign-in.
2. **Add this plugin.** Open **Customize > Plugins**, click **Add**, then **Add marketplace**, and enter `dazzer-io/dazzer-plugin`. Then open the **Discover** tab, choose **Dazzer**, and click **Add**.

On a Team or Enterprise plan, only an Owner can add a custom connector: under **Organization settings > Connectors**, click **Add**, choose **Custom**, then **Web**, name it exactly **Dazzer**, give it the same address, and click **Add**. Each member then opens **Customize > Connectors**, finds **Dazzer**, clicks **Connect** and signs in, and adds the plugin as in step 2, where the organization allows its marketplace.

That is all: one sign-in, and no terminal. The plugin then reaches Claude Code from your account and updates itself. You need a Dazzer account; access is by request at [dazzer.io](https://dazzer.io). The full guide, including other tools and how to switch on updates for a plugin added from a terminal, is in [docs/install.md](https://github.com/dazzer-io/dazzer-plugin/blob/main/docs/install.md).
