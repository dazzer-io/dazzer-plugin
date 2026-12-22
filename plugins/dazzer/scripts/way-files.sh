#!/bin/sh
# way-files.sh - prints each file of a skill folder with the fingerprint of its bytes and its
# size, one JSON line a file, by running the plugin's way_files.py with the Python 3 the plugin's
# finder finds, from its own folder when none is named. Run as: sh <the plugin's folder>/scripts/way-files.sh <folder>
# It exits as way_files.py does (0 every file printed, 1 not a skill folder, 2 no folder or two),
# and 4 when no Python 3 is installed.
finder="${CLAUDE_PLUGIN_ROOT}/scripts/find-python.sh"
program="${CLAUDE_PLUGIN_ROOT}/scripts/way_files.py"
# With no plugin folder named, both are the ones shipped beside this script, its folder cut at
# either separator, as a Windows path is written with backslashes.
if [ ! -f "$finder" ] || [ ! -f "$program" ]; then
  finder="${0%[/\\]*}/find-python.sh"
  program="${0%[/\\]*}/way_files.py"
fi
# shellcheck disable=SC1090 # the finder ships beside this script, and the lint reads it on its own
. "$finder"
if [ -z "$PYTHON" ]; then
  echo "Python is not installed; install it from python.org, then try again." >&2
  exit 4
fi
if [ -n "$PYTHON_ARG" ]; then
  exec "$PYTHON" "$PYTHON_ARG" "$program" "$@"
fi
exec "$PYTHON" "$program" "$@"
