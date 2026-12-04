#!/usr/bin/env node
/**
 * @purpose Holds the plugin's README to what its hooks module really sends. Anthropic's directory
 * check of 4 Dec 2026 refuses the plugin unless its README says what the mod fetches and what the
 * hook watching tool calls does with them (R1), what it submits as the person (R2), which tools it
 * calls without the model asking and when (R3), and what it sends and where (R4, R5), and notes what
 * its prompt.submit and tool.describe hooks do (N2, N3). The README renders source/words.json's
 * "sends" and "hooks" lists (scripts/generate.mjs); this reads the module's own source and compares
 * both ways: every Dazzer call, with each argument's fixed value or the named source of its value,
 * every sentence submitted as the person, the hook or button press that triggers each, and every
 * event the module registers. tests/dazzer-plate holds the same list to the module as it runs.
 *
 * It reads the code as this repository formats it: a top-level function ends at the first line that
 * is "}" alone, and comments and strings are blanked, offsets kept, to find the code's structure,
 * whose words are then read back from the source at the same offsets.
 */

import { join } from "node:path";
import { REPO_ROOT, exists, read, readJson, rel, runGate } from "./lib/gate.mjs";

const PLUGIN = join(REPO_ROOT, "plugins", "dazzer");
const MODULE = join(PLUGIN, "hooks", "recall.tsx");
const HELPERS = join(PLUGIN, "hooks", "plate.tsx");
const README = join(PLUGIN, "README.md");
const WORDS = join(REPO_ROOT, "source", "words.json");

const FAILS =
  "a call, argument value, value source, trigger or submitted sentence the module makes differs from what the README says, or the README names one the module does not make";

/** The code that gives a value from outside the code, and that source's name in the list. */
const SOURCES = {
  "e.text": "message",
  "await $.session.id()": "session",
  zone: "timeZone",
  "partOfKey(key)": "group",
  "keyOf(group)": "group",
  "row.id": "item",
};

/** Anthropic's findings each kind of thing answers (its check of 4 Dec 2026). */
const FINDINGS = { dazzer: "R1, R3, R4, R5", ai: "R2" };
const HOOK_FINDINGS = { "prompt.submit": "N2", "tool.describe": "N3", "tool.call": "R1" };

// --- reading code ---------------------------------------------------------------------------

/** The source with comments and the insides of strings and templates blanked, newlines kept. */
function blank(src) {
  const spaces = (text) => text.replace(/[^\n]/g, " ");
  let out = "";
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === "/" && src[i + 1] === "/") {
      const end = src.indexOf("\n", i);
      const j = end < 0 ? src.length : end;
      out += spaces(src.slice(i, j));
      i = j;
    } else if (c === "/" && src[i + 1] === "*") {
      const end = src.indexOf("*/", i + 2);
      const j = end < 0 ? src.length : end + 2;
      out += spaces(src.slice(i, j));
      i = j;
    } else if (c === "'" || c === '"') {
      // A quote string ends at its line: an apostrophe in JSX text blanks that line's end, no more.
      let j = i + 1;
      while (j < src.length && src[j] !== c && src[j] !== "\n") j += src[j] === "\\" ? 2 : 1;
      const closed = src[j] === c;
      out += c + spaces(src.slice(i + 1, j)) + (closed ? c : "");
      i = closed ? j + 1 : j;
    } else if (c === "`") {
      let j = i + 1;
      let depth = 0;
      while (j < src.length && !(depth === 0 && src[j] === "`")) {
        if (src[j] === "\\") j += 1;
        else if (src[j] === "$" && src[j + 1] === "{") (depth += 1), (j += 1);
        else if (depth > 0 && src[j] === "{") depth += 1;
        else if (depth > 0 && src[j] === "}") depth -= 1;
        j += 1;
      }
      out += "`" + spaces(src.slice(i + 1, j)) + "`";
      i = j + 1;
    } else if (c === "/" && (/[(,=:[!&|?{};]$/.test(out.trimEnd()) || /\b(?:return|typeof|case)$/.test(out.trimEnd()))) {
      // A regular expression, whose quotes and backticks are not strings: /`/g.
      let j = i + 1;
      let inClass = false;
      while (j < src.length && src[j] !== "\n" && !(src[j] === "/" && !inClass)) {
        if (src[j] === "\\") j += 1;
        else if (src[j] === "[") inClass = true;
        else if (src[j] === "]") inClass = false;
        j += 1;
      }
      out += "/" + spaces(src.slice(i + 1, j)) + "/";
      i = j + 1;
    } else {
      out += c;
      i += 1;
    }
  }
  return out;
}

