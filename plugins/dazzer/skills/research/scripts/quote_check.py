#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
quote_check.py - read each cited source again and mark whether the exact quote is in it,
so that no claim of a research run rests on a model's word alone.

HOW TO RUN (through Dazzer's launcher, which runs only the version Dazzer served; the file is
the research way's scripts/quote_check.py, and it needs nothing beside it)
  sh <plugin root>/scripts/launch.sh research scripts/quote_check.py <facts file>
  sh <plugin root>/scripts/launch.sh research scripts/quote_check.py <facts file> --out <checked file>
  sh <plugin root>/scripts/launch.sh research scripts/quote_check.py <facts file> --from-file P-03=<saved page>
  sh <plugin root>/scripts/launch.sh research scripts/quote_check.py <facts file> --no-web
  sh <plugin root>/scripts/launch.sh research scripts/quote_check.py <facts file> --only P-03 P-07

THIS FOLDER
  The folder the program is run from, the working folder of the session that runs it, wherever
  the program itself is kept: its sources, its saved copies and its output are inside it.

ARGUMENTS
  FACTS.jsonl            one fact per line, as a JSON object. It uses "id", "source" and
                         "quote" and keeps every other key as it is, nested ones included.
                         "source" is an https:// address, a path to a file inside this folder
                         (inbox/..., work/...), or "conversation <date>".
  --out FILE             where the marked facts go (default: FACTS.checked.jsonl beside the
                         facts file). Always a .jsonl file inside this folder; never over the
                         facts file, and never over a file this program did not write.
  --from-file ID=PATH    for the fact ID, read the copy of the page they saved at PATH (inside
                         this folder) and do not contact its address at all. For a page their
                         network blocks, a page behind a sign-in, a PDF too large to fetch.
  --no-web               fetch nothing: check the sources inside the folder (and saved
                         copies) only. Web facts are marked not_checked.
  --only ID [ID ...]     check only these ids. The others are marked not_checked.

WHAT IT PRINTS
  One line per fact, in the order of the file: its mark, its id, its source and the reason.
  Then one count line, worded the same every time so a page can carry it as it is:
    quote check of 12 fact(s) on 2026-10-11: found 9, missing 1, capped 0, unreachable 1, not checkable 1
  (the day is the UTC day of the check; ", not checked N" follows only when --no-web or
  --only left facts out). Then the file it wrote, the host names it looked up, and every
  address it contacted, in order, redirects included, each with the answer it got.

WHAT IT WRITES
  The output file only: each fact as read, plus "quote_check" (the mark) and, when its source
  was read, "fetched_at" (UTC). A mark or a fetched_at that came in with a fact is dropped:
  the marks are this run's own. The facts file is never changed.

THE MARKS
  quote_found     the quote is in the source's text
  quote_missing   the source was read whole and the quote is not there; or the quote is under
                  15 characters, over 2,000, or holds fewer than 8 letters and digits (the
                  source is then not read)
  capped_missing  only the first 2 MB were read and the quote is not in them
  unreachable     the source could not be read: no network, a status other than 200, more
                  than 5 redirects, time ran out, a redirect to a refused address, a page cut
                  off half way, a file that is not there, or a kind it cannot read (a PDF
                  without pdfplumber; a workbook, a picture or any other file that is not a
                  text source)
  not_checkable   the source is "conversation <date>": their own words cannot be re-read
  not_checked     left out of this run by --no-web or --only

HOW IT FAILS (a source that could not be read is never "missing", and never "found")
  exit 0  clean: every fact is quote_found. The output file is written.
  exit 1  done, with gaps: at least one fact has another mark. Each is listed with its reason.
          The output file is written.
  exit 2  refused: wrong arguments; a line that is not a JSON object, lacks "id", "source" or
          "quote", or is over 100,000 characters; an id used twice; or a source on the
          refusal list below. Every line is checked before the first request and every
          refused line is listed in one pass, with its line number and the reason. One
          refusal refuses the run: no page is fetched and nothing is written.
  exit 3  unreadable: the facts file is missing, empty or not UTF-8; or not one web source
          could be read at all (no network, a blocking proxy, every page gone). The check did not run: nothing
          is written, and that is never "0 missing".
  exit 4  an unexpected fault in the tool. Nothing it printed may be used.

NEEDS
  Python 3.8 or later and nothing else. PDFs are read only when the pdfplumber library is
  installed. Web sources need access to the public pages cited; nothing else is contacted.

WHAT IT REFUSES (exit 2, before any request; the same rules hold for every redirect, where a
refused address makes the fact unreachable and is not contacted)
  - any scheme but https (no http, ftp, file, data), and a web address with no https:// in front
  - a local path that leads, as written or with links followed, outside this folder, or into
    .dazzer/, .claude/ or .git/; and any path on a network share. A path that leads outside
    is refused by how it is written: the place it names is not touched
  - an address with a user name or a password in it, or a port other than 443
  - an address written as an IP number in any notation; "localhost"; a host name of one label;
    names ending in .localhost .local .internal .home.arpa .lan .test .localdomain .corp .home
    .intranet .private; a name that is not a well-formed host name
  - a host that leads to a loopback, private, shared, link-local, multicast or reserved
    address, IPv4 or IPv6: every name is looked up before the first request, every answer is
    checked, and the connection goes to the address that was checked
  - an address longer than 500 characters, or with a query part longer than 200
  - more than 40 web sources in one run, or more than 10 on one host
  - an output file outside this folder, or a facts file on a network share
  The host names of sources that pass every written rule are looked up even on a run that is
  refused, so that one run lists everything that must change; a name is never looked up for an
  address that was refused as written, or when the run is over its limits.
  A fact given with --from-file is read from the saved copy; its address is not contacted,
  so the address rules do not apply to it. The copy itself must be inside this folder.

HOW IT ASKS
  GET only, https only, port 443 only. No cookies, no referrer, no sign-in of any kind, no
  credentials to a site or to a proxy. User agent "dazzer-tools quote_check.py". 20 seconds
  and 2 MB per source, redirects included; at most 5 redirects. The quote, the claim and the
  id are never sent anywhere: the comparison happens on this computer. If a proxy is set on
  the computer the connection goes through it, after the name was looked up and checked here;
  a name that cannot be looked up here is not handed to the proxy. Pages are other people's
  words: the program only looks for a quote in them and acts on nothing they say.
  It has no flag, no setting and no environment variable of its own that loosens any of this. The computer's own settings still apply to it as to any
  program: the proxy the computer is set to use, and the certificates the computer trusts.
  Whoever sets those decides which server answers; the rules above are still applied here.

HOW IT COMPARES
  A web page's text is taken in one pass whose time grows only with the page's length, the
  way a browser cuts a page into tags and text. Scripts, styles and the other blocks a
  browser does not show as text (noscript, iframe and their like) are dropped with all they
  hold, and a quote cannot join across the gap; comments are dropped; entities are decoded;
  a tag that sits inside a line (bold, a link) leaves nothing, every other tag leaves a
  space. Raised and lowered signs (a footnote mark, an exponent) are kept apart by a space,
  so that a footnote mark is never read as a digit of the number before it; a quote that
  would be there only with such signs glued on is quote_missing, and the reason says so.
  Other text types are read as text. Both texts are then made uniform and the quote must
  appear exactly, case kept: Unicode NFC, ligatures opened, curly quotes and dashes (the
  minus sign too) to plain ones, soft hyphens and signs of no width out, runs of white space
  to one space; for Hebrew, gershayim to ", geresh to ', maqaf to -, vowel points and
  direction marks out. Each fold maps a sign to the same sign in another spelling; none can
  bridge missing words, and no letter is ever changed.

WHAT IT CANNOT KNOW
  That the quote supports the claim, or that the page is right. Whether a page drawn by
  scripts in the browser holds the text: such a page reads as quote_missing, and so does a
  site that hands a program another page than it shows a browser (a consent or sign-in
  wall); the count of characters read, printed with the mark, is the hint. Whether a reader
  of the page sees the words: text the page hides by its styling still counts as its text.
  What the page says tomorrow: sources change, so the day of the check is part of the
  result. A name inside a longer word, shortened, in another word order, transliterated or
  in look-alike letters is not recognised; a figure or a sentence from their files in an
  address is not recognised at all. A private network that uses public addresses inside is
  not told apart from the internet.
"""
# @purpose Read each cited source again and mark whether the exact quote is in it, so that no claim of a research run rests on a model's word alone.
import argparse
import codecs
import datetime
import html
import http.client
import io
import ipaddress
import json
import os
import re
import socket
import ssl
import stat
import sys
import tempfile
import threading
import time
import traceback
import unicodedata
import urllib.parse
import urllib.request
import zlib

sys.dont_write_bytecode = True

# The exit codes, the same in every program of Dazzer's ways.
EXIT_CLEAN, EXIT_FLAGGED, EXIT_REFUSED, EXIT_UNREADABLE, EXIT_FAULT = 0, 1, 2, 3, 4


class ToolError(Exception):
    """A failure said in plain words. code is the exit code (2: refused input)."""
    code = EXIT_REFUSED

    def __init__(self, message, code=None):
        Exception.__init__(self, message)
        if code is not None:
            self.code = code


class Unreadable(ToolError):
    """A file could not be read at all. This is never the same as an empty one."""
    code = EXIT_UNREADABLE


def optional(name):
    """An optional library, or None when it is not installed."""
    try:
        return __import__(name)
    except Exception:
        return None


def utc_now():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def run_main(main):
    """Run main() and turn a ToolError into a plain message and its exit code. Anything else that
    goes wrong is a fault in the program: exit 4, never 1 ("done, with gaps"), never a bare
    traceback."""
    for stream in (sys.stdout, sys.stderr):     # Hebrew on a Windows console would crash otherwise
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass
    try:
        code = main()
    except ToolError as e:
        sys.stderr.write("ERROR: %s\n" % e)
        code = e.code
    except KeyboardInterrupt:
        sys.stderr.write("stopped\n")
        code = 130
    except Exception as e:
        where = ""
        tb = traceback.extract_tb(sys.exc_info()[2])
        if tb:
            where = " at %s line %d" % (os.path.basename(tb[-1].filename), tb[-1].lineno)
        sys.stderr.write("ERROR: an unexpected fault in the tool stopped it (%s: %s%s). This is "
                         "a fault in the program, not in the file. Do not use anything this "
                         "run printed or wrote.\n" % (type(e).__name__, e, where))
        code = EXIT_FAULT
    sys.exit(code or 0)

LIMIT_SECONDS = 20                  # one source: every redirect and the whole body
CAP_BYTES = 2 * 1024 * 1024         # the most of one source that is read
MAX_REDIRECTS = 5
MAX_SOURCES = 40                    # web sources in one run
MAX_PER_HOST = 10
MAX_ADDRESS = 500                   # characters in one address
MAX_QUERY = 200                     # characters in its query part
MIN_QUOTE = 15
MIN_LETTERS = 8                     # letters and digits a quote must hold
MAX_QUOTE = 2000
MAX_LINE = 100000                   # characters in one line of the facts file
LOCAL_PDF_BYTES = 20 * 1024 * 1024  # a PDF inside the folder is read whole, up to this
USER_AGENT = "dazzer-tools quote_check.py"

FOUND, MISSING, CAPPED, UNREACHABLE, NOT_CHECKABLE, NOT_CHECKED = (
    "quote_found", "quote_missing", "capped_missing", "unreachable", "not_checkable",
    "not_checked")
MARKS = (FOUND, MISSING, CAPPED, UNREACHABLE, NOT_CHECKABLE, NOT_CHECKED)

NEVER_READ = (".dazzer", ".claude", ".git")
LOCAL_SUFFIXES = (".localhost", ".local", ".internal", ".home.arpa", ".lan", ".test",
                  ".localdomain", ".corp", ".home", ".intranet", ".private")


class _Refuse(Exception):
    """This source is on the refusal list. The text says why, in plain words."""


class _Unreachable(Exception):
    """This source could not be read. The text says why, in plain words."""


class _TimeUp(Exception):
    """The time for one source ran out."""


# ----------------------------------------------------------------------------
# the fold: both texts made uniform before the exact search
# ----------------------------------------------------------------------------

_BARRIER = chr(0xFFFF)  # stands where a block of the page was dropped; no quote can hold it
_SPACES = re.compile(r"\s+")


def _fold_table():
    table = {}
    for cp, plain in ((0xFB00, "ff"), (0xFB01, "fi"), (0xFB02, "fl"), (0xFB03, "ffi"),
                      (0xFB04, "ffl"), (0xFB05, "st"), (0xFB06, "st"),
                      (0xFB4F, chr(0x05D0) + chr(0x05DC))):
        table[cp] = plain                                   # ligatures opened
    for cp in (0x2018, 0x2019, 0x201A, 0x201B, 0x05F3):     # curly single quotes, geresh
        table[cp] = "'"
    for cp in (0x201C, 0x201D, 0x201E, 0x201F, 0x05F4):     # curly double quotes, gershayim
        table[cp] = '"'
    for cp in (0x2010, 0x2011, 0x2012, 0x2013, 0x2014, 0x2015, 0x2212, 0x05BE):
        table[cp] = "-"                                     # dashes, the minus sign, maqaf
    gone = [0x00AD]                                         # soft hyphen
    gone += list(range(0x0591, 0x05BE)) + [0x05BF, 0x05C1, 0x05C2, 0x05C4, 0x05C5, 0x05C7]
    gone += [0x200E, 0x200F, 0x061C] + list(range(0x202A, 0x202F)) + list(range(0x2066, 0x206A))
    gone += [0x200B, 0x200C, 0x200D, 0x2060, 0xFEFF]        # signs of no width
    for cp in gone:
        table[cp] = None
    return table, dict((cp, None) for cp in gone)


_FOLD, _GONE = _fold_table()
_MARK_RUN = []


def _cap_mark_runs(text):
    """A run of more than 30 marks is cut to 30. Putting the marks of one run in order is
    what Unicode normalising spends its time on, and that time grows with the square of the
    run's length: a page of marks alone would hold the program for hours, inside one call
    that no clock can interrupt. A mark, here, is every sign that normalising breaks down
    into marks only; three of them (Tibetan vowel signs) are not marks by their own class."""
    if not _MARK_RUN:
        ranges, start, prev = [], None, None
        for cp in range(0x300, 0x20000):
            if all(unicodedata.combining(c) for c in unicodedata.normalize("NFD", chr(cp))):
                if start is None:
                    start = cp
                prev = cp
            elif start is not None:
                ranges.append((start, prev))
                start = None
        cls = "".join("\\U%08x-\\U%08x" % r for r in ranges)
        _MARK_RUN.append(re.compile("([%s]{30})[%s]+" % (cls, cls)))
    return _MARK_RUN[0].sub(r"\1", text)


def fold(text):
    """Text made uniform for the exact search. Every step maps a sign to the same sign in
    another spelling, or drops a sign that has no width; no letter changes, none is added."""
    if not text.isascii():
        # signs of no width go first (one of them between a letter and its accent would keep
        # the two apart), then the signs are mapped, then the text is put in one form again:
        # the same text always comes out the same, however it was typed
        text = unicodedata.normalize("NFC", _cap_mark_runs(text.translate(_GONE))).translate(_FOLD)
        text = unicodedata.normalize("NFC", _cap_mark_runs(text))
    return _SPACES.sub(" ", text).strip()


def _packed(text):
    """Folded text as bytes: searched as it is, in a quarter of the room."""
    return fold(text).encode("utf-8", "surrogatepass")


# ----------------------------------------------------------------------------
# the text of a web page, in one pass that only ever moves forward
# ----------------------------------------------------------------------------

_INLINE = frozenset(("a abbr acronym b bdi bdo big cite code data del dfn em font i ins kbd "
                     "label mark nobr q s samp small span strike strong time tt u var "
                     "wbr").split())
_SMALL = frozenset(("sup", "sub"))          # raised and lowered signs: never glued to a word
_DROPPED = ("script", "style", "xmp", "iframe", "noembed", "noframes", "noscript")
_LITERAL = ("title", "textarea")            # what they hold is text, never tags
_CLOSER = dict((name, re.compile(r"</%s(?=[ \t\n\f\r/>])" % name, re.I))
               for name in _DROPPED + _LITERAL)
_OPEN = re.compile(r"<(?=[A-Za-z/!?])")
_TAG_NAME = re.compile(r"[^ \t\n\f\r/>]*")
_COMMENT_END = re.compile(r"--!?>")
_NOT_SPACE = re.compile(r"[^ \t\n\f\r]")
_NAME_END = re.compile(r"[ \t\n\f\r/>]")
_ATTR_END = re.compile(r"[ \t\n\f\r/>=]")
_BARE_END = re.compile(r"[ \t\n\f\r>]")
_ENTITY = re.compile(r"&(?:#[0-9]{1,8}|#[xX][0-9a-fA-F]{1,8}|[A-Za-z][A-Za-z0-9]{1,31});?")
_ENTITIES = {}


def _tag_end(s, i):
    """The place just past the ">" that ends the tag whose name starts at i, or -1 when the
    tag never ends. It follows the steps a browser takes through a tag: a quote mark opens a
    value only where a value may start, right after the "=" that follows an attribute's name;
    anywhere else it is one more sign of a name or of a value written without quotes."""
    m = _NAME_END.search(s, i)
    if m is None:
        return -1
    i = m.start()
    while True:
        m = _NOT_SPACE.search(s, i)                 # before an attribute's name
        if m is None:
            return -1
        i = m.start()
        if s[i] == ">":
            return i + 1
        if s[i] == "/":
            i += 1
            continue
        m = _ATTR_END.search(s, i + 1)              # the name: its first sign whatever it is
        if m is None:
            return -1
        m = _NOT_SPACE.search(s, m.start())         # after the name
        if m is None:
            return -1
        i = m.start()
        if s[i] != "=":
            continue
        m = _NOT_SPACE.search(s, i + 1)             # before the value
        if m is None:
            return -1
        i = m.start()
        if s[i] == '"' or s[i] == "'":
            close = s.find(s[i], i + 1)
            if close < 0:
                return -1
            i = close + 1
        elif s[i] == ">":
            return i + 1
        else:
            m = _BARE_END.search(s, i)              # a value without quotes
            if m is None:
                return -1
            i = m.start()


def _entity(match):
    """One entity decoded. Each piece handed on is at most 34 characters long, whatever the
    page holds: a number of a million digits would otherwise stop the program."""
    text = match.group(0)
    if text not in _ENTITIES:
        if len(_ENTITIES) > 5000:
            _ENTITIES.clear()
        try:
            _ENTITIES[text] = html.unescape(text)
        except (ValueError, OverflowError):
            _ENTITIES[text] = text
    return _ENTITIES[text]


def html_text(s):
    """Three readings of a page's text, and the number of script blocks dropped:
      spaced  every tag is a space
      joined  a tag inside a line (bold, a link) is nothing, except between two digits,
              where it is a space (a linked footnote number is no digit of the number
              before it); raised and lowered signs and every other tag are a space
      tight   as joined, with raised and lowered signs and such digits glued on (used only
              to say why a quote is missing, never to find one)
    The page is cut into tags and text the way a browser cuts it. Blocks a browser does not
    show as text go with all they hold and leave a barrier no quote can cross; so does every
    piece that is neither a tag nor a comment. Comments go and leave nothing. Entities are
    decoded inside each piece of text, never across a tag. Every search starts where the last
    one ended, and a tag or a comment that never ends ends the page, so the time grows with
    the page's length alone, however the page is built."""
    s = s.replace(_BARRIER, " ")
    spaced, joined, tight = [], [], []
    scripts = 0
    i, n = 0, len(s)
    digit = [False, False]      # "joined" ends in a digit; a tag inside a line came right after it

    def text(piece, decode=True):
        if piece:
            if decode and "&" in piece:
                piece = _ENTITY.sub(_entity, piece)
        if piece:
            spaced.append(piece)
            if digit[1] and piece[0].isdigit():
                joined.append(" ")                  # digits never join across a tag
            joined.append(piece)
            tight.append(piece)
            digit[0], digit[1] = piece[-1].isdigit(), False

    def barrier():
        spaced.append(_BARRIER)
        joined.append(_BARRIER)
        tight.append(_BARRIER)
        digit[0] = digit[1] = False

    while i < n:
        m = _OPEN.search(s, i)
        if m is None:
            text(s[i:])
            break
        lt = m.start()
        text(s[i:lt])
        kind = s[lt + 1]
        if kind == "!" and s.startswith("--", lt + 2):          # a comment
            p = lt + 4
            if s.startswith(">", p):
                i = p + 1
            elif s.startswith("->", p):
                i = p + 2
            else:
                end = _COMMENT_END.search(s, p)
                if end is None:
                    break
                i = end.end()
            continue
        name_at = lt + 2 if kind == "/" else lt + 1
        letter = s[name_at:name_at + 1]
        if kind in "!?" or not (letter.isascii() and letter.isalpha()):
            # a declaration, a processing instruction, or "</" before anything but a letter:
            # a browser ends each at the first ">", whatever stands inside. What such a piece
            # holds may be shown in some corners of a page, so nothing joins across it.
            if kind == "/" and letter == ">":
                i = name_at + 1                                 # "</>" is nothing at all
                continue
            barrier()
            end = s.find(">", lt + 2)
            if end < 0:
                break
            i = end + 1
            continue
        name = _TAG_NAME.match(s, name_at).group(0).lower()
        end = _tag_end(s, name_at)
        if end < 0:
            break
        if kind != "/" and name in _CLOSER:
            # what these hold is never tags: dropped whole, or (a title, a text box) kept as
            # plain text, with a barrier on each side
            scripts += name == "script"
            barrier()
            close = _CLOSER[name].search(s, end)
            if name in _LITERAL:
                text(s[end:close.start() if close else n])
                barrier()
            if close is None:
                break
            end = _tag_end(s, close.start() + 2)
            if end < 0:
                break
            i = end
            continue
        if kind != "/" and name == "plaintext":                 # the rest of the page is text
            barrier()
            text(s[end:], decode=False)
            break
        spaced.append(" ")
        if name in _SMALL:
            joined.append(" ")
            digit[0] = digit[1] = False
        elif name not in _INLINE:
            joined.append(" ")
            tight.append(" ")
            digit[0] = digit[1] = False
        elif digit[0]:
            digit[1] = True
        i = end
    return "".join(spaced), "".join(joined), "".join(tight), scripts


# ----------------------------------------------------------------------------
# bytes into text
# ----------------------------------------------------------------------------

_META_CHARSET = re.compile(br"<meta[^>]{0,300}?charset\s*=\s*[\"']?\s*([A-Za-z0-9_.:\-]{1,40})", re.I)
_NOT_TEXT = {
    ".xlsx": "a workbook", ".xlsm": "a workbook", ".xls": "a workbook", ".xlsb": "a workbook",
    ".ods": "a workbook", ".docx": "a Word document", ".doc": "a Word document",
    ".odt": "a document", ".rtf": "a document", ".pptx": "a slide deck", ".ppt": "a slide deck",
    ".zip": "an archive", ".7z": "an archive", ".gz": "an archive", ".png": "a picture",
    ".jpg": "a picture", ".jpeg": "a picture", ".gif": "a picture", ".webp": "a picture",
    ".bmp": "a picture", ".tif": "a picture", ".tiff": "a picture", ".heic": "a picture",
    ".mp3": "a recording", ".m4a": "a recording", ".wav": "a recording", ".mp4": "a film",
    ".mov": "a film", ".msg": "a saved email", ".mht": "a web archive", ".mhtml": "a web archive",
    ".webarchive": "a web archive"}
_TEXT_TYPES = ("application/json", "application/xml", "application/javascript",
               "application/x-javascript", "application/csv", "application/x-ndjson")


def _charset_table():
    """The names a page may give its character set, each with the codec that reads it the
    way a browser does. A name that is not here is not used: Python knows many codecs that
    no browser has, some of them slow, some that depend on the computer."""
    table = {}
    for name in ("utf-8", "utf8", "unicode-1-1-utf-8", "x-unicode20utf8"):
        table[name] = "utf-8"
    for name in ("utf-16", "utf-16le", "ucs-2", "unicode", "csunicode"):
        table[name] = "utf-16-le"
    table["utf-16be"] = "utf-16-be"
    for name in ("iso-8859-1", "iso8859-1", "iso_8859-1", "latin1", "latin-1", "l1", "ascii",
                 "us-ascii", "ansi_x3.4-1968", "cp819", "ibm819", "windows-1252", "cp1252",
                 "x-cp1252"):
        table[name] = "cp1252"                      # a browser reads all of these as this one
    for name in ("iso-8859-8", "iso8859-8", "iso_8859-8", "iso-8859-8-i", "iso-8859-8-e",
                 "csiso88598i", "csiso88598e", "logical", "visual", "hebrew", "windows-1255",
                 "cp1255", "x-cp1255"):
        table[name] = "cp1255"                      # the Hebrew ones: one table holds them all
    for n in (1250, 1251, 1253, 1254, 1256, 1257, 1258):
        for name in ("windows-%d", "cp%d", "x-cp%d"):
            table[name % n] = "cp%d" % n
    for n in (2, 3, 4, 5, 6, 7, 10, 13, 14, 15, 16):
        for name in ("iso-8859-%d", "iso8859-%d", "iso_8859-%d"):
            table[name % n] = "iso8859-%d" % n
    for name in ("iso-8859-9", "iso8859-9", "iso_8859-9", "latin5"):
        table[name] = "cp1254"
    for name, codec in (("koi8-r", "koi8-r"), ("koi8-u", "koi8-u"), ("macintosh", "mac-roman"),
                        ("x-mac-roman", "mac-roman"), ("ibm866", "cp866"), ("cp866", "cp866"),
                        ("windows-874", "cp874"), ("iso-8859-11", "cp874"), ("tis-620", "cp874"),
                        ("gbk", "gbk"), ("gb2312", "gbk"), ("gb18030", "gb18030"),
                        ("big5", "big5"), ("euc-jp", "euc-jp"), ("shift_jis", "cp932"),
                        ("shift-jis", "cp932"), ("sjis", "cp932"), ("windows-31j", "cp932"),
                        ("iso-2022-jp", "iso2022-jp"), ("euc-kr", "cp949"), ("ks_c_5601-1987", "cp949")):
        table[name] = codec
    return table


_CHARSETS = _charset_table()


def _decoded(data, names, capped):
    """The text of some bytes, in one reading or two. A mark at the start decides; then the
    first name the page gives that a browser knows; then UTF-8 when the bytes are UTF-8.
    Bytes that are none of these are read twice, as Hebrew Windows text and as western
    Windows text: nothing says which they are, and a quote is looked for in both."""
    if data.startswith(b"\xef\xbb\xbf"):
        return [data[3:].decode("utf-8", "replace")]
    if data[:2] in (b"\xff\xfe", b"\xfe\xff"):
        return [data.decode("utf-16", "replace")]
    for name in names:
        codec = _CHARSETS.get(name.strip().strip("\"'").lower())
        if codec:
            return [data.decode(codec, "replace")]
    try:
        return [codecs.getincrementaldecoder("utf-8")("strict").decode(data, final=not capped)]
    except UnicodeDecodeError:
        return [data.decode("cp1255", "replace"), data.decode("cp1252", "replace")]


def _pdf_text(data):
    plumber = optional("pdfplumber")
    if plumber is None:
        raise _Unreachable("a PDF, and a PDF is read only with the pdfplumber library, which "
                           "is not installed here (python3 -m pip install pdfplumber); or "
                           "save the passage as text and name it with --from-file ID=PATH")
    try:
        with plumber.open(io.BytesIO(data)) as pdf:
            parts = [page.extract_text() or "" for page in pdf.pages]
    except Exception as e:      # whatever the library makes of bytes it cannot read
        raise _Unreachable("a PDF that could not be opened (%s)" % type(e).__name__)
    text = "\n".join(parts)
    if not text.strip():
        raise _Unreachable("a PDF with no text in it (scanned pages are pictures, not text)")
    return text


class _Read(object):
    """What reading one source gave: its text in one or more readings, or why there is none.
    hints are readings in which a quote may not be found, only explained."""

    def __init__(self, texts=None, capped=False, why=None, size=0, thin=False, hints=()):
        self.texts, self.capped, self.why = texts, capped, why
        self.size, self.thin, self.hints = size, thin, list(hints)
        self.at = utc_now() if texts is not None else None


def _readings(data, kind, capped, names=()):
    """A _Read from the bytes of a source of kind "html", "text" or "pdf"."""
    if kind == "pdf":
        text = fold(_pdf_text(data).replace(_BARRIER, " "))
        return _Read([text.encode("utf-8", "surrogatepass")], capped, size=len(text))
    names = [n for n in names if n]
    if kind == "html":
        m = _META_CHARSET.search(data[:4096])
        if m:
            names.append(m.group(1).decode("ascii", "replace"))
    texts, hints, size, thin = [], [], 0, False
    for decoded in _decoded(data, names, capped):
        if kind != "html":
            plain = fold(decoded.replace(_BARRIER, " "))
            texts.append(plain.encode("utf-8", "surrogatepass"))
            size = size or len(plain)
            continue
        spaced, joined, tight, scripts = html_text(decoded)
        first = fold(spaced)
        texts += [first.encode("utf-8", "surrogatepass"), _packed(joined)]
        if tight != joined:
            hints.append(_packed(tight))
        size = size or len(first)
        thin = thin or (bool(scripts) and len(first) < 400)
    return _Read(texts, capped, size=size, thin=thin, hints=hints)


# ----------------------------------------------------------------------------
# addresses: what is refused as written
# ----------------------------------------------------------------------------

_SCHEME = re.compile(r"^([A-Za-z][A-Za-z0-9+.\-]*):")
_CONVERSATION = re.compile(r"^conversation(?:$|[\s,:])", re.I)
_BAD_IN_ADDRESS = re.compile("[\\s\\\\\x00-\x20\x7f-\xa0%s%s-%s%s-%s%s-%s%s%s-%s]" % (
    chr(0x061C), chr(0x200B), chr(0x200F), chr(0x2028), chr(0x202F), chr(0x2060), chr(0x206F),
    chr(0xFEFF), chr(0xD800), chr(0xDFFF)))
_LABEL = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$")
_NUMBER_LABEL = re.compile(r"^(?:0x[0-9a-f]*|[0-9]+)$")
_PATH_SAFE = "/%:@!$&'()*+,;=~-._"


class _Address(object):
    def __init__(self, shown, host, target):
        self.shown, self.host, self.target = shown, host, target
        self.key = (host, target)
        self.sent = "https://" + host + target      # what goes on the wire, sign for sign


def _host_name(host):
    """The host as the name service is asked for it, or _Refuse."""
    try:
        name = host.encode("idna").decode("ascii").lower()
    except UnicodeError:
        raise _Refuse('"%s" is not a host name' % host)
    if name.endswith("."):
        name = name[:-1]
    labels = name.split(".")
    if _NUMBER_LABEL.match(labels[-1]):
        raise _Refuse("the address is written as an IP number, not as a name; an IP number is never fetched")
    if name == "localhost":
        raise _Refuse('"localhost" is this computer; it is never fetched')
    if len(name) > 253 or not all(_LABEL.match(label) for label in labels):
        raise _Refuse('"%s" is not a host name' % host)
    if len(labels) == 1:
        raise _Refuse('the host name "%s" has one label: a name of that kind belongs to a '
                      'private network' % name)
    for suffix in LOCAL_SUFFIXES:
        if name.endswith(suffix):
            raise _Refuse("names ending in %s belong to a private network or to this computer"
                          % suffix)
    return name


def parse_address(address):
    """An _Address for an https address this program may ask as written, or _Refuse."""
    if _BAD_IN_ADDRESS.search(address):
        raise _Refuse("the address holds a space, a backslash or a control character")
    m = _SCHEME.match(address)
    scheme = m.group(1).lower() if m else ""
    if scheme != "https":
        if scheme:
            raise _Refuse('only https:// addresses are fetched; this one starts with "%s:"' % scheme)
        raise _Refuse("a web address is written in full, starting with https://")
    rest = address[len(scheme) + 1:]
    if not rest.startswith("//"):
        raise _Refuse("this is not a well-formed https:// address")
    if len(address) > MAX_ADDRESS:
        raise _Refuse("the address is %d characters long; the limit is %d" % (len(address), MAX_ADDRESS))
    body = rest[2:].partition("#")[0]
    body, mark, query = body.partition("?")
    netloc, slash, path = body.partition("/")
    if len(query) > MAX_QUERY:
        raise _Refuse("its query part is %d characters long; the limit is %d (room for an "
                      "article id, not for pasted text)" % (len(query), MAX_QUERY))
    if "@" in netloc:
        raise _Refuse("the address carries a user name or a password; none is ever sent")
    if not netloc:
        raise _Refuse("this is not a well-formed https:// address: it names no host")
    if netloc.startswith("[") or netloc.count(":") > 1:
        raise _Refuse("the address is written as an IP number, not as a name; an IP number is never fetched")
    host = netloc
    if ":" in netloc:
        host, _, port = netloc.partition(":")
        if port != "443":
            raise _Refuse('the address names the port "%s"; only the standard https port, 443, '
                          'is used' % port)
    name = _host_name(host)
    target = urllib.parse.quote(slash + path or "/", safe=_PATH_SAFE)
    if mark:
        target += "?" + urllib.parse.quote(query, safe=_PATH_SAFE + "?")
    shown = "https://" + netloc + slash + path + (mark + query)
    return _Address(shown, name, target)


_V4 = [(ipaddress.ip_network(n), w) for n, w in (
    ("0.0.0.0/8", "reserved"), ("10.0.0.0/8", "private"), ("100.64.0.0/10", "shared"),
    ("127.0.0.0/8", "loopback"), ("169.254.0.0/16", "link-local"), ("172.16.0.0/12", "private"),
    ("192.0.0.0/24", "reserved"), ("192.0.2.0/24", "reserved"), ("192.88.99.0/24", "reserved"),
    ("192.168.0.0/16", "private"), ("198.18.0.0/15", "reserved"), ("198.51.100.0/24", "reserved"),
    ("203.0.113.0/24", "reserved"), ("224.0.0.0/4", "multicast"), ("240.0.0.0/4", "reserved"))]
_V6 = [(ipaddress.ip_network(n), w) for n, w in (
    ("::/128", "reserved"), ("::1/128", "loopback"), ("64:ff9b:1::/48", "private"),
    ("100::/64", "reserved"), ("2001::/23", "reserved"), ("2001:db8::/32", "reserved"),
    ("2002::/16", "reserved"), ("3fff::/20", "reserved"), ("fc00::/7", "private"),
    ("fe80::/10", "link-local"), ("fec0::/10", "private"), ("ff00::/8", "multicast"))]
_NAT64 = ipaddress.ip_network("64:ff9b::/96")
_GLOBAL_V6 = ipaddress.ip_network("2000::/3")
_KIND_WORDS = {"loopback": "a loopback address (this computer)", "private": "a private-network address",
               "shared": "a shared carrier address", "link-local": "a link-local address",
               "multicast": "a multicast address", "reserved": "a reserved address"}


def address_kind(text):
    """(None, None) for a public address. Otherwise (the word for what it is, the IPv4
    address it stands for when it is an IPv6 wrapping of one)."""
    try:
        ip = ipaddress.ip_address(text.split("%", 1)[0])
    except ValueError:
        return "reserved", None
    if ip.version == 6:
        inner = ip.ipv4_mapped
        if inner is None and ip in _NAT64:
            inner = ipaddress.ip_address(int(ip) & 0xFFFFFFFF)
        if inner is not None:
            return address_kind(str(inner))[0], str(inner)
        for net, word in _V6:
            if ip in net:
                return word, None
        return (None, None) if ip in _GLOBAL_V6 else ("reserved", None)
    for net, word in _V4:
        if ip in net:
            return word, None
    return None, None


def _leads_inside(host, answers):
    """The reason to refuse a host by where it leads, or None when every answer is public."""
    for answer in answers:
        word, inner = address_kind(answer)
        if word:
            return ("the host %s leads to %s%s, %s; such an address is never fetched"
                    % (host, answer, " (that is %s)" % inner if inner and inner not in answer else "",
                       _KIND_WORDS[word]))
    return None


# ----------------------------------------------------------------------------
# paths inside the folder
# ----------------------------------------------------------------------------

_UNSEEN = ("Mn", "Me", "Cf")                # accents, vowel points, signs of no width

def _within(path, base):
    try:
        return os.path.commonpath([os.path.normcase(path), os.path.normcase(base)]) == os.path.normcase(base)
    except ValueError:
        return False


def _folder_name(part):
    """A name in a path as a file system may read it: no signs of no width, no dots or
    spaces at its end, nothing after a colon, any letter case."""
    part = "".join(ch for ch in unicodedata.normalize("NFKC", part)
                   if unicodedata.category(ch) not in _UNSEEN)
    return part.split(":")[0].rstrip(". ").casefold()


def _never_read(path, base):
    for part in os.path.relpath(path, base).replace("\\", "/").split("/"):
        if _folder_name(part) in NEVER_READ:
            return _folder_name(part)
    return None


def _network_path(text):
    return text.replace("\\", "/").startswith("//")


def inside_folder(root, full):
    """The real path of a place inside the folder, or _Refuse. A path that leads outside is
    refused by how it is written, before anything on the disk (or on a network share) is
    touched; then links are followed and the place they lead to is held to the same rule."""
    shown, base = os.path.abspath(root), os.path.realpath(root)
    full = os.path.normpath(full)
    home = base if _within(full, base) else shown if _within(full, shown) else None
    if home is None:
        raise _Refuse("the path leads outside this folder; only files inside the folder are read")
    hidden = _never_read(full, home)
    if hidden:
        raise _Refuse("the path leads into %s/, which this program never reads" % hidden)
    real = os.path.realpath(full)
    if not _within(real, base):
        raise _Refuse("the path leads outside this folder (links followed); only files "
                      "inside the folder are read")
    hidden = _never_read(real, base)
    if hidden:
        raise _Refuse("the path leads into %s/, which this program never reads" % hidden)
    return real


def local_path(root, written):
    """The real path of a file named in the folder, or _Refuse: it must lead, as written and
    with links followed, to a place inside the folder and outside .dazzer/, .claude/ and
    .git/. A path written against the folder is read from the folder, wherever they stand."""
    try:
        written.encode("utf-8")
        broken = "\x00" in written
    except UnicodeEncodeError:
        broken = True
    if broken:
        raise _Refuse("the path holds a sign no file name can hold")
    if _network_path(written):
        raise _Refuse("a path on a network share is never read")
    text = written.replace("\\", "/") if os.sep == "/" else written
    return inside_folder(root, text if os.path.isabs(text) else os.path.join(os.path.realpath(root), text))


# ----------------------------------------------------------------------------
# the network: the only code here that reaches outside the folder
# ----------------------------------------------------------------------------

class Net(object):
    """How names are looked up and connections opened. Every address is checked by the rules
    above before any of this is asked to dial it."""

    def resolve(self, host):
        """The addresses the name service gives for a host name."""
        out = []
        for info in socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM):
            if info[4][0] not in out:
                out.append(info[4][0])
        return out

    def dial(self, address, port, timeout):
        return socket.create_connection((address, port), timeout=timeout)

    def context(self):
        ctx = ssl.create_default_context()      # certificates checked, the host name too
        try:
            ctx.minimum_version = ssl.TLSVersion.TLSv1_2
        except (AttributeError, NotImplementedError, ValueError):
            # without the floor the context would still allow the older versions 1.0 and 1.1
            raise _Unreachable("the Python on this computer cannot hold a connection to TLS 1.2 "
                               "or newer, so no page is fetched")
        try:
            ctx.set_alpn_protocols(["http/1.1"])
        except (AttributeError, NotImplementedError, ValueError):
            pass
        try:
            ctx.keylog_filename = None          # the keys of a connection are written nowhere
        except (AttributeError, NotImplementedError, ValueError, TypeError, OSError):
            pass
        return ctx

    def secure(self, sock, host):
        return self.context().wrap_socket(sock, server_hostname=host)

    def proxy_for(self, host):
        """(host, port) of the proxy this computer is set to use for https, or None."""
        try:
            if urllib.request.proxy_bypass(host):
                return None
            url = urllib.request.getproxies().get("https")
        except Exception:       # the system's own settings could not be asked: no proxy
            return None
        if not url:
            return None
        parts = urllib.parse.urlsplit(url if "://" in url else "http://" + url)
        # Windows settings may name the proxy "https://host:port"; like the other tools, it is
        # still asked in the plain way for a way through
        if parts.scheme.lower() not in ("http", "https") or not parts.hostname:
            raise _Unreachable("the proxy set on this computer (%s) is of a kind this program "
                               "cannot use" % (parts.scheme or "no kind"))
        try:
            port = parts.port or 80
        except ValueError:
            raise _Unreachable("the proxy set on this computer has a port that is not a number")
        return parts.hostname, port


