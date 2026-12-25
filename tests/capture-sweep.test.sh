#!/bin/sh
# capture-sweep.test.sh - bench test for the end-of-reply backstop.
# No model, no network: feed it a situation, assert everything it did.
#
# WHY THIS SUITE LOOKS PARANOID. The version before it threw away the error channel and
# only ever looked at what the script printed. Three real defects hid behind that: the
# script could print a shell error on every reply, fire when it should have stayed quiet,
# and write a file outside its own folder - and every one of those runs came back "ok".
#
# So every case asserts FOUR things, not one:
#   1. it exits cleanly            - the fail-open promise is about status, not silence
#   2. it printed nothing to the error channel
#   3. what it printed is either nothing, or well-formed and correctly shaped
#   4. it created nothing outside the folder this plugin owns
#
# THE SHELL COMES FROM OUTSIDE. Naming it in here would mean running this suite under a
# different shell still tests the same one - and the system shell is bash-in-posix-mode on
# a Mac and dash on a Linux runner, which disagree on exactly the numeric comparison one
# of these defects lives on. Set SHELL_UNDER_TEST to choose; the suite reports which it got.
set -u

HERE="$(cd "$(dirname "$0")" && pwd)"
SUBJECT="${DAZZER_SWEEP_BIN:-$HERE/../plugins/dazzer/scripts/capture-sweep.sh}"
# The plugin folder the script ships in: every host hands it as CLAUDE_PLUGIN_ROOT, or its command sets it.
PLUGIN="$(cd "${SUBJECT%/*}/.." && pwd)"
SHELL_UNDER_TEST="${SHELL_UNDER_TEST:-sh}"

ROOT="$(mktemp -d)"
trap 'rm -rf "$ROOT"' EXIT

PASS=0
FAIL=0

# --- helpers -----------------------------------------------------------------

# transcript <lines> -> path to a JSONL file with that many events
transcript() {
  f="$ROOT/lines-$1.jsonl"
  if [ ! -f "$f" ]; then
    : > "$f"
    i=0
    while [ "$i" -lt "$1" ]; do
      echo '{"event":1}' >> "$f"
      i=$((i + 1))
    done
  fi
  printf '%s' "$f"
}

# Well-formed and shaped like a prompt? One of the four envelopes the script speaks,
# carrying a non-empty message. Prefers a real parser; falls back to a shape check so the
# suite still runs somewhere without one. WHICH envelope a given tool gets is not this
# function's question - the envelope cases pin that by name.
is_valid_tap() {
  if command -v node >/dev/null 2>&1; then
    printf '%s' "$1" | node -e '
      let s = "";
      process.stdin.on("data", (d) => (s += d));
      process.stdin.on("end", () => {
        try {
          const o = JSON.parse(s);
          const msg =
            (o.hookSpecificOutput &&
             (o.hookSpecificOutput.hookEventName === "Stop" ||
              o.hookSpecificOutput.hookEventName === "UserPromptSubmit")
              ? o.hookSpecificOutput.additionalContext : undefined) ??
            ((o.decision === "block" || o.decision === "continue") ? o.reason : undefined) ??
            o.followup_message;
          process.exit(typeof msg === "string" && msg.length > 0 ? 0 : 1);
        } catch { process.exit(1); }
      });'
    return $?
  fi
  case "$1" in
    *'"additionalContext"'* | *'"decision"'*'"reason"'* | *'"followup_message"'*) return 0 ;;
    *) return 1 ;;
  esac
}

# case_run <id> <fire|silent> <stdin-json> [VAR=value ...]
#
# Each case gets its own state folder inside its own sandbox, so one case can never make
# another pass or fail. The sandbox doubles as a canary: anything appearing in it outside
# the state folder means the script wrote somewhere it does not own.
#
# Set GROUP to run several cases against ONE shared sandbox - needed where the point of
# the test is what carries over between replies. Set EXPECT_STATE to name the file the
# script should have written, for cases where firing is not the thing in question. Set
# EXPECT_ENVELOPE / FORBID_ENVELOPE to pin which words a fired prompt carries, for the
# cases whose whole point is which envelope a tool receives. Set EXPECT_EXACT to pin every
# byte a fired prompt prints, for the cases that hold each host's words. Set EXPECT_RECEIPT to
# name words the run log must carry, for a quiet case whose only trace is that line. Set SPOOL_OF
# to the chat whose spool is the point, and EXPECT_SPOOL to every line it must hold, or to "none"
# for no spool at all. Set FAILS_AS to the words a failure of the case says first.
GROUP=""
EXPECT_STATE=""
EXPECT_RECEIPT=""
SPOOL_OF=""
EXPECT_SPOOL=""
EXPECT_ENVELOPE=""
FORBID_ENVELOPE=""
EXPECT_EXACT=""
FAILS_AS=""
# The line the task names for a save reminder that added to a chat, or failed, and left no count for
# Claude Code's module to report.
SPOOL_RECORD_LINE="chat record: the save reminder added to a chat or failed and spooled no count"
# The line the task names for a reminder that tells the AI to do what nobody asked for: a
# case pinning a host's exact words prints it when that host is sent anything else.
POLICY_FAILURE_LINE="the save reminder or a plugin skill tells the AI to fetch rules, act unasked or keep quiet"
case_run() {
  id="$1"
  want="$2"
  payload="$3"
  shift 3

  sandbox="$ROOT/case-${GROUP:-$id}"
  mkdir -p "$sandbox/data"

  printf '%s' "$payload" | env CLAUDE_PLUGIN_ROOT="$PLUGIN" "$@" CLAUDE_PLUGIN_DATA="$sandbox/data" \
    "$SHELL_UNDER_TEST" "$SUBJECT" > "$ROOT/.out" 2> "$ROOT/.err"
  status=$?

  out="$(cat "$ROOT/.out")"
  err="$(cat "$ROOT/.err")"

  problems=""

  # 1. exits cleanly - a hook that exits non-zero is a hook that can trap a session
  [ "$status" -eq 0 ] || problems="$problems; exited $status, expected 0"

  # 2. said nothing on the error channel
  [ -z "$err" ] || problems="$problems; printed to the error channel: $(printf '%s' "$err" | tr '\n' ' ' | cut -c1-100)"

  # 3. printed the right thing, and printed it well-formed
  if [ "$want" = "fire" ]; then
    if [ -z "$out" ]; then
      problems="$problems; expected a prompt, got silence"
    elif ! is_valid_tap "$out"; then
      problems="$problems; printed something that is not a well-formed prompt"
    fi
    if [ -n "$EXPECT_ENVELOPE" ]; then
      case "$out" in *"$EXPECT_ENVELOPE"*) : ;; *) problems="$problems; envelope does not carry $EXPECT_ENVELOPE" ;; esac
    fi
    if [ -n "$FORBID_ENVELOPE" ]; then
      case "$out" in *"$FORBID_ENVELOPE"*) problems="$problems; envelope must not carry $FORBID_ENVELOPE" ;; esac
    fi
    if [ -n "$EXPECT_EXACT" ] && [ "$out" != "$EXPECT_EXACT" ]; then
      problems="$problems; $POLICY_FAILURE_LINE: this host is not sent the words pinned for it. Expected: $EXPECT_EXACT Got: $out"
    fi
  else
    [ -z "$out" ] || problems="$problems; expected silence, got $(printf '%s' "$out" | cut -c1-60)"
  fi

  # 4. wrote nothing outside the folder it owns
  stray="$(find "$sandbox" -type f ! -path "$sandbox/data/*" 2>/dev/null | head -1)"
  [ -z "$stray" ] || problems="$problems; wrote outside its own folder: ${stray#"$sandbox/"}"

  # 5. recorded against the name it was actually given, where that is the point
  if [ -n "$EXPECT_STATE" ] && [ ! -f "$sandbox/data/capture/$EXPECT_STATE" ]; then
    wrote="$(find "$sandbox/data" -type f 2>/dev/null | head -1)"
    problems="$problems; expected to record against $EXPECT_STATE, recorded ${wrote##*/}"
  fi

  # 6. said why in the run log, where that is the point
  if [ -n "$EXPECT_RECEIPT" ] && ! grep -qF "$EXPECT_RECEIPT" "$sandbox/data/capture/receipts.jsonl" 2>/dev/null; then
    problems="$problems; the run log has no line carrying $EXPECT_RECEIPT"
  fi

  # 7. counted what it added and what failed for Claude Code's module, where that is the point
  if [ -n "$SPOOL_OF" ]; then
    spooled="$sandbox/data/capture/$SPOOL_OF.added"
    if [ "$EXPECT_SPOOL" = none ]; then
      [ ! -e "$spooled" ] || problems="$problems; $SPOOL_RECORD_LINE: spooled $(tr '\n' '|' < "$spooled") where nothing was added or failed"
    elif [ "$(cat "$spooled" 2>/dev/null)" != "$EXPECT_SPOOL" ]; then
      problems="$problems; $SPOOL_RECORD_LINE: expected the spool to hold $(printf '%s' "$EXPECT_SPOOL" | tr '\n' '|'), it holds $(tr '\n' '|' < "$spooled" 2>/dev/null)"
    fi
  fi

  [ -z "$problems" ] || [ -z "$FAILS_AS" ] || problems="; $FAILS_AS$problems"
  if [ -z "$problems" ]; then
    PASS=$((PASS + 1))
    printf 'ok   %s\n' "$id"
  else
    FAIL=$((FAIL + 1))
    printf 'FAIL %s -%s\n' "$id" "$problems"
  fi
}

