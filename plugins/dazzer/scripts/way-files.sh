#!/bin/sh
# way-files.sh - prints each file of a skill folder with the fingerprint of its bytes and its
# size, one JSON line a file, by running the plugin's way_files.py with the Python 3 the plugin's
# finder finds. Run as: sh <the plugin's folder>/scripts/way-files.sh <folder>
# It exits as way_files.py does (0 every file printed, 1 not a skill folder, 2 no folder or two),
# and 4 when no Python 3 is installed.
# shellcheck disable=SC1091 # the finder ships beside this script, and the lint reads it on its own
. "${CLAUDE_PLUGIN_ROOT}/scripts/find-python.sh"
if [ -z "$PYTHON" ]; then
  echo "Python is not installed; install it from python.org, then try again." >&2
  exit 4
fi
if [ -n "$PYTHON_ARG" ]; then
  exec "$PYTHON" "$PYTHON_ARG" "${CLAUDE_PLUGIN_ROOT}/scripts/way_files.py" "$@"
fi
exec "$PYTHON" "${CLAUDE_PLUGIN_ROOT}/scripts/way_files.py" "$@"
