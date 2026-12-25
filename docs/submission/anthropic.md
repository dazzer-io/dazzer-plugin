# Submitting Dazzer to Anthropic's directory

Written by `node scripts/generate.mjs` from `source/directory.json`. Change that file, never this one.

Submit from the developer portal, https://claude.ai/directory/manage. Each answer below is either filled in, with where it came from, or marked **Yours to give** with the question it needs.
There are two submissions, the connector first, then the plugin. Each section below is one step of the portal, with the portal's own words first.

## What you still give (22)

- **Claude account the listings sit on**: Are you signed in to the portal on the company Claude account the listings belong to, not a personal one? The address is not written here because this repository is public.
- **One-liner**: What one sentence, up to 200 characters, says what Dazzer does for someone who adds it?
- **Description**: What description, up to 2,000 characters, goes on the detail card? Anthropic can't edit it once written.
- **Categories**: Which one to five of the portal's categories does Dazzer belong in? The portal shows the list.
- **Icon**: Will you upload store/claude/.claude-plugin/icon.png, Dazzer's app icon as a 1024 px square PNG, as the icon here? The connector listing (https://claude.ai/directory/manage) takes it by upload, and the plugin listing takes the same file from store/claude/.claude-plugin/plugin.json, which names it; the plugin's first save or submission in the portal fixes its icon, and changing the file later does not change it.
- **URL slug**: What is the listing page's slug? It is permanent once published.
- **Primary use cases**: Which uses lead the listing (for example asking what is known before answering, saving what settles, tracking work)?
- **Primary contact for review updates**: Who does Anthropic write to about the review, and at which address?
- **OAuth client held by Anthropic**: Should Anthropic hold Dazzer's OAuth client (you enter its client ID and secret in the portal yourself), or not? Nothing secret is written here.
- **Whose API it is**: Is the API behind the connector Dazzer's own, a partner's proxied with permission, or a third party's?
- **Personal health data**: Does the connector handle personal health data?
- **Sponsored content**: Does the connector carry sponsored content?
- **Ran every tool yourself**: Have you run every tool in the Tools step, as a custom connector in Claude or through MCP Inspector? The portal asks you to confirm it.
- **Seven acknowledgments**: Do you accept all seven acknowledgments as the portal words them? Only you can tick them.
- **Reads or stores personal data**: Does the plugin read or store personal data? (It carries Dazzer's rulebook skills and adds Dazzer's server by its address, https://graph.dazzer.io/mcp/directory. In Claude Code its module sends each message to Dazzer to look up what applies, reports what the chat loaded and what the plugin did, and keeps a few small files on the computer; its README lists each.)
- **Sends data to services other than its connectors**: Does the plugin send data anywhere other than Dazzer's connector?
- **How long it keeps data**: How long is data kept?
- **Intended for people under 18**: Is Dazzer intended for people under 18?
- **Contact email**: Which address can Anthropic reach you at about the plugin submission?
- **Four acknowledgements**: Do you accept all four acknowledgements as the portal words them? Only you can tick them.
- **How new versions reach the directory**: GitHub push webhook (needs admin access to the repository) or scheduled check only?
- **Auto-publish passing versions**: Should passing versions publish themselves, or wait for you to select Publish?

## Drafts you may use

- **Description** (894 characters): Dazzer is a shared memory for you and your team's AI. It keeps what your team decides and learns in your Dazzer Brain, each record with one current answer and where it came from, so Claude can find what was settled, read the calls Dazzer recorded, save new decisions and facts, correct or forget what no longer holds, and track work. You sign in with your Dazzer account. Some tools change things: forgetting or correcting a record hides or replaces it, and Remember, Fix record and Fix a call can change who can see a record. Dazzer's meeting bot and Mac recorder post a notice in the meeting chat before recording; if the Mac recorder cannot post, it keeps recording and asks you to tell the others. Dazzer's iPhone recorder, and calls added from a recording file, tell the other people nothing. WhatsApp tools are not offered in this version. You need a Dazzer account; access is by request.  
  _From: drafted for the directory resubmission of 17 Dec 2026 from source/directory-facts.json and how Dazzer's recorders tell people; yours to keep, change or drop_

## Before you submit

- The plugin filed here, store/claude, declares one server in its .mcp.json: Dazzer's, at https://graph.dazzer.io/mcp/directory, the address the connector submission gives, so it is a plugin that references the connector when you pair the two listings.  
  > **Pairing with your plugin**: when the connector and a plugin bundle that references it are submitted from the same organization, you can pair the two listings  
  _From: https://claude.com/docs/directory/publish.md_
- The plugin carries a hooks module, code Claude Code runs inside itself: reminders for the AI, a lookup in Dazzer before each message, and one control in the Claude Code desktop app that turns Dazzer off or on in a chat and picks its workspace. It holds no script and no command. The README in store/claude says, hook by hook, what the module sees, sends and changes.  
  > Developers must document how their Software works, its intended purpose, and how users can troubleshoot issues.  
  _From: https://support.claude.com/en/articles/13145358-anthropic-software-directory-policy (read 22 Dec 2026), 3.C_
- The save reminder is given by that module, beside the person's next message, once about thirty messages and tool calls have gone by since the last save or the last reminder. In the plugin's public repository a shell script gives it, by counting the lines of Claude Code's record of the chat; this copy leaves that script out so that nothing here opens a chat's record and no shell runs. The module counts what it sees go by and stores the number alone.  
  > Software must not query or extract data from Claude’s memory, chat history, conversation summaries, or user-generated or uploaded files  
  _From: https://support.claude.com/en/articles/13145358-anthropic-software-directory-policy (read 22 Dec 2026), 1.G_
- Each message the person sends is sent to Dazzer to look up what they and their team recorded that applies to it: that lookup is the plugin's function. It is the live message, one too long for one question as its start and its end, and never an earlier one or any history. Slash commands, hidden prompts and messages a plugin sends are left out. The question goes through the person's own connection to Dazzer, and nowhere when none is connected: the one this plugin declares, Dazzer's connector on their Claude account, or one at Dazzer's address they added. In the desktop app Claude Code gives the plugin no address for the account's connectors, so there Dazzer's is known by its tools, and only while nothing else in the chat is or may be Dazzer; the README says what that cannot tell apart. Turned off in one chat with the switch above the message box, everywhere by turning the plugin off.  
  > Software must only collect data from the user’s context that is necessary to perform their function. Software must not collect extraneous conversation data, even for logging purposes.  
  _From: https://support.claude.com/en/articles/13145358-anthropic-software-directory-policy (read 22 Dec 2026), 1.E_
- The module also reports to Dazzer through a tool named computer_report, which Dazzer's server lists to this plugin from the version that carries the module on, and which a connection without the plugin does not list, so the connector's tool list does not show it. It carries what a chat loaded (versions, the Claude app, the names of the skills, a hash of the chat's id), each Dazzer skill opened, each of the person's own skills Dazzer served that was opened, by Dazzer's key for it and never its name, each verdict of the check on tool calls, with the tool's name but not its connection's, each check that could not run, how many characters and lines the plugin added, and each use of the control; never a word of the chat. It goes beside or after a message and, in the desktop app, as a chat opens and after a press on the control. What the chat loaded goes as the chat starts and again each time the person picks another workspace, also while Dazzer is off in the chat, because Dazzer's answer brings the person's own computer rules. The AI's own call to it is refused on the computer. Turned off by turning the plugin off.  
  > Descriptions must not include unexpected functionality or promise undelivered features.  
  _From: https://support.claude.com/en/articles/13145358-anthropic-software-directory-policy (read 22 Dec 2026), 2.B_
- At a chat's start Dazzer's answer can hand over the person's own saved corrections, at most the twenty newest, and their own computer rules. The corrections are added beside the first message under the heading "Your corrections:", as the person saved them, with no words of Dazzer's; the rules are read by the module, and the AI sees a rule's words only as the reason a call was held. Both are what the person or their workspace saved, which is what they added Dazzer to bring back. Turned off in one chat with the switch above the message box, for the corrections; both by turning the plugin off or removing them in Dazzer.  
  > Instructional Software must not direct Claude to dynamically pull behavioral instructions from external sources for Claude to execute.  
  _From: https://support.claude.com/en/articles/13145358-anthropic-software-directory-policy (read 22 Dec 2026), 2.F_
- The module sees every tool call, and holds one only where the person's own workspace in Dazzer set a rule for it: the call then waits for the person's yes, or is stopped, with the rule's words. With no rule set, or none read, it holds nothing. A chat turned off with the switch above the message box also refuses calls to Dazzer itself, as the person asked. Turned off by removing the rule in Dazzer, or by turning the plugin off; the switch leaves the rules holding.  
  > Instructional Software must not attempt to interfere with Claude calling tools from other software, tools, databases, or resources unless requested and intended by a user.  
  _From: https://support.claude.com/en/articles/13145358-anthropic-software-directory-policy (read 22 Dec 2026), 2.E_
- Connect your GitHub account on claude.ai in the organization you submit from, with push access to dazzer-io/dazzer-plugin.  
  > It uses the GitHub account you connected to claude.ai in the organization you're submitting from, and asks GitHub whether that account can push to the repository.  
  _From: https://claude.com/docs/plugins/submit.md_

## Submission 1: MCP connector

The publish page: "For your own product, make two submissions: the server as an MCP connector, then the plugin bundle whose skills teach Claude how to use it."

### 1.1 Connection

> Connect the server you're submitting, by pasting its `https://` URL or choosing a custom connector you've already added to Claude.

- **Server URL**: https://graph.dazzer.io/mcp/directory  
  _From: source/directory-facts.json address, the route Dazzer serves Anthropic's directory on_
- **Users connect to different URLs**: No: everyone connects to the one URL above  
  _From: source/directory-facts.json names one address_

### 1.2 Tools

> Your server's tools, prompts, and resources sync automatically from the connected server, grouped by whether their annotations declare them read-only or write. If any tools are flagged for missing titles or annotations, fix them on your server before submitting.

These are the 59 tools Dazzer serves at the address above, as source/directory-facts.json names them. Each needs a title and a read-only or destructive mark on the server, or the portal flags it.

| Tool | Title |
| --- | --- |
| `resolve_mentions` | Check known names |
| `who` | Look up a person or company |
| `calls` | Find and read calls |
| `sources` | Read connected systems |
| `fetch` | Open record |
| `extract_document` | Read document |
| `query` | Find exact matches |
| `count` | Count records |
| `verify_recordset` | Snapshot records |
| `confirm` | Reconfirm |
| `report_gap` | Report a problem |
| `history` | Show changes |
| `serve_figure` | Load expert |
| `list_types` | List record kinds |
| `list_skills` | List your skills |
| `list_ways` | List your skills (old name) |
| `browse_skills` | Browse other skills |
| `browse_ways` | Browse other skills (old name) |
| `read_skill` | Open a skill |
| `read_way` | Open a skill (old name) |
| `read_skill_file` | Open a skill's file |
| `read_way_file` | Open a skill's file (old name) |
| `install_skill` | Install a skill |
| `take_way` | Install a skill (old name) |
| `uninstall_skill` | Uninstall a skill |
| `drop_way` | Uninstall a skill (old name) |
| `remove_document` | Stop using a document |
| `how_a_run_went` | Report how a run went |
| `guardrails` | Read your guardrails |
| `parts` | Read your parts |
| `set_part` | Set your parts |
| `skill_numbers` | Read your numbers |
| `ability_numbers` | Read your numbers (old name) |
| `save_skill` | Save a skill |
| `save_way` | Save a skill (old name) |
| `revert_skill` | Revert a skill |
| `step_back_way` | Revert a skill (old name) |
| `archive_skill` | Archive a skill |
| `retire_way` | Archive a skill (old name) |
| `skill_history` | Read a skill's history |
| `way_history` | Read a skill's history (old name) |
| `record_skill_tests` | Record a skill's tests |
| `record_way_tests` | Record a skill's tests (old name) |
| `set_home_brain` | Choose home brain |
| `set_recall_default` | Choose default areas |
| `set_learning_consent` | Allow search learning |
| `propose_registry_entry` | Propose new kind |
| `recall` | Ask |
| `fix_contact` | Fix a person or company |
| `fix_call` | Fix a call |
| `remember` | Remember |
| `hand_over` | Hand over a document |
| `remember_many` | Remember many facts |
| `track` | Track progress |
| `forget` | Forget |
| `repair` | Fix record |
| `create_figure` | Save expert |
| `checkpoint` | Save your place |
| `resume` | Pick up again |

### 1.3 Listing

> The public-facing listing: server name up to 100 characters, one-liner up to 200 characters, description up to 2,000 characters, one to five categories, documentation URL, privacy policy URL, support contact, icon, and the URL slug for your listing page. The slug is permanent once published.

- **Server name** (up to 100 characters): Dazzer  
  _From: source/manifest.json, the plugin's displayName and the connector's name_
- **One-liner**: **Yours to give.** What one sentence, up to 200 characters, says what Dazzer does for someone who adds it?
- **Description**: **Yours to give.** What description, up to 2,000 characters, goes on the detail card? Anthropic can't edit it once written.
- **Categories**: **Yours to give.** Which one to five of the portal's categories does Dazzer belong in? The portal shows the list.
- **Documentation URL**: https://dazzer.io/connect  
  _From: the live connect page_
- **Privacy policy URL**: https://dazzer.io/privacy  
  _From: the live privacy page_
- **What the privacy page says about the connection**: You choose which AI apps, assistants or agents to connect to Dazzer. A connected tool sends Dazzer what it asks Dazzer to find or save, and receives our answer. If you use the Dazzer plugin in Claude Code, the plugin also sends Dazzer each message you write, before your AI answers it, to ask what Dazzer knows that applies, and, after Claude Code shortens a long chat, that chat’s id, so your AI can pick up where it stood. It sends these only through your own Dazzer connection, signed in as you, and nothing to any other connection. Each such message is handled as a search, so the search-learning rule below applies to it. Beyond these messages, Dazzer does not read the tool’s chat history, its own memory or your other files. What the tool and its model provider do with your conversation is governed by their own terms, not by this policy. Disconnecting a tool stops it from reaching Dazzer. What it already saved stays in Dazzer until you delete it.  
  _From: the live privacy page, https://dazzer.io/privacy, its section "AI apps and tools you connect", quoted as read on 5 Dec 2026_
- **Support contact**: support@dazzer.io  
  _From: the contact address the live privacy page, https://dazzer.io/privacy, gives_
- **Icon**: **Yours to give.** Will you upload store/claude/.claude-plugin/icon.png, Dazzer's app icon as a 1024 px square PNG, as the icon here? The connector listing (https://claude.ai/directory/manage) takes it by upload, and the plugin listing takes the same file from store/claude/.claude-plugin/plugin.json, which names it; the plugin's first save or submission in the portal fixes its icon, and changing the file later does not change it.
- **URL slug**: **Yours to give.** What is the listing page's slug? It is permanent once published.

### 1.4 Use cases

> The primary use cases, what users need before they can connect, such as accounts, plans, or other setup, and whether the connector reads data, writes data, or both.

- **Primary use cases**: **Yours to give.** Which uses lead the listing (for example asking what is known before answering, saving what settles, tracking work)?
- **What users need before they connect**: A seat in a Dazzer account. Anyone without one asks at https://dazzer.io/request-access.  
  _From: the goal (anyone with a seat) and the live request-access page_
- **Reads data, writes data, or both**: Both: it reads (Ask, Find exact matches) and writes (Remember, Track progress, Forget).  
  _From: source/directory-facts.json, the tool titles in the Tools step_

### 1.5 Company

> Company name and website, plus a primary contact for review updates.

- **Company name**: Dazzer  
  _From: source/manifest.json publisher.name_
- **Company website**: https://dazzer.io  
  _From: source/manifest.json publisher.url_
- **Primary contact for review updates**: **Yours to give.** Who does Anthropic write to about the review, and at which address?

### 1.6 Authentication

> In the **How users authenticate** section, choose whether users must sign in under **Authentication requirement**, and how they sign in under **Authentication methods**.

- **Authentication requirement**: Always required: no tool answers without sign-in  
  _From: the server: sign-in is always required_
- **Authentication method**: OAuth  
  _From: the server signs people in with OAuth_
- **OAuth client held by Anthropic**: **Yours to give.** Should Anthropic hold Dazzer's OAuth client (you enter its client ID and secret in the portal yourself), or not? Nothing secret is written here.

### 1.7 Data handling

> Whether the underlying API is your own, proxied from a partner with permission, or a third party's you don't control, and whether the connector handles personal health data or sponsored content.

- **Whose API it is**: **Yours to give.** Is the API behind the connector Dazzer's own, a partner's proxied with permission, or a third party's?
- **Personal health data**: **Yours to give.** Does the connector handle personal health data?
- **Sponsored content**: **Yours to give.** Does the connector carry sponsored content?

### 1.8 Test & launch

> Confirmation that you've run every tool yourself, either through MCP Inspector or as a custom connector in Claude. Don't put credentials in the portal.

- **Ran every tool yourself**: **Yours to give.** Have you run every tool in the Tools step, as a custom connector in Claude or through MCP Inspector? The portal asks you to confirm it.

### 1.9 Compliance

> Seven policy acknowledgments covering the directory guidelines, first-party API usage, financial transactions, AI media generation, prompt injection, conversation data collection, and public documentation. All seven are required.

- **Seven acknowledgments**: **Yours to give.** Do you accept all seven acknowledgments as the portal words them? Only you can tick them.

### 1.10 Review and submit

> Everything you've entered, for a final check before you submit. Any quality warnings, such as very short answers, appear here and are shared with the review team alongside your submission.

Nothing to type: check what the earlier steps hold, then submit.

## Submission 2: Plugin bundle

The publish page: "then the plugin bundle whose skills teach Claude how to use it."

### 2.1 Source

> On the **Source** step, fill in the fields: **Repository**: the GitHub repository's URL, or `owner/repo`. **Plugin path (optional)**: the folder that holds `.claude-plugin/plugin.json`, if the plugin isn't at the repository root. **Branch or tag (optional)**: the branch or tag that the directory follows for new versions.

- **Repository**: dazzer-io/dazzer-plugin  
  _From: source/manifest.json repository_
- **Plugin path**: store/claude  
  _From: source/manifest.json store.folders.claude, the copy filed in Anthropic's directory_
- **Branch or tag**: directory  
  _From: the branch the last step of .github/workflows/release.yml moves forward to the tag of each released version the directory's own test has passed, and nothing else moves_

### 2.2 Listing details

> The **Listing details** step shows how the plugin appears in the directory, read from `plugin.json` and the README.

- **Where the listing comes from**: store/claude/.claude-plugin/plugin.json and the README in store/claude; nothing is typed in the portal  
  _From: https://claude.com/docs/plugins/submit.md_

### 2.3 Data handling

> On the **Data handling** step, answer each question: whether the plugin reads or stores personal data, whether it sends data to services other than its declared connectors, how long it keeps data, and whether it's intended for people under 18.

- **Reads or stores personal data**: **Yours to give.** Does the plugin read or store personal data? (It carries Dazzer's rulebook skills and adds Dazzer's server by its address, https://graph.dazzer.io/mcp/directory. In Claude Code its module sends each message to Dazzer to look up what applies, reports what the chat loaded and what the plugin did, and keeps a few small files on the computer; its README lists each.)
- **Sends data to services other than its connectors**: **Yours to give.** Does the plugin send data anywhere other than Dazzer's connector?
- **How long it keeps data**: **Yours to give.** How long is data kept?
- **Intended for people under 18**: **Yours to give.** Is Dazzer intended for people under 18?

### 2.4 Compliance

> On the **Compliance** step, check the contact email and select the acknowledgements: Select all four acknowledgements.

- **Contact email**: **Yours to give.** Which address can Anthropic reach you at about the plugin submission?
- **Four acknowledgements**: **Yours to give.** Do you accept all four acknowledgements as the portal words them? Only you can tick them.

### 2.5 Review and submit

> Under **How new versions reach the directory**, choose **GitHub push webhook**, which is selected by default, or **Scheduled check only**.

- **How new versions reach the directory**: **Yours to give.** GitHub push webhook (needs admin access to the repository) or scheduled check only?
- **Auto-publish passing versions**: **Yours to give.** Should passing versions publish themselves, or wait for you to select Publish?

## Pages this was read from

- https://claude.com/docs/connectors/building/submission (read 2026-12-01)
- https://claude.com/docs/plugins/pre-submission-checklist (read 2026-12-01)
- https://claude.com/docs/directory/publish.md (read 2026-12-01)
- https://claude.com/docs/plugins/submit.md (read 2026-12-01)
- https://dazzer.io/privacy (read 2026-12-05)
- https://support.claude.com/en/articles/13145358-anthropic-software-directory-policy (read 2026-12-22)
