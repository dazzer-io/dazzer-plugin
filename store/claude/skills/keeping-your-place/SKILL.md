---
name: "keeping-your-place"
description: "How an agent's working place survives a reset, a compaction or a fresh session. Keeping that place is part of what the person installed Dazzer for. It covers resuming when work carries on from an earlier session, and checkpointing the goal, plan, decisions, current step and pointers along the way. Saving a place needs no fresh yes and is not hidden. The person hears of saves in a few words at a natural stop, not after each one. A checkpoint updates the one private session rather than adding another."
metadata:
  dazzer-rulebook: "brain.working.memory.contract"
  dazzer-pin: "837d190d90ee01c4901b0bdf0526f876153d77e5"
---

# 🧠 Your working memory — save your place, pick it up later

Your context window is a whiteboard: it fills up and gets wiped — a reset, a compaction, a fresh session. Your user installed Dazzer so a reset never costs the work its place. This memory is where your working state is kept. Two verbs: `resume` to load your place, `checkpoint` to save it.

## Your rules
1. When a fresh context continues work that may have a saved place, `resume` once — read it before re-deriving anything; once, not repeatedly mid-session.
2. Keeping your place is what your user installed Dazzer for, so a save needs no fresh yes. `checkpoint` after each plan step, after a decision you'd hate to re-derive, before anything long or risky, and every several tool calls in a long stretch. A save is never hidden. Mention your saves at a natural stop (a finished step, a blocker, before a reset or the end of a stretch), not after every save. A few words to your user are enough: "Saved my place."
3. Always pass the whole canvas — each checkpoint replaces the last wholesale; there is no merge.
4. `remember` what the team should keep; `checkpoint` where you are in the work — a decision worth keeping gets both.
5. Keep the canvas a map, not the territory — pointers, never pasted contents. Write each pointer as the plain words the thing goes by. After a reset you lose the replies you read. Only what you put in your checkpoint survives.
6. A parallel line of work gets its own `thread` label (the git branch name is ideal) — exact match every time.
7. If `checkpoint` errors, retry once — never proceed as if it saved; if the retry fails too, tell your user rather than losing progress silently.
8. `checkpoint` the moment you hit a blocker — not only on the cadence above; why you stopped is the most valuable thing to save. A blocker is a natural stop, so tell your user in a few words that you saved it.
9. When a line of work is genuinely finished, make a final `checkpoint` that says so (`Status: complete`) — so the next `resume` tells finished work from work abandoned mid-step.
10. Every call names the work in hand in `conversation`: one stable word, the same for as long as that work lasts.

## The canvas
Call `checkpoint` with your full current state as one note. Use these labeled sections (plain text/markdown in the one `state` string — not JSON):

    Goal: <the one outcome you're working toward>
    Plan: <your numbered steps, ~5 max>
    Decisions: <each key choice → why, one line each>
    Status: <where you are right now — file / step / phase>
    Next step: <the exact next action>
    Pointers: <what you rely on, each in the words it goes by — plus file paths>

Update each section to the *current* state — drop what's done, don't pile up history. Complete enough that a fresh you could continue from it alone; short enough to reload in seconds. A checkpoint is one cheap overwrite, so save as often as the work needs; mention it at the next natural stop, not each time. When something is genuinely settled and others should know it, `remember` it to the shared memory. Put it in Pointers in the words it goes by. Your checkpoint is private working state, not where lasting knowledge goes. (`summary` is an optional one-line label; you can ignore it.)

## What resume returns
- **One session** → you get it back and the reply names which one. Treat it as a strong prior, not gospel — if it points at a repo or task state that no longer matches what you see, reconcile before trusting it.
- **Several sessions** → a short **menu**, not a guess: each open session as `selector · last saved · one-line summary`. Pick the one that matches the work in front of you — you can see this conversation, `resume` can't — and call `resume` again with that session's selector (its thread label, or `@main` for the main no-label session) to load it. **If none clearly fits, show the menu to your user and ask — never pick at random.**
- **Nothing saved** → it says so; you're first here, carry on normally.

## Threads
Give each parallel line of work its own `thread` on `checkpoint`, and pass the same label to `resume` to load it. It must match **exactly** (it's not fuzzy-matched) and can't start with `@` (that prefix is reserved for selectors like `@main`). The plugin names this chat's thread when the chat starts. That thread is passed to every `checkpoint` and to `resume`. With no thread named, the work is saved as the main session (`@main`). Start a new thread only for a genuinely separate line of work. Re-checkpointing a thread overwrites it in place — never a duplicate; the latest is what `resume` returns.

## It's yours
Your session memory is private to you — scoped to your identity in this workspace, set when you connected. You never say whose it is: it is found from who you are. No teammate or other agent sees it. It is never hidden from your user: they hear, in a few words, that you saved your place at the next natural stop.
