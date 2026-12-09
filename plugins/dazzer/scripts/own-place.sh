#!/bin/sh
# own-place.sh - at the start of a chat, and after a reset, tells the model which saved place is this
# chat's own: the host's id for the chat, which stays the same through a reset, flattened exactly as
# capture-sweep.sh names it at each checkpoint. Without it a checkpoint lands in one slot every chat
# shares, and a resume hands back every saved place. No id, no line.
# Since 1.4.0 no hooks file runs it: in Claude Code the hooks module says this same line, and only on
# full (hooks/recall.tsx, HOW MUCH DAZZER SAYS), so a chat on quiet is not told it. It stays as the
# line's shell form, held by tests/own-place.test.sh, beside the thread fence capture-sweep.sh shares.
set +eu

INPUT="$(head -c 100000 2>/dev/null)"
[ -z "$INPUT" ] && exit 0

[ -r "${CLAUDE_PLUGIN_ROOT}/scripts/hook-input.sh" ] || exit 0
# shellcheck source=/dev/null
. "${CLAUDE_PLUGIN_ROOT}/scripts/hook-input.sh"

SESSION="$(read_string session_id)"
[ -z "$SESSION" ] && SESSION="$(read_string conversationId)"

THREAD="$(fence_name "$SESSION")"
[ -z "$THREAD" ] && exit 0

printf '{"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"[Dazzer] This chat keeps its own place under thread \\"%s\\": pass that thread to every checkpoint, and to resume after a reset."}}' "$THREAD"
exit 0
