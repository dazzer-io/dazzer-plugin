#!/bin/sh
# launch.test.sh - tests of the launcher, launch.sh, which runs a skill's program with the Python the
# plugin's finder finds: when given the fingerprint of the version Dazzer served, only when its bytes
# are that version; when given none, as it is.
#
# It writes invented programs in a temp place and runs the launcher as the plugin's module would,
# told --served and the fingerprint worked out here from the bytes the test wrote, or --unserved, and
# with no folder named: the launcher finds its own. The shell comes from outside
# (SHELL_UNDER_TEST), as in the other suites, and is named by its full path so a case can run it
# with a PATH of the test's own choosing. Run on Linux, macOS and Windows with Git Bash (Gates).
set -u
# The launcher is told nothing through its environment; a value left from outside would hide that.
unset SERVED_SHA256 CLAUDE_PLUGIN_ROOT

HERE="$(cd "$(dirname "$0")" && pwd)"
PLUGIN="$HERE/../plugins/dazzer"
SUBJECT="$PLUGIN/scripts/launch.sh"
SHELL_UNDER_TEST="$(command -v "${SHELL_UNDER_TEST:-sh}")"

ROOT="$(mktemp -d)"
ROOT="$(cd "$ROOT" && pwd -P)"
trap 'rm -rf "$ROOT"' EXIT

PASS=0
FAIL=0

MISMATCH="This program is not the version Dazzer served; it was not run."
NO_PYTHON="Python is not installed; install it from python.org, then try again."
NOT_PYTHON="Only Python programs run through the launcher in this release."

sha() {
  if command -v sha256sum > /dev/null 2>&1; then sha256sum < "$1"; else shasum -a 256 < "$1"; fi | cut -d' ' -f1
}

# told <sha>: the launcher's first words for that fingerprint, --unserved for none, in TOLD
told() {
  if [ -n "$1" ]; then TOLD="--served $1"; else TOLD="--unserved"; fi
}

# launch <sha> <args...>: the launcher run with that fingerprint; its exit code, output and error output in STATUS, $ROOT/.out, $ROOT/.err
launch() {
  told "$1"
  shift
  # shellcheck disable=SC2086 # the flag and its fingerprint are two words on purpose
  "$SHELL_UNDER_TEST" "$SUBJECT" $TOLD "$@" > "$ROOT/.out" 2> "$ROOT/.err"
  STATUS=$?
}

# verdict <id> <problems>
verdict() {
  if [ -z "$2" ]; then
    PASS=$((PASS + 1))
    printf 'ok   %s\n' "$1"
  else
    FAIL=$((FAIL + 1))
    printf 'FAIL %s%s\n' "$1" "$2"
  fi
}

# refused <id> <exit code> <sentence>: that exit, the sentence alone on the error output, and
# nothing printed, so the program, which prints whenever it runs, never ran
refused() {
  problems=""
  [ "$STATUS" -eq "$2" ] || problems="$problems; exited $STATUS, expected $2"
  [ ! -s "$ROOT/.out" ] || problems="$problems; the program ran and printed: $(tr '\n' ' ' < "$ROOT/.out" | cut -c1-120)"
  [ "$(cat "$ROOT/.err")" = "$3" ] || problems="$problems; said $(tr '\n' ' ' < "$ROOT/.err" | cut -c1-160)"
  verdict "$1" "$problems"
}

printf 'shell under test: %s\n' "$SHELL_UNDER_TEST"

# --- how it is stored ---------------------------------------------------------------------------

# A skill starts the launcher directly, `<plugin root>/scripts/launch.sh ...`, because Claude Code
# asks for approval at every `sh <file>` whatever allow rule is set. A direct call runs only with the
# executable bit, and a released copy carries the mode git stores, so the stored mode is read as well
# as the one on this disk.
STORED="$(git -C "$HERE/.." ls-files -s -- plugins/dazzer/scripts/launch.sh | cut -d' ' -f1)"
problems=""
[ "$STORED" = "100755" ] || problems="$problems; launch.sh is not stored executable: git stores mode ${STORED:-nothing}, expected 100755"
[ -x "$SUBJECT" ] || problems="$problems; launch.sh is not executable on this disk"
verdict "the-launcher-is-stored-executable" "$problems"

# The program: it prints each argument on a line, and exits with the code its first one names.
mkdir -p "$ROOT/way/scripts"
PROGRAM="$ROOT/way/scripts/count lanterns.py"
printf 'import sys\n\nfor word in sys.argv[1:]:\n    print(word)\nsys.exit(int(sys.argv[1]))\n' > "$PROGRAM"
SHA="$(sha "$PROGRAM")"

# --- what runs --------------------------------------------------------------------------------