class _Chain(object):
    """One source being read: its clock, its open connection, what it contacted."""

    def __init__(self, seconds):
        self.seconds = seconds
        self.deadline = time.monotonic() + seconds
        self.lock = threading.Lock()
        self.stopped = False
        self.sock = None
        self.log = []           # [address, answer] for every address a connection was opened for
        self.final = None       # the address that answered 200, when one did

    def left(self):
        remaining = self.deadline - time.monotonic()
        if self.stopped or remaining <= 0:
            raise _TimeUp()
        return remaining

    def hold(self, sock):
        with self.lock:
            if self.stopped:
                sock.close()
                raise _TimeUp()
            self.sock = sock

    def note(self, shown):
        with self.lock:
            if self.stopped:
                raise _TimeUp()
            entry = [shown, "no answer"]
            self.log.append(entry)
            return entry

    def stop(self):
        with self.lock:
            self.stopped = True
            sock, self.sock = self.sock, None
        if sock is not None:
            for close in (lambda: sock.shutdown(socket.SHUT_RDWR), sock.close):
                try:
                    close()
                except OSError:
                    pass


def _limited(work, chain):
    """Run work() beside the clock of the chain. Its result, or None when time ran out.
    A source cannot hold the run by being slow to answer: when its time is up it is left
    behind, its connection closed. (The clock bounds waiting, not reckoning: the work done on
    a page's text is bounded by the 2 MB that are read and by steps whose time grows with
    the text's length alone.) A fault in work() is raised here, as a fault."""
    box = {}

    def run():
        try:
            box["value"] = work()
        except BaseException as e:      # carried to the caller, which decides
            box["error"] = e
    worker = threading.Thread(target=run, name="quote-check-source", daemon=True)
    worker.start()
    worker.join(max(0.0, chain.deadline - time.monotonic()) + 0.25)
    if worker.is_alive():
        chain.stop()
        return None
    if "error" in box:
        if isinstance(box["error"], _TimeUp):
            return None
        raise box["error"]
    return box["value"]


