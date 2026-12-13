# Filing Dazzer in OpenAI's plugin directory

Written by `node scripts/generate.mjs` from `source/directory.json` (its `openai` section). Change that file, never this one.

File from the Plugins page of OpenAI's dashboard, by https://developers.openai.com/plugins/deploy/submission (read 2026-12-13; https://developers.openai.com/apps-sdk/deploy/submission now leads there). Each answer below is either filled in, with where it came from, or marked **Yours to give** with the question it needs.
Each section below is one step of that page, in its order, with its own words first. The page ends at Submit for review, which is yours to click.

## What you still give (15)

- **Organization and project**: Which OpenAI organization and project will own the plugin, and are you its owner or a member with Apps Management Write?
- **Developer identity**: Is the business verification done in the organization's settings, so the directory shows Dazzer's company name? Choose that verified identity here.
- **Domain verification**: Under MCPs, Connect asks for a challenge token hosted as plain text at /.well-known/openai-apps-challenge on the server's hostname or a parent domain. Who places it for Dazzer's server, and does the tool scan then show no issues?
- **Reviewer credentials**: Is there a dedicated test account with sample data that signs in at once, without MFA approval, email or SMS codes or magic links? Enter its login URL, workspace and sign-in steps yourself in Review details; they are never written in this public repository.
- **Positive test case 1**: Which scenario, user prompt, expected tools and expected result? Run it on the test account first.
- **Positive test case 2**: Which scenario, user prompt, expected tools and expected result? Run it on the test account first.
- **Positive test case 3**: Which scenario, user prompt, expected tools and expected result? Run it on the test account first.
- **Positive test case 4**: Which scenario, user prompt, expected tools and expected result? Run it on the test account first.
- **Positive test case 5**: Which scenario, user prompt, expected tools and expected result? Run it on the test account first.
- **Negative test case 1**: Which prompt should Dazzer not act on, why not, and which refusal, clarification or safe fallback is expected?
- **Negative test case 2**: Which prompt should Dazzer not act on, why not, and which refusal, clarification or safe fallback is expected?
- **Negative test case 3**: Which prompt should Dazzer not act on, why not, and which refusal, clarification or safe fallback is expected?
- **Video walkthrough URL**: Which reviewer-accessible recording shows the test cases and the plugin at work? None exists yet.
- **Release notes**: What does the review team read about the package version this ZIP carries and what changed?
- **Policy attestations and Submit for review**: Do you accept the required policy attestations as the form words them? Ticking them, and the Submit for review click, are yours.

## Before you submit

- The open copy's mcp.json (store/dazzer) gives Dazzer's server two fixed headers, X-Dazzer-Distribution and X-Dazzer-Plugin-Version, the two the Dazzer installer sends. OpenAI's page says a public remote submission does not support nonempty server headers, so settle them before the upload.  
  > Public remote MCP submissions don’t support API keys, fixed bearer tokens, or nonempty server headers.  
  _From: https://developers.openai.com/plugins/deploy/submission_
- The open copy's server entry holds type, url and headers only, the keys Agent Plugins' mcp.schema.json allows on it, so it sets no extensions["com.openai"].auth. OpenAI's page asks a new public submission to set auth.type there, and for OAuth the authorizationUrl, tokenUrl and client.mode; settle it before the upload.  
  > For a new public submission, set extensions["com.openai"].auth.type on the remote server entry in mcp.json (Agent Plugins) or .mcp.json (Codex).  
  _From: https://developers.openai.com/plugins/deploy/submission_

## 1. Upload your plugin ZIP

> Select the organization and project that will own the plugin. Organization owners can submit; other members need Apps Management Write, which an owner can grant through organization roles. Complete individual or business verification in organization settings to publish under your name or a company name. Open Plugins and select Upload new or existing plugin. Choose your verified Developer identity. The directory displays the name associated with this identity. Select Upload plugin and choose your ZIP file.

- **Organization and project**: **Yours to give.** Which OpenAI organization and project will own the plugin, and are you its owner or a member with Apps Management Write?
- **Developer identity**: **Yours to give.** Is the business verification done in the organization's settings, so the directory shows Dazzer's company name? Choose that verified identity here.
- **Plugin ZIP**: dist/dazzer-open-1.3.12.zip  
  _From: made by `node scripts/pack.mjs` from store/dazzer; dist/ is never committed_

## 2. Review checks and resolve issues

> After you upload your ZIP, the plugin detail page shows automated check progress and findings so you can address issues before submitting for review. Metadata & Skills shows the uploaded plugin package version, and MCPs shows the connected server and its scanned tools. Package details are read-only here; edit them in your source package using the package field reference.

