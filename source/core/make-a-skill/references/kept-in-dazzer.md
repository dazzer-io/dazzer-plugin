<!-- @purpose Read this before making or changing a skill: which skill is whose, a new skill saved into their Dazzer with save_way and the plugin's manifest program, undo, taking one out, its history, and what to do when a tool refuses. -->
# A skill kept in their Dazzer

A skill of theirs lives in their Dazzer, never as files on one computer: it reaches every computer of theirs from there, and each change is kept as a version with a note and one step back, so a change to it asks no yes.

## 1. Which skill is whose

Whenever they name a skill to make, change, undo, take out or ask about, look up three things first, whatever words they used: whether `way_history`, called with no key, lists an entry whose `name` is that name; whether `parts` lists it among the core's skills (`core.skills`), Dazzer's own core skills the plugin carries for everyone; and whether this chat's list of skills shows it as one of Dazzer's own rules (`dazzer:<name>`). A name said with `Dazzer:` in front is looked up without it. Then exactly one of these holds:
- `way_history` lists it: it is a skill of theirs. The entry's `ability_key` is the key every tool below takes. When the core lists the same name, their own version stands in for Dazzer's: it is theirs to change.
- Only the core lists it: it is one of Dazzer's core skills. Making their own version of it is part 2 of `references/correcting-in-dazzer.md`; undoing or taking it out is not theirs to do: tell them so in one plain line.
- Only the chat's list shows it as one of Dazzer's own rules: it cannot be changed, undone or taken out here. Tell them so in one plain line, keep a correction they made as a correction in their Dazzer, and stop.
- None: for a new skill, go on; otherwise tell them in one line that they have no skill of that name.

**Check:** `way_history` is not among your tools or answers `{ refused, said }`: tell them in one plain line that their skills kept in their Dazzer cannot be reached now, and stop.

## 2. A new skill, saved

Step 9 of "A new skill" in `SKILL.md`, all in one turn:
1. Run the plugin's manifest program on the skill's folder: `sh <plugin root>/scripts/way-files.sh <folder>`, the folder the work folder's `skill/`. It prints one line per file, each with its `path`, its `sha256` and its `bytes`.
2. Call `save_way` with no key, `cause` `"request"`, a `note` of one line saying what work the skill is for, and `files` holding every file the program printed: its `path`, its text as `body`, and the `sha256` printed for it.
3. Tell them the answer's `say` line, in their language, and nothing more about how to go back: the line says it.

A program the skill needs is written in `skill/scripts/` with its test beside it, with no proposal and no yes: their Claude asks them when it first runs, through Dazzer's launcher.

## 3. Undo, taking a skill out, and its history

Find the skill as part 1 says; what follows is for a skill of theirs.
- "Undo" is `step_back_way` with its key, and "retire" or "remove" is `retire_way` with its key: tell them the answer's `say` line.
- "What happened to my skill" is `way_history` with its key: tell them, in plain words in their language, its versions, each with its day and whether it was saved as a correction or on a request, and which one is in use.

No yes is asked and no copy is made.

## 4. When a tool refuses or is not there

- `save_way` answers `{ refused, said }`: do what the `said` sentence names, once, in the files of `skill/`; run the manifest program on `skill/` again; and call `save_way` again with what it prints now. When it refuses a second time, tell them in one plain line that the skill could not be kept, naming no file and no tool; the draft stays in the work folder.
- `step_back_way`, `retire_way` or `way_history` answers `{ refused, said }`: tell them what the sentence says, in their language. Nothing is tried again.
- A tool named here is not among your tools: their Dazzer is not keeping skills now. For a save, tell them in one plain line that it could not be saved now; the draft stays in the work folder. For an undo, a removal or a history, tell them in one plain line that it could not be done now.
- The manifest program prints nothing and names a file it refuses (one that is not plain text): when the method does not need that file, take it out of `skill/` and run the program again; when it does, save no skill, and tell them in one plain line that this work needs a file a skill cannot hold yet. When it prints nothing and names no file, the folder it was given is missing or empty: write the skill's files into `skill/` as `SKILL.md` says, and run it again, once. When it prints nothing again, tell them in one plain line that the skill could not be saved now, and stop.