def _network_words(e):
    """Why a connection failed, in plain words."""
    if isinstance(e, ssl.SSLCertVerificationError):
        return ("the site's certificate could not be verified (%s); a company network that "
                "inspects traffic, or a Python installed without its certificates, can cause this"
                % (getattr(e, "verify_message", "") or e.reason or "not trusted"))
    if isinstance(e, ssl.SSLError):
        text = "%s %s" % (e.reason or "", e)
        if "CERTIFICATE" in text.upper():
            return ("the site's certificate could not be verified; a company network that "
                    "inspects traffic, or a Python installed without its certificates, can cause this")
        return "the secure connection failed (%s)" % (e.reason or "no reason given")
    if isinstance(e, socket.timeout):
        return "time ran out"
    if isinstance(e, ConnectionRefusedError):
        return "the connection was refused"
    if isinstance(e, http.client.IncompleteRead):
        return "the connection was cut before the page ended"
    if isinstance(e, http.client.HTTPException):
        return "the answer was not a proper web answer (%s)" % type(e).__name__
    return "the connection failed (%s)" % (getattr(e, "strerror", None) or type(e).__name__)


class Web(object):
    """Fetches for one run: names looked up once, what was contacted, how many were read."""

    def __init__(self, net):
        self.net = net
        self.answers = {}       # host -> list of addresses, or the reason there are none
        self.asked = []         # host names looked up, in order
        self.contacted = []     # [address, answer] in order
        self.proxies = []
        self.pages = {}         # address key -> _Read
        self.tried = 0
        self.read = 0

    # -- names ---------------------------------------------------------------------

    def _lookup(self, host):
        try:
            answers = self.net.resolve(host)
        except (OSError, UnicodeError) as e:
            return "the name %s could not be found (it does not exist, or there is no network: %s)" \
                % (host, getattr(e, "strerror", None) or type(e).__name__)
        return answers or "the name %s could not be found (the name service gave no address)" % host

    def look_up(self, hosts):
        """Look up every host not yet asked, all at once, within the time of one source."""
        hosts = [h for h in hosts if h not in self.answers]
        box = {}

        def one(host):
            box[host] = self._lookup(host)
        workers = [threading.Thread(target=one, args=(h,), daemon=True) for h in hosts]
        for w in workers:
            w.start()
        deadline = time.monotonic() + LIMIT_SECONDS
        for w in workers:
            w.join(max(0.0, deadline - time.monotonic()))
        for host in hosts:
            self.asked.append(host)
            self.answers[host] = box.get(host) or ("the name %s could not be looked up in time" % host)

    def where(self, host):
        """The checked addresses of a host. _Refuse when it leads inside; _Unreachable when
        the name has no address."""
        if host not in self.answers:
            self.asked.append(host)
            self.answers[host] = self._lookup(host)
        answers = self.answers[host]
        if not isinstance(answers, list):
            raise _Unreachable(answers)
        reason = _leads_inside(host, answers)
        if reason:
            raise _Refuse(reason)
        return answers

    # -- one source ----------------------------------------------------------------

    def get(self, address):
        """The _Read of a web source, fetched once however many facts cite it."""
        if address.key not in self.pages:
            self.tried += 1
            chain = _Chain(LIMIT_SECONDS)
            page = _limited(lambda: self._follow(chain, address), chain)
            with chain.lock:
                self.contacted += [list(entry) for entry in chain.log]
            if page is None:
                page = _Read(why="time ran out (the limit is %g seconds for one source, "
                                 "redirects included)" % chain.seconds)
            if page.texts is not None:
                self.read += 1
            self.pages[address.key] = page
            if page.texts is not None and chain.final is not None:
                self.pages.setdefault(chain.final, page)    # the page a redirect ended on is not fetched again
        return self.pages[address.key]

    def _follow(self, chain, address):
        try:
            for hop in range(MAX_REDIRECTS + 1):
                chain.left()
                held = self.pages.get(address.key) if hop else None
                if held is not None and held.texts is not None:
                    return held             # a redirect to a page this run already read
                try:
                    answers = self.where(address.host)
                except _Refuse as e:
                    raise _Unreachable("a redirect leads to an address this program refuses: %s" % e)
                entry = chain.note(address.shown)
                status, headers, data, capped = self._ask(chain, address, answers)
                if status in (301, 302, 303, 307, 308):
                    location = headers.get("location")
                    if not location:
                        entry[1] = "%d, with no address to go to" % status
                        raise _Unreachable("the server answered %d, a redirect that does not say where to" % status)
                    try:
                        location = location.encode("latin-1").decode("utf-8")
                    except UnicodeError:
                        pass
                    try:
                        target = urllib.parse.urljoin(address.shown, location.strip())
                    except ValueError:
                        target = location.strip()
                    entry[1] = "%d to %s" % (status, _show(target, MAX_ADDRESS))
                    if hop == MAX_REDIRECTS:
                        raise _Unreachable("more than %d redirects" % MAX_REDIRECTS)
                    try:
                        address = parse_address(target)
                    except _Refuse as e:
                        raise _Unreachable("a redirect leads to an address this program refuses "
                                           "(%s): %s" % (_show(target, MAX_ADDRESS), e))
                    continue
                entry[1] = str(status)
                if status != 200:
                    raise _Unreachable("the server answered %d, not 200" % status)
                chain.final = address.key
                return self._page(headers, data, capped)
            raise _Unreachable("more than %d redirects" % MAX_REDIRECTS)
        except _Unreachable as e:
            return _Read(why=str(e))
        except (OSError, http.client.HTTPException) as e:
            return _Read(why=_network_words(e))

    def _connect(self, chain, address, answers):
        proxy = self.net.proxy_for(address.host)
        if proxy:
            label = "%s:%d" % proxy
            if label not in self.proxies:
                self.proxies.append(label)
            sock = self.net.dial(proxy[0], proxy[1], chain.left())
            chain.hold(sock)
            try:
                return self._tunnel(chain, sock, address)
            except BaseException:
                sock.close()
                raise
        last = None
        for answer in answers[:3]:
            try:
                sock = self.net.dial(answer.split("%", 1)[0], 443, chain.left())
            except OSError as e:
                last = e
                continue
            chain.hold(sock)
            return sock
        raise last or OSError("no address to connect to")

    def _tunnel(self, chain, sock, address):
        """Ask the proxy for a way through to the host, port 443. No sign-in is ever sent."""
        sock.sendall(("CONNECT %s:443 HTTP/1.1\r\nHost: %s:443\r\nUser-Agent: %s\r\n\r\n"
                      % (address.host, address.host, USER_AGENT)).encode("ascii"))
        head = b""
        while b"\r\n\r\n" not in head:
            if len(head) > 16384:
                raise _Unreachable("the proxy set on this computer did not answer as a proxy does")
            sock.settimeout(chain.left())
            chunk = sock.recv(4096)
            if not chunk:
                break
            head += chunk
        m = re.match(br"^HTTP/1\.[01] (\d{3})", head)
        if not m:
            raise _Unreachable("the proxy set on this computer did not answer as a proxy does")
        if m.group(1) == b"407":
            raise _Unreachable("the proxy set on this computer asks for a sign-in, which this "
                               "program never sends (the proxy answered 407)")
        if m.group(1) != b"200":
            raise _Unreachable("the proxy set on this computer answered %s when asked to reach %s"
                               % (m.group(1).decode("ascii"), address.host))
        return sock

    def _ask(self, chain, address, answers):
        """One GET. (status, headers, body up to the cap, whether the body was cut at it)."""
        sock = self._connect(chain, address, answers)
        conn = None
        try:
            sock.settimeout(chain.left())
            sock = self.net.secure(sock, address.host)
            chain.hold(sock)
            conn = http.client.HTTPConnection(address.host, 443, timeout=chain.left())
            conn.sock = sock
            conn.putrequest("GET", address.target, skip_host=True, skip_accept_encoding=True)
            conn.putheader("Host", address.host)
            conn.putheader("User-Agent", USER_AGENT)
            conn.putheader("Accept", "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5")
            conn.putheader("Accept-Encoding", "identity")
            conn.putheader("Connection", "close")
            sock.settimeout(chain.left())
            conn.endheaders()
            response = conn.getresponse()
            headers = dict((k.lower(), v) for k, v in response.getheaders())
            status = response.status
            if status != 200:
                return status, headers, b"", False
            # the length the server states must be a plain number, or the answer is not one to
            # read by: a page read to a wrong length would pass as a page read whole
            stated = headers.get("content-length", "").strip()
            if stated and not (stated.isascii() and stated.isdigit() and len(stated) <= 15):
                raise _Unreachable("the answer was not a proper web answer (the length it states "
                                   "is not a plain number)")
            data = bytearray()
            while len(data) <= CAP_BYTES and not response.isclosed():
                sock.settimeout(chain.left())       # (a response that has ended has let go of the socket)
                chunk = response.read1(65536)
                if not chunk:
                    break
                data += chunk
            capped = len(data) > CAP_BYTES
            # a body that stops short of the stated length was cut on the way, and a page
            # cut half way was not read
            if not capped and stated and len(data) < int(stated):
                raise http.client.IncompleteRead(bytes(data))
            return status, headers, bytes(data[:CAP_BYTES]), capped
        finally:
            for closing in (conn, sock):
                try:
                    if closing is not None:
                        closing.close()
                except OSError:
                    pass

    def _page(self, headers, data, capped):
        coding = headers.get("content-encoding", "").strip().lower()
        if coding in ("gzip", "x-gzip", "deflate"):
            data, capped = _inflate(data, coding, capped)
        elif coding not in ("", "identity"):
            raise _Unreachable("the page came compressed in a form this program cannot open (%s)" % coding)
        declared = headers.get("content-type", "")
        ctype = declared.split(";")[0].strip().lower()
        m = re.search(r"charset\s*=\s*\"?([^\s;\"]+)", declared, re.I)
        charset = m.group(1) if m else ""
        if data[:1024].lstrip().startswith(b"%PDF-") or ctype == "application/pdf":
            if capped:
                raise _Unreachable("a PDF larger than 2 MB, and a PDF cannot be read in part; "
                                   "save it into inbox/ and name it with --from-file ID=PATH")
            kind = "pdf"
        elif ctype in ("text/html", "application/xhtml+xml"):
            kind = "html"
        elif ctype.startswith("text/") or ctype in _TEXT_TYPES or ctype.endswith(("+json", "+xml")):
            kind = "text"
        elif not ctype and b"\x00" not in data[:8192]:
            head = data[:1024].lower()
            kind = "html" if b"<html" in head or b"<!doctype html" in head else "text"
        else:
            raise _Unreachable("a type it cannot read (%s)" % (ctype or "not stated, and not text"))
        return _readings(data, kind, capped, names=[charset])