- **Display name** (up to 30 characters): Dazzer  
  _From: store/dazzer/plugin.json, written from source/manifest.json_
- **Short description** (up to 30 characters): Memory your AI reads and saves  
  _From: store/dazzer/plugin.json, written from source/manifest.json_
- **Long description** (up to 4,000 characters): Dazzer is a memory you and the AI tools you use can read from and save to, shared with your team in your Dazzer Brain. This plugin connects your AI to Dazzer at https://graph.dazzer.io/mcp, where you sign in with your Dazzer account, and adds Dazzer's rules for using it as skills: how your AI answers from what you have recorded, keeps what was decided or learned, and picks up where it left off. It needs a seat in a Dazzer account; anyone without one asks at https://dazzer.io/request-access. It runs no hooks or scripts on your computer.  
  _From: store/dazzer/plugin.json, written from source/manifest.json_
- **Developer name** (up to 80 characters): Dazzer  
  _From: store/dazzer/plugin.json, written from source/manifest.json_
- **Category**: Productivity  
  _From: store/dazzer/plugin.json, written from source/manifest.json_
- **Capabilities** (up to 20, each up to 120 characters): Answer from what you have recorded; Save what you decide; Track work  
  _From: store/dazzer/plugin.json, written from source/manifest.json_
- **Website URL** (up to 1,024 characters): https://dazzer.io  
  _From: store/dazzer/plugin.json, written from source/manifest.json_
- **Support URL** (up to 1,024 characters): https://dazzer.io/support  
  _From: store/dazzer/plugin.json, written from source/manifest.json_
- **Privacy policy URL** (up to 1,024 characters): https://dazzer.io/privacy  
  _From: store/dazzer/plugin.json, written from source/manifest.json_
- **Terms of service URL** (up to 1,024 characters): https://dazzer.io/customer-terms  
  _From: store/dazzer/plugin.json, written from source/manifest.json_
- **Starter prompts** (up to 3, each up to 128 characters): What have we decided about the launch?; Remember that the review moved to Thursday.; What is still open on my list?  
  _From: store/dazzer/plugin.json, written from source/manifest.json_
- **Domain verification**: **Yours to give.** Under MCPs, Connect asks for a challenge token hosted as plain text at /.well-known/openai-apps-challenge on the server's hostname or a parent domain. Who places it for Dazzer's server, and does the tool scan then show no issues?

## 3. Submit for review: complete review information

> Plugins with MCP connections need review information so the review team can test the integration. You can include positive and negative test cases, the video walkthrough URL, and release notes in plugin.json so they are imported with the ZIP. Reviewer credentials are entered separately in Review details.

- **Reviewer credentials**: **Yours to give.** Is there a dedicated test account with sample data that signs in at once, without MFA approval, email or SMS codes or magic links? Enter its login URL, workspace and sign-in steps yourself in Review details; they are never written in this public repository.
- **Positive test case 1**: **Yours to give.** Which scenario, user prompt, expected tools and expected result? Run it on the test account first.
- **Positive test case 2**: **Yours to give.** Which scenario, user prompt, expected tools and expected result? Run it on the test account first.
- **Positive test case 3**: **Yours to give.** Which scenario, user prompt, expected tools and expected result? Run it on the test account first.
- **Positive test case 4**: **Yours to give.** Which scenario, user prompt, expected tools and expected result? Run it on the test account first.
- **Positive test case 5**: **Yours to give.** Which scenario, user prompt, expected tools and expected result? Run it on the test account first.
- **Negative test case 1**: **Yours to give.** Which prompt should Dazzer not act on, why not, and which refusal, clarification or safe fallback is expected?
- **Negative test case 2**: **Yours to give.** Which prompt should Dazzer not act on, why not, and which refusal, clarification or safe fallback is expected?
- **Negative test case 3**: **Yours to give.** Which prompt should Dazzer not act on, why not, and which refusal, clarification or safe fallback is expected?
- **Video walkthrough URL**: **Yours to give.** Which reviewer-accessible recording shows the test cases and the plugin at work? None exists yet.
- **Release notes**: **Yours to give.** What does the review team read about the package version this ZIP carries and what changed?

## 4. Submit for review: submit the draft

> Select the draft, choose Submit for review, and complete the required policy attestations. After submitting, track progress under Review status on the Plugins page. Feedback from the review team is sent by email.

- **Policy attestations and Submit for review**: **Yours to give.** Do you accept the required policy attestations as the form words them? Ticking them, and the Submit for review click, are yours.

## Pages this was read from

- https://developers.openai.com/plugins/deploy/submission (read 2026-12-13; https://developers.openai.com/apps-sdk/deploy/submission redirects here)
