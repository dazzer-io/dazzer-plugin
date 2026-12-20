#!/bin/sh
# launch.sh - runs one program of a skill, only as the version Dazzer served when it is given one.
# Run as: <the plugin's folder>/scripts/launch.sh (or after sh) --served <SHA-256> <skill key> <path in the skill> <file> [arguments]
# or, for a program whose version the chat was not given: <the plugin's folder>/scripts/launch.sh --unserved <skill key> <path in the skill> <file> [arguments]
# The plugin's module adds the first words, from Dazzer's answer for the person's own skill: the
# SHA-256 of the version served, or --unserved, and then the bytes are not checked. They are told
# apart right after the launcher, so a rule a person saves for one never covers the other. It finds
# its own folder when none is named. It proves which bytes run, never what they do, and asks nothing.
# It exits 2 when told neither, 3 when a fingerprint is given and the bytes differ, 4 when no Python 3
# is installed, 5 for a file that is not a Python program, and otherwise as the program exits.
if [ "${1:-}" = "--served" ] && [ -n "${2:-}" ]; then
  served="$2"
  shift 2
elif [ "${1:-}" = "--unserved" ]; then
  served=""
  shift
else
  echo "use: launch.sh --served <SHA-256> <skill key> <path in the skill> <file> [arguments], or launch.sh --unserved <skill key> <path in the skill> <file> [arguments]" >&2
  exit 2
fi
file="${3:-}"
got=""
if [ -n "$served" ] && [ -f "$file" ]; then
  # Read on standard input, so no file name reaches the tool's own output to be escaped.
  if command -v sha256sum >/dev/null 2>&1; then
    got="$(sha256sum < "$file")"
    got="${got%% *}"
  elif command -v shasum >/dev/null 2>&1; then
    got="$(shasum -a 256 < "$file")"
    got="${got%% *}"
  elif command -v openssl >/dev/null 2>&1; then
    got="$(openssl dgst -sha256 < "$file")"
    got="${got##* }"
  fi
fi
if [ -n "$served" ] && { [ -z "$got" ] || [ "$got" != "$served" ]; }; then
  echo "This program is not the version Dazzer served; it was not run." >&2
  exit 3
fi
case "$file" in
  *.py) : ;;
  *)
    echo "Only Python programs run through the launcher in this release." >&2
    exit 5
    ;;
esac
finder="${CLAUDE_PLUGIN_ROOT}/scripts/find-python.sh"
# With no plugin folder named, the finder is the one shipped beside this script, its folder cut at
# either separator, as a Windows path is written with backslashes.
[ -f "$finder" ] || finder="${0%[/\\]*}/find-python.sh"
# shellcheck disable=SC1090 # the finder ships beside this script, and the lint reads it on its own
. "$finder"
if [ -z "$PYTHON" ]; then
  echo "Python is not installed; install it from python.org, then try again." >&2
  exit 4
fi
shift 3
if [ -n "$PYTHON_ARG" ]; then
  exec "$PYTHON" "$PYTHON_ARG" "$file" "$@"
fi
exec "$PYTHON" "$file" "$@"
