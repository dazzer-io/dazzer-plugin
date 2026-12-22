#!/bin/sh
# way-files.test.sh - tests of the skill folder's manifest program, way-files.sh, which runs
# way_files.py with the Python the plugin's finder finds. The cases of the original manifest program's
# tests, one for one, and one more: no Python found.
#
# It builds invented folders in a temp place (its real path, so no folder above a test folder is
# a link) and runs the program as a person's AI would, with no folder named: the program finds its
# own. Every fingerprint and size is worked out
# here from the bytes the test wrote, never taken from the program. The shell comes from outside
# (SHELL_UNDER_TEST), as in the other suites, and is named by its full path so a case can run it
# with a PATH that holds no Python.
set -u
# The program is told nothing through its environment; a folder left named from outside would hide that.
unset CLAUDE_PLUGIN_ROOT

HERE="$(cd "$(dirname "$0")" && pwd)"
PLUGIN="$HERE/../plugins/dazzer"
SUBJECT="$PLUGIN/scripts/way-files.sh"
SHELL_UNDER_TEST="$(command -v "${SHELL_UNDER_TEST:-sh}")"

ROOT="$(mktemp -d)"
ROOT="$(cd "$ROOT" && pwd -P)"
trap 'rm -rf "$ROOT"' EXIT

PASS=0
FAIL=0
COUNTER=0

# run <args...>: the program run as a command; its exit code, output and error output in STATUS, $ROOT/.out, $ROOT/.err
run() {
  "$SHELL_UNDER_TEST" "$SUBJECT" "$@" > "$ROOT/.out" 2> "$ROOT/.err"
  STATUS=$?
}

# folder: a new empty folder in the temp place, in FOLDER
folder() {
  COUNTER=$((COUNTER + 1))
  FOLDER="$ROOT/f$COUNTER"
  mkdir -p "$FOLDER"
}

# put <relative path> <printf format>: a file of exactly those bytes in FOLDER
put() {
  mkdir -p "$(dirname "$FOLDER/$1")"
  # shellcheck disable=SC2059 # the format is the bytes the test means to write
  printf -- "$2" > "$FOLDER/$1"
}

sha() {
  if command -v sha256sum > /dev/null 2>&1; then sha256sum "$1"; else shasum -a 256 "$1"; fi | cut -d' ' -f1
}

# line <relative path>: the line the program must print for that file, worked out from its bytes
line() {
  printf '{"path": "%s", "sha256": "%s", "bytes": %s}\n' "$1" "$(sha "$FOLDER/$1")" "$(wc -c < "$FOLDER/$1" | tr -d ' ')"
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

# printed <id> <expected output>: exit 0, exactly that output, and nothing on the error output
printed() {
  problems=""
  [ "$STATUS" -eq 0 ] || problems="$problems; exited $STATUS, expected 0: $(tr '\n' ' ' < "$ROOT/.err" | cut -c1-160)"
  [ "$(tr -d '\r' < "$ROOT/.out")" = "$2" ] || problems="$problems; printed $(tr '\n' '|' < "$ROOT/.out" | cut -c1-300), expected $(printf '%s' "$2" | tr '\n' '|')"
  [ ! -s "$ROOT/.err" ] || problems="$problems; wrote on its error output: $(tr '\n' ' ' < "$ROOT/.err" | cut -c1-120)"
  verdict "$1" "$problems"
}

# refused <id> <folder> <entries...>: exit 1, nothing printed, and exactly the refusal lines on the error output
refused() {
  id="$1"
  top="$2"
  shift 2
  printf 'not a skill folder: %s\n' "$top" > "$ROOT/.want"
  for entry in "$@"; do printf '  %s\n' "$entry" >> "$ROOT/.want"; done
  run "$top"
  problems=""
  [ "$STATUS" -eq 1 ] || problems="$problems; exited $STATUS, expected 1"
  [ ! -s "$ROOT/.out" ] || problems="$problems; printed on its output: $(tr '\n' ' ' < "$ROOT/.out" | cut -c1-120)"
  cmp -s "$ROOT/.err" "$ROOT/.want" || problems="$problems; its error output is $(tr '\n' '|' < "$ROOT/.err"), expected $(tr '\n' '|' < "$ROOT/.want")"
  verdict "$id" "$problems"
}

printf 'shell under test: %s\n' "$SHELL_UNDER_TEST"

# --- what it prints ---------------------------------------------------------------------------

folder
put "references/notes.md" '# notes\n\327\251\327\234\327\225\327\235, a line in two alphabets\n'
put "SKILL.md" '---\nname: zz-skill\ndescription: a made-up skill\n---\nbody\n'
put "b.txt" 'plain words\r\nwith a Windows line end\r\n'
put ".hidden" 'never printed\n'
run "$FOLDER"
printed "three-files-sorted-each-with-its-bytes-fingerprint-and-size" "$(line SKILL.md; line b.txt; line references/notes.md)"

# The plugin's folder named, as a host may name it, prints the same.
CLAUDE_PLUGIN_ROOT="$PLUGIN" "$SHELL_UNDER_TEST" "$SUBJECT" "$FOLDER" > "$ROOT/.out" 2> "$ROOT/.err"
STATUS=$?
printed "with-the-plugins-folder-named-it-prints-the-same" "$(line SKILL.md; line b.txt; line references/notes.md)"

folder
put "SKILL.md" 'x\n'
put ".cache/kept.md" 'y\n'
put ".cache/deeper/also.md" 'z\n'
run "$FOLDER"
printed "nothing-under-a-dot-folder-is-printed" "$(line SKILL.md)"

folder
put ".work/skill/SKILL.md" 'x\n'
put ".work/skill/references/a.md" 'a\n'
TOP="$FOLDER"
FOLDER="$TOP/.work/skill"
run "$FOLDER"
printed "a-folder-given-through-a-dot-folder-has-its-files-printed" "$(line SKILL.md; line references/a.md)"

folder
put "SKILL.md" 'x\n'
put "empty.md" ''
run "$FOLDER"
problems=""
[ "$STATUS" -eq 0 ] || problems="$problems; exited $STATUS, expected 0"
tr -d '\r' < "$ROOT/.out" | grep -qxF "$(line empty.md)" || problems="$problems; no line for the empty file: $(tr '\n' '|' < "$ROOT/.out")"
case "$(line empty.md)" in *'"bytes": 0}') : ;; *) problems="$problems; the empty file's line does not say its size is 0" ;; esac
verdict "a-file-of-no-bytes-is-printed-with-size-0" "$problems"