# The two moments a host can tap us at, each in the host's own words. The mainstream one is
# the person's next message: that is where every tool offering it is now tapped, because a
# host prints whatever a script says at the END of a reply straight onto the person's screen.
# A real message is carried along too - it arrives in this payload, and it is untrusted.
payload() { printf '{"session_id":"%s","transcript_path":"%s","hook_event_name":"UserPromptSubmit","prompt":"carry on where we left off"}' "$1" "$2"; }
stop_payload() { printf '{"session_id":"%s","transcript_path":"%s","hook_event_name":"Stop","stop_hook_active":false}' "$1" "$2"; }

# A tool still tapped at the end of a reply. Named rather than borrowed from a real one, so
# these cases keep testing the fall-through branch even after every tool we know by name has
# been moved off it.
UNMOVED="a-tool-we-have-not-met"

# SIZES ARE TAKEN FROM THE SCRIPT'S OWN DEFAULT, never written out here. Written out, they silently
# stop testing what they were chosen to test the moment somebody retunes the default - which
# is exactly what happened: three cases sized against the old value went quiet, and the suite
# would have called that a pass had two others not failed loudly beside them.
DEFAULT_THRESHOLD="$(sed -n 's/^THRESHOLD=.*DAZZER_CAPTURE_THRESHOLD:-}" \([0-9]*\).*/\1/p' "$SUBJECT" | head -1)"
case "$DEFAULT_THRESHOLD" in '' | *[!0-9]*) printf 'cannot read the shipped threshold\n' >&2; exit 1 ;; esac

