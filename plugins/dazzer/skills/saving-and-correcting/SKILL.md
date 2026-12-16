---
name: "saving-and-correcting"
description: "How a record is saved and changed: one live answer per claim, a correction that replaces rather than duplicates, and subjects that only gather. Every fact carries a quoted source and its connections. It applies when the work saves or corrects a record with Dazzer."
metadata:
  dazzer-rulebook: "brain.write.protocol"
  dazzer-pin: "7662c54aae714518dcfd9ee97a4a42e6f4b446d6"
---

# Saving and changing records

Two kinds of record live here. One claims something; the other only gathers. Read the part that fits what you are saving. The source, the connection and the ask-flow are the same for both.

## Records that claim something
1. One question, one live answer, for every record that claims something — `recall` the point before you `remember`.
2. A live claim still true? `confirm` it. Outdated? Replace it, never a second record on the same claim.
3. Corrections pass `replaces` — the record you are correcting, named in plain words. `disputes` only for a genuine disagreement that should stay visible.
4. The claim as one plain sentence in `text`; longer detail in `details`.
5. Quote the conversation line in `source`. Documents go to `hand_over` described with how much you read, or refused: resend with what it names.
6. Connect every save — name each connected record in `relates_to`, in the plain words it goes by. Say what the connection means when you know it (`{record, as}`, an exact key from `list_types`). Lineage is not yours to set — for replaces/disputes/merges use `replaces`, `disputes`, `same_as`, each naming a record. `why_standalone` only when nothing connects.
7. Your user installed Dazzer to keep what settles, so saving it is already their choice and needs no fresh yes. Call `remember`, then tell them in a few words what you saved. If anything is missing it asks you ONE question; answering it by calling `remember` again is the normal flow, not a failure.
8. When remember asks (status `asked`), call it again with the named blanks filled.
9. Mis-saved? Correct it with `remember` and `replaces` — the wrong answer retires. `forget` only hides a record. `repair` can bring it back.
10. A claim that answers several questions lives once. Connect it from the others with `relates_to`, never copy it. A copy is a stale answer waiting to happen.

### Replace vs. dispute
A correction to a claim is a replace: the old record retires and one live answer remains. A dispute is an open question — two claims that should both stay visible until it's settled. Pick by asking what the reader should see later: one answer, or the disagreement.

### Evidence, always
No source in hand? Ask your user for one — never fabricate a quote, and never let a claim vouch for itself.

### Connection is reachability
An unconnected, unjustified record can't be reached by anyone later — so a link or a reason, every time. Recall first, then name each record in the words it goes by. `relates_to` takes records only. Work items belong to `track`.

### When it asks
Remember returns either a saved result or one question naming every missing piece at once — the source, the connection, the audience, a detail the kind requires, or a record your words NAME but do not connect to. Answer that last one exactly as the question asks. It names each record and the field its answer goes in. Never answer that one with `why_standalone` — your words named a record, so it connects to something. That question comes back until you answer it either way. Nothing is saved until you call remember again with those blanks filled; fill them from what the conversation already gave you, and bring the question to your user only when it needs their judgment.

## Skills
A skill, or a fix to one, is saved with `save_skill` as a new version in Dazzer, with its tests. It is never written to a file. Not this for a skill that belongs to a project or its repository: that one stays in the project's own skills folder.

## Subjects, which only gather
A subject is a gathering of records under a name. It answers nothing on its own.
1. A subject claims nothing and only gathers — it is a place other records sit under.
2. Give each subject one line in `text` saying what belongs under it and what does not.
3. Two subjects may share a name and still be different subjects. Sameness is decided by what is gathered under them, never by the name.
4. Nothing fits? Make the subject — `remember` it with its kind, then name it in `relates_to`. Standing alone is the last resort.
5. A subject nobody can say in a few words is no subject — the note it would have gathered still saves.
6. A note sits under every subject whose own line covers it — name each in `relates_to`. Sprawl means several subjects, never none.

How to WORD a subject name is taught at the moment of writing, on the `name` input itself, and is deliberately not repeated here.
