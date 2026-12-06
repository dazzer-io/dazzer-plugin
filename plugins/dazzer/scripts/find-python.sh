#!/bin/sh
# find-python.sh - read in by the plugin's programs to find a Python 3 that really runs.
# It sets PYTHON to the first of python3, py -3 and python whose version answer names Python 3,
# and PYTHON_ARG to the argument that one needs (-3 for py), or leaves PYTHON empty when none
# does. The Windows store's python3 stand-in answers nothing, so it is passed over.
# shellcheck disable=SC2034 # read by the programs that read this finder in
PYTHON=""
# shellcheck disable=SC2034 # read by the programs that read this finder in
PYTHON_ARG=""
for candidate in python3 py python; do
  command -v "$candidate" >/dev/null 2>&1 || continue
  if [ "$candidate" = "py" ]; then
    said="$("$candidate" -3 --version 2>&1)"
  else
    said="$("$candidate" --version 2>&1)"
  fi
  case "$said" in
    "Python 3"*)
      PYTHON="$candidate"
      if [ "$candidate" = "py" ]; then PYTHON_ARG="-3"; fi
      break
      ;;
  esac
done