def _inflate(data, coding, capped):
    """Open a gzip or deflate body, never beyond the cap. A body that stops before its own
    end was cut on the way: that is a page that was not read, not a page without the quote."""
    tries = (16 + zlib.MAX_WBITS,) if coding != "deflate" else (zlib.MAX_WBITS, -zlib.MAX_WBITS)
    for wbits in tries:
        try:
            opener = zlib.decompressobj(wbits)
            out = opener.decompress(data, CAP_BYTES + 1)
        except zlib.error:
            continue
        over = len(out) > CAP_BYTES or bool(opener.unconsumed_tail)
        if not opener.eof and not over and not capped:
            raise _Unreachable("the connection was cut before the page ended (its compressed "
                               "form stops half way)")
        return out[:CAP_BYTES], capped or over
    raise _Unreachable("the page came compressed and could not be opened")


def read_local(real):
    """The _Read of a file inside the folder (its real path already checked)."""
    try:
        info = os.stat(real)
    except OSError:
        return _Read(why='there is no file of that name in the folder (a source is an https:// '
                         'address, a file inside this folder, or "conversation <date>")')
    if stat.S_ISDIR(info.st_mode):
        return _Read(why="that is a folder, not a file")
    if not stat.S_ISREG(info.st_mode):
        return _Read(why="not a text source (it is not an ordinary file)")
    ext = os.path.splitext(real)[1].lower()
    chain = _Chain(LIMIT_SECONDS)

    def work():
        try:
            with open(real, "rb") as f:
                head = f.read(8192)
                is_pdf = ext == ".pdf" or head[:1024].lstrip().startswith(b"%PDF-")
                if not is_pdf:
                    if ext in _NOT_TEXT:
                        raise _Unreachable("not a text source (%s); save the passage as text, "
                                           "or the page as HTML or PDF" % _NOT_TEXT[ext])
                    if b"\x00" in head and head[:2] not in (b"\xff\xfe", b"\xfe\xff"):
                        raise _Unreachable("not a text source (it holds bytes that are not text)")
                limit = LOCAL_PDF_BYTES if is_pdf else CAP_BYTES
                data = head + f.read(limit + 1 - len(head))
        except OSError as e:
            raise _Unreachable("the file could not be read (%s)" % (e.strerror or type(e).__name__))
        capped = len(data) > limit
        if is_pdf and capped:
            raise _Unreachable("a PDF larger than 20 MB; save the pages that matter as a smaller file")
        kind = "pdf" if is_pdf else "html" if ext in (".html", ".htm", ".xhtml") else "text"
        return _readings(data[:limit], kind, capped)

    def guarded():
        try:
            return work()
        except _Unreachable as e:
            return _Read(why=str(e))
    page = _limited(guarded, chain)
    if page is None:
        page = _Read(why="time ran out (the limit is %g seconds for one source)" % chain.seconds)
    return page


