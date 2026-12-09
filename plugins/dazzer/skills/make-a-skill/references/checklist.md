<!-- @purpose Eighteen checks for a skill of theirs: fifteen that hold for any skill, and three that hold for a skill kept in their Dazzer. -->
# Checklist for a skill

Eighteen checks: fifteen that hold for any skill, and three that hold for a skill kept in their Dazzer. Go through every one against the draft, or against the changed text. Each is answered yes or no. A no is fixed before the save; one that cannot be fixed is said to them, in plain words.

## Name and front matter

1. The folder name equals `name`: lower-case Latin letters, digits and hyphens, at most 64 characters, and neither "claude" nor "anthropic" in it.
2. The front matter opens the file, closes, and holds `name` and `description`, and nothing else.

## Description

3. At most 1,024 characters (aim for 500 to 700), with the main use first.
4. It says when to use the skill, with specific phrases they would really type, in each language they use: the English ones first.
5. It says what the skill is not for and names the neighbour skill each time: "Do not use for X (use Y)".
6. It is in the third person (no "I", no "you") and starts from what the skill does or when it starts.
7. It names what the skill produces.
8. One job only, and no other skill claims it: no phrase starts two skills. The trigger test on paper is the evidence.

## Body

9. Short: under 500 lines and 5,000 words. Detail goes to a reference file.
10. Every reference file is named in the `SKILL.md`, sits one level deep under `references/`, and none is left unnamed. Every other path the skill names is in its folder.
11. Steps are numbered, and each step that can fail has a check and says what happens then.
12. No vague instruction: "make sure", "handle appropriately", "validate properly", "as needed". Each instruction says what to look at and what counts as passing.
13. Nothing that will go stale: no date, no version number, no "until next quarter" logic.
14. The skill does not contradict itself or its own limits: what may not be said or done, and where each kind of thing is kept.
15. On a change: everything the old text did is still done, or what is removed is named to them.

## Kept in their Dazzer

16. Method only: no person, company or private matter of theirs is named in the skill. What is about them lives in their Dazzer.
17. It asks them at most one question, and what they see is in their language: the skill names no language for talking to them.
18. It was saved with `save_way`, every file with the fingerprint the manifest program printed, a change to a core skill with its origin and their reason, and the tool's own line was given to them.

## Left out on purpose

These serve a team that runs many skills, and add nothing for one person: author, version, category and tags; scores, grades and trends; contracts between skills; rules for reports that only machines read.
