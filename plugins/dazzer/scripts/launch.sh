#!/bin/sh
# launch.sh - runs one program of a skill, only as the version Dazzer served when it is given one.
# Run as: <the plugin's folder>/scripts/launch.sh (or after sh) <skill key> <path in the skill> <file> [arguments]
# The plugin's module sets SERVED_SHA256 to the SHA-256 of that version, from the core the
# plugin carries or from Dazzer's answer for the person's own skill, and names the plugin's folder;
# for a program whose version the chat was not given it sets SERVED_SHA256 empty, and the bytes are
# not checked. It proves which bytes run, never what they do, and asks nothing.
# It exits 3 when a fingerprint is given and the bytes differ, 4 when no Python 3 is installed, 5 for
# a file that is not a Python program, and otherwise as the program exits.
file="${3:-}"
got=""
if [ -n "${SERVED_SHA256:-}" ] && [ -f "$file" ]; then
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
if [ -n "${SERVED_SHA256:-}" ] && { [ -z "$got" ] || [ "$got" != "$SERVED_SHA256" ]; }; then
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
# shellcheck disable=SC1091 # the finder ships beside this script, and the lint reads it on its own
. "${CLAUDE_PLUGIN_ROOT}/scripts/find-python.sh"
if [ -z "$PYTHON" ]; then
  echo "Python is not installed; install it from python.org, then try again." >&2
  exit 4
fi
shift 3
if [ -n "$PYTHON_ARG" ]; then
  exec "$PYTHON" "$PYTHON_ARG" "$file" "$@"
fi
exec "$PYTHON" "$file" "$@"