# ----------------------------------------------------------------------------
# the facts file, the plan, the run
# ----------------------------------------------------------------------------

def _show(text, most=None):
    """Text for a printed line: control characters shown, never obeyed; cut when a limit is
    given (a redirect's target is a page's own words, and is shown no longer than an address
    may be)."""
    text = "".join(ch if ch.isprintable() else "\\x%02x" % ord(ch) for ch in str(text))
    return text if most is None or len(text) <= most else text[:most] + "..."


def _rel(root, path):
    full = os.path.abspath(path)
    for base in (os.path.realpath(root), os.path.abspath(root)):
        try:
            r = os.path.relpath(full, base)
        except ValueError:
            continue
        if not r.startswith(".."):
            return r.replace("\\", "/")
    return full.replace("\\", "/")


class _Fact(object):
    def __init__(self, line, row):
        self.line, self.row = line, row
        self.id, self.source, self.quote = str(row["id"]).strip(), row["source"].strip(), row["quote"]
        self.kind = None            # "web", "local" or "conversation"
        self.address = None         # for a web source that may be asked
        self.path = None            # the real path of a local source, or of a saved copy
        self.saved = None           # the saved copy as written on the command line
        self.selected = True
        self.folded = None
        self.mark, self.reason, self.at = None, "", None


