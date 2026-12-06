#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
way_files.py - prints each file of a skill folder with the fingerprint of its bytes (its
SHA-256) and its size, so a skill's files can be sent to their Dazzer each with its
fingerprint. A model cannot work a SHA-256 out, and one it types is made up: it copies what
this program prints. It reads only; it never writes a file.

HOW TO RUN (from the folder root; on Windows write "python" or "py" where it says "python3")
  python3 tools/way_files.py <folder>
  for instance:
  python3 tools/way_files.py work/<run>/skill

WHAT IT DOES
  Walks <folder> and every folder under it, following no link. An entry whose name starts
  with a dot is passed over with everything under it (only names inside the walk are read
  so: <folder> itself may lie under a dot folder). Every other entry is taken or refused. It
  is refused when it is a link; when it is neither a plain file nor a folder; when it cannot
  be opened; when its name is not UTF-8; or, for a file, when its bytes hold a zero byte or
  are not UTF-8 text. Nothing under a refused folder is looked at. A file of no bytes is
  taken. It answers one question, whether <folder> is a folder of plain text files, and
  says which entries are not, never why.

WHAT IT PRINTS
  One line per file, sorted by the path's UTF-8 bytes, as JSON:
    {"path": "references/notes.md", "sha256": "<64 lowercase hex digits>", "bytes": 1234}
  the path relative to <folder>, with forward slashes on every system; the fingerprint and
  the size of the file's bytes as they are on disk.

HOW IT FAILS
  exit 0  every file printed
  exit 1  nothing printed on standard output, and on the error output the line
          "not a skill folder: <folder as typed>": when <folder> is a link, is not a folder,
          cannot be listed or holds no file that is taken; when an entry is refused, that
          line is followed by one line per refused entry, two spaces and its path (a name
          that is not UTF-8 written with backslash escapes), sorted
  exit 2  no folder given, or more than one: one line of use

NEEDS
  Python 3.8 or later; nothing else.
"""
# @purpose Prints each file of a skill folder with the fingerprint of its bytes and its size, for a skill's files sent to their Dazzer.
import hashlib
import json
import os
import sys

sys.dont_write_bytecode = True


def shown(path):
    """A path as printed: a name that is not UTF-8 written with backslash escapes."""
    return os.fsencode(path).decode("utf-8", "backslashreplace")


def walk(top, rel, taken, refused):
    """Adds each file under top to taken and each refused entry to refused; False when top cannot be listed."""
    try:
        with os.scandir(top) as it:
            entries = list(it)
    except OSError:
        return False
    for e in entries:
        if e.name.startswith("."):
            continue
        path = rel + e.name
        try:
            os.fsencode(e.name).decode("utf-8")
            # a Windows junction is a link too; is_junction is there from Python 3.12
            if e.is_symlink() or getattr(e, "is_junction", lambda: False)():
                refused.append(path)
                continue
            if e.is_dir(follow_symlinks=False):
                if not walk(e.path, path + "/", taken, refused):
                    refused.append(path)
                continue
            if not e.is_file(follow_symlinks=False):
                refused.append(path)
                continue
            with open(e.path, "rb") as f:
                data = f.read()
            if b"\0" in data:
                refused.append(path)
                continue
            data.decode("utf-8")
        except (OSError, UnicodeError):
            refused.append(path)
            continue
        taken.append((path, hashlib.sha256(data).hexdigest(), len(data)))
    return True


def main(argv):
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="backslashreplace")
        except Exception:
            pass
    if len(argv) != 1:
        sys.stderr.write("use: python3 tools/way_files.py <folder>\n")
        return 2
    arg = argv[0]
    said = "not a skill folder: %s\n" % arg
    seps = os.sep + (os.altsep or "")
    if os.path.islink(arg.rstrip(seps) or arg) or not os.path.isdir(arg):
        sys.stderr.write(said)
        return 1
    taken, refused = [], []
    if not walk(arg, "", taken, refused):
        sys.stderr.write(said)
        return 1
    if refused:
        lines = sorted(("  " + shown(p) for p in refused), key=lambda s: s.encode("utf-8"))
        sys.stderr.write(said + "".join(l + "\n" for l in lines))
        return 1
    if not taken:
        sys.stderr.write(said)
        return 1
    for path, sha, size in sorted(taken, key=lambda t: t[0].encode("utf-8")):
        sys.stdout.write(json.dumps({"path": path, "sha256": sha, "bytes": size}, ensure_ascii=False) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
