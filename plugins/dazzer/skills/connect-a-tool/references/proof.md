<!-- @purpose How a connection to a tool is proven and recorded, written once: one harmless read-only call, the tool's one record with its kind, and connected only after real content that day; read by connect-a-tool and by any way that proves a tool. -->
# One harmless test call

A tool that appears in a list is not yet a tool that works. Make one read-only call that returns almost nothing: the titles of a handful of recent items, today's calendar entries, the names in one folder they point to. Tell them what you are about to call before you call it. Never test with a call that writes, sends, moves, deletes or accepts anything, and never pull more than the test needs.

Record what happened in their Dazzer, one record per tool: `remember` it, with `replaces` naming the tool's last record so it never has two, its text in this shape:

`- <tool> · kind: <mail | calendar | files | chat | crm | other> · status: <not tested | connected | blocked by IT | not available> · last test: <YYYY-MM-DD | never> · unlocks: <what> · IT must: <what, or nothing>`

Write `connected` only if the call returned real content today. A sign-in that worked followed by a call that failed is still `not tested`; tell them the exact error. A switch that is their IT's is `blocked by IT`, with the switch named after `IT must:`.

The kind says what the tool is: `mail`, `calendar`, `files`, `chat` or `crm`, and `other` when none of them fits. A record written before it had a kind counts as `other` until the tool is next proven. Keep the tool's name exactly as its last record wrote it, so the two are known as one tool.
