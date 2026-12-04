#!/bin/sh
# capture-sweep.sh - the backstop that keeps settled knowledge reaching the Brain.
#
# WHAT IT DOES NOT DO. It never decides what is worth saving and it never calls Dazzer.
# It cannot: a hook has no credentials and no reliable moment at which the connection is up.
# Its only job is to TAP the model. The model then acts through the connection it already
# owns, reading the current rules from the Brain at the moment it acts. That is why this
# file is near-static: change the rules in the Brain, not here.
#
# WHERE IT TAPS DECIDES WHETHER ANYONE SEES IT. Asked at the end of a reply, the message is
# printed on the person's own screen, in full, under a word the tool chooses - and it also
# forces another reply, which the model tends to fill with a line about the checkpoint. Sent
# with the person's NEXT MESSAGE instead, the same words reach the model and nothing is
# drawn at all. Every tool that offers the quieter moment is tapped there; the two that do
# not are still tapped at the end of a reply, which is why both paths are here.
#
# TWO GUARDS, both mechanical, neither a judgment about knowledge:
#   1. Never fire inside its own continuation, or it loops forever. Only the end-of-reply
#      moment can loop, and only that moment carries this guard.
#   2. Never fire twice for the same work (a per-session mark on transcript growth).
# Without both, every user gets duplicate writes and doubled cost on their own machine.
#
# FAIL-OPEN BY CONSTRUCTION, AND THIS TIME IT IS TRUE. The decision starts at "stay quiet"
# and only a comparison that actually succeeded can turn it on. The previous version made
# the tap the fall-through branch, so a mistyped setting produced the exact opposite of the
# promise: it fired on every single reply and printed a shell error each time.
#
# EVERYTHING FROM THE HOST IS UNTRUSTED INPUT. Fields are read by name and by value, never
# by scanning the message for a word - a folder or a prompt containing "true" used to
# silence saving for a whole session. Anything that becomes a filename is flattened first,
# because a session name containing "../" used to write outside the folder we own.
#
# Tuning lives in config/capture.defaults, documented in docs/how-it-works.md. Environment wins.
set +eu

# --- settings ----------------------------------------------------------------

# EVERY FILE THIS PLUGIN SHIPS IS READ AT ${CLAUDE_PLUGIN_ROOT}/<its fixed path>, and nowhere else:
# that is the one form Anthropic's plugin directory can confirm stays the same after it is checked
# (its R7). There is no fallback to this script's own folder; a host that sets no root has its
# command set one (scripts/generate.mjs), and with none the reads below find nothing and it stays
# quiet. scripts/checks/check-trigger-paths.mjs holds this file to it.
DEFAULTS="${CLAUDE_PLUGIN_ROOT}/config/capture.defaults"

# Read a packaged default. The file is parsed, never executed - it is data, not code.
default_for() { sed -n "s/^$1=//p" "$DEFAULTS" 2>/dev/null | head -1; }

# A whole number, or the fallback. This is what makes the fail-open promise true: a
# malformed value can never reach a numeric comparison.
whole_number() {
  case "$1" in
    '' | *[!0-9]*) printf '%s' "$2" ;;
    *) printf '%s' "$1" ;;
  esac
}

# Environment first, then the packaged default, then a last resort in case the packaged
# file is missing or unreadable on this machine. Read explicitly rather than by name, so
# every setting is greppable and nothing is resolved at run time.
setting() { # supplied, packaged, last-resort
  whole_number "$1" "$(whole_number "$2" "$3")"
}

THRESHOLD="$(setting "${DAZZER_CAPTURE_THRESHOLD:-}" "$(default_for DAZZER_CAPTURE_THRESHOLD)" 250)"
MAX_INPUT_BYTES="$(setting "${DAZZER_CAPTURE_MAX_INPUT_BYTES:-}" "$(default_for DAZZER_CAPTURE_MAX_INPUT_BYTES)" 100000)"
STATE_TTL_DAYS="$(setting "${DAZZER_CAPTURE_STATE_TTL_DAYS:-}" "$(default_for DAZZER_CAPTURE_STATE_TTL_DAYS)" 30)"
RECEIPTS_MAX_BYTES="$(setting "${DAZZER_CAPTURE_RECEIPTS_MAX_BYTES:-}" "$(default_for DAZZER_CAPTURE_RECEIPTS_MAX_BYTES)" 262144)"

