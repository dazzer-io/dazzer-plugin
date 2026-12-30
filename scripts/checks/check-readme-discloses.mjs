#!/usr/bin/env node
/**
 * @purpose Holds the README of each copy that carries the hooks module, plugins/dazzer's and
 * store/claude's, to what that copy's own module really sends. Anthropic's directory
 * check of 4 Dec 2026 refuses the plugin unless its README says what the mod fetches and what the
 * hook watching tool calls does with them (R1), what it submits as the person (R2), which tools it
 * calls without the model asking and when (R3), and what it sends and where (R4, R5), and notes what
 * its prompt.submit and tool.describe hooks do (N2, N3). The README renders source/words.json's
 * "sends", "reports" and "hooks" lists (scripts/generate.mjs); this reads the module's own source and
 * compares both ways: every Dazzer call, with each argument's fixed value or the named source of its
 * value, the hook that triggers each, and every event the module registers. Since 1.2 the module
 * submits nothing as the person, and a submission is refused outright. A module that reports a run
 * of the plugin's launcher (program_ran) must have the README say, in what its tool.call hook does,
 * that the launcher runs a program checked by its SHA-256 and that each run is reported to Dazzer
 * as program_ran, and one that reports a use of the control (control_act) must have what "reports" says
 * name it, so a new kind of report is never sent unsaid. tests/dazzer-plate holds the same lists to the module as it runs:
 * plate.test.ts the sends, report.test.ts the reports, which go only to a Dazzer listing
 * computer_report. store/claude carries no launcher, so its README says so in place of what the
 * launcher does; each such place is one entry of source/words.json's "storeSays", read here as the
 * generator writes it.
 *
 * It reads the code as this repository formats it: a top-level function ends at the first line that
 * is "}" alone, and comments and strings are blanked, offsets kept, to find the code's structure,
 * whose words are then read back from the source at the same offsets.
 */

import { join } from "node:path";
import { REPO_ROOT, exists, read, readJson, rel, runGate } from "./lib/gate.mjs";
import { OPEN, blank, closing } from "./lib/module-code.mjs";
import { sayOfStore } from "../pack.mjs";

/** Each copy that carries the module, and whether its words are Claude's store copy's. */
const CARRIERS = [
  { dir: join(REPO_ROOT, "plugins", "dazzer"), isStore: false },
  { dir: join(REPO_ROOT, "store", "claude"), isStore: true },
];
const WORDS = join(REPO_ROOT, "source", "words.json");

const FAILS =
  "a call, argument value, value source or trigger the module makes differs from what the README says, the README names one the module does not make, the module submits a sentence as the person, or the README does not say the launcher runs a program checked by its SHA-256 and reports program_ran to Dazzer, or that a use of the control is reported as control_act";

/** The code that gives a value from outside the code, and that source's name in the list. */
const SOURCES = {
  "e.text": "message",
  "await $.session.id()": "session",
  "its?.thread ?? chat": "saved_under",
  batch: "events",
  to: "place",
};

/**
 * The workspace a chat holds to, spread into a call as the field its tool takes it as. Dazzer names that
 * field in its answer (hooks/control.tsx's ownPlace), so it is not in the code: a call to a tool not
 * named here is refused until the list says what it sends.
 */
const PLACED = "...placed";
const PLACED_AS = { recall: "workspace", resume: "workspace_id" };
/** The workspace the AI named as it saved the chat's place, spread in before the one the chat holds to, which wins. */
const SAVED_IN = "...(its?.workspace === undefined ? {} : { workspace_id: its.workspace })";

/** The function that sends a message too long for one question as its start and its end, and the words that say so. */
const SHORTENS = /^messagePart\((.+)\)$/;
const SHORTENED = "as its start and its end";

/** Anthropic's findings a Dazzer call answers (its check of 4 Dec 2026). */
const FINDINGS = "R1, R3, R4, R5";
const HOOK_FINDINGS = { "prompt.submit": "N2", "tool.describe": "N3", "tool.call": "R1" };
/** What the module reports of a launcher run, and the launcher it runs. */
const LAUNCH_REPORT = "program_ran";
const LAUNCHER = "launch.sh";
/** What a copy with no launcher says of it. */
const NO_LAUNCHER = "carries no launcher";
/** What the module reports of each use of the control in a chat. */
const CONTROL_REPORT = "control_act";