launch "$SHA" lantern-check "scripts/count lanterns.py" "$PROGRAM" 0 "two words" "--flag"
problems=""
[ "$STATUS" -eq 0 ] || problems="$problems; exited $STATUS, expected 0: $(tr '\n' ' ' < "$ROOT/.err" | cut -c1-160)"
[ "$(tr -d '\r' < "$ROOT/.out")" = "$(printf '0\ntwo words\n--flag')" ] || problems="$problems; printed $(tr '\n' '|' < "$ROOT/.out" | cut -c1-200)"
[ ! -s "$ROOT/.err" ] || problems="$problems; wrote on its error output: $(tr '\n' ' ' < "$ROOT/.err" | cut -c1-120)"
verdict "the-version-served-runs-with-its-arguments-as-given" "$problems"

launch "$SHA" lantern-check "scripts/count lanterns.py" "$PROGRAM" 7
problems=""
[ "$STATUS" -eq 7 ] || problems="$problems; exited $STATUS, expected the program's own 7"
verdict "the-programs-own-exit-code-comes-back" "$problems"

# --- what is refused --------------------------------------------------------------------------

printf 'print("another version")\n' > "$ROOT/other.py"
launch "$(sha "$ROOT/other.py")" lantern-check "scripts/count lanterns.py" "$PROGRAM" 0
refused "another-versions-fingerprint-is-exit-3" 3 "$MISMATCH"

cp "$PROGRAM" "$ROOT/changed.py"
printf '# a line added on this computer\n' >> "$ROOT/changed.py"
launch "$SHA" lantern-check "scripts/count lanterns.py" "$ROOT/changed.py" 0
refused "a-program-changed-on-this-computer-is-exit-3" 3 "$MISMATCH"


launch "$SHA" lantern-check "scripts/count lanterns.py" "$ROOT/not-there.py" 0
refused "a-missing-file-is-exit-3" 3 "$MISMATCH"

printf 'echo ran\n' > "$ROOT/way/scripts/count.sh"
launch "$(sha "$ROOT/way/scripts/count.sh")" lantern-check scripts/count.sh "$ROOT/way/scripts/count.sh"
refused "a-program-that-is-not-python-is-exit-5" 5 "$NOT_PYTHON"

# --- with no fingerprint given, as for a program whose version the chat was not given -------------

launch "" lantern-check "scripts/count lanterns.py" "$ROOT/changed.py" 0 "two words"
problems=""
[ "$STATUS" -eq 0 ] || problems="$problems; exited $STATUS, expected 0: $(tr '\n' ' ' < "$ROOT/.err" | cut -c1-160)"
[ "$(tr -d '\r' < "$ROOT/.out")" = "$(printf '0\ntwo words')" ] || problems="$problems; printed $(tr '\n' '|' < "$ROOT/.out" | cut -c1-200)"
verdict "no-fingerprint-given-runs-the-program-as-it-is" "$problems"

launch "" lantern-check scripts/count.sh "$ROOT/way/scripts/count.sh"
refused "no-fingerprint-a-program-that-is-not-python-is-still-exit-5" 5 "$NOT_PYTHON"

# --- how it is told -----------------------------------------------------------------------------

# Told by its arguments alone: a fingerprint in the environment, as an older module set it, is not read.
SERVED_SHA256="$(sha "$ROOT/other.py")" "$SHELL_UNDER_TEST" "$SUBJECT" --unserved lantern-check "scripts/count lanterns.py" "$PROGRAM" 0 > "$ROOT/.out" 2> "$ROOT/.err"
STATUS=$?
problems=""
[ "$STATUS" -eq 0 ] || problems="$problems; exited $STATUS, expected 0, so a fingerprint in the environment was read: $(tr '\n' ' ' < "$ROOT/.err" | cut -c1-160)"
verdict "a-fingerprint-in-the-environment-is-not-read" "$problems"

# The folder named, as a host may name it, runs the same.
CLAUDE_PLUGIN_ROOT="$PLUGIN" "$SHELL_UNDER_TEST" "$SUBJECT" --served "$SHA" lantern-check "scripts/count lanterns.py" "$PROGRAM" 0 > "$ROOT/.out" 2> "$ROOT/.err"
STATUS=$?
problems=""
[ "$STATUS" -eq 0 ] || problems="$problems; exited $STATUS, expected 0: $(tr '\n' ' ' < "$ROOT/.err" | cut -c1-160)"
[ "$(tr -d '\r' < "$ROOT/.out")" = "0" ] || problems="$problems; printed $(tr '\n' '|' < "$ROOT/.out" | cut -c1-120)"
verdict "with-the-plugins-folder-named-it-runs-the-same" "$problems"

