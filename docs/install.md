# Install, sign in and update

- [Before you start](#before-you-start)
- [Claude Code](#claude-code), with [the plate pane](#the-plate-pane-optional)
- [Claude chat apps](#claude-chat-apps)
- [Codex](#codex)
- [ChatGPT app](#chatgpt-app)
- [GitHub Copilot](#github-copilot)
- [Cursor](#cursor)
- [Antigravity](#antigravity)
- [Devin](#devin)
- [Check it worked](#check-it-worked)
- [Remove](#remove)

## Before you start

You need a Dazzer account, which gives you a Dazzer Brain, and one of the tools below. Access is by
request at [dazzer.io](https://dazzer.io).

**On a Claude account** (Claude chat, Cowork and Claude Code), it is two adds and one sign-in, and
no terminal:

- **The Dazzer connector**, added on your Claude account. It is how Claude reaches your Brain, and
  adding it is your one sign-in.
- **The Dazzer plugin**, added on the same account. It carries Dazzer's rules as skills, and in
  Claude Code and Cowork it asks Dazzer what applies before each message, prompts your AI to save
  what settles, and puts it back on track after a long chat is compacted. It carries no connection
  of its own: it uses the connector, or `dazzer-connect` where that is the connection you have.

**Every other tool** needs two plugins from this repository instead: `dazzer`, the same plugin, and
`dazzer-connect`, the connection, for tools that have no Claude account's connector. A hook is a
small command your tool runs at a set point in a chat, such as its start.

The plugins install from a marketplace, the plugin store your tool installs from. Here it is the
list of plugins in this repository, and its name in your tool is `dazzer`.

**Signing in.** On a Claude account, adding the connector opens Dazzer's sign-in. With
`dazzer-connect`, signing in is a separate step: in most tools nothing asks during the install, so
restart the tool and sign in when it asks. Each tool's section says what happens there. The sign-in
opens Dazzer's sign-in page in your browser and uses the Dazzer account your browser is signed in
to, without asking which. To use a different account, sign out of Dazzer in your browser first, or
what your AI saves lands in the wrong Brain.

At the end of each tool's section, **Not yet confirmed** names any step not yet watched working in
that tool.

## Claude Code

Claude Code, Claude chat and Cowork all take Dazzer from your Claude account, in Claude on the web
or in the desktop app. Plugins need a paid Claude plan: Pro, Max, Ultra, Team or Enterprise.

1. **Add the connector.** Open **Customize > Connectors**, click **+ Add**, then **Add custom
   connector**. Name it **Dazzer**, give it the address `https://graph.dazzer.io/mcp`, and click
   **Add**. Then click **Connect**: Dazzer's sign-in opens, so sign in. Name it exactly **Dazzer**:
   the plugin's hooks find the connector by that name.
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

**The first message, and `dazzer-connect`.** The check before each message and the pick-up after
compaction ask Dazzer through the connector on your Claude account only. Claude Code lists that
connector only after a new chat starts, so the plugin holds your first message for a moment
and the check runs once the connector is ready. To change the wait, or
set 0 for none, open `/config` and set **Startup hold**; an admin can set it for everyone
([how](how-it-works.md#settings)). A connector slower than the hold still misses the first message, so
the plugin also adds one fixed line, starting `[Dazzer]`, to every message: if Dazzer's answer for
that message is not already in front of your AI, it asks Dazzer itself before answering. The same
line covers you if `dazzer-connect` is your connection. Until 2 Dec 2026 the plugin asked `dazzer-connect`'s server too, and everyone without
`dazzer-connect` saw a hook error on every message; that is why it no longer does. Nothing breaks when
the plugin updates itself, and there is nothing to change.

**Using only the terminal, or Claude Code without a Claude account?** Type these into Claude
Code's own prompt, not into your shell:

```text
/plugin marketplace add dazzer-io/dazzer-plugin
/plugin install dazzer@dazzer
```

Without a Claude account there is no connector to use, so add the connection too:

```text
/plugin install dazzer-connect@dazzer
```

The install command does not exist inside the Claude desktop app. Open Claude Code in a terminal
once, by typing `claude`, and type the lines there. The app and the terminal share one set of
settings, so the plugins appear in the app's next Claude Code chat. Then restart Claude Code and
sign in when it asks. If nothing asks, type `/mcp`, choose `plugin:dazzer-connect:dazzer`, and sign
in there.

**Updates.** Added from your Claude account, the plugin updates itself. Installed by the typed
lines, Claude Code turns automatic updates off by default for a marketplace like this one, so you
keep the version you installed until you update. To turn them on, type `/plugin`, go to
**Marketplaces**, choose **dazzer**, and select **Enable auto-update**. Claude Code then keeps the
plugins current.

To update by hand instead, type the lines below into a terminal, not into Claude Code, in this
order, then restart Claude Code. Skip the third line if you did not install `dazzer-connect`, and
the fourth if you did not install the plate pane.

```sh
claude plugin marketplace update dazzer
claude plugin update dazzer@dazzer
claude plugin update dazzer-connect@dazzer
claude plugin update dazzer-plate@dazzer
```

The first line only refreshes the list of plugins. It prints a success message and changes nothing
you run. The lines after it update the plugins, and only a restart applies them.

**Run log.** The prompt to save writes one line to its run log each time it runs
([what a line holds](#check-it-worked)). Read the last lines in a terminal:

```sh
tail ~/.claude/plugins/data/dazzer-dazzer/capture/receipts.jsonl
```

**Removal.** See [Remove](#remove).

**Not yet confirmed:** that a hook may call the connector on your Claude account in the desktop app
(watched working in a terminal, on Claude Code 2.1.333); that Claude Code asks for no second
sign-in; whether Claude Code asks you to approve the hooks before they run; and whether adding the
plugin asks you to confirm its **Startup hold** option. The
checks under [Check it worked](#check-it-worked) show what reached your AI.

### The plate pane (optional)

Your plate is your open items in your Brain. The plate pane lists them beside the chat, in four
tabs: **Needs you**, **Waiting**, **Coming up** and **Later**. Claude Code only. Install it after
the steps above, typed into Claude Code's prompt:

```text
/plugin install dazzer-plate@dazzer
```

Then type `/plate`. Nothing opens or reads anything until you do.

To hide it, set the **Plate pane** option to **off** in `/config`: `/plate` disappears from the list
of commands, but the plugin stays installed. To remove it entirely,
uninstall `dazzer-plate` (see [Remove](#remove)).
[How it works](how-it-works.md#the-plate-pane) says what it reads and sends.

## Claude chat apps

Claude chat and Cowork take Dazzer the same way as Claude Code: the connector and the plugin, both
added on your Claude account, as in the [first two steps above](#claude-code). Ordinary chats run no
hooks, so no note arrives there; the plugin's skills carry Dazzer's rules, and the connector reaches
your Brain.

**Not yet confirmed:** that the plugin's skills load in Claude chat and Cowork.

## Codex

In a terminal:

```sh
codex plugin marketplace add dazzer-io/dazzer-plugin
codex plugin add dazzer@dazzer
codex plugin add dazzer-connect@dazzer
```

Codex asks you to approve a plugin's reminders before it runs them. Approve them, or nothing runs;
if [the checks](#check-it-worked) show no note reached your AI, check this first.

Codex reads the same hooks as Claude Code, and the check before each message and the pick-up after
compaction call Dazzer through a Claude account's connector, which Codex does not have. So neither is
counted on to arrive in Codex. The fixed `[Dazzer]` line beside them, asking your AI to look in
Dazzer itself, may arrive, but has not been watched there. Dazzer's rules reach it as the plugin's
skills, and the prompt to save still runs.

**Sign in.** Nothing asks on its own. Sign in straight away:

```sh
codex mcp login dazzer
```

**Run log.** The prompt to save writes one line to its run log each time it runs
([what a line holds](#check-it-worked)). Read the last lines in a terminal:

```sh
tail ~/.codex/plugins/data/dazzer-dazzer/capture/receipts.jsonl
```

**Not yet confirmed:** that Codex loads the plugin's other hooks beside the two it cannot reach,
the fixed line among them, an update step, and how to remove the plugins.

## ChatGPT app

This guide has no steps for the ChatGPT app. The steps above are for Codex.

## GitHub Copilot

In a terminal:

```sh
copilot plugin marketplace add dazzer-io/dazzer-plugin
copilot plugin install dazzer@dazzer
mkdir -p ~/.copilot/instructions && cp ~/.copilot/installed-plugins/dazzer/dazzer/instructions/copilot.md ~/.copilot/instructions/dazzer.instructions.md
copilot plugin install dazzer-connect@dazzer
```

The third line is part of the install. Copilot runs a plugin's hooks but does not pass what they
say to the AI. So the check-before-answering note goes in as an instruction file in
`~/.copilot/instructions/`, which Copilot reads at the start of every conversation, and it points
your AI at the plugin's skills, which carry Dazzer's rules. It is a copy, because Copilot ignores a
link, so **run that line again after every update**.

The prompt to save and the note after compaction do not reach the AI in Copilot.

**Sign in.** Nothing asks during the install. The sign-in appears the next time you start Copilot.

**Run log.** The prompt to save still runs in Copilot, though what it says does not reach the AI,
and writes one line to its run log each time ([what a line holds](#check-it-worked)). Read the
last lines in a terminal:

```sh
tail ~/.copilot/plugin-data/dazzer/dazzer/capture/receipts.jsonl
```

**Removal.** The instruction file stays until you delete it; see [Remove](#remove).

**Not yet confirmed:** that Copilot loads the plugin's skills, an update step, and how to remove the
plugins.

## Cursor

In a terminal:

```sh
cursor-agent plugin marketplace add https://github.com/dazzer-io/dazzer-plugin.git
```

Then, in Cursor, type `/add-plugin` and choose **dazzer**. Do it once more and choose
**dazzer-connect**.

- **If some other Dazzer setup is already wired into Cursor, take it out first**, or both run on
  every reply and you see the prompt to save twice.
- Cursor gives a plugin no hidden way to add a note at the end of a reply, so the prompt to save
  appears in your chat as a message, as though you had typed it.
- No note reaches the AI after compaction in Cursor.

**Sign in.** Restart Cursor, sign in if it asks, and [check it worked](#check-it-worked).

**Updates.** Cursor's update command reports success without fetching anything new. Instead,
remove the marketplace and add it again, in a terminal:

```sh
cursor-agent plugin marketplace remove dazzer
cursor-agent plugin marketplace add https://github.com/dazzer-io/dazzer-plugin.git
```

Then type `/add-plugin` in Cursor and choose **dazzer** and **dazzer-connect** again.

**Run log.** The prompt to save writes one line to its run log each time it runs
([what a line holds](#check-it-worked)). Read the last lines in a terminal:

```sh
tail ~/.dazzer/capture/receipts.jsonl
```

**Not yet confirmed:** the sign-in, and how to remove the plugins.

## Antigravity

Antigravity installs from a downloaded copy of this repository. In a terminal:

```sh
git clone https://github.com/dazzer-io/dazzer-plugin.git
agy plugin install ./dazzer-plugin/plugins/dazzer
agy plugin install ./dazzer-plugin/plugins/dazzer-antigravity
agy plugin install ./dazzer-plugin/plugins/dazzer-connect
```

The first line creates a `dazzer-plugin` folder where you run it. Antigravity cannot read the main
reminders file, so `dazzer-antigravity` carries the same notes in Antigravity's format. The
check-before-answering note arrives with every message, and the prompt to save at the end of a
reply. Antigravity has no point after compaction at which a note could be added.

**Sign in.** Restart Antigravity, sign in if it asks, and [check it worked](#check-it-worked).

**Updates.** Refresh the downloaded copy, from the folder you ran the first line in, then run the
three `agy` lines above again:

```sh
git -C dazzer-plugin pull
```

**Run log.** The prompt to save writes one line to its run log each time it runs
([what a line holds](#check-it-worked)). Read the last lines in a terminal:

```sh
tail ~/.dazzer/capture/receipts.jsonl
```

**Not yet confirmed:** the sign-in (in one test it never reached the Brain at all), that the update
step works, and how to remove the plugins.

## Devin

In a terminal:

```sh
devin plugins install dazzer-io/dazzer-plugin#plugins/dazzer
devin plugins install dazzer-io/dazzer-plugin#plugins/dazzer-connect
```

The check-before-answering note arrives with every message, and a note after compaction. That note
carries no label for the chat, so if you have saved progress from several chats, your AI may be
shown a list to choose from. The prompt to save does not work in Devin: Devin tells a plugin nothing
about how long the chat has grown, so the plugin cannot tell when to prompt, and writes no run log.

**Sign in.** In testing, Devin signed in without asking. If yours asks, sign in then.

**Not yet confirmed:** an update step, and how to remove the plugins.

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
   is the fixed line asking it to look in Dazzer, and Dazzer's own answer beside it once the
   connector is ready; ask also what Dazzer told it before your message.
4. **The run log.** The prompt to save writes one line to a run log each time it runs: when, which
   tool, which version, and what it decided and why, never what was said. The check-before-answering
   note writes nothing. Each tool's **Run log** line above reads its own log:
   [Claude Code](#claude-code), [Codex](#codex), [GitHub Copilot](#github-copilot),
   [Cursor](#cursor) and [Antigravity](#antigravity). Lines there mean the prompt to save ran; no
   file means it never has. Devin writes no run log.

## Remove

Added on your Claude account: remove the Dazzer plugin under **Customize > Plugins**, and the
connector under **Customize > Connectors** if you want it gone too.

Installed by the typed lines, in Claude Code, typed into its prompt. Remove the plugin:

```text
/plugin uninstall dazzer@dazzer
```

The connection, if you want it gone too. Keep it if Dazzer is still how you reach your Brain:

```text
/plugin uninstall dazzer-connect@dazzer
```

The plate pane, if you installed it:

```text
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