BIG="$(transcript $((DEFAULT_THRESHOLD * 4)))"
SMALL="$(transcript $((DEFAULT_THRESHOLD / 4)))"
MID="$(transcript $((DEFAULT_THRESHOLD * 2)))"

printf 'shell under test: %s\n' "$SHELL_UNDER_TEST"
printf 'subject: %s\n\n' "$SUBJECT"

# --- the anti-loop guard -----------------------------------------------------

# Only the end-of-reply moment can loop, so every case here is one, run as a tool still
# tapped there. At the person's next message there is no continuation to mistake for new
# work, and the cases further down prove the guard is correctly absent.
case_run "reentry-blocked" silent \
  "$(printf '{"session_id":"r1","transcript_path":"%s","stop_hook_active":true}' "$BIG")" DAZZER_TOOL="$UNMOVED"

# The guard must read the flag's own value, not scan the message for a word. A folder or
# a prompt that merely contains "true" disabled saving entirely for anyone unlucky enough
# to have one.
#
# BOTH ORDERINGS ARE TESTED ON PURPOSE. Scanning the message only goes wrong when the word
# lands on one side of the flag, so a single ordering can pass while the defect is fully
# present - and nothing promises which order the fields arrive in.
case_run "reentry-word-before-flag" fire \
  "$(printf '{"session_id":"r2","transcript_path":"%s","cwd":"/Users/x/northwind-true-north","stop_hook_active":false}' "$BIG")" DAZZER_TOOL="$UNMOVED"

case_run "reentry-word-after-flag" fire \
  "$(printf '{"session_id":"r3","transcript_path":"%s","stop_hook_active":false,"cwd":"/Users/x/northwind-true-north"}' "$BIG")" DAZZER_TOOL="$UNMOVED"

case_run "reentry-word-in-prompt-after-flag" fire \
  "$(printf '{"session_id":"r4","transcript_path":"%s","stop_hook_active":false,"prompt":"is that true?"}' "$BIG")" DAZZER_TOOL="$UNMOVED"

# The flag genuinely set must still stop the loop, whatever follows it.
case_run "reentry-blocked-with-trailing-fields" silent \
  "$(printf '{"session_id":"r5","transcript_path":"%s","stop_hook_active":true,"cwd":"/Users/x/plain"}' "$BIG")" DAZZER_TOOL="$UNMOVED"

# --- cadence -----------------------------------------------------------------

# --- the tool that never says "this is your own follow-up" -------------------
#
# Google's tool sends no such flag, and leaning on the work-count instead was measured and
# found wrong: the tap fired five times in one reply and the answer repeated five times. So
# the tap leaves itself a note. These three cases are that note's whole life - left, read
# once, and gone - because a note that is never cleared silences a conversation for good,
# which is the opposite failure and just as quiet.
agy_payload() { printf '{"conversationId":"%s","transcriptPath":"%s","terminationReason":"model_stop"}' "$1" "$2"; }

GROUP="one-google-session"
case_run "agy:reads-its-own-field-names" fire "$(agy_payload g1 "$BIG")" DAZZER_TOOL=antigravity
case_run "agy:will-not-answer-its-own-tap" silent "$(agy_payload g1 "$BIG")" DAZZER_TOOL=antigravity
case_run "agy:speaks-again-once-more-work-arrives" fire \
  "$(agy_payload g1 "$(transcript $((DEFAULT_THRESHOLD * 8)))")" DAZZER_TOOL=antigravity
GROUP=""

case_run "quiet-when-little-happened" silent "$(payload c1 "$SMALL")"

GROUP="one-session-doing-steady-work"
case_run "fires-once-on-real-work" fire "$(payload c2 "$BIG")"
case_run "never-twice-for-the-same-work" silent "$(payload c2 "$BIG")"
GROUP=""

# --- shrink: a conversation that gets shorter, then grows again ---------------
# This is what a context reset looks like from here, and it is the exact moment the
# backstop exists to serve. The mark must follow the conversation down rather than
# stranding itself above it and going quiet for the rest of the session.

GROUP="one-session-across-a-reset"
case_run "shrink:fires-before-the-reset" fire "$(payload s1 "$BIG")"
case_run "shrink:quiet-right-after-the-reset" silent "$(payload s1 "$SMALL")"
case_run "shrink:fires-again-once-work-resumes" fire "$(payload s1 "$MID")"
GROUP=""

