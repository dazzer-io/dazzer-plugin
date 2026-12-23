<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/dazzer-io/.github/main/brand/logo-dark.svg">
  <img src="https://raw.githubusercontent.com/dazzer-io/.github/main/brand/logo-light.svg" alt="Dazzer" height="48">
</picture>

**Your team's decisions, in the AI tools you already use.**

</div>

Your team settles something in one AI chat, and the next chat never hears about it. Dazzer keeps what you decide, with who said it and when, and your AI checks it before it answers.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/dazzer-io/.github/main/brand/team-memory-dark.svg">
  <img src="https://raw.githubusercontent.com/dazzer-io/.github/main/brand/team-memory-light.svg" alt="On Monday in Claude, Maya says every new vendor gets a check before approval, and it is saved to the team's Dazzer. On Thursday in Cursor, Sam asks whether to approve Acme Supplies and hears: not yet, on Monday Maya said every new vendor gets a check before approval.">
</picture>

**Install:** [Claude](docs/install.md#claude-code) · [Codex](docs/install.md#codex) · [GitHub Copilot](docs/install.md#github-copilot) · [Grok Build (formerly Cursor)](docs/install.md#grok-build-formerly-cursor) · [Antigravity](docs/install.md#antigravity) · [Devin](docs/install.md#devin)

A Dazzer Brain is a shared record of what you and your team know and decide: decisions, facts,
preferences and corrections, kept by Dazzer so the AI tools you work with can read it. You need a
Dazzer account to have one. Access is by request at [dazzer.io](https://dazzer.io); see also the
[privacy policy](https://dazzer.io/privacy) and [terms](https://dazzer.io/terms). These plugins
make your AI tool use your Brain. A new Brain starts empty, so on day one your AI mostly finds
nothing and says so; it fills as you work.

For people who work in Claude (chat, Cowork and Claude Code), Codex, GitHub Copilot,
Grok Build (formerly Cursor), Antigravity or Devin.

AI agents: how to connect to Dazzer and use it is at [dazzer.io/llms.txt](https://dazzer.io/llms.txt).

## What you install

On a Claude account, one add from Claude's store, and no terminal:

- **[Dazzer, in Claude's store](https://claude.com/marketplace/plugins/dazzer)** is the whole of it: the
  connection to your Brain, for chat, Cowork and Claude Code; Dazzer's rules as skills; and, in
  Claude Code, reminders that ask Dazzer what applies before each message, prompt your AI to save
  what settles, and put it back on track after compaction, with a control that turns Dazzer off or on
  in a chat. On quiet, a setting you keep in Dazzer, the check before each message adds
  only your own corrections and what Dazzer found that applies
  ([how much it says](docs/how-it-works.md#how-much-it-says-in-claude-code)).
- **By hand, from this repository**, for people who need it that way, it is two adds: the Dazzer
  connector on your Claude account, and `dazzer`, the Dazzer plugin, which brings the rules and the
  reminders and uses the connector. This one also runs small commands, called hooks.

Every other tool uses `dazzer` and adds Dazzer by its address, `https://graph.dazzer.io/mcp`, in the
tool itself, in place of the connector: one way in per tool. Antigravity needs one more piece,
`dazzer-antigravity`: the reminders in Antigravity's own format.

## Supported tools

What reaches your AI in each tool. Compaction is when your AI tool shortens a long chat to fit,
which can drop what your AI was told earlier; the note after it tells your AI to pick up again.

| Tool | Check before answering | Prompt to save | After compaction | Guide |
| --- | --- | --- | --- | --- |
| Claude Code, in a terminal or the Claude desktop app | Before each message, from Dazzer | With your next message | Yes, with this chat's saved progress, with your next message | [Install](docs/install.md#claude-code) |
| Codex | No: Dazzer's rules arrive as skills | Not promised: not yet watched | No | [Install](docs/install.md#codex) |
| GitHub Copilot | From an instruction file you copy in | No | No | [Install](docs/install.md#github-copilot) |
| Grok Build (formerly Cursor) | At the start of each chat | Posted in your chat as a message | No | [Install](docs/install.md#grok-build-formerly-cursor) |
| Antigravity | With every message | At the end of a reply | No | [Install](docs/install.md#antigravity) |
| Devin | With every message | No | Yes, without a label for the chat | [Install](docs/install.md#devin) |
| Claude chat and Cowork | Dazzer's rules arrive as skills | No | No | [Install](docs/install.md#claude-chat-apps) |
| ChatGPT app | Not yet tried: ChatGPT takes plugins, and the store copy `store/dazzer` is the one made for it | No | No | [More](docs/install.md#chatgpt-app) |

Each tool's install section names any step not yet watched working there.

## Quick start in Claude

You need a Dazzer account and a Claude account on any plan: [plugins](https://support.claude.com/en/articles/13837440-use-plugins-in-claude) and [custom connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) are on every Claude plan,
though a Free plan holds only one custom connector (read 13 Dec 2026).

Open [Dazzer in Claude's store](https://claude.com/marketplace/plugins/dazzer), on the web or in the desktop
app, click **Add to Claude**, then **Add**. It asks for Dazzer's sign-in, and there is no second thing
to add. On a Team or Enterprise plan, an Owner adds Dazzer for the organization first, under
**Organization settings > Connectors**; where one already added it by hand, connect the one marked
**Custom** on [your connectors page](https://claude.ai/customize/connectors), **Plugins** in Claude's
sidebar, or **Customize > Connectors** where it still says Customize, and that is the whole step.

By hand instead, from this repository:

1. Open [your connectors page](https://claude.ai/customize/connectors), click **Add**, then **Add custom
   connector**. Give the address `https://graph.dazzer.io/mcp` and the exact name **Dazzer**, click
   **Add**, then **Connect** if it is shown, and sign in. Keep **Dazzer** in
   its name: the plugin finds your connection by it.
2. Open [your plugins page](https://claude.ai/customize/plugins), click **Add**, then **Add marketplace**,
   and enter `dazzer-io/dazzer-plugin`. Then choose **Dazzer** and click **Add**.

By hand on a Team or Enterprise plan, an Owner adds the connector once, under **Organization settings >
Connectors**; each member then finds **Dazzer** on
[their connectors page](https://claude.ai/customize/connectors) and clicks **Connect**. The
[install guide](docs/install.md#claude-code) has the steps.

That is all. If you already have Dazzer connected, it goes on working as it is. Either way the plugin reaches Claude Code from your account on its own and updates itself. To use
only the terminal, or Claude Code without a Claude account, see the
[install guide](docs/install.md#claude-code).

Then check it, in a new chat:

1. Ask `What does my Dazzer Brain know about me?` Claude Code shows the call to your Brain in the
   chat. An empty Brain answers that nothing is recorded yet, which still means you are connected.
   If your AI says it cannot reach your Brain, you are not signed in.
2. Tell it `Remember that our project is called Lumen.` It should say it saved that.
3. In another new chat, ask `What is our project called?` The answer comes from your Brain.

More checks, every other tool, updates and removal: [docs/install.md](docs/install.md).

## What reaches your AI, and what leaves your machine

- **To your AI:** Dazzer's rules, as skills; in Claude Code, what Dazzer finds applies to your
  message and, after compaction, the chat's saved progress, or, with no Dazzer connection in the
  chat, one line saying how you connect it; elsewhere, short notes that start with `[Dazzer]`. A new
  Claude Code chat's first message waits a moment for the connector, at most the time set in
  `/config`; when your memory uses Dazzer's core, that message, or the next one when Dazzer answers
  late, may also carry your own saved corrections, handed over by Dazzer under `Your corrections:`,
  each after a fixed `- ` with no other words of Dazzer's added to them, and they come again after
  compaction. Line breaks and other control characters in them become spaces; direction controls
  and marks, zero-width spaces and joiners, the soft hyphen, hidden tag characters and supplementary
  variation selectors are taken out, except a joiner that a word or an emoji needs, as in a Persian
  half-space or a family emoji, which stays so the words mean what you wrote; a backtick becomes an
  apostrophe and half of a broken character the replacement character. A note starting
  `Dazzer checkpoint` asks it to save what was decided; in Claude Code it carries a label for the
  chat, made from the id your tool already gives it.
- **Over the network:** what your AI looks up in or saves to your Brain goes to Dazzer's servers.
  In Claude Code the plugin itself sends your message to Dazzer before each message, asking what
  applies to it (a message too long for one question is sent as its start and its end), and the
  chat's id after compaction, both through your Dazzer connection and only when one is in the chat
  that it knows is Dazzer
  ([which connection counts](docs/how-it-works.md#before-each-message-in-claude-code)); any other
  connection is sent nothing. The one exception: in a chat Claude Code has not described yet, as
  one an agent or a script starts, a connection with the name and exactly the tools of the Dazzer
  this computer last confirmed gets the chat's reports once its first message has gone on; it is
  never asked about your message, and nothing your AI reads changes
  ([a chat an agent starts](docs/how-it-works.md#a-chat-an-agent-starts)). Elsewhere the plugins
  send none of your conversation. Your tool
  reaches your Brain at `https://graph.dazzer.io/mcp`, signed in as you.
  How Dazzer keeps and handles that data is in the [privacy policy](https://dazzer.io/privacy).
- **On disk:** a short run log, a small counter per chat and, with the prompt to save, a line of
  counts per run for the report of what was added, never what was said. On Copilot, the
  instruction file you copy in. [How it works](docs/how-it-works.md#what-is-stored-on-your-machine)
  has the full list.

## What it does

- **Brings Dazzer's rules.** Your AI gets Dazzer's rulebook as skills: checking before answering,
  saving and correcting, keeping its place, and the rest.
- **Checks before answering.** In Claude Code, Dazzer is asked what applies before each message. Elsewhere your AI is told to look in your Brain before answering anything you may have
  told it before, and to say so plainly when it cannot reach the Brain rather than guess.
- **Prompts a save.** Once enough of the chat has built up, your AI is asked to save what was
  decided. It chooses what to keep and tells you in one line what it saved. If nothing was
  decided, it says nothing.
- **Restores progress after compaction.** Your AI saves where the work stands as it goes. After
  compaction it is told to restore that before carrying on, so you do not have to repeat yourself.

## What it never does

- **The plugins you install from here touch no connection.** Installing one adds none and changes
  none; the Dazzer plugin uses the connection you added, the connector on your Claude account or
  Dazzer by its address. Only the store copies, Claude's among them, declare
  Dazzer's one server.
- **It never decides what is saved, and never writes to your Brain itself.** Your AI does the
  saving, through its own connection.
- **It never stores your chat.** To know when to prompt a save it counts the lines of your tool's
  own record of the chat, and keeps only that count. Dazzer from Claude's store never opens that
  record: it counts the messages and tool calls it sees go by.
- **It never posts as you, with one exception.** In Grok Build, the save prompt appears in your chat
  as a message, because Grok Build offers no other way.
- **It never words Dazzer's rules its own way.** The skills are Dazzer's rulebook, copied byte for
  byte from what Dazzer serves, and a check refuses a copy that differs; nothing else in the plugin
  repeats them.

## An example

An invented exchange in Claude Code, for a team whose Brain already records a pricing decision:

```text
You:  Where did we land on the pricing page?

AI:   From your Brain: on 4 November you chose two plans, Starter and Team,
      and Nadia Brook owns the page copy. Nothing newer is recorded.

You:  Let's drop Starter. Team only, from January.

AI:   Saved to your Brain: pricing is Team only from January. It replaces
      the two-plan decision.
```

The first answer came from the Brain, not from a guess. The last line is the save: one line,
saying what was kept.

## Learn more

- [Install, sign in and update](docs/install.md): every tool, step by step, how to check it works,
  and how to remove it.
- [How it works](docs/how-it-works.md): each note your AI gets and when, what is sent and stored,
  and the settings you can change.
- [Decisions](docs/decisions/): why it is built the way it is.

## Support

Questions, problems and ideas: [open an issue](https://github.com/dazzer-io/dazzer-plugin/issues).

## Security

Please do not report a security problem in a public issue. Follow the
[security policy](https://github.com/dazzer-io/dazzer-plugin/security/policy) to report it
privately.

## Licence

The code is released under the [MIT licence](LICENSE).

The Dazzer name, the logo and `plugins/dazzer/.claude-plugin/icon.png` are trademarks of Dazzer
Ltd. and are not licensed under MIT. You are welcome to use the name to refer to this project, but
not in a way that suggests Dazzer endorses you, your product or your service.

<p align="center"><sub>Made by <a href="https://dazzer.io">Dazzer</a> · <a href="https://github.com/dazzer-io">github.com/dazzer-io</a></sub></p>
