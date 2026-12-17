# Install, sign in and update

- [Before you start](#before-you-start)
- [Claude Code](#claude-code)
- [Claude chat apps](#claude-chat-apps)
- [Codex](#codex)
- [ChatGPT app](#chatgpt-app)
- [GitHub Copilot](#github-copilot)
- [Grok Build (formerly Cursor)](#grok-build-formerly-cursor)
- [Antigravity](#antigravity)
- [Devin](#devin)
- [The store copy](#the-store-copy)
- [Check it worked](#check-it-worked)
- [Remove](#remove)

## Before you start

You need a Dazzer account, which gives you a Dazzer Brain, and one of the tools below. Access is by
request at [dazzer.io](https://dazzer.io). The steps Dazzer has tried live in each tool are on
[dazzer.io/connect](https://dazzer.io/connect). This page gives every step, including the ones not
yet tried.

**On a Claude account** (Claude chat, Cowork and Claude Code), it is two adds and one sign-in, and
no terminal:

- **The Dazzer connector**, added on your Claude account. It is how Claude reaches your Brain, and
  adding it is your one sign-in.
- **The Dazzer plugin**, added on the same account. It carries Dazzer's rules as skills, and in
  Claude Code it asks Dazzer what applies before each message, prompts your AI to save what
  settles, and puts it back on track after a long chat is compacted. It also carries Dazzer's core
  skills, kept in Dazzer and updated with the plugin. It carries no connection of its own: it uses
  the one you added.

**Every other tool** takes the same plugin from this repository, and adds Dazzer by its address,
`https://graph.dazzer.io/mcp`, in the tool itself: one step, in that tool's own words. No plugin
you install from here carries a connection, so there is one way in per tool; only the store copies
(below), which the stores that review by hand list, declare Dazzer's server. A hook is a small command your tool runs at
a set point in a chat, such as its start.

The plugins install from a marketplace, the plugin store your tool installs from. Here it is the
list of plugins in this repository, and its name in your tool is `dazzer`.

**Signing in.** On a Claude account, adding the connector opens Dazzer's sign-in. Otherwise, each
tool's section below says when its sign-in appears and how to start it, as that tool's own page
documents. The sign-in opens Dazzer's sign-in page in your browser and uses the Dazzer account your
browser is signed in to, without asking which. To use a different account, sign out of Dazzer in your browser first, or
what your AI saves lands in the wrong Brain.

At the end of each tool's section, **Not yet confirmed** names any step not yet watched working in
that tool.

## Claude Code

Claude Code, Claude chat and Cowork all take Dazzer from your Claude account, in Claude on the web
or in the desktop app. [Plugins](https://support.claude.com/en/articles/13837440-use-plugins-in-claude) and [custom connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) are on every Claude plan,
though a Free plan holds only one custom connector (read 13 Dec 2026).

1. **Add the connector.** Open **Customize > Connectors**, click **+ Add**, then **Add custom
   connector**. Name it **Dazzer**, give it the address `https://graph.dazzer.io/mcp`, and click
   **Add**. Then click **Connect**: Dazzer's sign-in opens, so sign in. Keep **Dazzer** in its
   name: the plugin finds your connection by it.
2. **Add the plugin.** Open **Customize > Plugins**, click **Add**, then **Add marketplace**, and
   enter `dazzer-io/dazzer-plugin`. Then open the **Discover** tab, choose **Dazzer**, and click
   **Add**. No GitHub account is needed: the repository is public.

**On a Team or Enterprise plan**, only an Owner adds a custom connector, once for everyone: under
**Organization settings > Connectors**, click **Add**, choose **Custom**, then **Web**, name it
exactly **Dazzer**, give it the same address, and click **Add**. Each member then opens **Customize >
Connectors**, finds **Dazzer**, clicks **Connect** and signs in, and adds the plugin as in step 2. If
the organization limits which marketplaces can be added, Claude refuses one it does not allow; the
Owner says which are permitted.

The plugin then reaches Claude Code from your account on its own, and updates itself.

**Before each message** the plugin asks Dazzer what applies to your message, only through a
connection it knows is Dazzer, and on a chat's first message it waits a moment for the connector:
[how it works](how-it-works.md#before-each-message-in-claude-code). To change the most it waits, or
set 0 for none, open `/config` and set **Startup hold**; an admin can set it for everyone
([how](how-it-works.md#settings)). Where your organization manages Claude Code, the pick-up after
compaction does not run.

**Using only the terminal, or Claude Code without a Claude account?** Type these into Claude
Code's own prompt, not into your shell:

```text
/plugin marketplace add dazzer-io/dazzer-plugin
/plugin install dazzer@dazzer
```

The install command does not exist inside the Claude desktop app. Open Claude Code in a terminal
once, by typing `claude`, and type the lines there. The app and the terminal share one set of
settings, so the plugin appears in the app's next Claude Code chat.

Without a Claude account there is no connector to use, so add Dazzer by its address, in a terminal:

```sh
claude mcp add --transport http dazzer --scope user https://graph.dazzer.io/mcp
```

**Sign in.** Claude Code does not open the sign-in by itself. When it starts, it shows a notice
that a server needs you to sign in. Type `/mcp` in Claude Code, choose **dazzer**, and sign in. Or,
in a terminal, run `claude mcp login dazzer`. On a Claude account, add the connector instead: two
Dazzer connections each need their own sign-in.

**Updates.** Added from your Claude account, the plugin updates itself. Installed by the typed
lines, Claude Code turns automatic updates off by default for a marketplace like this one, so you
keep the version you installed until you update. To turn them on, type `/plugin`, go to
**Marketplaces**, choose **dazzer**, and select **Enable auto-update**. An admin can turn them on for
everyone by setting `"autoUpdate": true` on the `dazzer` entry of `extraKnownMarketplaces` in managed
settings. Dazzer's core skills come with the plugin, so a change to them reaches you with a plugin
update: with automatic updates off, you keep the core skills of the version you installed.

To update by hand instead, type the lines below into a terminal, not into Claude Code, in this
order, then restart Claude Code:

```sh
claude plugin marketplace update dazzer
claude plugin update dazzer@dazzer
```

The first line only refreshes the list of plugins. It prints a success message and changes nothing
you run. The second updates the plugin, and only a restart applies it.

**`dazzer-connect` and `dazzer-plate` are gone.** Both left the store on 2 Dec 2026: the first was a
second connection, and the second, the plate pane, folded into the Dazzer plugin and was cut from it
in 1.2 ([why](decisions/0004-four-things.md)). Once your copy
of the store updates, Claude Code removes both. If you used `dazzer-connect` as your connection, add
the connector or Dazzer by its address as above. To remove them by hand, see [Remove](#remove).

**Run log.** The prompt to save writes one line to its run log each time it runs
([what a line holds](#check-it-worked)). Read the last lines in a terminal:

```sh
tail ~/.claude/plugins/data/dazzer-dazzer/capture/receipts.jsonl
```

**Removal.** See [Remove](#remove).

**Not yet confirmed:** that the plugin's module asks the connector on your Claude account in the
desktop app (only the test kit has run it, on Claude Code 2.1.326); how long the first message's
wait takes in the desktop app (timed only in terminal chats:
[the timing runs](how-it-works.md#the-first-message-of-a-chat)); that Claude Code asks for no
second sign-in; the sign-in for Dazzer added by its address (the notice at start, `/mcp` and
`claude mcp login dazzer`, written from Claude Code's own page, not yet run); whether Claude Code asks you to approve the plugin before it runs; whether adding
the plugin asks you to confirm its options; and that the retired plugins are removed on their own.
The checks under [Check it worked](#check-it-worked) show what reached your AI.

## Claude chat apps

Claude chat and Cowork take Dazzer the same way as Claude Code: the connector and the plugin, both
added on your Claude account, as in the [first two steps above](#claude-code). They run no hooks, so
no note arrives there; the plugin's skills carry Dazzer's rules, and the connector reaches your
Brain.

**Not yet confirmed:** that the plugin's skills load in Claude chat and Cowork.

## Codex

In a terminal:

```sh
codex plugin marketplace add dazzer-io/dazzer-plugin
codex plugin add dazzer@dazzer
codex mcp add dazzer --url https://graph.dazzer.io/mcp
```

The third line adds Dazzer by its address.

Codex reads the same hooks file as Claude Code, but the check before each message and the pick-up
after compaction are a Claude Code module, which Codex does not run, so neither arrives in Codex.
Whether Codex runs the file's prompt to save has not been watched, so it is not promised here.
Dazzer's rules reach it as the plugin's skills. Codex asks you to approve a plugin's hooks before it
runs them.

**Sign in.** Codex does not ask on its own. Start the sign-in in a terminal:

```sh
codex mcp login dazzer
```

On a computer without a browser, add `--no-browser` to that line.

**Run log.** If the prompt to save runs, it writes one line to its run log each time
([what a line holds](#check-it-worked)). Read the last lines in a terminal:

```sh
tail ~/.codex/plugins/data/dazzer-dazzer/capture/receipts.jsonl
```

**Not yet confirmed:** the connection step (written from Codex's own page, not yet run), the
sign-in with `--no-browser`, that Codex runs any of the plugin's hooks, an update step, and how to
remove the plugin.

## ChatGPT app

ChatGPT takes plugins: OpenAI's [Plugins](https://developers.openai.com/apps-sdk/deploy/submission)
extend ChatGPT and Codex. The open copy, `store/dazzer`, is the one made for it
([the store copy](#the-store-copy)). Nothing in this guide installs it in ChatGPT: once OpenAI's
directory lists it, take it from there. The steps above are for Codex.

**Not yet confirmed:** that the store copy works in ChatGPT; no one has tried it there yet.

## GitHub Copilot

In a terminal:

```sh
copilot plugin marketplace add dazzer-io/dazzer-plugin
copilot plugin install dazzer@dazzer
mkdir -p ~/.copilot/instructions && cp ~/.copilot/installed-plugins/dazzer/dazzer/instructions/copilot.md ~/.copilot/instructions/dazzer.instructions.md
copilot mcp add --transport http dazzer https://graph.dazzer.io/mcp
```

The third line is part of the install, and the fourth adds Dazzer by its address. Copilot runs a plugin's hooks but does not pass what they
say to the AI. So the check-before-answering note goes in as an instruction file in
`~/.copilot/instructions/`, which Copilot reads at the start of every conversation, and it points
your AI at the plugin's skills, which carry Dazzer's rules. It is a copy, because Copilot ignores a
link, so **run that line again after every update**.

The prompt to save and the note after compaction do not reach the AI in Copilot.

**Sign in.** Copilot's page says a server added this way is ready at once, with no restart. When
its sign-in appears for Dazzer has not been watched; for the retired plugin's connection, it
appeared on its own the next time Copilot started (10 Aug 2026). If it does not appear, start the
sign-in by typing this in Copilot:

```text
/mcp auth dazzer
```

It opens Dazzer's sign-in in your browser. Afterwards Dazzer reconnects by itself.

**Run log.** The prompt to save still runs in Copilot, though what it says does not reach the AI,
and writes one line to its run log each time ([what a line holds](#check-it-worked)). Read the
last lines in a terminal:

```sh
tail ~/.copilot/plugin-data/dazzer/dazzer/capture/receipts.jsonl
```

**Removal.** The instruction file stays until you delete it; see [Remove](#remove).

**Not yet confirmed:** the connection step and the sign-in (written from Copilot's own page, not yet
run), that Copilot loads the plugin's skills, an update step, and how to remove the plugin.

## Grok Build (formerly Cursor)

In a terminal:

```sh
cursor-agent plugin marketplace add https://github.com/dazzer-io/dazzer-plugin.git
```

Then, in Grok Build, type `/add-plugin` and choose **dazzer**.

Then add Dazzer by its address: in the file `~/.cursor/mcp.json` in your home folder, under
`mcpServers`, add an entry named `dazzer` whose `url` is `https://graph.dazzer.io/mcp`. Create the
file if it is not there. Grok Build's own page shows the shape.

- **If some other Dazzer setup is already wired into Grok Build, take it out first**, or both run on
  every reply and you see the prompt to save twice.
- Grok Build gives a plugin no hidden way to add a note at the end of a reply, so the prompt to save
  appears in your chat as a message, as though you had typed it.
- No note reaches the AI after compaction in Grok Build.

**Sign in.** Grok Build's page names no sign-in command for a server added by hand. It says Grok
Build signs in to a server that needs it with its own sign-in window. To see whether you are signed
in, [check it worked](#check-it-worked).

**Updates.** Grok Build's update command reports success without fetching anything new. Instead,
remove the marketplace and add it again, in a terminal:

```sh
cursor-agent plugin marketplace remove dazzer
cursor-agent plugin marketplace add https://github.com/dazzer-io/dazzer-plugin.git
```

Then type `/add-plugin` in Grok Build and choose **dazzer** again. The connection in `~/.cursor/mcp.json`
stays as it is.

**Run log.** The prompt to save writes one line to its run log each time it runs
([what a line holds](#check-it-worked)). Read the last lines in a terminal:

```sh
tail ~/.dazzer/capture/receipts.jsonl
```

**Not yet confirmed:** the connection step and the sign-in (written from Grok Build's own page, not
yet run), and how to remove the plugin.

## Antigravity

Antigravity installs from a downloaded copy of this repository. In a terminal:

```sh
git clone https://github.com/dazzer-io/dazzer-plugin.git
agy plugin install ./dazzer-plugin/plugins/dazzer
agy plugin install ./dazzer-plugin/plugins/dazzer-antigravity
```

The first line creates a `dazzer-plugin` folder where you run it. Antigravity cannot read the main
reminders file, so `dazzer-antigravity` carries the same notes in Antigravity's format. The
check-before-answering note arrives with every message, and the prompt to save at the end of a
reply. Antigravity has no point after compaction at which a note could be added.

Then add Dazzer by its address: in the agent side panel, open the **…** menu at the top, then **MCP
Servers**, **Manage MCP Servers** and **View raw config**. In that file
(`~/.gemini/config/mcp_config.json`), under `mcpServers`, add an entry named `dazzer` whose
`serverUrl` is `https://graph.dazzer.io/mcp`.

**Sign in.** Antigravity does not sign in by itself. In Antigravity's terminal, type `/mcp`,
select **dazzer**, marked **[Auth Needed]**, and choose **Authenticate**. Sign in, then paste the
code into the terminal. In the app instead, open **Customizations** > **Installed** > **MCP
Servers**, click **Authenticate** for **dazzer**, sign in, paste the code and click **Submit**.
Then [check it worked](#check-it-worked).

**Updates.** Refresh the downloaded copy, from the folder you ran the first line in, then run the
two `agy` lines above again:

```sh
git -C dazzer-plugin pull
```

**Run log.** The prompt to save writes one line to its run log each time it runs
([what a line holds](#check-it-worked)). Read the last lines in a terminal:

```sh
tail ~/.dazzer/capture/receipts.jsonl
```

**Not yet confirmed:** the connection step and the sign-in (written from Antigravity's own page, not
yet run; with the retired plugin's connection it once never reached the Brain at all), that the
update step works, and how to remove the plugins.

## Devin

In a terminal:

```sh
devin plugins install dazzer-io/dazzer-plugin#plugins/dazzer
devin mcp add -s user dazzer https://graph.dazzer.io/mcp
```

The second line adds Dazzer by its address.

The check-before-answering note arrives with every message, and a note after compaction. That note
carries no label for the chat, so if you have saved progress from several chats, your AI may be
shown a list to choose from. The prompt to save does not work in Devin: Devin tells a plugin nothing
about how long the chat has grown, so the plugin cannot tell when to prompt, and writes no run log.

**Sign in.** Devin asks on its own the first time Dazzer is used. To sign in straight away, in a
terminal:

```sh
devin mcp login dazzer
```

**Not yet confirmed:** the connection step and the sign-in (written from Devin's own page, not yet
run), an update step, and how to remove the plugin.

## The store copy

Two folders in this repository are copies of the Dazzer plugin for the stores that review plugins by
hand. `store/dazzer/` is the open copy, read by OpenAI's directory (ChatGPT and Codex), VS Code,
Grok Build, Perplexity and Kiro. `store/claude/` is the copy filed in Anthropic's directory; its
server entry points at the same address as the Dazzer connector in that directory,
`https://graph.dazzer.io/mcp/directory`, as Anthropic asks of a plugin. It is the same server and
sign-in as every other Dazzer connection. If you already have Dazzer connected in Claude, you don't
need it. Each copy carries the same rulebook skills, adds Dazzer by its address and runs no hooks or
scripts, so none of the notes above arrive through it. `store/claude/` may gain those notes in a later update,
once Anthropic has verified Dazzer; `store/dazzer/` never will. Neither is in this repository's
Claude store list, so nothing above installs them; once a store lists one, take it from that store.

Each release also attaches both copies as plugin files: `dazzer-claude-<version>.zip` is
`store/claude/`, and `dazzer-open-<version>.zip` is `store/dazzer/`. Download them from the
[latest release](https://github.com/dazzer-io/dazzer-plugin/releases/latest).

## Check it worked

1. **The connection.** In a new chat, ask your AI `What does my Dazzer Brain know about me?` If it
   reached your Brain, it answers from it. An empty Brain answers that nothing is recorded yet,
   which still means you are connected. In Claude Code, the call to your Brain shows in the chat.
   If your AI says it cannot reach your Brain, or answers from files or the chat itself, it is not
   signed in.
2. **A save and a read.** Tell it `Remember that our project is called Lumen.` Then, in another new
   chat, ask `What is our project called?` An answer of Lumen came from your Brain.
3. **The reminders.** Ask your AI `Quote the note starting [Dazzer] that you were given in this
   chat.` If it quotes one, the reminders reached it. In Claude Code the note before each message
   is Dazzer's own answer, so ask instead what Dazzer told it before your message; a note saying
   Dazzer is not connected means the chat has no Dazzer connection at all, one saying it is not
   signed in means it waits for your sign-in, and a note asking your AI to call Dazzer recall itself
   means Dazzer did not answer, or was still connecting.
4. **The run log.** The prompt to save writes one line to a run log each time it runs: when, which
   tool, which version, and what it decided and why, never what was said. The check-before-answering
   note writes nothing. A tool running Claude Code's own hook file (Codex, GitHub Copilot) is logged
   as claude-code; Grok Build is logged as cursor, and Antigravity under its own name. Each tool's **Run log**
   line above reads its own log: [Claude Code](#claude-code), [Codex](#codex),
   [GitHub Copilot](#github-copilot), [Grok Build](#grok-build-formerly-cursor) and [Antigravity](#antigravity). Lines there
   mean the prompt to save ran; no file means it never has. Devin writes no run log.

## Remove

Added on your Claude account: remove the Dazzer plugin under **Customize > Plugins**, and the
connector under **Customize > Connectors** if you want it gone too.

Installed by the typed lines, in Claude Code, typed into its prompt. Remove the plugin:

```text
/plugin uninstall dazzer@dazzer
```

The connection added by its address, if you want it gone too, in a terminal:

```sh
claude mcp remove dazzer --scope user
```

The retired plugins, if Claude Code has not removed them already:

```text
/plugin uninstall dazzer-connect@dazzer
/plugin uninstall dazzer-plate@dazzer
```

The Antigravity piece, if you installed it in Claude Code from the same marketplace:

```text
/plugin uninstall dazzer-antigravity@dazzer
```

In Copilot, the instruction file is a copy, so removing the plugins leaves it behind. Delete it in a
terminal:

```sh
rm ~/.copilot/instructions/dazzer.instructions.md
```

For the other tools, each tool's section above says whether a removal step is known.