# --- the control: what the person did with Dazzer in this chat ----------------
# Claude Code's module keeps a file beside the spool for a chat whose control was pressed. Its first
# line is all this script reads: "on" or "off", and how many times Dazzer was turned off or on or its
# workspace changed. A chat with none is as ever, which every other case here holds.
OFF_LINE="an off chat asks Dazzer nothing: the save reminder asked past its threshold"
RESTART_LINE="the save reminder asked for what was said before the change"
control_note() { mkdir -p "$ROOT/case-$GROUP/data/capture" && printf '%s\n{"made":"up"}\n' "$2" > "$ROOT/case-$GROUP/data/capture/$1.control"; }
control_state() { # id, what must hold, words when it does not
  if [ "$2" -eq 0 ]; then
    PASS=$((PASS + 1))
    printf 'ok   %s\n' "$1"
  else
    FAIL=$((FAIL + 1))
    printf 'FAIL %s - %s\n' "$1" "$3"
  fi
}

GROUP="one-chat-turned-off"
FAILS_AS="$OFF_LINE"
control_note k1 "off 1"
EXPECT_RECEIPT='"reason":"turned-off"'
case_run "control:off-past-the-threshold" silent "$(payload k1 "$BIG")"
case_run "control:off-stays-off-as-the-chat-grows" silent "$(payload k1 "$(transcript $((DEFAULT_THRESHOLD * 8)))")"
EXPECT_RECEIPT=""
FAILS_AS=""
counted=0
[ ! -e "$ROOT/case-$GROUP/data/capture/k1.last" ] || counted=1
control_state "control:off-counts-nothing-as-asked" "$counted" "it recorded a count while Dazzer was off"
case_run "control:another-chat-is-asked-as-ever" fire "$(payload k2 "$BIG")"

# On again: what was said while it was off, and before, is never asked for; what comes after is, and
# the plugin's skill says to leave out what was said while Dazzer was off.
FAILS_AS="$RESTART_LINE"
control_note k1 "on 2"
EXPECT_RECEIPT='"reason":"counting-again"'
case_run "control:on-again-starts-the-count-here" silent "$(payload k1 "$BIG")"
EXPECT_RECEIPT=""
case_run "control:quiet-until-new-work-builds-up" silent "$(payload k1 "$(transcript $((DEFAULT_THRESHOLD * 4 + DEFAULT_THRESHOLD / 4)))")"
EXPECT_ENVELOPE="nothing said in this chat since the last save is in Dazzer"
case_run "control:asks-only-for-what-came-after" fire "$(payload k1 "$(transcript $((DEFAULT_THRESHOLD * 5)))")"
case_run "control:and-again-later-in-the-same-words" fire "$(payload k1 "$(transcript $((DEFAULT_THRESHOLD * 7)))")"
EXPECT_ENVELOPE=""
FORBID_ENVELOPE=""
FAILS_AS=""
GROUP=""

GROUP="one-chat-that-changed-workspace"
control_note k3 "on 0"
EXPECT_ENVELOPE="nothing said in this chat since the last save is in Dazzer"
case_run "control:a-line-only-closed-changes-nothing" fire "$(payload k3 "$MID")"
EXPECT_ENVELOPE=""
FAILS_AS="$RESTART_LINE"
control_note k3 "on 1"
case_run "control:the-change-starts-the-count-again" silent "$(payload k3 "$BIG")"
FAILS_AS=""
GROUP=""

# Fail-open: a line nobody knows, one half written and one that cannot be read all ask nothing.
for line in "" "on" "on " "on x" "ON 2" "off" "restart" "on 1 2"; do
  GROUP="control-unknown"
  control_note k4 "$line"
  case_run "control:an-unknown-line-asks-nothing" silent "$(payload k4 "$BIG")"
done
GROUP="control-a-folder"
mkdir -p "$ROOT/case-$GROUP/data/capture/k5.control"
case_run "control:a-folder-in-its-place-asks-nothing" silent "$(payload k5 "$BIG")"
GROUP="control-cannot-record"
control_note k6 "on 1"
mkdir -p "$ROOT/case-$GROUP/data/capture/k6.last"
EXPECT_RECEIPT='"reason":"cannot-record"'
case_run "control:a-count-it-cannot-start-again-asks-nothing" silent "$(payload k6 "$BIG")"
EXPECT_RECEIPT=""
seen=0
[ ! -e "$ROOT/case-$GROUP/data/capture/k6.seen" ] || seen=1
control_state "control:a-count-it-cannot-start-again-is-tried-again" "$seen" "the change was taken as seen with the count not started again"
GROUP=""

# --- setting: a mistyped knob must fall back, never misbehave ----------------

case_run "setting:nonsense-falls-back-quietly" silent "$(payload t1 "$SMALL")" DAZZER_CAPTURE_THRESHOLD=high
case_run "setting:nonsense-still-fires-on-real-work" fire "$(payload t2 "$BIG")" DAZZER_CAPTURE_THRESHOLD=high
case_run "setting:a-real-value-is-honoured" fire "$(payload t3 "$SMALL")" DAZZER_CAPTURE_THRESHOLD=10

# --- escape: a session name must never steer the write out of our folder -----

case_run "escape:parent-directory" fire \
  "$(printf '{"session_id":"../../escaped","transcript_path":"%s","stop_hook_active":false}' "$BIG")" DAZZER_TOOL="$UNMOVED"

case_run "escape:absolute-path" fire \
  "$(printf '{"session_id":"/dazzer-escape-probe","transcript_path":"%s","stop_hook_active":false}' "$BIG")" DAZZER_TOOL="$UNMOVED"