// --- reading code ---------------------------------------------------------------------------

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
 * Reads the module: every event it registers, the call graph of its top-level functions, and each
 * Dazzer call, traced back through the functions that pass its words along to the call that names
 * them, with the triggers that reach that call.
 */
function moduleSends(MODULE, findings) {
  const mod = fileOf(MODULE);
  const fns = functionsOf(mod);
  const say = (at, message) => findings.push({ file: rel(MODULE), line: mod.src.slice(0, at).split("\n").length, message });

  /** A constant's text, written at the top of the module. */
  const constant = (name) => {
    const m = mod.src.match(new RegExp(`^(?:export\\s+)?const\\s+${name.replaceAll("$", "\\$")}\\s*=\\s*(.+)$`, "m"));
    return m && isText(m[1].trim()) ? textOf(m[1].trim()) : undefined;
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
    if (SHORTENS.test(e)) return valueOf(fn, e.match(SHORTENS)[1]);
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

  /** An object literal's entries, each key with what it sends to `tool`. */
  function entriesOf(fn, objectExpr, tool) {
    const text = objectExpr.trim();
    if (!text.startsWith("{")) return undefined;
    const code = blank(text);
    const out = {};
    for (const [s, e] of partsIn(code, 0)) {
      const part = squash(text.slice(s, e));
      if (part === PLACED && PLACED_AS[tool] !== undefined && /\bconst placed = [^\n]*\bownPlace\(/.test(mod.code)) {
        out[PLACED_AS[tool]] = { from: out[PLACED_AS[tool]]?.from === "saved_in" ? "picked_or_saved_in" : "picked" };
        continue;
      }
      if (part === SAVED_IN) {
        out.workspace_id = { from: "saved_in" };
        continue;
      }
      const pair = part.includes(":") ? [part.slice(0, part.indexOf(":")).trim(), part.slice(part.indexOf(":") + 1)] : [part, part];
      out[pair[0]] = valueOf(fn, pair[1]);
    }
    return out;
  }

  // The triggers: each registration, by its event.
  const triggers = [];
  for (const m of mod.code.matchAll(/(?<![\w$.])on\(\s*(['"])/g)) {
    const open = m.index + 2;
    const quote = m.index + m[0].length - 1;
    const event = mod.src.slice(quote + 1, mod.src.indexOf(m[1], quote + 1));
    triggers.push({ label: event, start: m.index, end: closing(mod.code, open) });
  }

  // What each trigger reaches: the functions it calls, and theirs.
  for (const trigger of triggers) {
    const visits = new Set();
    const queue = callsIn(mod, fns, trigger.start, trigger.end).map((call) => call.callee);
    while (queue.length > 0) {
      const fn = queue.shift();
      if (visits.has(fn)) continue;
      visits.add(fn);
      for (const call of callsIn(mod, fns, fn.start, fn.end)) queue.push(call.callee);
    }
    trigger.reaches = (fn, at) => (trigger.start <= at && at < trigger.end) || visits.has(fn);
  }
  const triggersOf = (fn, at) => [...new Set(triggers.filter((t) => t.reaches(fn, at)).map((t) => t.label))];

  // Nothing is submitted as the person since 1.2: the README cannot list one (R2), so one is refused.
  for (const m of mod.code.matchAll(/\$\.prompt\.submit\s*\(/g)) say(m.index, "R2: submits a sentence as the person, which the module never does and the README cannot list");

  // Each Dazzer call, from the call that names it.
  const sends = [];
  for (const m of mod.code.matchAll(/\$\.mcp\.call\s*\(/g)) {
    const fn = fnAt(m.index);
    const args = partsIn(mod.code, m.index + m[0].length - 1).map(([s, e]) => mod.src.slice(s, e).trim());
    for (const end of trace(fn, m.index, args[1] ?? "")) {
      const tool = valueOf(end.fn, end.expr);
      // The arguments travel with the tool through the same calls: read them at the call that names the tool.
      const argsHere = end.fn === fn ? args[2] : callsIn(mod, fns, end.fn.start, end.fn.end).find((call) => call.at === end.at)?.args[fn.params.indexOf(args[2])];
      const traced = trace(end.fn, end.at, argsHere ?? "");
      if (typeof tool !== "string" || traced.length !== 1) {
        say(m.index, `a Dazzer call whose tool or arguments this check cannot read back to where they are written (${JSON.stringify(tool)})`);
        continue;
      }
      const entries = entriesOf(traced[0].fn, traced[0].expr, tool);
      if (entries === undefined) say(m.index, `a Dazzer call to ${tool} whose arguments are not written as one object (${squash(traced[0].expr)})`);
      sends.push({ to: "dazzer", tool, args: entries ?? {}, when: triggersOf(end.fn, end.at), line: end.at });
    }
  }
  for (const send of sends) {
    const unknown = Object.entries(send.args ?? {}).filter(([, value]) => value?.unknown !== undefined);
    for (const [key, value] of unknown) say(send.line, `the call to ${send.tool} sends \`${key}\` from ${value.unknown}, a value the list cannot name (fixed, or one of ${[...new Set(Object.values(SOURCES))].join(", ")})`);
  }
  // Each kind of report is written as a string in the module.
  const reportsKind = (kind) => new RegExp(`kind:\\s*'${kind}'`).test(mod.src);
  return { sends, events: triggers.map((t) => t.label), launches: reportsKind(LAUNCH_REPORT), controls: reportsKind(CONTROL_REPORT), shortens: /=>\s*messagePart\(/.test(mod.code) };
}

// --- the comparison -------------------------------------------------------------------------

const keyOf = (send) => `${send.to}:${send.tool}(${Object.keys(send.args ?? {}).sort().join(",")})`;
const said = (send) => `the call to Dazzer's ${send.tool} with ${JSON.stringify(send.args)}`;
const sameSet = (a, b) => a.length === b.length && a.every((one) => b.includes(one));

runGate({
  id: "readme-discloses",
  purpose:
    "plugins/dazzer/README.md and store/claude/README.md say what the hooks module sends, to where and when, and what each hook sees and changes, so Anthropic's directory does not refuse it (its check of 4 Dec 2026, R1 to R5, N2, N3).",
  rule: FAILS,
  assert(findings) {
    const words = readJson(WORDS, findings) ?? {};
    for (const { dir, isStore } of CARRIERS) disclosed(dir, isStore ? sayAll(words) : words, findings);
  },
});

/** The words as Claude's store copy's README says them: every sentence with what is not so of it put right. */
function sayAll(words) {
  const say = (node) =>
    typeof node === "string" ? sayOfStore(node, words.storeSays) : Array.isArray(node) ? node.map(say) : node !== null && typeof node === "object" ? Object.fromEntries(Object.entries(node).map(([key, value]) => [key, say(value)])) : node;
  return { ...words, sends: say(words.sends), reports: say(words.reports), hooks: say(words.hooks) };
}

/** Holds one copy's README to its own module, both ways. */
function disclosed(PLUGIN, words, findings) {
  const fail = (file, message) => findings.push({ file, message });
  const [MODULE, README] = [join(PLUGIN, "hooks", "recall.tsx"), join(PLUGIN, "README.md")];
  if (!exists(MODULE)) {
    fail(rel(MODULE), "is missing, so nothing says whether the README beside it tells what the module does");
    return;
  }
  const readme = exists(README) ? read(README) : "";
  const { sends, events, launches, controls, shortens } = moduleSends(MODULE, findings);
  const listed = [...(Array.isArray(words.sends) ? words.sends : []), ...(Array.isArray(words.reports) ? words.reports : [])];
  const hooks = Array.isArray(words.hooks) ? words.hooks : [];
  if (!Array.isArray(words.sends)) fail(rel(WORDS), 'has no "sends" list, so the README cannot say what the module sends');
  if (!Array.isArray(words.hooks)) fail(rel(WORDS), 'has no "hooks" list, so the README cannot say what each hook sees and changes');

  // Each entry is whole, and the README carries it.
  for (const entry of listed) {
    const whole =
      Array.isArray(entry?.when) && entry.when.length > 0 && typeof entry.says === "string" && entry.says.trim() !== "" &&
      entry.to === "dazzer" && typeof entry.tool === "string" && entry.args !== null && typeof entry.args === "object";
    if (!whole) fail(rel(WORDS), `"sends" holds ${JSON.stringify(entry)}, which is not a whole entry: to dazzer, when, says, and a tool with args`);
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
      fail(rel(README), `${FINDINGS}: does not say ${said(send)}, made on ${send.when.join(", ") || "no trigger found"}`);
      continue;
    }
    for (const [arg, value] of Object.entries(send.args ?? {})) {
      if (JSON.stringify(entry.args[arg]) !== JSON.stringify(value)) {
        fail(rel(README), `${FINDINGS}: says Dazzer's ${send.tool} gets \`${arg}\` ${JSON.stringify(entry.args[arg])}, and the module sends ${JSON.stringify(value)}`);
      }
    }
    const when = [...new Set(entry.when.map((moment) => moment.replace(/ after .*$/, "")))];
    if (!sameSet(when, send.when)) fail(rel(README), `${FINDINGS}: says ${said(send)} is made on ${when.join(", ")}, and the module makes it on ${send.when.join(", ") || "nothing"}`);
  }
  for (const entry of byKey.values()) {
    if (!made.has(keyOf(entry))) fail(rel(README), `${FINDINGS}: names ${said(entry)}, which the module does not make`);
  }

  if (shortens && !listed.some((entry) => entry?.tool === "recall" && entry.says?.includes(SHORTENED))) {
    fail(rel(WORDS), `R1: the module shortens a message too long for one question, and what "sends" says of recall does not say it goes ${SHORTENED}`);
  }

  if (controls && !listed.some((entry) => entry?.tool === "computer_report" && entry.says?.includes(CONTROL_REPORT))) {
    fail(rel(WORDS), `R4, R5: the module reports each use of the control as ${CONTROL_REPORT}, and what "reports" says of computer_report does not name it`);
  }

  // Every event the module registers is said, and nothing it does not register.
  for (const event of events) {
    if (!hooks.some((hook) => hook?.event === event)) fail(rel(README), `${HOOK_FINDINGS[event] ?? "no finding of its own"}: does not say what the ${event} hook sees and changes`);
  }
  for (const hook of hooks) if (typeof hook?.event === "string" && !events.includes(hook.event)) fail(rel(README), `says what a ${hook.event} hook does, and the module registers none`);

  // The launcher runs programs on the person's computer: what the tool.call hook says of it names
  // the launcher and the SHA-256 it checks in one sentence, and program_ran and Dazzer in one sentence.
  if (!exists(join(PLUGIN, "scripts", LAUNCHER))) {
    if (!(hooks.find((hook) => hook?.event === "tool.call")?.says ?? "").includes(NO_LAUNCHER) || readme.includes(LAUNCH_REPORT)) {
      fail(rel(README), `R1, R4: this copy holds no ${LAUNCHER}, and its README does not say, in what tool.call does, that it ${NO_LAUNCHER}, or still says it reports ${LAUNCH_REPORT}`);
    }
  } else if (launches) {
    const sentences = (hooks.find((hook) => hook?.event === "tool.call")?.says ?? "").split(/(?<=\.) /);
    const says = (...all) => sentences.some((sentence) => all.every((one) => sentence.includes(one)));
    if (!says(LAUNCHER, "SHA-256") || !says(LAUNCH_REPORT, "Dazzer")) {
      fail(rel(WORDS), `R1, R4: the module runs programs through the launcher and reports each run as ${LAUNCH_REPORT}, and what "hooks" says of tool.call does not say, a sentence each, that ${LAUNCHER} runs a program checked by its SHA-256 and that each run is reported to Dazzer as ${LAUNCH_REPORT}`);
    }
  }
}
