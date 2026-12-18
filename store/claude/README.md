# Dazzer

Dazzer gives your AI a memory you share with your team. What you decide and learn is kept in your Dazzer Brain, and your AI checks it before it answers, saves to it as you work, and picks up where you left off. This plugin adds Dazzer to your AI app. It runs nothing on your computer: it holds the connection to Dazzer and the guidance your AI follows when it uses Dazzer.

## What you get

- **A connection to Dazzer**, at `https://graph.dazzer.io/mcp/directory`.
- **Guidance for your AI**, as skills:
  - `capturing-what-settles`: when your AI keeps what was decided or learned
  - `checking-before-answering`: how your AI answers from what you have recorded
  - `handing-over-documents`: how a whole document goes into your Dazzer Brain and comes back
  - `keeping-your-place`: how your AI picks up where it left off
  - `saving-and-correcting`: how a record is kept, and changed when it is wrong
  - `talking-with-the-person`: how your AI writes for you
  - `using-dazzer`: where Dazzer starts, and what its tools do

## Connecting

You need a Dazzer account; ask for access at [dazzer.io](https://dazzer.io). The first time your AI uses Dazzer, your app opens Dazzer's sign-in page. Sign in with your Dazzer account, and your AI is connected.

## What Dazzer's tools can change

In Dazzer as Anthropic's directory offers it, each tool below can delete or hide something, change access or settings, or read recorded calls that hold what other people said. Each line gives the title your app shows, the tool's name, and what it can do.

- **Find and read calls**, `calls`: reads recorded calls, which hold what other people said.
- **Install a skill**, `install_skill`: changes who can see or do what, or a setting.
- **Install a skill (old name)**, `take_way`: changes who can see or do what, or a setting.
- **Uninstall a skill**, `uninstall_skill`: deletes or hides.
- **Uninstall a skill (old name)**, `drop_way`: deletes or hides.
- **Stop using a document**, `remove_document`: deletes or hides.
- **Set your parts**, `set_part`: changes who can see or do what, or a setting.
- **Archive a skill**, `archive_skill`: deletes or hides.
- **Archive a skill (old name)**, `retire_way`: deletes or hides.
- **Write a skill for a person**, `write_skill_for`: deletes or hides.
- **Write a skill for a person (old name)**, `write_way_for`: deletes or hides.
- **Choose home brain**, `set_home_brain`: changes who can see or do what, or a setting.
- **Choose default areas**, `set_recall_default`: changes who can see or do what, or a setting.
- **Allow search learning**, `set_learning_consent`: deletes or hides; changes who can see or do what, or a setting.
- **Fix a person or company**, `fix_contact`: deletes or hides.
- **Fix a call**, `fix_call`: deletes or hides; changes who can see or do what, or a setting; reads recorded calls, which hold what other people said.
- **Remember**, `remember`: deletes or hides; changes who can see or do what, or a setting.
- **Hand over a document**, `hand_over`: deletes or hides.
- **Remember many facts**, `remember_many`: deletes or hides.
- **Forget**, `forget`: deletes or hides.
- **Fix record**, `repair`: deletes or hides; changes who can see or do what, or a setting.

### How people on a recorded call are told

`calls` and `fix_call` read calls Dazzer recorded. How the other people on a call are told depends on what recorded it:

- Dazzer's meeting bot joins under a name that says it is recording, and posts a notice in the meeting chat before it starts. Anyone who types stop in that chat removes it and deletes the recording.
- Dazzer's Mac recorder, for Zoom, Microsoft Teams and Google Meet, posts a notice in the meeting chat before it records, and again for people who join later. If it cannot post, it still records, and tells you to tell the others yourself.
- Dazzer's iPhone recorder tells the other people nothing; you start each recording yourself.
- Adding a call from a recording file tells the other people nothing.

Dazzer's WhatsApp tools are not offered in Anthropic's directory version.

## Privacy and support

Your AI app sends Dazzer what it asks Dazzer to find or save, and receives Dazzer's answer. What the app and its model provider do with your conversation is governed by their own terms, not by Dazzer's privacy policy, which says how Dazzer keeps what it receives.

- Privacy policy: https://dazzer.io/privacy
- Support: https://dazzer.io/support
- Terms: https://dazzer.io/customer-terms

## Trademark

The Dazzer name and logo, including the icon this plugin carries, are trademarks of Dazzer Ltd. and are not licensed under MIT. You are welcome to use the name to refer to this plugin, but not in a way that suggests Dazzer endorses you, your product or your service.