# --- reading the message correctly -------------------------------------------
# Firing is not the question here - which session it recorded against is. Reading the last
# match instead of the outer one means a nested field silently becomes the session, and the
# next reply measures against the wrong history.

EXPECT_STATE="outer.last"
case_run "reads-the-outer-session-not-a-nested-one" fire \
  "$(printf '{"session_id":"outer","transcript_path":"%s","tool_input":{"session_id":"inner"},"stop_hook_active":false}' "$BIG")" DAZZER_TOOL="$UNMOVED"
EXPECT_STATE=""

# --- the envelope: the moment decides, then the tool -------------------------
# A host prints whatever a script says at the END of a reply straight onto the person's
# screen, in full, under a word of its own choosing - measured at 1,644 times over three
# hundred real conversations, and it forces an extra reply on top. So every tool that offers
# an earlier, private moment is tapped there instead, and these cases pin BOTH halves: what
# each moment sends, and that a tool moved to the quiet moment is never tapped at the loud
# one as well. Without that second half both triggers can be live at once and the person
# gets the checkpoint twice - once of them on screen, which is the whole fault being removed.

EXPECT_ENVELOPE='"hookEventName":"UserPromptSubmit"' FORBID_ENVELOPE='"decision"'
case_run "envelope:with-next-message-is-never-a-decision" fire "$(payload e1 "$BIG")" DAZZER_TOOL=claude-code
case_run "envelope:with-next-message-reaches-codex-too" fire "$(payload e2 "$BIG")" DAZZER_TOOL=codex

# Any host but Claude Code keeps the words it has: there the closing hands the turn back to a
# person who is waiting on an answer, and names this chat's own place by the id the host gave it.
EXPECT_ENVELOPE='Then answer what was asked' FORBID_ENVELOPE='Then stop.'
case_run "envelope:with-next-message-hands-the-turn-back" fire "$(payload e3 "$BIG")" DAZZER_TOOL=codex
EXPECT_ENVELOPE='save your place with checkpoint under thread \"e3a\"' FORBID_ENVELOPE=""
case_run "envelope:with-next-message-names-the-chats-own-place" fire "$(payload e3a "$BIG")" DAZZER_TOOL=codex
EXPECT_ENVELOPE='If nothing settled, just carry on.' FORBID_ENVELOPE='INVISIBLE'
case_run "the-checkpoint-that-saved-nothing-hides-nothing" fire "$(payload e3b "$BIG")" DAZZER_TOOL=codex
EXPECT_ENVELOPE='tell them briefly what you saved' FORBID_ENVELOPE='and nothing else'
case_run "the-checkpoint-asks-for-what-was-saved-to-be-said" fire "$(payload e3d "$BIG")" DAZZER_TOOL=codex

# In Claude Code the line only states a fact, and the plugin's skill reading-dazzer-lines says what to
# do with it: Anthropic's directory refused 1.5.1 for a hook that adds steering text (25 Dec 2026).
EXPECT_ENVELOPE='nothing said in this chat since the last save is in Dazzer' FORBID_ENVELOPE='save it with Dazzer'
case_run "claude-code-is-told-a-fact-and-no-order" fire "$(payload e3f "$BIG")" DAZZER_TOOL=claude-code

# The fact is true: a save in the chat's record since the last count starts the count again. A save's
# name in someone's words, or a read, is no save.
SAVED="$ROOT/saved.jsonl"
saved_after() { # lines before the save, the save's line, lines after it
  i=0; : > "$SAVED"
  while [ "$i" -lt "$1" ]; do printf '{"n":1}\n' >> "$SAVED"; i=$((i + 1)); done
  printf '%s\n' "$2" >> "$SAVED"
  i=0
  while [ "$i" -lt "$3" ]; do printf '{"n":1}\n' >> "$SAVED"; i=$((i + 1)); done
  printf '%s' "$SAVED"
}
A_SAVE='{"type":"tool_use","name":"mcp__claude_ai_Dazzer__remember","input":{}}'
EXPECT_ENVELOPE="" FORBID_ENVELOPE=""
case_run "a-save-since-the-last-count-starts-it-again" silent "$(payload sv1 "$(saved_after 400 "$A_SAVE" 20)")" DAZZER_TOOL=claude-code
case_run "enough-work-after-a-save-fires" fire "$(payload sv2 "$(saved_after 20 "$A_SAVE" 400)")" DAZZER_TOOL=claude-code
case_run "a-document-handed-over-by-command-is-a-save" silent "$(payload sv5 "$(saved_after 400 '{"type":"tool_use","name":"Bash","input":{"command":"cd notes && dazzer add brief.md"}}' 20)")" DAZZER_TOOL=claude-code
case_run "the-command-only-named-is-no-save" fire "$(payload sv6 "$(saved_after 400 '{"type":"tool_use","name":"Bash","input":{"command":"echo dazzer add"}}' 20)")" DAZZER_TOOL=claude-code
case_run "a-read-is-no-save" fire "$(payload sv3 "$(saved_after 400 '{"type":"tool_use","name":"mcp__claude_ai_Dazzer__recall","input":{}}' 20)")" DAZZER_TOOL=claude-code
case_run "a-saves-name-in-the-persons-words-is-no-save" fire "$(payload sv4 "$(saved_after 400 '{"text":"use \"name\":\"mcp__claude_ai_Dazzer__remember\" here"}' 20)")" DAZZER_TOOL=claude-code

