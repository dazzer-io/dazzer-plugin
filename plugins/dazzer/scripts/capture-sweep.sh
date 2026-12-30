#!/bin/sh
# capture-sweep.sh - the save reminder. Once enough new work has built up in a chat, it says in
# Claude Code that nothing was saved, and in other tools asks the model to save what settled to Dazzer,
# through the connection the model already has. It never calls Dazzer and never judges what is worth
# saving. How and why: docs/how-it-works.md. What it adds to a chat, and what fails, it counts in a
# spool on this computer, which Claude Code's module reports.
# That module notes each press on Dazzer's control in a chat beside the spool: this script says nothing
# while Dazzer is off there, and once it is on again or uses another workspace it counts only what came
# after.
#
# Fail-open: the decision starts at "stay quiet" and only a comparison that succeeded turns it on.
# Two guards: never fire inside its own continuation, and never twice for the same work.
set +eu

# --- settings: the environment wins; anything but a whole number falls back ------------------------

whole_number() {
  case "$1" in
    '' | *[!0-9]*) printf '%s' "$2" ;;
    *) printf '%s' "$1" ;;
  esac
}

THRESHOLD="$(whole_number "${DAZZER_CAPTURE_THRESHOLD:-}" 250)"
MAX_INPUT_BYTES="$(whole_number "${DAZZER_CAPTURE_MAX_INPUT_BYTES:-}" 100000)"
STATE_TTL_DAYS="$(whole_number "${DAZZER_CAPTURE_STATE_TTL_DAYS:-}" 30)"
RECEIPTS_MAX_BYTES="$(whole_number "${DAZZER_CAPTURE_RECEIPTS_MAX_BYTES:-}" 262144)"

STATE_DIR="${CLAUDE_PLUGIN_DATA:-$HOME/.dazzer}/capture"
RECEIPTS="$STATE_DIR/receipts.jsonl"

# Which tool are we running inside? For the run log and the reply's shape, the tool's own command
# names it (Cursor, Antigravity). Claude Code's hooks file names none, so a run with none is claude-code.
# Codex and Copilot read that file too, unnamed: that Codex runs it at UserPromptSubmit has not been
# watched, and Copilot is said to run it without passing what it prints to the AI (neither is
# confirmed against the vendor's own page). Never told from a folder variable, which Anthropic's
# plugin directory cannot confirm (its R7).
TOOL="${DAZZER_TOOL:-claude-code}"
VERSION="$(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "${CLAUDE_PLUGIN_ROOT}/.claude-plugin/plugin.json" 2>/dev/null | head -1)"

# The run log: timing, outcome and version only, never conversation, so an install that never fires
# can say so.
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

# What a run added to the chat and what failed there, for Claude Code's module to report to Dazzer
# with the next message: one line of whole numbers (characters, lines, failures), never a word of the
# chat. Only with the person's next message, the one moment Claude Code taps; the line is added by
# writing the spool whole beside it and moving it into place, so the module never reads half of one.
spool() { # chars, lines, failures
  [ "$MOMENT" = "with-next-message" ] && [ -n "$SPOOL" ] || return 0
  whole="$SPOOL.$$"
  ( : > "$whole" ) 2>/dev/null || return 0
  cat "$SPOOL" > "$whole" 2>/dev/null
  printf '%s %s %s\n' "$1" "$2" "$3" >> "$whole" 2>/dev/null
  mv -f "$whole" "$SPOOL" 2>/dev/null
  rm -f "$whole" 2>/dev/null
  return 0
}
SPOOL=""

INPUT="$(cat 2>/dev/null | head -c "$MAX_INPUT_BYTES")"
[ -z "$INPUT" ] && exit 0

# Without the shared reader the message cannot be read: stay quiet, but say why in the run log.
if [ ! -r "${CLAUDE_PLUGIN_ROOT}/scripts/hook-input.sh" ]; then
  # A first run has no state folder yet, and receipt() writes nothing without one.
  mkdir -p "$STATE_DIR" >/dev/null 2>&1
  receipt quiet "no-shared-reader"
  exit 0
fi
# shellcheck source=/dev/null
. "${CLAUDE_PLUGIN_ROOT}/scripts/hook-input.sh"