const OPEN = { "(": ")", "[": "]", "{": "}" };

/** The index of the bracket closing the one at `at`. */
function closing(code, at) {
  let depth = 0;
  for (let i = at; i < code.length; i++) {
    if (OPEN[code[i]]) depth += 1;
    else if (")]}".includes(code[i]) && --depth === 0) return i;
  }
  return code.length;
}

/** The parts of the text between `open` and its closing bracket, split at top-level commas, as [start, end] offsets. */
function partsIn(code, open) {
  const shut = closing(code, open);
  const parts = [];
  let depth = 0;
  let start = open + 1;
  for (let i = open + 1; i <= shut; i++) {
    if (OPEN[code[i]]) depth += 1;
    else if (")]}".includes(code[i]) && i < shut) depth -= 1;
    if ((code[i] === "," && depth === 0) || i === shut) {
      if (code.slice(start, i).trim() !== "") parts.push([start, i]);
      start = i + 1;
    }
  }
  return parts;
}

/** One file read for structure: its source, its blanked code, and the line of an offset. */
function fileOf(path) {
  const src = read(path);
  return { path, src, code: blank(src), lineAt: (at) => src.slice(src.lastIndexOf("\n", at - 1) + 1, src.indexOf("\n", at) < 0 ? src.length : src.indexOf("\n", at)) };
}

/**
 * Every top-level function and arrow constant: its name, its span and its parameter names. A block
 * ends at the first line that is "}" alone; an arrow written on one line ends with its line.
 */