# Anything but --served <sha256> or --unserved first: one line of use, exit 2, and nothing run.
# Each case is named, then its words, split on the bar: the old call with no flag, --served alone,
# --served with an empty fingerprint, another flag, and nothing at all.
for words in "no-flag|lantern-check|scripts/count lanterns.py|$PROGRAM|0" "served-alone|--served" "served-empty|--served||lantern-check|scripts/count lanterns.py|$PROGRAM|0" "another-flag|--other|lantern-check|scripts/count lanterns.py|$PROGRAM|0" "nothing"; do
  old_ifs="$IFS"
  IFS='|'
  # shellcheck disable=SC2086 # each case's words, split on the bar on purpose
  set -- $words
  IFS="$old_ifs"
  name="$1"
  shift
  "$SHELL_UNDER_TEST" "$SUBJECT" "$@" > "$ROOT/.out" 2> "$ROOT/.err"
  STATUS=$?
  problems=""
  [ "$STATUS" -eq 2 ] || problems="$problems; exited $STATUS, expected 2"
  [ ! -s "$ROOT/.out" ] || problems="$problems; the program ran and printed: $(tr '\n' ' ' < "$ROOT/.out" | cut -c1-120)"
  case "$(cat "$ROOT/.err")" in "use: "*) : ;; *) problems="$problems; its error output is not one line of use: $(tr '\n' ' ' < "$ROOT/.err" | cut -c1-160)" ;; esac
  [ "$(wc -l < "$ROOT/.err" | tr -d ' ')" = "1" ] || problems="$problems; its use is not one line"
  verdict "not-told-served-or-unserved-is-exit-2-and-runs-nothing: $name" "$problems"
done

# --- which Python ------------------------------------------------------------------------------

# The Windows store's python3 stand-in answers nothing; the stand-in folder also holds the hashing
# tool, called by its full path, and a python that is the real one, so only skipping the stand-in
# runs the program.
# shellcheck disable=SC1091 # the finder the launcher reads, linted on its own
. "$PLUGIN/scripts/find-python.sh"
REAL="$(command -v "$PYTHON")"
HASHER="$(command -v sha256sum || command -v shasum)"
mkdir -p "$ROOT/stand-in"
printf '#!/bin/sh\nexit 0\n' > "$ROOT/stand-in/python3"
printf '#!/bin/sh\nexec "%s" "$@"\n' "$HASHER" > "$ROOT/stand-in/${HASHER##*/}"
printf '#!/bin/sh\nexec "%s" %s "$@"\n' "$REAL" "$PYTHON_ARG" > "$ROOT/stand-in/python"
chmod +x "$ROOT/stand-in/python3" "$ROOT/stand-in/python" "$ROOT/stand-in/${HASHER##*/}"
PATH="$ROOT/stand-in" "$SHELL_UNDER_TEST" "$SUBJECT" --served "$SHA" lantern-check "scripts/count lanterns.py" "$PROGRAM" 0 > "$ROOT/.out" 2> "$ROOT/.err"
STATUS=$?
problems=""
[ "$STATUS" -eq 0 ] || problems="$problems; exited $STATUS, expected 0: $(tr '\n' ' ' < "$ROOT/.err" | cut -c1-160)"
[ "$(tr -d '\r' < "$ROOT/.out")" = "0" ] || problems="$problems; printed $(tr '\n' '|' < "$ROOT/.out" | cut -c1-120), so the stand-in that answers nothing was taken for Python"
verdict "a-python3-that-answers-nothing-is-passed-over" "$problems"

# No Python 3 at all: only the stand-in and the hashing tool.
mkdir -p "$ROOT/no-python"
cp "$ROOT/stand-in/python3" "$ROOT/no-python/python3"
cp "$ROOT/stand-in/${HASHER##*/}" "$ROOT/no-python/${HASHER##*/}"
chmod +x "$ROOT/no-python/python3" "$ROOT/no-python/${HASHER##*/}"
PATH="$ROOT/no-python" "$SHELL_UNDER_TEST" "$SUBJECT" --served "$SHA" lantern-check "scripts/count lanterns.py" "$PROGRAM" 0 > "$ROOT/.out" 2> "$ROOT/.err"
STATUS=$?
refused "no-python-found-is-exit-4-and-says-how-to-install-it" 4 "$NO_PYTHON"

PATH="$ROOT/no-python" "$SHELL_UNDER_TEST" "$SUBJECT" --unserved lantern-check "scripts/count lanterns.py" "$PROGRAM" 0 > "$ROOT/.out" 2> "$ROOT/.err"
STATUS=$?
refused "no-fingerprint-no-python-found-is-still-exit-4" 4 "$NO_PYTHON"

printf '\n%d passed, %d failed\n' "$PASS" "$FAIL"
[ "$FAIL" -eq 0 ]