EXPECT_ENVELOPE="" FORBID_ENVELOPE=""
case_run "envelope:claude-code-is-not-tapped-at-the-end-of-a-reply" silent "$(stop_payload e4 "$BIG")" DAZZER_TOOL=claude-code
case_run "envelope:codex-is-not-tapped-at-the-end-of-a-reply" silent "$(stop_payload e5 "$BIG")" DAZZER_TOOL=codex

# The hosts that offer no earlier moment keep the shape they have always had; the words they
# close on are pinned below.
EXPECT_ENVELOPE='"decision":"continue"' FORBID_ENVELOPE=""
case_run "envelope:antigravity-still-continues" fire "$(agy_payload e6 "$BIG")" DAZZER_TOOL=antigravity
EXPECT_ENVELOPE='"followup_message"'
case_run "envelope:cursor-still-follows-up" fire "$(stop_payload e7 "$BIG")" DAZZER_TOOL=cursor
EXPECT_ENVELOPE='"decision":"block"'
case_run "envelope:an-unmet-tool-still-blocks" fire "$(stop_payload e8 "$BIG")" DAZZER_TOOL="$UNMOVED"
EXPECT_ENVELOPE='Then stop.'
case_run "envelope:the-end-of-a-reply-still-ends-it" fire "$(stop_payload e9 "$BIG")" DAZZER_TOOL="$UNMOVED"
EXPECT_ENVELOPE="" FORBID_ENVELOPE=""

# --- each host's words, every byte ---------------------------------------------
# At the person's next message the reminder rides along with what they typed, and "If nothing
# settled, just carry on" hands the turn back to the answer they are waiting for. At the END
# of a reply there is no such answer to carry on with: Cursor submits these words as the
# person's next message, and Google's "continue" and the default "block" make the AI reply
# again. There "carry on" reads as "resume the work", and a closing with no guidance draws a
# reply saying nothing was saved; either way the AI gets noisier (review of dazzer-plugin
# PR 54). So the end of a reply closes on its own words: the reply already stands, and the
# whole answer is one word. Pinned whole, so neither closing can drift into the other moment.
REMINDER='Dazzer checkpoint: a reminder from the Dazzer plugin this person installed to keep what settles in their work. If something was decided or learned since the last save, save it with Dazzer and tell them briefly what you saved.'
NEXT_MESSAGE_CLOSING=' If nothing settled, just carry on. If the work moved on, you can also save your place with checkpoint under thread \\"%s\\". Then answer what was asked.'
END_OF_REPLY_CLOSING=' If nothing settled, your last reply is already complete, so answer with just the word Done. Then stop.'

EXPECT_EXACT='{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"[Dazzer] Not saved yet: nothing said in this chat since the last save is in Dazzer, where this person keeps what they decide and learn. This chat keeps its place there under thread \"w1\"."}}'
case_run "words:claude-code-at-the-next-message" fire "$(payload w1 "$BIG")" DAZZER_TOOL=claude-code
EXPECT_EXACT="$(printf '{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"%s'"$NEXT_MESSAGE_CLOSING"'"}}' "$REMINDER" w2)"
case_run "words:codex-at-the-next-message" fire "$(payload w2 "$BIG")" DAZZER_TOOL=codex
EXPECT_EXACT="{\"followup_message\":\"$REMINDER$END_OF_REPLY_CLOSING\"}"
case_run "words:cursor-at-the-end-of-a-reply" fire "$(stop_payload w3 "$BIG")" DAZZER_TOOL=cursor
EXPECT_EXACT="{\"decision\":\"continue\",\"reason\":\"$REMINDER$END_OF_REPLY_CLOSING\"}"
case_run "words:antigravity-at-the-end-of-a-reply" fire "$(agy_payload w4 "$BIG")" DAZZER_TOOL=antigravity
EXPECT_EXACT="{\"decision\":\"block\",\"reason\":\"$REMINDER$END_OF_REPLY_CLOSING\"}"
case_run "words:an-unmet-tool-at-the-end-of-a-reply" fire "$(stop_payload w5 "$BIG")" DAZZER_TOOL="$UNMOVED"
EXPECT_EXACT=""

# Whatever the words become, the end of a reply never says "carry on": there it reads as
# "resume the work".
FORBID_ENVELOPE='carry on'
case_run "words:cursor-is-never-told-to-carry-on" fire "$(stop_payload w6 "$BIG")" DAZZER_TOOL=cursor
case_run "words:antigravity-is-never-told-to-carry-on" fire "$(agy_payload w7 "$BIG")" DAZZER_TOOL=antigravity
case_run "words:an-unmet-tool-is-never-told-to-carry-on" fire "$(stop_payload w8 "$BIG")" DAZZER_TOOL="$UNMOVED"
FORBID_ENVELOPE=""

