#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
fill_format.py - fills a format they settled (an email they send again and again) word for
word from the values of its slots, and checks that a draft holds no word outside them. Their
format is one card in their Dazzer; its body is every word of it as they write it, with each
part that changes from one customer to the next a named slot. This program changes nothing
but the slots: it adds no word, drops no word and moves no line. It reads only; it never
writes a file.

HOW TO RUN (through Dazzer's launcher, which runs only the version Dazzer served; the
file is the voice way's scripts/fill_format.py)
  sh <plugin root>/scripts/launch.sh voice scripts/fill_format.py <format file> <values file>
  sh <plugin root>/scripts/launch.sh voice scripts/fill_format.py <format file> --check <draft file>
  It needs nothing beside it: every helper it uses is in this one file.

THE FORMAT, ITS SLOTS AND THE VALUES
  The format file is the card's body as their Dazzer holds it, written to a file unchanged.
  A slot is [[name]]: two square brackets, a name made of letters of any alphabet, digits,
  spaces and hyphens, and two closing brackets ([[customer name]], [[שם הלקוח]], [[item-1]]).
  Every [[ in a format opens a slot, so a slot left unfilled is a blank, and a draft holding
  one is never ready. The same slot may stand in several places; each gets the same value.
  The values file is a JSON object of slot name to its text:
    {"customer name": "Noa Sample", "job": "the garden wall", "amount": "4,200"}
  A slot alone on its line may take a value of several lines (a list of items); a slot
  among the format's own words takes a value of one line.

WHAT IT DOES
  fill     prints the format with each slot replaced by its value, and nothing else: every
           other character as the format holds it, its line endings included. It refuses,
           and prints no draft, when any slot has no value or an empty one, when the values
           name something that is no slot of the format (words outside its slots are not
           added), when a value holds [[, is not text, or runs over lines in a slot that
           shares its line, when the format has no slot, and when a [[ in it opens no slot.
           Every problem is listed, one line each, in one run.
  --check  reads a draft (one that was copied, edited or typed out) against the format. It
           matches when the draft is the format with each slot filled by some text, line
           endings, spaces at the ends of lines and empty lines at the very end aside. Any
           other difference departs from it: a line added (a Subject line, a greeting), a
           sentence padded, a word changed, a line left out, a slot left empty or as its
           marker. It names the first line of the format the draft departs from. It cannot
           tell whether a slot's text is right, only that the words around it are theirs.

WHAT IT PRINTS
  fill     the draft alone, on standard output; a refusal goes to the error output, one
           line per problem, starting REFUSED:, and standard output stays empty
  --check  one line: MATCHES ..., or DEPARTS from the format at its line N: "<that line>"
           (or after its last line, when the draft goes on past it)

HOW IT FAILS
  exit 0  filled: the draft printed; --check: the draft matches the format
  exit 1  --check: the draft departs from the format (the line says where)
  exit 2  refused, one line per problem, and no draft: a slot with no value or an empty one,
          a value for a name that is no slot, a value holding [[, not text or of several
          lines in a slot that shares its line, a name given twice, a format with no slot or
          with a [[ that opens no slot, a values file that is not a JSON object, wrong
          arguments (a values file and --check together, or neither)
  exit 3  a file cannot be read: not there, a folder, empty, not UTF-8 text. Nothing printed
          on standard output.
  exit 4  an unexpected fault in the program. Do not use anything it printed.

NEEDS
  Python 3.8 or later; nothing else.
"""
# @purpose Fills a settled format word for word from the values of its [[slot]] markers, refusing any word outside its slots, and checks that a draft is the format with only its slots filled.
import argparse
import json
import os
import sys
import traceback
import unicodedata

sys.dont_write_bytecode = True

# The exit codes, the same in every program of Dazzer's ways.
EXIT_CLEAN, EXIT_FLAGGED, EXIT_REFUSED, EXIT_UNREADABLE, EXIT_FAULT = 0, 1, 2, 3, 4

OPEN, CLOSE = "[[", "]]"
SHOWN = 160          # the most characters of a line or a path a message shows


def shown(text, limit=SHOWN):
    """Text from a file as a message shows it: on one line, every control or invisible
    character as a <U+XXXX> mark, cut short with ... at the end."""
    out = []
    for ch in str(text):
        if unicodedata.category(ch) in ("Cc", "Cf", "Zl", "Zp"):
            out.append("<U+%04X>" % ord(ch))
        else:
            out.append(ch)
    t = "".join(out)
    return t if len(t) <= limit else t[:limit] + "..."


def read_text(path, what):
    """(text, None) for a file read as UTF-8 text, or (None, why it cannot be read)."""
    if not os.path.exists(path):
        return None, "the %s %s is not there" % (what, shown(path))
    if os.path.isdir(path):
        return None, "the %s %s is a folder, not a file" % (what, shown(path))
    try:
        with open(path, "rb") as fh:
            data = fh.read()
    except OSError as e:
        return None, "the %s %s could not be opened (%s)" % (what, shown(path), e.strerror or e)
    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError:
        return None, "the %s %s is not UTF-8 text: save it as UTF-8 and run again" % (what, shown(path))
    if text == "":
        return None, "the %s %s is empty" % (what, shown(path))
    return text, None


def good_name(name):
    """A slot's name: letters of any alphabet (with their marks), digits, spaces and hyphens,
    holding at least one letter or digit."""
    seen = False
    for ch in name:
        kind = unicodedata.category(ch)[0]
        if kind in "LN":
            seen = True
        elif kind != "M" and ch not in " -":
            return False
    return seen


def line_at(text, i):
    """The number of the line position i is on, a line ending being \\r\\n, \\r or \\n."""
    return text.count("\n", 0, i) + text.count("\r", 0, i) - text.count("\r\n", 0, i) + 1


def end_of_line(text, i):
    ends = [k for k in (text.find("\n", i), text.find("\r", i)) if k >= 0]
    return min(ends) if ends else len(text)


def slots_in(text):
    """The slots of a text, in order, each (start, end, name); and each [[ that opens no
    slot, as (line, what stands there)."""
    found, bad = [], []
    i = text.find(OPEN)
    while i >= 0:
        j = text.find(CLOSE, i + len(OPEN))
        stop = end_of_line(text, i)
        if j >= 0 and j < stop and good_name(text[i + len(OPEN):j]):
            found.append((i, j + len(CLOSE), text[i + len(OPEN):j]))
            i = text.find(OPEN, j + len(CLOSE))
            continue
        cut = j + len(CLOSE) if 0 <= j < stop else stop
        bad.append((line_at(text, i), text[i:cut]))
        i = text.find(OPEN, i + len(OPEN))
    return found, bad


def format_problems(text):
    """The slots of a format, and the refusal of each fault in it."""
    found, bad = slots_in(text)
    problems = ['line %d of the format holds "%s", which is not a slot: a slot is [[name]], its '
                'name made of letters, digits, spaces and hyphens' % (n, shown(what, 60))
                for n, what in bad]
    if not found and not bad:
        problems.append("the format has no slot ([[name]]), so there is nothing to fill: check that "
                        "it is the card's body, its customer parts marked as slots")
    return found, problems


def alone_on_line(text, start, end):
    """Is the slot at start..end the whole of its line (spaces after it aside)?"""
    begin = max(text.rfind("\n", 0, start), text.rfind("\r", 0, start)) + 1
    return begin == start and text[end:end_of_line(text, end)].strip() == ""


class Pairs(list):
    """A JSON object as it was written, its names in order, a name given twice kept twice."""


def read_values(text, path):
    """The values as (names in order, name -> value), or the refusals."""
    try:
        data = json.loads(text, object_pairs_hook=Pairs)
    except ValueError as e:
        where = " (line %d, column %d: %s)" % (e.lineno, e.colno, e.msg) if hasattr(e, "lineno") else ""
        return None, None, ["the values file %s is not JSON%s" % (shown(path), where)]
    if not isinstance(data, Pairs):
        return None, None, ["the values file %s is not a JSON object of slot names to their text, "
                            'like {"customer name": "..."}' % shown(path)]
    order, vals, twice = [], {}, []
    for name, value in data:
        if name in vals:
            if name not in twice:
                twice.append(name)
            continue
        order.append(name)
        vals[name] = value
    return order, vals, ["the values file names [[%s]] twice: give each slot one value" % shown(name, 60)
                         for name in twice]


def value_problems(text, found, order, vals, path):
    """The refusal of each slot without a good value, and of each value for no slot."""
    problems, names, shares = [], [], {}
    for start, end, name in found:
        if name not in names:
            names.append(name)
        if not alone_on_line(text, start, end):
            shares.setdefault(name, line_at(text, start))
    for name in names:
        tag = "[[%s]]" % shown(name, 60)
        if name not in vals:
            problems.append("the slot %s has no value in %s" % (tag, shown(path)))
            continue
        value = vals[name]
        if not isinstance(value, str):
            problems.append("the value of %s is not text: give it as a JSON string" % tag)
        elif value.strip() == "":
            problems.append("the slot %s has an empty value: give it their text" % tag)
        elif OPEN in value:
            problems.append('the value of %s holds "[[", which would leave a blank in the draft' % tag)
        elif name in shares and ("\n" in value or "\r" in value):
            problems.append("the value of %s runs over more than one line, and its slot shares line %d "
                            "of the format with other words: a value of several lines needs a slot "
                            "alone on its line" % (tag, shares[name]))
    if names:
        for name in order:
            if name not in names:
                problems.append('"%s" is no slot of the format, so its words are not added: the draft '
                                "holds only the format's words and its slots' values (its slots: %s)"
                                % (shown(name, 60), ", ".join("[[%s]]" % shown(n, 60) for n in names)))
    return problems


def fill(text, found, vals):
    out, last = [], 0
    for start, end, name in found:
        out.append(text[last:start])
        out.append(vals[name])
        last = end
    out.append(text[last:])
    return "".join(out)


# ---- the check ------------------------------------------------------------------------------

def lines_of(text):
    """The lines of a text as the check compares them: any line ending, no spaces at the end of
    a line, no empty lines at the very end."""
    lines = [line.rstrip() for line in text.replace("\r\n", "\n").replace("\r", "\n").split("\n")]
    while lines and lines[-1] == "":
        lines.pop()
    return lines


def units_of(lines):
    """Each line of the format as the check reads it: ("slot", n, line, None) for a slot alone on
    its line, which takes one or more lines of the draft; ("words", n, line, [the words between
    its slots]) for a line with slots among its words, which takes one line; ("same", n, line,
    None) for a line without a slot, which the draft must hold as it is."""
    units = []
    for n, line in enumerate(lines, 1):
        found, _bad = slots_in(line)
        if len(found) == 1 and found[0][0] == 0 and found[0][1] == len(line):
            units.append(("slot", n, line, None))
        elif found:
            parts, last = [], 0
            for start, end, _name in found:
                parts.append(line[last:start])
                last = end
            parts.append(line[last:])
            units.append(("words", n, line, parts))
        else:
            units.append(("same", n, line, None))
    return units


def first_word(text, i):
    """The first place at or after i that is not a space, or -1."""
    for k in range(i, len(text)):
        if not text[k].isspace():
            return k
    return -1


def fits(parts, line):
    """Is the line these words with each slot between them filled by some text? Only the
    earliest place each run of words can stand matters: a slot can always take more."""
    if not line.startswith(parts[0]):
        return False
    at = len(parts[0])
    last = len(parts) - 1
    for k in range(1, last + 1):
        word = first_word(line, at)
        if word < 0:
            return False
        if k < last:
            hit = line.find(parts[k], word + 1)
            if hit < 0:
                return False
            at = hit + len(parts[k])
        else:
            return len(line) - len(parts[k]) >= word + 1 and line.endswith(parts[k])
    return True


def departs(units, lines):
    """None when the draft's lines are the format filled; otherwise where it departs: ("at", the
    unit it cannot get past) or ("after", the number of the format's last line, the draft line
    that goes on). The places the draft can stand at after each line of the format are kept
    together, so a slot that may take one line or five is never guessed. A draft line holding
    [[ can stand for nothing: no line of a format holds [[ outside a slot."""
    bar = next((j for j, line in enumerate(lines) if OPEN in line), len(lines))
    draft = lines[:bar]
    n = len(draft)
    places = {0}
    for unit in units:
        kind, _num, line, parts = unit
        if kind == "slot":
            start = min(places)
            word = next((j for j in range(start, n) if draft[j].strip()), None)
            places = set(range(word + 1, n + 1)) if word is not None else set()
        elif kind == "same":
            places = set(j + 1 for j in places if j < n and draft[j] == line)
        else:
            places = set(j + 1 for j in places if j < n and fits(parts, draft[j]))
        if not places:
            return ("at", unit)
    if len(lines) in places:
        return None
    nxt = min(places)
    return ("after", units[-1][1], lines[nxt] if nxt < len(lines) else "")


def check(fmt_text, draft_text):
    """(exit code, the one line the check prints)."""
    units = units_of(lines_of(fmt_text))
    lines = lines_of(draft_text)
    where = departs(units, lines)
    slots = sum(len(slots_in(line)[0]) for _k, _n, line, _p in units)
    if where is None:
        return 0, "MATCHES the format: word for word, only its %d slot(s) filled" % slots
    if where[0] == "after":
        said = ('DEPARTS from the format after its last line, line %d: the draft goes on with "%s"'
                % (where[1], shown(where[2])))
    else:
        kind, num, line, _parts = where[1]
        if kind == "slot":
            said = "DEPARTS from the format at its line %d: %s is not filled" % (num, line)
        elif line == "":
            said = "DEPARTS from the format at its line %d: an empty line, not there as it is written" % num
        else:
            said = ('DEPARTS from the format at its line %d: "%s" is not there %s'
                    % (num, shown(line), "as it is written" if kind == "same" else "with its slots filled"))
        before = units.index(where[1]) - 1
        if before >= 0 and units[before][0] == "slot":
            said += " (after %s on line %d)" % (units[before][2], units[before][1])
    bar = next((j for j, text in enumerate(lines) if OPEN in text), None)
    if bar is not None:
        at = lines[bar].find(OPEN)
        close = lines[bar].find(CLOSE, at)
        blank = lines[bar][at:close + len(CLOSE)] if close >= 0 else lines[bar][at:]
        said += '; the draft\'s line %d holds a blank, "%s"' % (bar + 1, shown(blank, 60))
    return 1, said


# ---- the command ----------------------------------------------------------------------------

def say(lines, mark):
    for line in lines:
        sys.stderr.write("%s: %s\n" % (mark, line))


def main():
    p = argparse.ArgumentParser(prog="fill_format.py", allow_abbrev=False,
                                description="Fill a settled format from the values of its [[slot]] "
                                            "markers, or check a draft against it.")
    p.add_argument("format", help="the format file: the card's body as their Dazzer holds it")
    p.add_argument("values", nargs="?", help="the values file: a JSON object of slot name to text")
    p.add_argument("--check", metavar="DRAFT", help="check a draft against the format instead")
    args = p.parse_args()

    if args.values is not None and args.check is not None:
        say(["give a values file to fill the format, or --check with a draft, not both"], "REFUSED")
        return EXIT_REFUSED
    if args.values is None and args.check is None:
        say(["give a values file to fill the format, or --check with a draft to check"], "REFUSED")
        return EXIT_REFUSED

    other = (args.values, "values file") if args.check is None else (args.check, "draft")
    fmt_text, why_fmt = read_text(args.format, "format")
    other_text, why_other = read_text(other[0], other[1])
    unread = [why for why in (why_fmt, why_other) if why]
    if unread:
        say(unread, "UNREADABLE")
        return EXIT_UNREADABLE

    found, problems = format_problems(fmt_text)
    if args.check is not None:
        if problems:
            say(problems, "REFUSED")
            return EXIT_REFUSED
        code, said = check(fmt_text, other_text)
        sys.stdout.write(said + "\n")
        return code

    order, vals, refused = read_values(other_text, args.values)
    if vals is None:
        say(problems + refused, "REFUSED")
        return EXIT_REFUSED
    problems += refused + value_problems(fmt_text, found, order, vals, args.values)
    if problems:
        say(problems, "REFUSED")
        return EXIT_REFUSED

    draft = fill(fmt_text, found, vals)
    if check(fmt_text, draft)[0] != 0:
        # the fill and the check read slots the same way, so this is the program's own fault
        raise RuntimeError("the filled draft does not pass the format's own check")
    sys.stdout.flush()
    sys.stdout.buffer.write(draft.encode("utf-8"))
    sys.stdout.buffer.flush()
    return EXIT_CLEAN


def run_main(main):
    """Run main() and turn anything that goes wrong into a plain message and an exit code: a
    fault in the program is exit 4, never 1 (which means "departs") and never a bare traceback."""
    for stream in (sys.stdout, sys.stderr):     # Hebrew on a Windows console would crash otherwise
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass
    try:
        if os.environ.get("DAZZER_SELFTEST_CRASH") == "1":
            # used only by the program's test, to prove that a fault exits 4
            raise RuntimeError("a fault planted by the self-test (DAZZER_SELFTEST_CRASH=1)")
        code = main()
    except KeyboardInterrupt:
        sys.stderr.write("stopped\n")
        code = 130
    except Exception as e:
        where = ""
        tb = traceback.extract_tb(sys.exc_info()[2])
        if tb:
            where = " at %s line %d" % (os.path.basename(tb[-1].filename), tb[-1].lineno)
        sys.stderr.write("ERROR: an unexpected fault in the program stopped it (%s: %s%s). This is "
                         "a fault in the program, not in the file. Do not use anything this "
                         "run printed.\n" % (type(e).__name__, e, where))
        code = EXIT_FAULT
    sys.exit(code or 0)


if __name__ == "__main__":
    run_main(main)