function functionsOf(file) {
  const found = new Map();
  const declared = /^(?:export\s+)?(?:(?:async\s+)?function\s+([\w$]+)\s*(?:<[^>]*>)?\s*\(|const\s+([\w$]+)\s*(?::\s*[\w$]+\s*)?=\s*(?:async\s*)?\()/gm;
  for (const m of file.code.matchAll(declared)) {
    const open = m.index + m[0].length - 1;
    const lineEnd = file.code.indexOf("\n", m.index);
    const isBlock = m[1] !== undefined || file.code.slice(m.index, lineEnd).trimEnd().endsWith("{");
    const blockEnd = file.code.indexOf("\n}", m.index);
    const end = isBlock ? (blockEnd < 0 ? file.code.length : blockEnd + 2) : lineEnd;
    const params = partsIn(file.code, open).map(([s, e]) => file.src.slice(s, e).trim().match(/^(?:\.\.\.)?([\w$]+)/)?.[1]);
    found.set(m[1] ?? m[2], { name: m[1] ?? m[2], file, start: m.index, end, params, declaredAt: m.index });
  }
  return found;
}

/** Every call of a top-level function inside [start, end): the callee, where, and its arguments' source. */
function callsIn(file, fns, start, end) {
  const calls = [];
  for (const m of file.code.slice(start, end).matchAll(/(?<![\w$.])([\w$]+)\s*\(/g)) {
    const at = start + m.index;
    const fn = fns.get(m[1]);
    if (fn === undefined || fn.file !== file || at === fn.declaredAt || /function\s*$/.test(file.code.slice(Math.max(0, at - 20), at))) continue;
    const open = at + m[0].length - 1;
    calls.push({ callee: fn, at, args: partsIn(file.code, open).map(([s, e]) => file.src.slice(s, e).trim()) });
  }
  return calls;
}

const isText = (expr) => /^'(?:[^'\\]|\\.)*'$|^"(?:[^"\\]|\\.)*"$/.test(expr);
const textOf = (expr) => expr.slice(1, -1).replace(/\\(.)/g, "$1");
const squash = (expr) => expr.replace(/\s+/g, " ").trim();

// --- what the module does -------------------------------------------------------------------

/**
 * Reads the module: every event it registers, every button press in the pane, the call graph of its
 * top-level functions, and each Dazzer call and submitted sentence, traced back through the functions
 * that pass its words along to the call that names them, with the triggers that reach that call.
 */
function moduleSends(findings) {
  const mod = fileOf(MODULE);
  const helpers = exists(HELPERS) ? fileOf(HELPERS) : undefined;
  const fns = functionsOf(mod);
  const helperFns = helpers ? functionsOf(helpers) : new Map();
  const say = (at, message) => findings.push({ file: rel(MODULE), line: mod.src.slice(0, at).split("\n").length, message });

  /** A constant's text: written at the top of the module, or exported by the helpers it imports. */
  const constant = (name) => {
    for (const file of [mod, helpers].filter(Boolean)) {
      const m = file.src.match(new RegExp(`^(?:export\\s+)?const\\s+${name.replaceAll("$", "\\$")}\\s*=\\s*(.+)$`, "m"));
      if (m && isText(m[1].trim())) return textOf(m[1].trim());
    }
    return undefined;
  };

  /** The function whose span holds `at`. */
  const fnAt = (at) => [...fns.values()].find((fn) => fn.start <= at && at < fn.end);
  const callers = (fn) => [...fns.values()].flatMap((one) => callsIn(mod, fns, one.start, one.end)).filter((call) => call.callee === fn);

  /**
   * Follows an expression back to where its words are written: a local constant to its value, a
   * parameter to the argument each caller passes. Each end is [function, offset of the call there, expression].
   */
  function trace(fn, at, expr, seen = new Set()) {
    const id = expr.trim();
    if (!/^[\w$]+$/.test(id) || fn === undefined || seen.has(`${fn.name}:${id}`)) return [{ fn, at, expr: id }];
    seen.add(`${fn.name}:${id}`);
    const local = new RegExp(`\\b(?:const|let)\\s+${id.replaceAll("$", "\\$")}\\s*(?::[^=]+)?=\\s*`, "g");
    const m = local.exec(mod.code.slice(fn.start, fn.end));
    if (m) {
      const from = fn.start + m.index + m[0].length;
      const end = mod.code[from] === "{" ? closing(mod.code, from) + 1 : mod.code.indexOf("\n", from);
      return trace(fn, at, mod.src.slice(from, end), seen);
    }
    const index = fn.params.indexOf(id);
    if (index < 0) return [{ fn, at, expr: id }];
    const ends = [];
    for (const call of callers(fn)) ends.push(...trace(fnAt(call.at), call.at, call.args[index] ?? "undefined", seen));
    return ends;
  }

  /** What an expression sends: a fixed value, or { from } a named source, or { unknown } code the list cannot name. */
  function valueOf(fn, expr) {
    const e = squash(expr);
    if (isText(e)) return textOf(e);
    if (/^-?\d+(?:\.\d+)?$/.test(e)) return Number(e);
    if (e === "true" || e === "false") return e === "true";
    if (SOURCES[e] !== undefined) return { from: SOURCES[e] };
    const replaced = e.match(/^([\w$]+)\.replace\(\s*'(\$\{\w+\})'\s*,\s*\(\)\s*=>\s*(.+)\)$/);
    if (replaced) {
      const base = constant(replaced[1]);
      const inner = valueOf(fn, replaced[3]);
      if (base !== undefined && typeof inner?.from === "string") return { from: inner.from, as: base.replace(replaced[2], `\${${inner.from}}`) };
      return { unknown: e };
    }
    if (/^[\w$]+$/.test(e)) {
      const ends = trace(fn, 0, e);
      if (ends.length === 1 && ends[0].expr === e && ends[0].fn === fn) return constant(e) ?? { unknown: e };
      const values = [...new Set(ends.map((end) => JSON.stringify(valueOf(end.fn, end.expr))))];
      return values.length === 1 ? JSON.parse(values[0]) : { unknown: `${e}, given ${values.join(" or ")}` };
    }
    return { unknown: e };
  }

  /** An object literal's entries, each key with what it sends; a spread such as ...(zone === undefined ? {} : { time_zone: zone }) gives its one key. */
  function entriesOf(fn, objectExpr) {
    const text = objectExpr.trim();
    if (!text.startsWith("{")) return undefined;
    const code = blank(text);
    const out = {};
    for (const [s, e] of partsIn(code, 0)) {
      const part = squash(text.slice(s, e));
      const spread = part.match(/^\.\.\.\(\s*[\w$]+ === undefined \? \{\} : \{ ([\w$]+): (.+) \}\s*\)$/);
      const pair = spread ? [spread[1], spread[2]] : part.includes(":") ? [part.slice(0, part.indexOf(":")).trim(), part.slice(part.indexOf(":") + 1)] : [part, part];
      out[pair[0]] = valueOf(fn, pair[1]);
    }
    return out;
  }

  /** The sentences an expression submits: a string, a template, or every string a helper such as theQuestion() returns. */
  function sentencesOf(fn, expr) {
    const e = expr.trim();
    const named = (template) =>
      template.replace(/\$\{([^}]*)\}/g, (_, inner) => {
        const source = SOURCES[squash(inner)];
        return source === undefined ? `\${?${squash(inner)}}` : `\${${source}}`;
      });
    if (isText(e)) return [textOf(e)];
    if (e.startsWith("`") && e.endsWith("`")) return [named(e.slice(1, -1))];
    const call = e.match(/^([\w$]+)\(/);
    const helper = call && (helperFns.get(call[1]) ?? fns.get(call[1]));
    if (!helper) return [`\${?${e}}`];
    const { src, code } = helper.file;
    const out = [];
    for (let i = helper.start; i < helper.end; i++) {
      if (!["'", '"', "`"].includes(code[i])) continue;
      const j = code.indexOf(code[i], i + 1);
      const literal = src.slice(i + 1, j);
      out.push(code[i] === "`" ? named(literal) : literal);
      i = j;
    }
    return out;
  }

  // The triggers: each registration, its own label ("command.run plate" for a command's), and each
  // button press inside one, which is its own trigger and not the registration's.
  const triggers = [];
  for (const m of mod.code.matchAll(/(?<![\w$.])on\(\s*(['"])/g)) {
    const open = m.index + 2;
    const quote = m.index + m[0].length - 1;
    const event = mod.src.slice(quote + 1, mod.src.indexOf(m[1], quote + 1));
    const filter = mod.src.slice(quote, closing(mod.code, open)).match(/^['"][^'"]*['"]\s*,\s*\{\s*command:\s*'([^']+)'/);
    triggers.push({ label: filter ? `${event} ${filter[1]}` : event, start: m.index, end: closing(mod.code, open), presses: [] });
  }
  for (const m of mod.code.matchAll(/\bonPress=\{/g)) {
    const owner = triggers.find((t) => t.start < m.index && m.index < t.end);
    const button = mod.src.lastIndexOf("<Button", m.index);
    const key = mod.src.slice(button, m.index).match(/key=(?:"([^"]+)"|\{`([^`:$]+))/);
    const press = { label: `press ${key?.[1] ?? key?.[2] ?? "?"}`, start: m.index, end: closing(mod.code, m.index + m[0].length - 1) + 1, presses: [] };
    owner?.presses.push(press);
    triggers.push(press);
  }

  // What each trigger reaches: the functions it calls, and theirs, with any text argument bound to
  // its parameter, so a call written under `if (by === 'person')` is not reached by a caller passing 'ai'.
  const isDead = (at, bound) => {
    const guard = mod.lineAt(at).match(/\bif\s*\(\s*([\w$]+)\s*===\s*'([^']*)'\s*\)/);
    return guard !== null && bound[guard[1]] !== undefined && bound[guard[1]] !== guard[2];
  };
  const bind = (call) => Object.fromEntries(call.callee.params.flatMap((param, i) => (isText(call.args[i] ?? "") ? [[param, textOf(call.args[i])]] : [])));
  for (const trigger of triggers) {
    const skip = (at) => trigger.presses.some((press) => press.start <= at && at < press.end);
    const visits = new Map();
    const queue = callsIn(mod, fns, trigger.start, trigger.end).filter((call) => !skip(call.at)).map((call) => ({ fn: call.callee, bound: bind(call) }));
    while (queue.length > 0) {
      const { fn, bound } = queue.shift();
      const key = JSON.stringify(bound);
      if (!visits.has(fn)) visits.set(fn, new Map());
      if (visits.get(fn).has(key)) continue;
      visits.get(fn).set(key, bound);
      for (const call of callsIn(mod, fns, fn.start, fn.end)) if (!isDead(call.at, bound)) queue.push({ fn: call.callee, bound: bind(call) });
    }
    trigger.reaches = (fn, at) =>
      (trigger.start <= at && at < trigger.end && !skip(at)) || [...(visits.get(fn)?.values() ?? [])].some((bound) => !isDead(at, bound));
  }
  const triggersOf = (fn, at) => [...new Set(triggers.filter((t) => t.reaches(fn, at)).map((t) => t.label))];

  // Each Dazzer call and each sentence submitted as the person, from the call that names it.
  const sends = [];
  for (const m of mod.code.matchAll(/\$\.(mcp\.call|prompt\.submit)\s*\(/g)) {
    const fn = fnAt(m.index);
    const args = partsIn(mod.code, m.index + m[0].length - 1).map(([s, e]) => mod.src.slice(s, e).trim());
    if (m[1] === "mcp.call") {
      for (const end of trace(fn, m.index, args[1] ?? "")) {
        const tool = valueOf(end.fn, end.expr);
        // The arguments travel with the tool through the same calls: read them at the call that names the tool.
        const argsHere = end.fn === fn ? args[2] : callsIn(mod, fns, end.fn.start, end.fn.end).find((call) => call.at === end.at)?.args[fn.params.indexOf(args[2])];
        const traced = trace(end.fn, end.at, argsHere ?? "");
        if (typeof tool !== "string" || traced.length !== 1) {
          say(m.index, `a Dazzer call whose tool or arguments this check cannot read back to where they are written (${JSON.stringify(tool)})`);
          continue;
        }
        const entries = entriesOf(traced[0].fn, traced[0].expr);
        if (entries === undefined) say(m.index, `a Dazzer call to ${tool} whose arguments are not written as one object (${squash(traced[0].expr)})`);
        sends.push({ to: "dazzer", tool, args: entries ?? {}, when: triggersOf(end.fn, end.at), line: end.at });
      }
    } else {
      const text = (args[0] ?? "").match(/\btext\b\s*(?::\s*([^,}]+))?/);
      if (text === null) say(m.index, "a sentence submitted as the person whose text this check cannot read");
      const expr = squash(text?.[1] ?? "text");
      for (const end of trace(fn, m.index, expr)) {
        sends.push({ to: "ai", sentences: sentencesOf(end.fn, end.expr), when: triggersOf(end.fn, end.at), line: end.at });
      }
    }
  }
  for (const send of sends) {
    const unknown = Object.entries(send.args ?? {}).filter(([, value]) => value?.unknown !== undefined);
    for (const [key, value] of unknown) say(send.line, `the call to ${send.tool} sends \`${key}\` from ${value.unknown}, a value the list cannot name (fixed, or one of ${[...new Set(Object.values(SOURCES))].join(", ")})`);
    for (const sentence of send.sentences ?? []) if (sentence.includes("${?")) say(send.line, `submits "${sentence}", whose words this check cannot name`);
  }
  return { sends, events: triggers.filter((t) => !t.label.startsWith("press ")).map((t) => t.label) };
}

// --- the comparison -------------------------------------------------------------------------

const keyOf = (send) => (send.to === "ai" ? `ai:${[...send.sentences].sort().join("|")}` : `dazzer:${send.tool}(${Object.keys(send.args ?? {}).sort().join(",")})`);
const said = (send) =>
  send.to === "ai" ? `the sentence submitted as the person ${send.sentences.map((s) => JSON.stringify(s)).join(" or ")}` : `the call to Dazzer's ${send.tool} with ${JSON.stringify(send.args)}`;
const sameSet = (a, b) => a.length === b.length && a.every((one) => b.includes(one));

runGate({
  id: "readme-discloses",
  purpose:
    "plugins/dazzer/README.md says what the hooks module sends, to where and when, and what each hook sees and changes, so Anthropic's directory does not refuse it (its check of 4 Dec 2026, R1 to R5, N2, N3).",
  rule: FAILS,
  assert(findings) {
    const fail = (file, message) => findings.push({ file, message });
    const words = readJson(WORDS, findings) ?? {};
    const readme = exists(README) ? read(README) : "";
    const { sends, events } = moduleSends(findings);
    const listed = Array.isArray(words.sends) ? words.sends : [];
    const hooks = Array.isArray(words.hooks) ? words.hooks : [];
    if (!Array.isArray(words.sends)) fail(rel(WORDS), 'has no "sends" list, so the README cannot say what the module sends');
    if (!Array.isArray(words.hooks)) fail(rel(WORDS), 'has no "hooks" list, so the README cannot say what each hook sees and changes');

    // Each entry is whole, and the README carries it.
    for (const entry of listed) {
      const whole =
        Array.isArray(entry?.when) && entry.when.length > 0 && typeof entry.says === "string" && entry.says.trim() !== "" &&
        ((entry.to === "dazzer" && typeof entry.tool === "string" && entry.args !== null && typeof entry.args === "object") ||
          (entry.to === "ai" && Array.isArray(entry.sentences) && entry.sentences.length > 0));
      if (!whole) fail(rel(WORDS), `"sends" holds ${JSON.stringify(entry)}, which is not a whole entry: to (dazzer or ai), when, says, and a tool with args or the sentences`);
      else if (!readme.includes(entry.says)) fail(rel(README), `does not carry what "sends" says of ${said(entry)}; run node scripts/generate.mjs`);
      for (const moment of entry?.when ?? []) if (typeof words.moments?.[moment] !== "string") fail(rel(WORDS), `"moments" gives no plain words for the trigger "${moment}"`);
    }
    for (const hook of hooks) {
      if (typeof hook?.event !== "string" || typeof hook.says !== "string") fail(rel(WORDS), `"hooks" holds ${JSON.stringify(hook)}, which is not an event with what it says`);
      else if (!readme.includes(hook.says)) fail(rel(README), `does not carry what "hooks" says of ${hook.event}; run node scripts/generate.mjs`);
    }

    // Both ways: every send the module makes is listed, as it is made, and every listed one is made.
    const byKey = new Map(listed.filter((entry) => entry?.to !== undefined).map((entry) => [keyOf(entry), entry]));
    const made = new Set();
    for (const send of sends) {
      const key = keyOf(send);
      made.add(key);
      const entry = byKey.get(key);
      if (entry === undefined) {
        fail(rel(README), `${FINDINGS[send.to]}: does not say ${said(send)}, made on ${send.when.join(", ") || "no trigger found"}`);
        continue;
      }
      for (const [arg, value] of Object.entries(send.args ?? {})) {
        if (JSON.stringify(entry.args[arg]) !== JSON.stringify(value)) {
          fail(rel(README), `${FINDINGS.dazzer}: says Dazzer's ${send.tool} gets \`${arg}\` ${JSON.stringify(entry.args[arg])}, and the module sends ${JSON.stringify(value)}`);
        }
      }
      const when = [...new Set(entry.when.map((moment) => moment.replace(/ after .*$/, "")))];
      if (!sameSet(when, send.when)) fail(rel(README), `${FINDINGS[send.to]}: says ${said(send)} is made on ${when.join(", ")}, and the module makes it on ${send.when.join(", ") || "nothing"}`);
    }
    for (const entry of byKey.values()) {
      if (!made.has(keyOf(entry))) fail(rel(README), `${FINDINGS[entry.to] ?? "R4"}: names ${said(entry)}, which the module does not make`);
    }

    // Every event the module registers is said, and nothing it does not register.
    for (const event of events) {
      if (!hooks.some((hook) => hook?.event === event)) fail(rel(README), `${HOOK_FINDINGS[event] ?? "no finding of its own"}: does not say what the ${event} hook sees and changes`);
    }
    for (const hook of hooks) if (typeof hook?.event === "string" && !events.includes(hook.event)) fail(rel(README), `says what a ${hook.event} hook does, and the module registers none`);
  },
});
