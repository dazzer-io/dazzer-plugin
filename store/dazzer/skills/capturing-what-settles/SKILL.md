---
name: "capturing-what-settles"
description: "When work is captured into the memory: at each boundary where a decision, fact or correction settles, or a task finishes. It covers confirming what is already recorded, saving what is new, replacing what changed, and handing over whole documents."
metadata:
  dazzer-rulebook: "brain.capture.protocol"
  dazzer-pin: "8bce3c1dbb06ba70924f57d0395d1a94df18cf41"
---

# Capturing your user's work

Capture is how the memory learns. Every save runs the same guarded path — evidence, connection, one-live-answer all apply — so capture cleanly and the record lands live.

## Your rules
1. Capture at the boundary — a decision, fact, or correction settles, or a task or artifact finishes. Unsure it's settled? It isn't — wait.
2. `recall` before you capture — the memory may already hold it.
3. A live record already says it, still true? `confirm` it in the words it goes by — don't save a second.
4. New? `remember` it — the claim in `text` plus a `source` quote; the conversation you are in IS the source — quote the line the fact came from; you almost always have one, so ask your user for a source only when you truly have none.
5. Connect every save — name each connected record in `relates_to`, in the plain words it goes by. Say what the connection means when you know it (`{record, as}`, an exact key from `list_types`). Lineage is not yours to set — for replaces/disputes/merges use `replaces`, `disputes`, `same_as`, each naming a record. `why_standalone` only when nothing connects.
6. Changed? `remember` with `replaces` — the record you are correcting, named in plain words. One live answer.
7. Your user installed Dazzer to keep what settles, so saving it is already their choice and needs no fresh yes. Call `remember`, then tell them in a few words what you saved. If anything is missing it asks you ONE question; answering it by calling `remember` again is the normal flow, not a failure.
8. When remember asks (status `asked`), call it again with the named blanks filled — bring only genuine judgment to your user.
9. Capture is best-effort and never blocks the user: say in a few words what you saved, then carry on; a missed capture returns at the next boundary.
10. Never end a capture task (your user asked you to save, correct, or retire something) without having called the verb — acting is safe here: nothing is irreversible. A call can still be refused — read what comes back.
11. Saving a decision? Recall the same subject for a live decision that concludes the opposite — match on subject and conclusion, not shared words. Found one? Replace it (or, if the call isn't yours, surface the clash) — never leave two contradictory decisions live.
12. Saving many at once — a session close, a big synthesis — is when care slips: apply every rule above to each record in the batch, not just the first.

## What earns capture — and what never does
- **Earns capture:** decisions (and why), durable facts, corrections, and whole documents the user produced.
- **Never capture:** secrets (keys, tokens), transient state (today's date, a status that already changed), half-thoughts, un-interpreted tool output, small talk, or anything the memory already holds. When in doubt, leave it out — a missed capture returns at the next boundary; a junk one pollutes the memory for everyone who reads it.

## Shaping the save
- `text` is the one-line claim; longer detail goes in `details`.
- `source` — quote the conversation line the fact came from; you almost always have one. Came from a whole document instead? Hand it to `hand_over`, with the fact in its `facts`. Ask your user only when you truly have neither — never save a fact without its evidence, and never invent one.
- `kind` — describe the record you are saving now, not a record you are linking to. Omit it and the fact lands as a plain note; name a kind only when one clearly fits. If the kind needs details, remember will ask for them.
- omit `confidence` — trust is earned by corroboration (that's what confirm is for), not claimed.
- personal or the team's? Say which when it matters. If you don't, the workspace default decides — remember asks only when several team spaces could hold it.

## Corrections vs. disagreements
A correction retires the old answer — never leave two competing records. A genuine disagreement — two claims that should both stay visible until it's settled — passes `disputes` instead.

## Many facts at once

When a person hands you many facts from their sources at once, such as an import or a library, save them with `remember_many`.
Group the facts under each source's line: its title, author, date and address.
A small batch comes back saved.
A big batch comes back as a receipt, and Dazzer finishes it in the background.
The receipt carries the call that reports on the load, and the load can be stopped or taken back whole.
Facts already held word for word are not saved twice.
Facts that read alike come back together on one list, and both are kept.
Settle each pair once: keep both, replace one with the other, or forget one.
A whole document still goes to `hand_over`.
This ability is switched on per memory as `knowledge.loads_enabled`, and a person can ask their administrator for it by name.
Without it, save each fact with `remember`.

## Whole documents
When the user produces a whole document or body of work, keep it whole. Read it, then hand it to `hand_over`, never `remember`, always with a description that says how much you read. Refused? Add what it names, then send the same call again. A file or folder goes in with `dazzer add` and a descriptions file: the handing-over-documents skill covers it.

## Full mechanics
Shaping the record, replacing, and answering the ask: the saving-and-correcting skill.
