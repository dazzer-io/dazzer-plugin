# Dazzer

Your AI checks your Dazzer Brain before it answers, and saves what you decide so the next chat
starts from it.

A Dazzer Brain is a shared record of what you and your team know and decide: decisions, facts,
preferences and corrections, kept by Dazzer so the AI tools you work with can read it. You need a
Dazzer account to have one. Access is by request at [dazzer.io](https://dazzer.io); see also the
[privacy policy](https://dazzer.io/privacy) and [terms](https://dazzer.io/terms). These plugins
make your AI tool use your Brain. A new Brain starts empty, so on day one your AI mostly finds
nothing and says so; it fills as you work.

For people who work in Claude (chat, Cowork and Claude Code), Codex, GitHub Copilot, Cursor,
Antigravity or Devin.

```mermaid
flowchart LR
    Q["You ask"] --> AI["Your AI"]
    AI -->|"1 checks first"| B[("Your Dazzer Brain")]
    B -->|"what is recorded"| AI
    AI --> A["An answer from what you decided"]
    A -->|"2 you decide something"| S["Your AI saves it"]
    S --> B
```

## What you install

On a Claude account, two adds and one sign-in, and no terminal:

- **The Dazzer connector**, added on your Claude account. It is how Claude reaches your Brain, in
  chat, Cowork and Claude Code, and adding it is your one sign-in.
- **`dazzer`, the Dazzer plugin**, added on the same account. It carries Dazzer's rules as skills,
  and hooks: small commands your AI tool runs at set points in a chat. In Claude Code and Cowork
  they ask Dazzer what applies before each message, prompt your AI to save what settles, and put it
  back on track after compaction. It adds no connection of its own: it uses the connector.
- **`dazzer-plate`, the plate pane.** Optional, Claude Code only. Your plate is your open items in
  your Brain: what needs you, what waits on others, what is coming up and what can wait. The pane
  lists them beside the chat.

Every other tool uses `dazzer` with **`dazzer-connect`, the connection**, in place of the connector.
Antigravity needs one more piece, `dazzer-antigravity`: the reminders in Antigravity's own format.

## Supported tools

What reaches your AI in each tool. Compaction is when your AI tool shortens a long chat to fit,
which can drop what your AI was told earlier; the note after it tells your AI to pick up again.

| Tool | Check before answering | Prompt to save | After compaction | Guide |
| --- | --- | --- | --- | --- |
| Claude Code, in a terminal or the Claude desktop app | Before each message, from Dazzer | With your next message | Yes, with this chat's saved progress | [Install](docs/install.md#claude-code) |
| Codex | No: Dazzer's rules arrive as skills | With your next message | No | [Install](docs/install.md#codex) |
| GitHub Copilot | From an instruction file you copy in | No | No | [Install](docs/install.md#github-copilot) |
| Cursor | At the start of each chat | Posted in your chat as a message | No | [Install](docs/install.md#cursor) |
| Antigravity | With every message | At the end of a reply | No | [Install](docs/install.md#antigravity) |
| Devin | With every message | No | Yes, without a label for the chat | [Install](docs/install.md#devin) |
| Claude chat and Cowork | Dazzer's rules arrive as skills | No | No | [Install](docs/install.md#claude-chat-apps) |
| ChatGPT app | No | No | No | [Why](docs/install.md#chatgpt-app) |

Each tool's install section names any step not yet watched working there.

## Quick start in Claude

You need a paid Claude plan (Pro, Max, Ultra, Team or Enterprise) and a Dazzer account. In Claude,
on the web or in the desktop app:

1. Open **Customize > Connectors**, click **+ Add**, then **Add custom connector**. Name it
   **Dazzer**, give it the address `https://graph.dazzer.io/mcp`, click **Add**, then **Connect**,
   and sign in. Name it exactly **Dazzer**: the plugin finds the connector by that name.
2. Open **Customize > Plugins**, click **Add**, then **Add marketplace**, and enter
   `dazzer-io/dazzer-plugin`. Then open the **Discover** tab, choose **Dazzer**, and click **Add**.

On a Team or Enterprise plan, an Owner adds the connector once, under **Organization settings >
Connectors**; each member then finds **Dazzer** under **Customize > Connectors** and clicks
**Connect**. The [install guide](docs/install.md#claude-code) has the steps.

That is all: the plugin reaches Claude Code from your account on its own and updates itself. To use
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

- **To your AI:** Dazzer's rules, as skills; in Claude Code and Cowork, what Dazzer finds applies
  to your message, one fixed line asking your AI to ask Dazzer itself when that answer is not in
  front of it, and, after compaction, the chat's saved progress; elsewhere, short notes that start
  with `[Dazzer]`. A new Claude Code chat holds your first message for a moment, so the connector is
  ready before Dazzer is asked; `/config` changes the wait. A note starting `Dazzer checkpoint` asks it to save what was decided. In
  Claude Code and Codex the notes also carry a label for the chat, made from the id your tool
  already gives it.
- **Over the network:** what your AI looks up in or saves to your Brain goes to Dazzer's servers.
  In Claude Code and Cowork the plugin itself sends your message to Dazzer before each message,
  asking what applies to it, and the chat's label after compaction, both through the Dazzer
  connector on your Claude account; elsewhere the plugins send none of your conversation. Your tool
  reaches your Brain at `https://graph.dazzer.io/mcp`, signed in as you; through `dazzer-connect`
  each request also names the plugin and its version. The plate pane asks the same connection for
  your open items, with your computer's time zone. How Dazzer keeps and handles that data is in
  the [privacy policy](https://dazzer.io/privacy).
- **On disk:** a short run log and a small counter per chat, never what was said. On Copilot, the
  instruction file you copy in. [How it works](docs/how-it-works.md#what-is-stored-on-your-machine)
  has the full list.

## What it does

- **Brings Dazzer's rules.** Your AI gets Dazzer's rulebook as skills: checking before answering,
  saving and correcting, keeping its place, and the rest.
- **Checks before answering.** In Claude Code and Cowork, Dazzer is asked what applies before each
  message. Elsewhere your AI is told to look in your Brain before answering anything you may have
  told it before, and to say so plainly when it cannot reach the Brain rather than guess.
- **Prompts a save.** Once enough of the chat has built up, your AI is asked to save what was
  decided. It chooses what to keep and tells you in one line what it saved. If nothing was
  decided, it says nothing.
- **Restores progress after compaction.** Your AI saves where the work stands as it goes. After
  compaction it is told to restore that before carrying on, so you do not have to repeat yourself.
- **Shows your open items, if you want.** In Claude Code, type `/plate` to open the plate pane:
  what needs you, what waits on others, what is coming up, and what can wait.

## What it never does

- **The Dazzer plugin never touches a connection.** Installing it adds none and changes none; it
  uses the connector on your Claude account. Installing `dazzer-connect` beside a Dazzer connection
  you set up another way has not been tested.
- **It never decides what is saved, and never writes to your Brain itself.** Your AI does the
  saving, through its own connection.
- **It never stores your chat.** To know when to prompt a save it counts the lines of your tool's
  own record of the chat, and keeps only that count.
- **It never posts as you, with two exceptions.** The plate pane's buttons send your AI one
  sentence as your message, only when you press them. In Cursor, the save prompt appears in your
  chat as a message, because Cursor offers no other way.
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
  the plate pane, and the settings you can change.
- [Decisions](docs/decisions/): why it is built the way it is.

## Support

Questions, problems and ideas: [open an issue](https://github.com/dazzer-io/dazzer-plugin/issues).

## Security

Please do not report a security problem in a public issue. Follow the
[security policy](https://github.com/dazzer-io/dazzer-plugin/security/policy) to report it
privately.

## Licence

The code is released under the [MIT licence](LICENSE).

The Dazzer name and logo are trademarks of Dazzer. You are welcome to use the name to refer to
this project, but not in a way that suggests Dazzer endorses you, your product or your service.