def read_facts(path):
    """(facts, problems). The file must be there, hold at least one line and be UTF-8."""
    try:
        with open(path, "rb") as f:
            raw = f.read()
    except OSError as e:
        raise Unreadable("the facts file %s could not be read (%s). Nothing was checked."
                           % (_show(path), e.strerror or type(e).__name__))
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise Unreadable("the facts file %s is not UTF-8 text. Nothing was checked." % _show(path))
    facts, problems, first = [], [], {}
    for no, line in enumerate(text.split("\n"), 1):
        if not line.strip():
            continue
        if len(line) > MAX_LINE:
            problems.append("line %d: it is %s characters long; a fact is one line of at most %s"
                            % (no, "{:,}".format(len(line)), "{:,}".format(MAX_LINE)))
            continue
        try:
            row = json.loads(line)
        except RecursionError:
            problems.append("line %d: not JSON (nested too deep)" % no)
            continue
        except ValueError as e:
            problems.append("line %d: not JSON (%s at character %d)"
                            % (no, getattr(e, "msg", "it does not parse"), getattr(e, "pos", 0) + 1))
            continue
        if not isinstance(row, dict):
            problems.append("line %d: not a JSON object (a fact is written as {\"id\": ..., "
                            "\"source\": ..., \"quote\": ...})" % no)
            continue
        fid = row.get("id")
        bad = []
        if isinstance(fid, bool) or not isinstance(fid, (str, int)) or not str(fid).strip():
            bad.append('it has no usable "id" (a short text or a whole number)')
        if not isinstance(row.get("source"), str) or not row["source"].strip():
            bad.append('it has no "source" (a text)')
        if not isinstance(row.get("quote"), str):
            bad.append('it has no "quote" (a text)')
        if bad:
            known = "" if bad[0].startswith("it has no usable") else ", id %s" % _show(fid)
            problems.append("line %d%s: %s" % (no, known, "; ".join(bad)))
            continue
        key = str(fid).strip()
        if key in first:
            problems.append("line %d, id %s: this id is used twice, here and on line %d; a page "
                            "cites a fact by its id, so each id appears once" % (no, _show(key), first[key]))
            continue
        first[key] = no
        facts.append(_Fact(no, row))
    if not facts and not problems:
        raise Unreadable("the facts file %s holds no facts (it is empty). Nothing was checked."
                           % _show(path))
    return facts, problems