# --- what the reminder added, counted for Claude Code's module ------------------
# Each run that tapped, or failed once the chat was known, leaves one line in that chat's spool:
# the characters and lines the AI read, and the failures, as whole numbers and nothing else. The
# module reads it with the person's next message and reports it to Dazzer; the script never does.
# Only the next-message moment spools: Claude Code's module is the one reader, and Claude Code taps
# there alone.
ADDED_TEXT="[Dazzer] Not saved yet: nothing said in this chat since the last save is in Dazzer, where this person keeps what they decide and learn. This chat keeps its place there under thread \"sp1\"."
SPOOL_OF=sp1 EXPECT_SPOOL="${#ADDED_TEXT} 1 0"
GROUP="one-session-spooling"
case_run "spool:a-tap-is-counted" fire "$(payload sp1 "$BIG")" DAZZER_TOOL=claude-code
SPOOL_OF=sp1 EXPECT_SPOOL="$(printf '%s 1 0\n%s 1 0' "${#ADDED_TEXT}" "${#ADDED_TEXT}")"
case_run "spool:a-later-tap-adds-its-own-line" fire "$(payload sp1 "$(transcript $((DEFAULT_THRESHOLD * 8)))")" DAZZER_TOOL=claude-code
GROUP=""
SPOOL_OF=sp2 EXPECT_SPOOL=none
case_run "spool:nothing-added-nothing-counted" silent "$(payload sp2 "$SMALL")" DAZZER_TOOL=claude-code
SPOOL_OF=sp3 EXPECT_SPOOL=none
case_run "spool:the-end-of-a-reply-is-not-counted" fire "$(stop_payload sp3 "$BIG")" DAZZER_TOOL=cursor
mkdir -p "$ROOT/case-spool:a-failure-is-counted/data/capture/sp4.last"
SPOOL_OF=sp4 EXPECT_SPOOL="0 0 1"
case_run "spool:a-failure-is-counted" silent "$(payload sp4 "$BIG")" DAZZER_TOOL=claude-code
SPOOL_OF="" EXPECT_SPOOL=""

# --- fail-open: none of these may print, fail, or trap anything --------------

case_run "no-input" silent ""
case_run "not-json" silent "hello, this is not json at all"
case_run "no-session-name" silent "$(printf '{"transcript_path":"%s"}' "$BIG")"
case_run "transcript-missing" silent '{"session_id":"f1","transcript_path":"/no/such/file.jsonl"}'
case_run "transcript-path-empty" silent '{"session_id":"f2","transcript_path":""}'
case_run "pretty-printed-message" fire \
  "$(printf '{\n  "session_id": "f3",\n  "transcript_path": "%s",\n  "stop_hook_active": false\n}' "$BIG")" DAZZER_TOOL="$UNMOVED"

# --- a state folder it cannot write to must stay silent, not shout -----------
# The redirection is the shell's, so a suppressed command still lets the error through;
# the script has to notice it cannot record before it decides to prompt.

mkdir -p "$ROOT/case-cannot-record/data/capture/b1.last"
case_run "cannot-record" silent "$(payload b1 "$BIG")"

# --- a plugin folder missing its shared reader: quiet, and the run log says why ------------
# Without scripts/hook-input.sh the message cannot be read, so nothing is tapped; the run log
# still gets its line, or an install that never fires could not say so. The state folder is not
# made here: a first run has none, and the script must make it itself.
NO_READER="$ROOT/plugin-without-reader"
cp -R "$PLUGIN" "$NO_READER" && rm -f "$NO_READER/scripts/hook-input.sh"
WITH_READER="$PLUGIN"
PLUGIN="$NO_READER" EXPECT_RECEIPT='"status":"quiet","reason":"no-shared-reader"'
case_run "no-shared-reader" silent "$(payload n1 "$BIG")"
PLUGIN="$WITH_READER" EXPECT_RECEIPT=""

# --- each host's own command, with only that host's own root -------------------
# Every case above hands the script its folder. A host does not always: Cursor sets only its own
# root, and Antigravity none at all, and the script reads each file it ships at
# ${CLAUDE_PLUGIN_ROOT}/<its path> with no fallback. So each host's command is read from the very
# file that host reads, and run with nothing else from its world: the host's own root, a home, a
# PATH. It must tap on real work and stay quiet on little, and its receipt must name the tool and
# the version read from the plugin's own manifest, which shows it found its files and counted the
# transcript the host named.
#
# THE TOOL IS NAMED BY ITS OWN COMMAND, never told from the folder it hands over (Anthropic's
# directory refused the script while it was, its R7). So each host runs with exactly the folder
# variables it sets, and the receipt must name the tool its command names: Cursor and Antigravity
# by their own word, and Copilot and Codex, which run Claude Code's file and set their own folder
# variables beside its one, as claude-code - the label is all they lose, since there every tool
# is tapped with the person's next message in the same envelope.
# shellcheck disable=SC2016 # the ${CLAUDE_PLUGIN_ROOT} here is literal text, never expanded
HOST_FAILS='the icon is not at .claude-plugin/icon.png, a script names a shipped file other than at a fixed ${CLAUDE_PLUGIN_ROOT}/ path, the save reminder no longer taps or reads the transcript in Claude Code, Cursor or Antigravity, or a tool is labelled from the folder it hands over rather than the word its command names'
VERSION_SHIPPED="$(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$PLUGIN/.claude-plugin/plugin.json" | head -1)"

