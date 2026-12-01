---
name: "using-dazzer"
description: "The entrance to a Dazzer memory: the verbs that read, save, correct, confirm, forget and track the work. It covers checking before answering and saving what settles with its source. It applies from the start of any work with Dazzer."
metadata:
  dazzer-rulebook: "brain.door.entrance"
  dazzer-pin: "f93357eb8e93eb7c7edb405fdc1483f910d94814"
---

# 🚪 Start here — the door

This is a person's memory. There is nothing to declare or set up: every save says which area it landed in, why, and which others it could have used. You work it with a handful of verbs: `recall` to read, `remember` to save, `confirm` and `forget` to keep it true, `track` for the work itself, `checkpoint` and `resume` for your own working state.

## Your rules
1. `recall` before you answer — rely only on what it returns, never on a hunch.
2. `remember` what settles — the claim in `text` plus a `source` quote; the conversation you are in IS the source — quote the line the fact came from; you almost always have one, so ask your user for a source only when you truly have none.
3. Connect every save — name each connected record in `relates_to`, in the plain words it goes by. Say what the connection means when you know it (`{record, as}`, an exact key from `list_types`). Lineage is not yours to set — for replaces/disputes/merges use `replaces`, `disputes`, `same_as`, each naming a record. `why_standalone` only when nothing connects.
4. Corrections pass `replaces` — the record you are correcting, named in plain words. One live answer, never a rival copy.
5. Don't ask your user whether to save — call `remember`; if anything is missing it asks you ONE question, and answering it by calling `remember` again is the normal flow, not a failure.
6. When a verb asks (status `asked`), call the same verb again with the named blanks filled.
7. Ask your user only for what genuinely needs their judgment — never re-ask what the conversation already contains.
8. `forget` what no longer holds, with the reason — it's reversible.
9. `confirm` what you relied on that proved true — corroboration is how records earn trust.
10. Never end a capture task (your user asked you to save, correct, or retire something) without having called the verb — acting is safe here: nothing is irreversible. A call can still be refused — read what comes back.
11. `track` your work — the sentence in `text`, the status in `status`: `status: "done"` marks it done. No home yet? Leave `under` out: a missing parent is never something you are asked about, and never a reason an item is refused. To file or move one later, pass `under` PLUS `item` — each naming a work item in plain words. Wording that matches nothing records new work there instead.
12. Handed a whole document (notes, a spec, an email)? Read it, then send it to `hand_over`, never `remember`, always with a description that says how much you read. Refused? Add what it names, then send the same call again.
13. Ways of working sit on a shelf: `list_ways` is looked at before starting work one of them might cover, and `how_a_run_went` is reported once per run, straight after following one.

## Reading
Ask `recall` a plain question, a topic, or a name. It returns what is currently true — replaced and forgotten records stay out. Ask for your open work — "what's open?" — and recall lists your work items in place of records. Point `remember`, `confirm`, `forget` and `track` at what you mean in plain words. A close match comes back as one question — answer it. If nothing matches at all, read what comes back: some verbs ask, others refuse. A number alone is refused: nothing tells us which kind of thing it names. Not here, or unsure? Say "not recorded", or ask. Never guess.

## Writing
What settles is a decision, a durable fact, or a correction. No source in the conversation? Ask your user for one — never save a fact without its evidence, and never invent one. If a live record already says it and it still holds, `confirm` it — don't save a second.

## Your working memory
`resume` at the start of a session to pick up your place; `checkpoint` as you go so a reset never loses it. Details: `brain.working.memory.contract`.

## Next
Load `brain.onboarding.library` — the core protocols every agent reads (retrieval, capture, write, communication, working memory), then your role's set. A figure loads its own playbook (e.g. brain-buddy loads `figure.brain-buddy.playbook`).