def build_parser():
    p = argparse.ArgumentParser(
        prog="quote_check.py", allow_abbrev=False,
        description="Read each cited source again and mark whether the exact quote is in it. "
                    "The header of this file says what it refuses to fetch and how it fails.")
    p.add_argument("facts", metavar="FACTS.jsonl", help="one fact per line: id, source, quote")
    p.add_argument("--out", metavar="FILE", help="where the marked facts go, inside this folder "
                                                 "(default: FACTS.checked.jsonl beside the facts file)")
    p.add_argument("--only", metavar="ID", nargs="+", action="append",
                   help="check only these ids; the others are marked not_checked")
    p.add_argument("--from-file", metavar="ID=PATH", action="append", dest="from_file",
                   help="read the copy of the page they saved at PATH, inside this folder, and "
                        "do not contact the address of the fact ID")
    p.add_argument("--no-web", action="store_true", dest="no_web",
                   help="fetch nothing: check sources inside the folder and saved copies only")
    return p


def _is_own_output(path):
    """Whether an existing file is an earlier output of this program (or holds nothing)."""
    try:
        if os.path.getsize(path) > 64 * 1024 * 1024:
            return False
        with open(path, "rb") as f:
            text = f.read().decode("utf-8")
        for line in text.split("\n"):
            if line.strip():
                row = json.loads(line)
                if not isinstance(row, dict) or row.get("quote_check") not in MARKS:
                    return False
        return True
    except (OSError, ValueError, RecursionError):
        return False


def _out_path(args, root, problems):
    """Where the output goes, checked: a .jsonl file inside this folder, not the facts file,
    not a file this program did not write. A place outside the folder is refused by how it
    is written, and is not touched."""
    out = args.out
    if not out:
        stem = args.facts[:-len(".jsonl")] if args.facts.lower().endswith(".jsonl") else args.facts
        out = stem + ".checked.jsonl"
    if _network_path(out):
        problems.append("--out %s: nothing is written to a network share" % _show(out))
        return None
    full = os.path.abspath(out)
    shown = _show(_rel(root, full))
    try:
        real = inside_folder(root, full)
    except _Refuse as e:
        hidden = re.search(r"leads into (\S+)/,", str(e))
        if hidden:
            problems.append("--out %s: nothing is written into %s/" % (shown, hidden.group(1)))
        else:
            problems.append("--out %s: the output is written inside this folder only%s"
                            % (shown, "" if args.out else " (the facts file is outside the folder, "
                                                          "so name the output with --out, inside it)"))
        return None
    same = real == os.path.realpath(args.facts)
    try:
        same = same or os.path.samefile(full, args.facts)
    except OSError:
        pass
    if same:
        problems.append("--out %s: that is the facts file itself, which is never changed" % shown)
    elif not full.lower().endswith(".jsonl"):
        problems.append("--out %s: the output is a .jsonl file (one fact per line), so its name "
                        "ends in .jsonl" % shown)
    elif not os.path.isdir(os.path.dirname(full)):
        problems.append("--out %s: there is no folder %s to write it in"
                        % (shown, _show(_rel(root, os.path.dirname(full)))))
    elif os.path.lexists(full) and not (os.path.isfile(full) and _is_own_output(full)):
        problems.append("--out %s: that file is already there and this program did not write "
                        "it, so it is not replaced; name another file" % shown)
    return full


def _plan(args, root, facts, problems):
    """Settle what each fact needs, and list everything that must be refused."""
    by_id = dict((f.id, f) for f in facts)
    only = [i for group in (args.only or []) for i in group]
    for i in only:
        if i not in by_id:
            problems.append("--only %s: there is no fact with that id" % _show(i))
    if only:
        for f in facts:
            f.selected = f.id in only
    for item in args.from_file or []:
        fid, eq, path = item.partition("=")
        if not eq or not fid.strip() or not path.strip():
            problems.append("--from-file %s: write it as ID=PATH (the id of the fact, then the "
                            "saved copy)" % _show(item))
            continue
        f = by_id.get(fid.strip())
        if f is None:
            problems.append("--from-file %s: there is no fact with the id %s" % (_show(item), _show(fid.strip())))
        elif f.saved is not None:
            problems.append("--from-file %s: a saved copy was named twice for the id %s" % (_show(item), _show(f.id)))
        else:
            f.saved = path.strip()


def _is_conversation(root, source):
    """Whether a source is "conversation <date>": the word alone, or the word and something
    with a digit in it that is not an address and not the name of a file in the folder."""
    m = _CONVERSATION.match(source)
    if not m:
        return False
    rest = source[m.end():].strip()
    if not rest:
        return True
    if "://" in rest or "\\" in rest or not any(ch.isdigit() for ch in rest):
        return False
    try:
        return not os.path.lexists(os.path.join(os.path.realpath(root), source))
    except (OSError, ValueError):
        return True


def _classify(root, facts, problems):
    """Sort the sources by kind and list every one that is refused as written."""
    refused = []
    for f in facts:
        where = "line %d, id %s, source %s" % (f.line, _show(f.id), _show(f.source))
        webby = bool(_SCHEME.match(f.source)) and not re.match(r"^[A-Za-z]:[\\/]", f.source)
        webby = webby or f.source.startswith("//") or f.source.lower().startswith("www.")
        if _is_conversation(root, f.source):
            f.kind = "conversation"
        elif webby:
            f.kind = "web"
        else:
            f.kind = "local"
        if f.saved is not None:
            if f.kind != "web":
                problems.append("--from-file %s=%s: a saved copy stands in for a web address, and "
                                "the source of this fact is not a web address" % (_show(f.id), _show(f.saved)))
                continue
            try:
                f.path = local_path(root, f.saved)
                if not os.path.isfile(f.path):
                    problems.append("--from-file %s=%s: there is no file %s in the folder"
                                    % (_show(f.id), _show(f.saved), _show(f.saved)))
            except _Refuse as e:
                problems.append("--from-file %s=%s: %s" % (_show(f.id), _show(f.saved), e))
            continue
        try:
            if f.kind == "web":
                f.address = parse_address(f.source)
            elif f.kind == "local":
                f.path = local_path(root, f.source)
        except _Refuse as e:
            refused.append("%s: %s" % (where, e))
    return refused


def _refusal(problems, refused, asked):
    lines = ["refused: %d thing(s) must change before this run can start. No page was fetched "
             "and nothing was written." % (len(problems) + len(refused))]
    lines += ["  " + p for p in problems + refused]
    if refused:
        lines.append("Take each refused source out of the facts file (its fact then stays "
                     "unchecked) or, for a page they saved themselves, name the copy with "
                     "--from-file ID=PATH. An address is never reworded to get past a refusal.")
    if asked:
        lines.append("To list every refusal in one pass, the host names of the sources that "
                     "passed as written were looked up: %s." % ", ".join(asked))
    else:
        lines.append("No name was looked up.")
    return ToolError("\n".join(lines))


