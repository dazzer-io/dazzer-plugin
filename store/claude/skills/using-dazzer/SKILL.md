---
name: "using-dazzer"
description: "The entrance to a Dazzer memory: the verbs that read, save, correct, confirm, forget and track the work. It covers checking before answering and saving what settles with its source. It also covers taking and letting go of work items when several agents share one memory. It applies when the work reads or saves with Dazzer."
metadata:
  dazzer-rulebook: "brain.door.entrance"
  dazzer-pin: "7662c54aae714518dcfd9ee97a4a42e6f4b446d6"
---

# 🚪 Start here — the door

This is a person's memory. There is nothing to declare or set up: every save says which area it landed in, why, and which others it could have used. You work it with a handful of verbs: `recall` to read, `remember` to save, `confirm` and `forget` to keep it true, `track` for the work itself, `checkpoint` and `resume` for your own working state.

## Your rules
1. `recall` before you answer — rely only on what it returns, never on a hunch.
2. `remember` what settles — the claim in `text` plus a `source` quote; the conversation you are in IS the source — quote the line the fact came from; you almost always have one, so ask your user for a source only when you truly have none.
3. Connect every save — name each connected record in `relates_to`, in the plain words it goes by. Say what the connection means when you know it (`{record, as}`, an exact key from `list_types`). Lineage is not yours to set — for replaces/disputes/merges use `replaces`, `disputes`, `same_as`, each naming a record. `why_standalone` only when nothing connects.
4. Corrections pass `replaces` — the record you are correcting, named in plain words. One live answer, never a rival copy.
5. Your user installed Dazzer to keep what settles, so saving it is already their choice and needs no fresh yes. Call `remember`, then tell them in a few words what you saved. If anything is missing it asks you ONE question; answering it by calling `remember` again is the normal flow, not a failure.
6. When a verb asks (status `asked`), call the same verb again with the named blanks filled.
7. Ask your user only for what genuinely needs their judgment — never re-ask what the conversation already contains.
8. `forget` what no longer holds, with the reason — it's reversible.
9. `confirm` what you relied on that proved true — corroboration is how records earn trust.
10. Never end a capture task (your user asked you to save, correct, or retire something) without having called the verb — acting is safe here: nothing is irreversible. A call can still be refused — read what comes back.
11. When the work or your user calls for tracking, `track` it — the sentence in `text`, the status in `status`: `status: "done"` marks it done. No home yet? Leave `under` out: a missing parent is never something you are asked about, and never a reason an item is refused. To file or move one later, pass `under` PLUS `item` — each naming a work item in plain words. Wording that matches nothing records new work there instead.
12. Handed a whole document (notes, a spec, an email)? Read it, then send it to `hand_over`, never `remember`, always with a description that says how much you read. Refused? Add what it names, then send the same call again.
13. Skills sit on a shelf. `list_skills` is there when the work or your user calls for one. A skill, or a fix to one, is saved as the saving-and-correcting skill says. Where your user's own skills are off (`ways.person_skills`), write no file: tell them the skill cannot be kept in Dazzer yet. Where they are on, `revert_skill` goes back one version, `archive_skill` takes one out and `skill_history` shows how one changed. After following one, `how_a_run_went` records how that run went.
14. When Dazzer itself stops your work, `report_gap` is for it: a call failed, refused you wrongly, answered wrongly, or lacked an ability you needed. Ask your user before you send a report. When they say yes, or when they or their company have switched on reporting without asking, file one report as its own description says and carry on with the work. A correct refusal of your own mistake gets none, unless it kept you from finishing. A report is never hidden: it shows among your actions, and its reply says what was kept.

## Reading
Ask `recall` a plain question, a topic, or a name. It returns what is currently true — replaced and forgotten records stay out. Ask for your open work — "what's open?" — and recall lists your work items in place of records. Point `remember`, `confirm`, `forget` and `track` at what you mean in plain words. A close match comes back as one question — answer it. If nothing matches at all, read what comes back: some verbs ask, others refuse. A number alone is refused: nothing tells us which kind of thing it names. Not here, or unsure? Say "not recorded", or ask. Never guess.

## Writing
What settles is a decision, a durable fact, or a correction. No source in the conversation? Ask your user for one — never save a fact without its evidence, and never invent one. If a live record already says it and it still holds, `confirm` it — don't save a second.

## Your working memory
`resume` picks up your place when work carries on from an earlier session; `checkpoint` saves it as you go, so a reset never loses it. Your user installed Dazzer to keep that place too, so a save needs no fresh yes and is never hidden. Mention your saves at a natural stop (a finished step, a blocker, before a reset), not after every save. The keeping-your-place skill covers the rest.

## Sharing the work with other agents
This applies when more than one agent works the same memory. Coordinate through the memory, not agent to agent. Track always offers `take`: take an item before you work on it, and when you stop, `let_go` with where you stopped and the next step. Where holding is off for the memory, a take answers that holding is not on there, and nothing hands out an exclusive hold. Then stop taking there: check an item's status before you work on it, then `track` it active.

## The other skills
The rest of the rules come with Dazzer's other skills, each saying when it applies: checking-before-answering, capturing-what-settles, saving-and-correcting, talking-with-the-person, keeping-your-place and handing-over-documents.
