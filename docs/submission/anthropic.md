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
- **Reads or stores personal data**: Does the plugin read or store personal data? (It carries Dazzer's rulebook skills and adds Dazzer's server by its address, https://graph.dazzer.io/mcp; it runs nothing before each message.)
- **Sends data to services other than its connectors**: Does the plugin send data anywhere other than Dazzer's connector?
- **How long it keeps data**: How long is data kept?
- **Intended for people under 18**: Is Dazzer intended for people under 18?
- **Contact email**: Which address can Anthropic reach you at about the plugin submission?
- **Four acknowledgements**: Do you accept all four acknowledgements as the portal words them? Only you can tick them.
- **How new versions reach the directory**: GitHub push webhook (needs admin access to the repository) or scheduled check only?
- **Auto-publish passing versions**: Should passing versions publish themselves, or wait for you to select Publish?

## Before you submit

- The plugin filed here, store/claude, declares one server in its .mcp.json: Dazzer's, at https://graph.dazzer.io/mcp, the address the connector submission gives, so it is a plugin that references the connector when you pair the two listings.  
  > **Pairing with your plugin**: when the connector and a plugin bundle that references it are submitted from the same organization, you can pair the two listings  
  _From: https://claude.com/docs/directory/publish.md_
- Connect your GitHub account on claude.ai in the organization you submit from, with push access to dazzer-io/dazzer-plugin.  
  > It uses the GitHub account you connected to claude.ai in the organization you're submitting from, and asks GitHub whether that account can push to the repository.  
  _From: https://claude.com/docs/plugins/submit.md_

## Submission 1: MCP connector

The publish page: "For your own product, make two submissions: the server as an MCP connector, then the plugin bundle whose skills teach Claude how to use it."

### 1.1 Connection

> Connect the server you're submitting, by pasting its `https://` URL or choosing a custom connector you've already added to Claude.

- **Server URL**: https://graph.dazzer.io/mcp  
  _From: source/manifest.json connection.url_
- **Users connect to different URLs**: No: everyone connects to the one URL above  
  _From: source/manifest.json names one connection URL_

### 1.2 Tools

> Your server's tools, prompts, and resources sync automatically from the connected server, grouped by whether their annotations declare them read-only or write. If any tools are flagged for missing titles or annotations, fix them on your server before submitting.

These are the 41 tools a customer's AI sees, read from the server's own wording file. Each needs a title and a read-only or destructive mark on the server, or the portal flags it.

| Tool | Title |
| --- | --- |
| `recall` | Ask |
| `remember` | Remember |
| `track` | Track progress |
| `forget` | Forget |
| `confirm` | Reconfirm |
| `repair` | Fix record |
| `report_gap` | Report bad answer |
| `resolve_mentions` | Check known names |
| `who` | Look up a person or company |
| `fix_contact` | Fix a person or company |
| `fix_call` | Fix a call |
| `calls` | Find and read calls |
| `conversations` | Read your conversations |
| `sources` | Read connected systems |
| `connect` | Connect a system |
| `query` | Find exact matches |
| `fetch` | Open record |
| `count` | Count records |
| `history` | Show changes |
| `list_types` | List record kinds |
| `extract_document` | Read document |
| `verify_recordset` | Snapshot records |
| `checkpoint` | Save your place |
| `resume` | Pick up again |
| `set_home_brain` | Choose home brain |
| `set_recall_default` | Choose default areas |
| `set_learning_consent` | Allow search learning |
| `create_figure` | Save expert |
| `serve_figure` | Load expert |
| `list_ways` | List your ways |
| `browse_ways` | Browse other ways |
| `read_way` | Open a way |
| `read_way_file` | Open a way's file |
| `how_a_run_went` | Report how a run went |
| `computer_report` | Report what the computer saw |
| `ability_numbers` | Read your numbers |
| `take_way` | Take a way |
| `drop_way` | Drop a way |
| `remove_document` | Stop using a document |
| `hand_over` | Hand over a document |
| `remember_many` | Remember many facts |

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
  _From: the server's tool wording file, the tool titles in the Tools step_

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
  _From: the branch the last step of .github/workflows/release.yml moves forward to each released version's tag, and nothing else moves_

### 2.2 Listing details

> The **Listing details** step shows how the plugin appears in the directory, read from `plugin.json` and the README.

- **Where the listing comes from**: store/claude/.claude-plugin/plugin.json and the README in store/claude; nothing is typed in the portal  
  _From: https://claude.com/docs/plugins/submit.md_

### 2.3 Data handling

> On the **Data handling** step, answer each question: whether the plugin reads or stores personal data, whether it sends data to services other than its declared connectors, how long it keeps data, and whether it's intended for people under 18.

- **Reads or stores personal data**: **Yours to give.** Does the plugin read or store personal data? (It carries Dazzer's rulebook skills and adds Dazzer's server by its address, https://graph.dazzer.io/mcp; it runs nothing before each message.)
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