# A transcript we are willing to read: an existing regular file, named absolutely.
fence_path() {
  case "$1" in
    /*) [ -f "$1" ] && printf '%s' "$1" ;;
    *) : ;;
  esac
}

# Which moment this is. With the person's next message the words ride along with what they typed and
# nothing is drawn on screen; at the end of a reply a host prints them on the person's screen and the
# model owes another reply. The trigger declares the moment; the host's own event name, where it
# sends one, is believed over that. Unset means end-of-reply.
MOMENT="${DAZZER_MOMENT:-end-of-reply}"
case "$(read_string hook_event_name)" in
  UserPromptSubmit) MOMENT="with-next-message" ;;
  Stop) MOMENT="end-of-reply" ;;
esac

# A tool tapped with the person's next message is never also tapped at the end of a reply, so a
# second live trigger cannot show the person the reminder twice. It leaves before any state changes,
# so the work counted stays for the quiet moment.
if [ "$MOMENT" = "end-of-reply" ]; then
  case "$TOOL" in
    claude-code | codex)
      receipt quiet "tapped-with-next-message"
      exit 0
      ;;
  esac
fi

# --- guard 1: never fire inside our own continuation ---------------------------------------------
#
# Only the end of a reply can loop: the tap makes the model reply again, and that reply is new work.
# Most hosts say so in stop_hook_active; for one that does not, the tap leaves a note that the next
# end of a reply in that chat reads once, removes, and stays quiet for. At the person's next message
# there is no continuation, so no note is left or obeyed there.

[ "$MOMENT" = "end-of-reply" ] && [ "$(read_flag stop_hook_active)" = "true" ] && exit 0

# Antigravity names the chat and the transcript in camelCase; every tool is read under both spellings.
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
SPOOL="$STATE_DIR/$(fence_name "$SESSION").added"
CONTROL="$STATE_DIR/$(fence_name "$SESSION").control"
SEEN="$STATE_DIR/$(fence_name "$SESSION").seen"

# Records a value in a file of ours, whole or not at all: written beside it, moved into place and read
# back, since a move can succeed without doing what was meant (into a folder of that name). A write that
# cannot land is tested first, since a failing redirect's error is the shell's own.
record() { # file, value
  TMP="$1.$$"
  ( : > "$TMP" ) 2>/dev/null || return 1
  printf '%s' "$2" > "$TMP" 2>/dev/null
  mv -f "$TMP" "$1" 2>/dev/null
  [ -f "$1" ] && [ "$(cat "$1" 2>/dev/null)" = "$2" ] && return 0
  rm -f "$TMP" 2>/dev/null
  return 1
}

# --- what the person did with Dazzer's control in this chat -------------------------------------
#
# The first line of the chat's file: "on" or "off", and how many times Dazzer was turned off or on or
# its workspace changed. No file, or none of those yet, and the chat is as it was. A count not seen
# before: what was said until now is not asked about, so the work is counted from here. "off", or a
# line that is neither, asks nothing.
if [ -e "$CONTROL" ]; then
  LINE="$(head -n 1 "$CONTROL" 2>/dev/null | head -c 32)"
  case "$LINE" in
    'on '*) CHANGES="$(whole_number "${LINE#on }" '')" ;;
    *) CHANGES="" ;;
  esac
  if [ -z "$CHANGES" ]; then
    receipt quiet "turned-off"
    exit 0
  fi
  if [ "$CHANGES" != "0" ]; then
    if [ "$(cat "$SEEN" 2>/dev/null)" != "$CHANGES" ]; then
      if record "$MARK" "$CURRENT" && record "$SEEN" "$CHANGES"; then
        receipt quiet "counting-again"
      else
        receipt quiet "cannot-record"
      fi
      exit 0
    fi
  fi
fi

# The note our own tap left: obeyed once at the end of a reply, cleared at the next message.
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

# A conversation that got shorter was reset: count from the start again.
[ "$CURRENT" -lt "$LAST" ] && LAST=0

# In Claude Code the words say nothing since the last save is in Dazzer, so they have to be true: a call that saves
# to Dazzer, found by its tool's name in the chat's record since the last count, starts the count there.
# A name in someone's words has its quotes escaped, so it is no call.
SAVES='"name":"mcp__[A-Za-z0-9_-]*__(remember|remember_many|track|checkpoint|hand_over|confirm|forget|save_skill|save_way|repair|fix_contact|fix_call|create_figure)"|"command":"([^"]*(;|&|[|]) *)?dazzer add '
if [ "$TOOL" = "claude-code" ] && [ "$((CURRENT - LAST))" -ge "$THRESHOLD" ]; then
  SAVE="$(tail -n "+$((LAST + 1))" "$TRANSCRIPT" 2>/dev/null | grep -nE "$SAVES" 2>/dev/null | tail -1 | cut -d: -f1)"
  LAST="$((LAST + $(whole_number "$SAVE" 0)))"
fi

# --- guard 2: only fire when enough new work has built up --------------------------------------

FIRE=0
[ "$((CURRENT - LAST))" -ge "$THRESHOLD" ] && FIRE=1

if [ "$FIRE" -eq 0 ]; then
  receipt quiet "below-threshold"
  exit 0
fi

# Record before prompting, so the reply this prompt produces cannot fire again; if it cannot record,
# it stays quiet.
if ! record "$MARK" "$CURRENT"; then
  receipt quiet "cannot-record"
  spool 0 0 1
  exit 0
fi

# Marks, spools and the control's files from long-finished chats. Ours only, never a recursive delete.
find "$STATE_DIR" -maxdepth 1 \( -name '*.last' -o -name '*.added' -o -name '*.control' -o -name '*.seen' \) -mtime "+$STATE_TTL_DAYS" -exec rm -f {} + 2>/dev/null

# The note for the hosts that will not say a reply is our own continuation: end of a reply only.
[ "$MOMENT" = "end-of-reply" ] && : > "$TAP_NOTE" 2>/dev/null

receipt fired "threshold-reached"

# The tap: Claude Code's own (prompts/capture-tap.txt), or one message for every other tool
# (prompts/capture-ask.txt), in each moment's envelope with its
# own closing. With the next message it hands the turn back to the person's question; at the end of a
# reply the reply already stands, so it never says "carry on" there, and when nothing settled the
# whole answer is the word Done. Nothing in it is hidden from the person (directory policy 2.D, 2.G;
# scripts/generate.mjs refuses the old phrasings).
# Claude Code is told a fact and no order, and the plugin's skill reading-dazzer-lines says what to do
# with it: Anthropic's plugin directory refused 1.5.1 for a hook that adds steering text (25 Dec 2026).
# The live quiet run knows Claude Code's reminder by capture-tap.txt, the words it opens with.
IS_FACT=""
[ "$MOMENT" = "with-next-message" ] && [ "$TOOL" = "claude-code" ] && IS_FACT=1
if [ -n "$IS_FACT" ]; then
  MESSAGE="$(tr -d '\n' < "${CLAUDE_PLUGIN_ROOT}/prompts/capture-tap.txt" 2>/dev/null)"
else
  MESSAGE="$(tr -d '\n' < "${CLAUDE_PLUGIN_ROOT}/prompts/capture-ask.txt" 2>/dev/null)"
fi
if [ -z "$MESSAGE" ]; then
  spool 0 0 1
  exit 0
fi
if [ -n "$IS_FACT" ]; then
  TAP="$(printf '{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"%s This chat keeps its place there under thread \\"%s\\"."}}' "$MESSAGE" "$(fence_name "$SESSION")")"
  printf '%s' "$TAP"
  ADDED="$(printf '%s' "$TAP" | sed 's/^.*"additionalContext":"//; s/"}}$//; s/\\"/"/g')"
  spool "${#ADDED}" 1 0
  exit 0
fi

# The checkpoint names this chat's own thread, the host's id for the chat flattened, which own-place.sh
# names the same way, so no two chats share one saved place.
if [ "$MOMENT" = "with-next-message" ]; then
  TAP="$(printf '{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"%s If nothing settled, just carry on. If the work moved on, you can also save your place with checkpoint under thread \\"%s\\". Then answer what was asked."}}' "$MESSAGE" "$(fence_name "$SESSION")")"
  printf '%s' "$TAP"
  # The words the AI reads: the envelope's text, each escaped quote one character.
  ADDED="$(printf '%s' "$TAP" | sed 's/^.*"additionalContext":"//; s/"}}$//; s/\\"/"/g')"
  spool "${#ADDED}" 1 0
  exit 0
fi

# At the end of a reply each host needs its own shape: Cursor submits a follow-up message as the
# person's next, Antigravity acts on "continue" and stops on any other word, and any other host gets
# Claude Code's "block". The Cursor and Antigravity shapes are not confirmed here against those
# vendors' own pages; tests/capture-sweep.test.sh pins each one.
case "$TOOL" in
  cursor) printf '{"followup_message":"%s If nothing settled, your last reply is already complete, so answer with just the word Done. Then stop."}' "$MESSAGE" ;;
  antigravity) printf '{"decision":"continue","reason":"%s If nothing settled, your last reply is already complete, so answer with just the word Done. Then stop."}' "$MESSAGE" ;;
  *) printf '{"decision":"block","reason":"%s If nothing settled, your last reply is already complete, so answer with just the word Done. Then stop."}' "$MESSAGE" ;;
esac
exit 0
