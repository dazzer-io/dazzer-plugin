<!-- @purpose Read this to change a skill: a skill of theirs saved as its next version once its own tests and one new test hold, and a change to one of Dazzer's core skills kept as their own version with its origin and their reason. -->
# Changing a skill kept in their Dazzer

A correction they make during their work becomes the skill's next version, with a note and one step back. It is saved only once the skill's own tests and one new test show it holds.

## 1. A skill of theirs

1. **Find the skill,** as part 1 of `references/kept-in-dazzer.md` says. What follows is for a skill of theirs.
2. **Copy first.** The work folder is `work/<YYYY-MM-DD>-make-a-skill-<name>/`, the name without `Dazzer:`. Read the skill's method with `read_way` and each other file it lists with `read_way_file`, and write each into the work folder under `before/`, at its own path, the method as `SKILL.md`.
3. **Tests.** The saved tests are the cases of `evals/evals.json` in `before/`, which every kept skill has (when it has none, write three as step 3 of "A new skill" in `SKILL.md` says), plus one new test for the miss that caused this correction: their request as they made it, names invented, and the statement the result failed. **The baseline is the version in use,** not no skill: one side runs the skill as it is in `before/`, the other the changed text, as "How a trial runs" in `SKILL.md` says, the "with" brief carrying the line "Use this in place of the skill of that name".
4. **Save.** The change is saved only when the new test holds every one of its statements with the changed text, and no saved test holds fewer of its statements than it did with the text in `before/`. Then:
   - write into the work folder's `skill/` only the files that changed and any new file, each at its own path, always with `evals/evals.json` among them, the new test added to its `evals` list;
   - run the plugin's manifest program on `skill/`: `sh <plugin root>/scripts/way-files.sh <folder>`;
   - call `save_way` with the skill's key, `cause` `"correction"`, a `note` of one line saying what was corrected, `files` holding each file the program printed (its `path`, its text as `body`, its `sha256`), and `remove` naming each file the correction takes out;
   - tell them the answer's `say` line, in their language.
   **Check:** the rule of this step is not met: go to step 5.
5. **Try again, twice at most.** Change the text and run step 4's trial again, twice at most; then tell them where it stands, with the statement that failed, and save nothing.

No proposal is shown and no yes is asked: the tool keeps the version before, and its line tells them how to go back. A tool refusing, or not being there, is handled as part 4 of `references/kept-in-dazzer.md` says.

## 2. Their own version of a core skill

One of Dazzer's core skills is carried by the plugin for everyone and never changed for one person. A change they want to one is kept as their own skill that stands in for it, with where it came from and why.

1. **Its origin.** The core skill's key is its name; its version is the one `parts` lists for it under the core's skills. **Check:** `parts` lists no version for it: tell them in one plain line that their own version cannot be kept now, and stop.
2. **Their reason,** in one line of their own words: what Dazzer's version does that does not fit their work. Ask for it once when they gave none; with no reason, nothing is saved, since their Dazzer keeps a copy of its own skill only with one.
3. **Copy, test and change** as steps 2 to 5 of part 1 say, with the core skill's own files (this chat's copy of it, which the plugin carries) under `before/` and its own tests as the saved tests.
4. **Save** the whole changed folder as a new skill of theirs, `skill/` holding every file of it: run the plugin's manifest program on `skill/` as above, then call `save_way` with no key, `cause` `"correction"`, a `note` of one line saying what was changed, `files` as the program printed them, `derived_from` naming the core skill and its version (`{ "way": "<its name>", "version": <its version> }`), and `reason` their reason. **Check:** `save_way` answers `{ refused, said }` saying the skill repeats Dazzer's own: their reason was missing or the origin wrong; mend that, once, and save again, never the skill's words to get past it.
5. **Tell them** the answer's `say` line, then one line in their language: from their next chat their own version stands in for Dazzer's, and an update Dazzer makes to the core skill waits, offered to them against their version once that can be done, never laid over it.

The finish is the one `SKILL.md` gives.
