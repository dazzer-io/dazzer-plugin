# hook-input.sh - reads a hook's input, for capture-sweep.sh and own-place.sh, which load it and
# hold the input in INPUT. Everything a host hands a script is untrusted: a field is read by its name
# and its value, never by scanning the input for a word, and a value that becomes a name is flattened.
# shellcheck disable=SC2154

# The first string value for this key, honouring backslash escapes. awk rather than a pattern over
# the whole input, because a pattern takes the last match and a nested field became the session.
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

# The flag's own value, true or false.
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

# A value from the input as a plain name, the chat's thread or a file's name: no separator or
# parent-folder step survives, nothing can close a quote, and no "@" can open it.
fence_name() {
  printf '%s' "$1" | tr -c 'A-Za-z0-9._-' '_' | cut -c1-64
}