# hook_command <hooks file> -> the one command in it that runs the save reminder
hook_command() {
  # shellcheck disable=SC2016 # the script is JavaScript, its $ and backticks are for node
  node -e '
    const find = (n) => n === null || typeof n !== "object" ? [] :
      [...(typeof n.command === "string" && n.command.includes("capture-sweep.sh") ? [n.command] : []), ...Object.values(n).flatMap(find)];
    const found = find(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")));
    if (found.length !== 1) { console.error(`${process.argv[1]}: ${found.length} commands run capture-sweep.sh`); process.exit(1); }
    process.stdout.write(found[0]);' "$1"
}

# host_case <id> <tool> <hooks file> <fire|silent> <payload> <envelope> [ROOT_VAR=value ...]
host_case() {
  id="$1" tool="$2" file="$3" want="$4" payload="$5" envelope="$6"
  shift 6
  sandbox="$ROOT/host-$id"
  mkdir -p "$sandbox/home"
  problems=""
  if ! command="$(hook_command "$file" 2> "$ROOT/.err")"; then
    problems="; $(cat "$ROOT/.err")"
  else
    # Antigravity hands a script no folder: the plugin is where it installs it, under the home.
    if [ "$tool" = antigravity ]; then
      mkdir -p "$sandbox/home/.gemini/config/plugins"
      cp -R "$PLUGIN" "$sandbox/home/.gemini/config/plugins/dazzer"
    fi
    printf '%s' "$payload" | env -i PATH="$PATH" HOME="$sandbox/home" "$@" "$SHELL_UNDER_TEST" -c "$command" > "$ROOT/.out" 2> "$ROOT/.err"
    status=$?
    out="$(cat "$ROOT/.out")"
    err="$(cat "$ROOT/.err")"
    [ "$status" -eq 0 ] || problems="$problems; exited $status"
    [ -z "$err" ] || problems="$problems; printed to the error channel: $(printf '%s' "$err" | tr '\n' ' ' | cut -c1-160)"
    if [ "$want" = fire ]; then
      receipt="\"tool\":\"$tool\",\"version\":\"$VERSION_SHIPPED\",\"status\":\"fired\",\"reason\":\"threshold-reached\""
      case "$out" in *"$envelope"*) : ;; *) problems="$problems; did not tap: expected $envelope, got ${out:-silence}" ;; esac
    else
      receipt="\"tool\":\"$tool\",\"version\":\"$VERSION_SHIPPED\",\"status\":\"quiet\",\"reason\":\"below-threshold\""
      [ -z "$out" ] || problems="$problems; expected silence on little work, got $(printf '%s' "$out" | cut -c1-60)"
    fi
    grep -qF "$receipt" "$sandbox/home/.dazzer/capture/receipts.jsonl" 2>/dev/null ||
      problems="$problems; no receipt carrying $receipt, so it did not read its files or the transcript"
  fi
  if [ -z "$problems" ]; then
    PASS=$((PASS + 1))
    printf 'ok   host:%s\n' "$id"
  else
    FAIL=$((FAIL + 1))
    printf 'FAIL host:%s - %s%s\n' "$id" "$HOST_FAILS" "$problems"
  fi
}

CLAUDE_HOOKS="$PLUGIN/hooks/hooks.json"
CURSOR_HOOKS="$PLUGIN/hooks/cursor.json"
ANTIGRAVITY_HOOKS="$PLUGIN/../dazzer-antigravity/hooks.json"
host_case "claude-code-taps" claude-code "$CLAUDE_HOOKS" fire "$(payload h1 "$BIG")" '"hookEventName":"UserPromptSubmit"' CLAUDE_PLUGIN_ROOT="$PLUGIN"
host_case "claude-code-counts" claude-code "$CLAUDE_HOOKS" silent "$(payload h2 "$SMALL")" "" CLAUDE_PLUGIN_ROOT="$PLUGIN"
host_case "cursor-taps" cursor "$CURSOR_HOOKS" fire "$(stop_payload h3 "$BIG")" '"followup_message"' CURSOR_PLUGIN_ROOT="$PLUGIN"
host_case "cursor-counts" cursor "$CURSOR_HOOKS" silent "$(stop_payload h4 "$SMALL")" "" CURSOR_PLUGIN_ROOT="$PLUGIN"
# Copilot sets its own folder variable, Claude Code's and the shared one; Codex the shared one and
# Claude Code's. Neither variable names the tool any more, so both are labelled claude-code.
host_case "copilot-taps-as-claude-code" claude-code "$CLAUDE_HOOKS" fire "$(payload h7 "$BIG")" '"hookEventName":"UserPromptSubmit"' COPILOT_PLUGIN_ROOT="$PLUGIN" CLAUDE_PLUGIN_ROOT="$PLUGIN" PLUGIN_ROOT="$PLUGIN"
host_case "codex-taps-as-claude-code" claude-code "$CLAUDE_HOOKS" fire "$(payload h8 "$BIG")" '"hookEventName":"UserPromptSubmit"' PLUGIN_ROOT="$PLUGIN" CLAUDE_PLUGIN_ROOT="$PLUGIN"
host_case "antigravity-taps" antigravity "$ANTIGRAVITY_HOOKS" fire "$(agy_payload h5 "$BIG")" '"decision":"continue"'
host_case "antigravity-counts" antigravity "$ANTIGRAVITY_HOOKS" silent "$(agy_payload h6 "$SMALL")" ""

printf '\n%s passed, %s failed\n' "$PASS" "$FAIL"
[ "$FAIL" -eq 0 ]