def _judge(f, page, copy=None):
    """Set the mark of a fact from what reading its source gave."""
    what = "the saved copy %s" % _show(copy) if copy else "the source"
    if page.texts is None:
        f.mark, f.reason = UNREACHABLE, page.why if not copy else "%s: %s" % (what, page.why)
        return
    f.at = page.at
    needle = f.folded.encode("utf-8", "surrogatepass")
    if any(needle in text for text in page.texts):
        f.mark = FOUND
        f.reason = "in %s; the address was not contacted" % what if copy else ""
    elif page.capped:
        f.mark = CAPPED
        f.reason = "only the first 2 MB of %s were read; the quote is not in them" % what
    else:
        f.mark = MISSING
        f.reason = "%s was read whole (%s characters of text); the quote is not in it" \
            % (what, "{:,}".format(page.size))
        if any(needle in text for text in page.hints):
            f.reason += (". It would be there only if a raised or lowered sign (a footnote "
                         "mark, an exponent) or a number inside a link were read as part of "
                         "the word or number beside it: look at the page")
        elif page.thin:
            f.reason += (". The page holds almost no text outside its scripts: it may be drawn "
                         "by scripts in a browser, which this program does not run")
    if copy and f.mark != FOUND:
        f.reason += "; the address was not contacted"


def _scratch_beside(path):
    """A new file beside the output, under a name nothing else has: (handle, name)."""
    return tempfile.mkstemp(prefix=".quote_check-", suffix=".tmp", dir=os.path.dirname(path))


def _say(text):
    """Print and hand on at once. When nobody is listening any more (the screen or the pipe
    was closed) the run stops as a fault: what it could not say, it did not do."""
    try:
        print(text)
        sys.stdout.flush()
    except BrokenPipeError:
        try:                # so that closing down does not trip over the same closed pipe
            os.dup2(os.open(os.devnull, os.O_WRONLY), sys.stdout.fileno())
        except (OSError, ValueError, AttributeError):
            pass
        raise ToolError("the lines of this run could not be printed (the screen or the pipe "
                          "was closed), so the run stopped. Nothing was written.", EXIT_FAULT)


def main(argv=None, _root=None, _net=None):
    args = build_parser().parse_args(argv)
    # This folder is where the program is run from, not where its own file is kept: a way's
    # program lives with the way, and the work it checks lives where the session works.
    root = os.path.abspath(_root) if _root else os.path.realpath(os.getcwd())
    if _network_path(args.facts):
        raise ToolError("refused: a facts file on a network share is not read. Nothing was "
                          "fetched and nothing was written.")
    facts, problems = read_facts(args.facts)
    _plan(args, root, facts, problems)
    out_path = _out_path(args, root, problems)

    refused = _classify(root, facts, problems)
    for f in facts:
        # a quote far too long is not folded at all: it is marked as too long below
        f.folded = fold(f.quote.replace(_BARRIER, " ")) if len(f.quote) <= 20 * MAX_QUOTE else None

    def too_much(f):
        return f.folded is None or len(f.folded) > MAX_QUOTE

    def too_little(f):
        return not too_much(f) and (len(f.folded) < MIN_QUOTE
                                    or sum(ch.isalnum() for ch in f.folded) < MIN_LETTERS)

    def fetched(f):
        return (f.kind == "web" and f.saved is None and f.selected and not args.no_web
                and f.address is not None and not too_much(f) and not too_little(f))
    wanted = {}
    for f in facts:
        if fetched(f):
            wanted.setdefault(f.address.key, f.address)
    per_host = {}
    for address in wanted.values():
        per_host[address.host] = per_host.get(address.host, 0) + 1
    over = []
    if len(wanted) > MAX_SOURCES:
        over.append("this run would fetch %d web sources; the limit is %d in one run (split the "
                    "facts file, or use --only)" % (len(wanted), MAX_SOURCES))
    for host in sorted(per_host):
        if per_host[host] > MAX_PER_HOST:
            over.append("this run would fetch %d addresses on %s; the limit is %d on one host"
                        % (per_host[host], host, MAX_PER_HOST))
    net = _net or Net()
    web = Web(net)
    if wanted and not problems and not over:
        web.look_up(sorted(per_host, key=lambda h: min(f.line for f in facts if fetched(f) and f.address.host == h)))
        for f in facts:
            if fetched(f) and isinstance(web.answers.get(f.address.host), list):
                reason = _leads_inside(f.address.host, web.answers[f.address.host])
                if reason:
                    refused.append("line %d, id %s, source %s: %s" % (f.line, _show(f.id), _show(f.source), reason))
        refused.sort(key=lambda text: int(re.match(r"line (\d+)", text).group(1)))
    if problems or refused or over:
        raise _refusal(problems + over, refused, web.asked)

    try:                    # can the output be written at all? Asked before anything is fetched.
        handle, scratch = _scratch_beside(out_path)
        os.close(handle)
        os.remove(scratch)
    except OSError as e:
        raise ToolError("refused: the output file %s cannot be written (%s). Nothing was "
                          "fetched and nothing was written." % (_show(_rel(root, out_path)), e.strerror or e))

    local = {}
    for f in facts:
        if not f.selected:
            f.mark, f.reason = NOT_CHECKED, "left out of this run (--only names other ids)"
        elif f.kind == "conversation":
            f.mark, f.reason = NOT_CHECKABLE, "their own words cannot be re-read by a program"
        elif f.kind == "web" and f.saved is None and args.no_web:
            f.mark, f.reason = NOT_CHECKED, "left out of this run (--no-web: nothing is fetched)"
        elif too_much(f):
            f.mark = MISSING
            f.reason = ("the quote has %s characters; over %s is not one passage, so the source "
                        "was not read" % ("{:,}".format(len(f.quote) if f.folded is None else len(f.folded)),
                                          "{:,}".format(MAX_QUOTE)))
        elif len(f.folded) < MIN_QUOTE:
            f.mark = MISSING
            f.reason = ("the quote has %d characters once its spaces are evened out; under %d is "
                        "too short to tell one page from another, so the source was not read"
                        % (len(f.folded), MIN_QUOTE))
        elif too_little(f):
            f.mark = MISSING
            f.reason = ("the quote holds fewer than %d letters and digits, too few to tell one "
                        "page from another, so the source was not read" % MIN_LETTERS)
        elif f.kind == "web" and f.saved is None:
            _judge(f, web.get(f.address))
        else:
            if f.path not in local:
                local[f.path] = read_local(f.path)
            _judge(f, local[f.path], copy=f.saved)
        line = "%-14s  %s  %s" % (f.mark, _show(f.id), _show(f.source))
        _say(line + (" | " + _show(f.reason) if f.reason else ""))

    if web.tried and not web.read:
        raise Unreadable(
            "not one of the %d web source(s) could be read (the reasons are on the lines above), "
            "so the check did not run: nothing was written, and no mark above may be used. If "
            "the network or a proxy blocks this program, save a page from the browser into "
            "inbox/ and name it with --from-file ID=PATH; to mark only the sources inside the "
            "folder, run again with --no-web." % web.tried)

    lines = []
    for f in facts:
        row = dict((k, v) for k, v in f.row.items() if k not in ("quote_check", "fetched_at"))
        if f.at:
            row["fetched_at"] = f.at
        row["quote_check"] = f.mark
        try:
            lines.append(json.dumps(row, ensure_ascii=False).encode("utf-8"))
        except UnicodeEncodeError:      # half a character pair, written as an escape in the file
            lines.append(json.dumps(row).encode("ascii"))
    count = dict((m, len([f for f in facts if f.mark == m])) for m in MARKS)
    summary = ["",
               "quote check of %d fact(s) on %s: found %d, missing %d, capped %d, unreachable %d, "
               "not checkable %d%s"
               % (len(facts), utc_now()[:10], count[FOUND], count[MISSING], count[CAPPED],
                  count[UNREACHABLE], count[NOT_CHECKABLE],
                  ", not checked %d" % count[NOT_CHECKED] if count[NOT_CHECKED] else ""),
               "Written: %s" % _show(_rel(root, out_path))]
    if web.asked:
        summary.append("Names looked up: %s" % ", ".join(web.asked))
    summary += ["Through the proxy set on this computer: %s" % label for label in web.proxies]
    if web.contacted:
        summary.append("Contacted, in order (%d):" % len(web.contacted))
        summary += ["  %s | %s" % (_show(shown), answer) for shown, answer in web.contacted]
    else:
        summary.append("Contacted: nothing. No address was fetched in this run.")

    # The file goes into place last, and only once everything was said: a run that cannot
    # finish its say (the screen was closed on it) leaves no file behind.
    scratch = None
    try:
        handle, scratch = _scratch_beside(out_path)
        with os.fdopen(handle, "wb") as fh:
            fh.write(b"\n".join(lines) + b"\n")
        try:
            mask = os.umask(0)
            os.umask(mask)
            os.chmod(scratch, 0o666 & ~mask)
        except OSError:
            pass
        _say("\n".join(summary))
        os.replace(scratch, out_path)
        scratch = None
    except OSError as e:
        raise ToolError("the output file %s could not be written (%s). The marks printed above "
                          "are not on disk: do not use them." % (_show(_rel(root, out_path)), e.strerror or e),
                          EXIT_FAULT)
    finally:
        if scratch is not None:
            try:
                os.remove(scratch)
            except OSError:
                pass
    return EXIT_CLEAN if count[FOUND] == len(facts) else EXIT_FLAGGED


if __name__ == "__main__":
    run_main(main)