# --- what it refuses --------------------------------------------------------------------------

folder
put "SKILL.md" 'x\n'
put "data.txt" 'a\000b\n'
refused "a-file-with-a-zero-byte-is-refused" "$FOLDER" "data.txt"

folder
put "SKILL.md" 'x\n'
put "old.txt" 'caf\351\n'
refused "a-file-that-is-not-utf-8-is-refused" "$FOLDER" "old.txt"

folder
OUTSIDE="$FOLDER"
put "elsewhere.md" 'outside\n'
put "sub/inner.md" 'inner\n'
folder
put "SKILL.md" 'x\n'
ln -s "$OUTSIDE/elsewhere.md" "$FOLDER/linked.md"
refused "a-link-to-a-file-is-refused" "$FOLDER" "linked.md"
folder
put "SKILL.md" 'x\n'
ln -s "$OUTSIDE/sub" "$FOLDER/references"
refused "a-link-to-a-folder-is-refused-and-nothing-under-it-named" "$FOLDER" "references"

folder
put "zz.txt" '\000'
put "SKILL.md" 'x\n'
put "aa/old.txt" '\377\376\n'
refused "two-refused-entries-come-sorted" "$FOLDER" "aa/old.txt" "zz.txt"

# --- what is not a skill folder ---------------------------------------------------------------

folder
put "SKILL.md" 'x\n'
REAL="$FOLDER"
folder
put ".only" 'x\n'
ONLY_DOT="$FOLDER"
ln -s "$REAL" "$ROOT/linked-folder"
for arg in "$ROOT/not-there" "$ONLY_DOT" "$ROOT/linked-folder" "$ROOT/linked-folder/"; do
  refused "not-a-skill-folder: ${arg#"$ROOT"/}" "$arg"
done

# --- how it is run ----------------------------------------------------------------------------

for args in "" "a b"; do
  # shellcheck disable=SC2086 # each case's words, split on purpose
  run $args
  problems=""
  [ "$STATUS" -eq 2 ] || problems="$problems; exited $STATUS, expected 2"
  [ ! -s "$ROOT/.out" ] || problems="$problems; printed on its output"
  case "$(cat "$ROOT/.err")" in "use: "*) : ;; *) problems="$problems; its error output is not one line of use: $(tr '\n' ' ' < "$ROOT/.err")" ;; esac
  verdict "no-folder-or-two-is-exit-2: [$args]" "$problems"
done

# No Python 3 on the PATH, only the Windows store's stand-in, which answers nothing.
mkdir -p "$ROOT/no-python"
printf '#!/bin/sh\nexit 0\n' > "$ROOT/no-python/python3"
chmod +x "$ROOT/no-python/python3"
folder
put "SKILL.md" 'x\n'
PATH="$ROOT/no-python" "$SHELL_UNDER_TEST" "$SUBJECT" "$FOLDER" > "$ROOT/.out" 2> "$ROOT/.err"
STATUS=$?
problems=""
[ "$STATUS" -eq 4 ] || problems="$problems; exited $STATUS, expected 4"
[ ! -s "$ROOT/.out" ] || problems="$problems; printed on its output"
[ "$(cat "$ROOT/.err")" = "Python is not installed; install it from python.org, then try again." ] || problems="$problems; said $(tr '\n' ' ' < "$ROOT/.err")"
verdict "no-python-found-is-exit-4-and-says-how-to-install-it" "$problems"

printf '\n%d passed, %d failed\n' "$PASS" "$FAIL"
[ "$FAIL" -eq 0 ]
