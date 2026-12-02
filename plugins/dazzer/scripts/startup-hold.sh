#!/bin/sh
# startup-hold.sh - holds a new chat's first message for a moment, so Claude Code has listed the
# Dazzer connector on the person's Claude account before the reminder that asks it runs.
#
# WHY IT EXISTS. The reminder that asks Dazzer before each message fires about 0.3 s after a chat
# starts, and Claude Code lists the account's connectors only later, so on a chat's first message
# the reminder was skipped (answered in 0 of 8 timing runs, 2 Dec 2026). A message sent while
# start-of-chat hooks are still running waits for them, so a hook that only waits holds it: with
# 1.5 s, the reminder answered message one in 6 of 6 runs, with no error. It is still a race. The
# connector list took 0.77 to 3.35 s in those runs, and a list slower than the hold misses it; the
# fixed line beside the reminder still asks the AI to look in Dazzer then.
#
# WHAT IT READS. Two numbers its hook hands it, both written from source/manifest.json by
# scripts/generate.mjs: the default seconds and the most it ever waits. And the plugin's
# "Startup hold" option, which Claude Code hands every hook as CLAUDE_PLUGIN_OPTION_STARTUP_HOLD_SECONDS
# once a person sets it in /config, or an admin in managed settings. 0 means no hold.
#
# FAIL-OPEN. A value that is not a plain number of seconds is the default; one over the most is
# the most; anything wrong with the numbers its hook hands it, and it does not wait at all. It
# prints nothing and always exits 0, so the worst case is the chat as it was before this file.
set +eu

FALLBACK="${1-}"
MOST="${2-}"

# A plain number of seconds, such as 1.5 or 0, or nothing: what sleep is handed, or no wait.
HOLD="$(awk -v raw="${CLAUDE_PLUGIN_OPTION_STARTUP_HOLD_SECONDS-}" -v fallback="$FALLBACK" -v most="$MOST" '
  function plain(v) { return v ~ /^[0-9]+([.][0-9]+)?$/ }
  BEGIN {
    if (!plain(fallback) || !plain(most)) exit
    v = raw
    gsub(/^[ \t]+|[ \t]+$/, "", v)
    if (!plain(v)) v = fallback
    if (v + 0 > most + 0) v = most
    if (v + 0 > 0) print v
  }' 2>/dev/null)"
[ -z "$HOLD" ] && exit 0

sleep "$HOLD" 2>/dev/null
exit 0