STATE_DIR="${CLAUDE_PLUGIN_DATA:-$HOME/.dazzer}/capture"
RECEIPTS="$STATE_DIR/receipts.jsonl"

# Which tool are we running inside? The same plugin installs in more than one, and two
# things depend on the answer: the record of what happened is worthless if it names the
# wrong tool, and - more importantly - the word for "keep going" is not the same everywhere.
#
# Anthropic's tool and OpenAI's both hand us a folder variable; Google's hands us nothing,
# so its command sets the root to the plugin's install folder, and a root under its plugins
# folder is the tell.
# DAZZER_TOOL overrides, for anywhere those guesses are wrong.
# ORDER MATTERS HERE. Several tools set the same folder variables as each other for
# compatibility - Microsoft's sets all three of them - so the only reliable tell is each
# tool's OWN variable, checked before the shared ones. Reordering these silently
# mislabels whole tools.
if [ -n "${DAZZER_TOOL:-}" ]; then
  TOOL="$DAZZER_TOOL"
elif [ -n "${COPILOT_PLUGIN_ROOT:-}" ]; then
  TOOL="copilot"
elif [ -n "${CURSOR_PLUGIN_ROOT:-}" ]; then
  TOOL="cursor"
elif [ -n "${PLUGIN_ROOT:-}" ]; then
  TOOL="codex"
elif [ -n "${DEVIN_PROJECT_DIR:-}" ]; then
  TOOL="devin"
else
  case "${CLAUDE_PLUGIN_ROOT}" in
    *"/.gemini/"*) TOOL="antigravity" ;;
    *) TOOL="claude-code" ;;
  esac
fi
VERSION="$(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "${CLAUDE_PLUGIN_ROOT}/.claude-plugin/plugin.json" 2>/dev/null | head -1)"

# --- reading the message -------------------------------------------------------
#
# By name and by value. awk is used rather than a pattern over the whole message because a
# pattern takes the LAST match, so a nested field quietly became the session id.

INPUT="$(cat 2>/dev/null | head -c "$MAX_INPUT_BYTES")"
[ -z "$INPUT" ] && exit 0

# The first value for this key, honouring backslash escapes.
read_string() {
  printf '%s' "$INPUT" | awk -v key="\"$1\"" '
    {
      i = index($0, key)
      if (i == 0) next
      rest = substr($0, i + length(key))
      sub(/^[ \t]*:[ \t]*/, "", rest)
      if (substr(rest, 1, 1) != "\"") next
      rest = substr(rest, 2)
      out = ""
      n = length(rest)
      for (p = 1; p <= n; p++) {
        c = substr(rest, p, 1)
        if (c == "\\") { p++; out = out substr(rest, p, 1); continue }
        if (c == "\"") { print out; exit }
        out = out c
      }
    }' 2>/dev/null
}

# The flag's own value - never a search for the word anywhere in the message.
read_flag() {
  printf '%s' "$INPUT" | awk -v key="\"$1\"" '
    {
      i = index($0, key)
      if (i == 0) next
      rest = substr($0, i + length(key))
      sub(/^[ \t]*:[ \t]*/, "", rest)
      if (rest ~ /^true/) { print "true"; exit }
      if (rest ~ /^false/) { print "false"; exit }
    }' 2>/dev/null
}

# --- keeping writes where they belong -----------------------------------------

# Flattens anything that came from the message into a plain filename. A separator or a
# parent-directory step cannot survive this, so the write cannot leave our folder.
fence_name() {
  printf '%s' "$1" | tr -c 'A-Za-z0-9._-' '_' | cut -c1-64
}

# A transcript we are willing to read: an existing regular file, named absolutely.
fence_path() {
  case "$1" in
    /*) [ -f "$1" ] && printf '%s' "$1" ;;
    *) : ;;
  esac
}

# --- proof that this ran -------------------------------------------------------
#
# Content-free by construction: timing, outcome and version only, never conversation.
# A version of this that was wired up but never actually invoked sat silently dead for two
# weeks on a real machine, and nothing reported it. A line here is the only way an install
# that never fires can say so.
receipt() { # status, reason
  [ -d "$STATE_DIR" ] || return 0
  if [ -f "$RECEIPTS" ]; then
    size="$(wc -c < "$RECEIPTS" 2>/dev/null | tr -d ' ')"
    size="$(whole_number "$size" 0)"
    [ "$size" -gt "$RECEIPTS_MAX_BYTES" ] && mv -f "$RECEIPTS" "$RECEIPTS.1" 2>/dev/null
  fi
  printf '{"at":"%s","mechanism":"capture","tool":"%s","version":"%s","status":"%s","reason":"%s"}\n' \
    "$(date -u +%Y-%m-%dT%H:%M:%SZ 2>/dev/null)" "$TOOL" "$VERSION" "$1" "$2" >> "$RECEIPTS" 2>/dev/null
  return 0
}

# WHICH MOMENT ARE WE STANDING IN? Two are possible, and they are not interchangeable.
#
# Asking at the END OF A REPLY is what this used to do everywhere, and it is why every
# person running Anthropic's tool watched this checkpoint happen. That moment has no
# private channel: whatever a script says there is PRINTED ON THE PERSON'S SCREEN, in
# full, and the tool stamps its own word on it - "error" in older copies, "feedback" in
# newer ones. Measured over three hundred real conversations, that put this instruction
# on screen 1,644 times. Worse, saying anything there also tells the model not to finish,
# so it owed the person another reply and usually filled it with a line about the
# checkpoint - the one thing the message expressly asks it not to do.
#
# Asking WITH THE PERSON'S NEXT MESSAGE has neither problem. The words ride along with
# what they typed, the model reads them, and nothing is drawn on screen - the same
# channel the recall reminder has always used, which has never once been seen. Nothing
# is forced to speak, so there is no extra reply to fill.
#
# Read by name from the host's own field. A tool that does not send one keeps exactly the
# behaviour it has today, which is why the two hosts that cannot offer this moment need
# no special case here. The person's typed message is in this payload too and could carry
# these words itself - it is read by name and the host's real field comes first, and the
# worst a crafted one could do is address the wrong moment, which that host ignores. A
# skipped checkpoint, never a scare.
# The trigger DECLARES which moment it is, the same way one tool is already told its own
# name. Declared rather than guessed because not every host sends a field naming the
# moment, and guessing wrong is silent in the worst direction. Where a host does send one
# it is believed over the declaration - it is the host's own statement about where we are
# standing, which beats anything written in a file months earlier. Unset and unspoken
# means end-of-reply, so a tool nobody has moved keeps exactly the behaviour it has today.
MOMENT="${DAZZER_MOMENT:-end-of-reply}"
case "$(read_string hook_event_name)" in
  UserPromptSubmit) MOMENT="with-next-message" ;;
  Stop) MOMENT="end-of-reply" ;;
esac

# A host tapped with the person's next message is NEVER also tapped at the end of a reply.
# Both triggers can be live at once - an older settings file, a host that answers a moment
# we did not wire - and without this the person gets the checkpoint twice, once of them
# printed on their screen, which is the entire fault this change exists to remove. Bailing
# out HERE rather than at the tap keeps the count of new work intact, so the checkpoint
# still lands at the quiet moment instead of being spent on the loud one.
if [ "$MOMENT" = "end-of-reply" ]; then
  case "$TOOL" in
    claude-code | codex)
      receipt quiet "tapped-with-next-message"
      exit 0
      ;;
  esac
fi

# --- guard 1: never fire inside our own continuation --------------------------
#
# ONLY THE END-OF-REPLY MOMENT NEEDS THIS, and that is the whole reason it exists. Asking
# there tells the model not to finish, so it owes another reply - and that reply reaches
# this script as new work, which without a guard is answered with another tap, forever.
#
# Most tools say outright that this reply is the one our own tap asked for. Google's does
# not, and leaning on the work-count instead was measured and found wrong: with a low
# threshold the tap fired five times in one reply and the answer repeated five times. The
# count cannot do this job, because the reply a tap produces is itself new work.
#
# So where the host will not say it, we say it to ourselves: the tap leaves a note, and the
# very next end-of-reply in that conversation reads the note, removes it, and stays quiet.
# One note, consumed once, so a tap can never answer its own tap. The cost is that a
# genuine second reply straight after a tap is skipped, which is the safe direction: the
# backstop fires a little less often, never twice.
#
# NONE OF IT APPLIES WITH THE PERSON'S NEXT MESSAGE. Nothing is forced to speak there, so
# there is no continuation to mistake for new work - only a person typing again, which is
# exactly the thing we are waiting for. Leaving a note there would be an active fault: the
# next real message would read it and be skipped for no reason at all.

[ "$MOMENT" = "end-of-reply" ] && [ "$(read_flag stop_hook_active)" = "true" ] && exit 0

# THE SAME TWO FACTS, UNDER TWO SPELLINGS. Google's tool names the conversation and the
# transcript in camelCase where the others use underscores. Reading only one spelling is
# how a reminder that is wired, fires, and is watched running still reaches nobody: the
# script exits at the first missing field and says nothing, which looks identical to a
# quiet reply. Both spellings are read for every tool rather than switched on the tool,
# because a tool renaming its own fields must not need this file to know it happened.
SESSION="$(read_string session_id)"
[ -z "$SESSION" ] && SESSION="$(read_string conversationId)"
[ -z "$SESSION" ] && exit 0

TRANSCRIPT="$(fence_path "$(read_string transcript_path)")"
[ -z "$TRANSCRIPT" ] && TRANSCRIPT="$(fence_path "$(read_string transcriptPath)")"
[ -z "$TRANSCRIPT" ] && exit 0

CURRENT="$(whole_number "$(wc -l < "$TRANSCRIPT" 2>/dev/null | tr -d ' ')" '')"
[ -z "$CURRENT" ] && exit 0

mkdir -p "$STATE_DIR" 2>/dev/null || exit 0
MARK="$STATE_DIR/$(fence_name "$SESSION").last"

# Our own continuation, where the host does not say so itself. Read once and removed, so a
# note left behind by a run that died cannot silence the next reply as well. A note left
# by an earlier end-of-reply run is cleared rather than obeyed when we are standing at the
# person's next message, so upgrading mid-conversation cannot cost anybody a message.
TAP_NOTE="$MARK.tap"
if [ -f "$TAP_NOTE" ]; then
  rm -f "$TAP_NOTE" 2>/dev/null
  if [ "$MOMENT" = "end-of-reply" ]; then
    receipt quiet "own-continuation"
    exit 0
  fi
fi

LAST=0
if [ -f "$MARK" ]; then
  LAST="$(whole_number "$(tr -cd '0-9' < "$MARK" 2>/dev/null)" 0)"
fi

# A conversation that got SHORTER is a context reset: the same session, a fresh history.
# Carrying the old mark forward stranded it above the new length and went quiet for the
# rest of the session - at the exact moment this backstop exists to serve.
[ "$CURRENT" -lt "$LAST" ] && LAST=0

# --- guard 2: only fire when enough new work has accumulated -------------------
#
# The decision starts closed. Nothing below can fall through into a tap.

FIRE=0
[ "$((CURRENT - LAST))" -ge "$THRESHOLD" ] && FIRE=1

if [ "$FIRE" -eq 0 ]; then
  receipt quiet "below-threshold"
  exit 0
fi

# Record BEFORE prompting, so the reply this prompt produces cannot re-fire. If we cannot
# record, stay quiet: prompting without a record means prompting again on every reply.
# The check comes first because a failing redirect is the shell's own, and no redirection
# on our part can silence it.
TMP="$MARK.$$"
if ! ( : > "$TMP" ) 2>/dev/null; then
  receipt quiet "cannot-record"
  exit 0
fi
printf '%s' "$CURRENT" > "$TMP" 2>/dev/null
mv -f "$TMP" "$MARK" 2>/dev/null

# Prove the record actually landed before prompting. A move can "succeed" without doing
# what we meant - moving a file at a name already taken by a folder puts it INSIDE the
# folder - so a zero status is not evidence. Read it back or stay quiet.
if [ ! -f "$MARK" ] || [ "$(cat "$MARK" 2>/dev/null)" != "$CURRENT" ]; then
  rm -f "$TMP" 2>/dev/null
  receipt quiet "cannot-record"
  exit 0
fi

# Old marks from sessions long finished. Ours only, never a recursive delete.
find "$STATE_DIR" -maxdepth 1 -name '*.last' -mtime "+$STATE_TTL_DAYS" -exec rm -f {} + 2>/dev/null

# Leave the note before speaking, for the hosts that will not tell us themselves. Written
# after the mark and before the tap, so a failure to write it costs one quiet reply rather
# than a repeat. Never written at the person's next message: there is no loop to break
# there, and a note would cost them their following message for nothing.
[ "$MOMENT" = "end-of-reply" ] && : > "$TAP_NOTE" 2>/dev/null

receipt fired "threshold-reached"

# The tap. One message for every tool and every moment, held in one file; what differs is
# the envelope around it and the sentences that close it, which are the moment's own.
#
# WITH THE PERSON'S NEXT MESSAGE the words ride along with what they typed and nothing is
# drawn on their screen. It closes by handing the turn back - if nothing settled, just carry
# on, then answer what was asked - because the person is waiting on an answer and the
# checkpoint is a chore taken on the way there, never the point of the turn. Anthropic's tool
# and OpenAI's both read this shape - it is the same one the recall reminder has used at this
# moment since the beginning, which is what proves it arrives.
#
# AT THE END OF A REPLY there is no private channel, so the message is printed on the
# person's screen whatever we do. Only the two tools that offer no earlier moment are still
# tapped here, and each needs its own word:
#
#   Google's                  says "continue" to mean "act on this before you stop", and
#                             reads any other word as permission to stop - so the wrong
#                             one is silence
#   Cursor                    has no such word at all. It takes a message and submits it
#                             as the next thing the person said, which is why theirs is a
#                             different field rather than a different value.
#   anything else             says "block" for the same thing. Anthropic's tool also
#                             paints that word red as "Stop hook error" on the person's own
#                             screen, which is what this whole change is about - it is no
#                             longer tapped here, and this branch is what any tool we have
#                             not met yet falls into.
#
# All three close on the same words, and never on "carry on": the reply has already ended, so
# there it reads as "resume the work", and Cursor sends it as the person's own next message,
# which the AI must answer. A closing with no guidance draws a reply saying nothing was saved.
# So when nothing settled they say the last reply is already complete and the whole answer is
# the one word Done - plain, visible to the person like everything printed here, hiding
# nothing, and the shortest answer these hosts let a forced reply be (review of
# dazzer-plugin PR 54).
#
# THE WORDS IN THAT FILE HIDE NOTHING. They once called the checkpoint INVISIBLE when it saved
# nothing and told the model not to mention it, which kept it from reporting an absence in
# every measured trial; Anthropic's directory policy 2.G refuses hidden instructions in a
# plugin, so they now say what they are - a reminder from the Dazzer plugin the person
# installed - and ask the model to say briefly what it saved; what it does when nothing
# settled is each moment's closing below. scripts/generate.mjs refuses the old phrasings, and
# "carry on" at the end of a reply (D112, D121).
MESSAGE="$(tr -d '\n' < "${CLAUDE_PLUGIN_ROOT}/prompts/capture-tap.txt" 2>/dev/null)"
[ -z "$MESSAGE" ] && exit 0

# THE PLACE IS THIS CHAT'S OWN. A checkpoint with no thread lands in one slot every chat
# shares, so the next chat to save overwrote it and a restore could bring back somebody
# else's work; a resume with no thread hands back a list of every saved place. The host's
# own id for the chat stays the same through a reset, so it is the label at both ends: here,
# and in the line the start of the chat and the reset are given. Flattened like any
# filename, which also keeps it from opening with the "@" the Brain reserves.
if [ "$MOMENT" = "with-next-message" ]; then
  printf '{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"%s If nothing settled, just carry on. If the work moved on, you can also save your place with checkpoint under thread \\"%s\\". Then answer what was asked."}}' "$MESSAGE" "$(fence_name "$SESSION")"
  exit 0
fi

case "$TOOL" in
  cursor) printf '{"followup_message":"%s If nothing settled, your last reply is already complete, so answer with just the word Done. Then stop."}' "$MESSAGE" ;;
  antigravity) printf '{"decision":"continue","reason":"%s If nothing settled, your last reply is already complete, so answer with just the word Done. Then stop."}' "$MESSAGE" ;;
  *) printf '{"decision":"block","reason":"%s If nothing settled, your last reply is already complete, so answer with just the word Done. Then stop."}' "$MESSAGE" ;;
esac
exit 0
