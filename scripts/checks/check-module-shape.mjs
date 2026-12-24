#!/usr/bin/env node
/**
 * @purpose Keeps a plugin's hooks module, in plugins/ and in Claude's store copy, in the shape Anthropic's plugin directory can read. On
 * 4 Dec 2026 its check refused plugins/dazzer as "not completely readable" (B7) over three lines:
 * a local named `on` in a helper file the module imported (B1, B2) and `$` passed to a helper
 * imported from it (B3); that file, the plate panel's, was cut in 1.2. Its rule: write each call
 * on the capability object as $.noun.method(...), each registration as on("event", hook) on a
 * line of its own, and pass $ or the on function only as
 * one whole argument to a function declared at the top of the same file; no other declaration may
 * take the names it keeps for $, on or a hook's third parameter (next). A plugin lists one module,
 * so every function given $ or on lives in that module file and nowhere else.
 *
 * On 24 Dec 2026 its scan refused Claude's store copy at 1.5.0 over three more, none of which Claude
 * Code's own strict check sees: a call of a function that used $ inside a template's ${...}, beside a
 * regular expression, and in a callback of a list's map; a member named read, the engine's own
 * function, in a type written in place; and a tool.check hook that kept next(e)'s answer in a name and
 * returned the name. So here $ and a regular expression stay out of every ${...}, $ out of a method's
 * callback, no declaration, member or key takes the name of a function the module imports from the
 * engine, and a tool.check hook returns next(e) itself or an object written there with a fixed 'deny'
 * or 'ask'. The directory names a line, not a cause: the first two causes are read from what set those
 * lines apart from the ones it took.
 *
 * The same day it read the repair, 1.5.1 at 6d47a3e, and took the member's name but held two again. The
 * call of that function, its inside rewritten: held against every form the directory took, in the lines
 * before it and in the whole module of 4 Dec (2d9b5df), two things about that function stood in none of
 * them. It came right after a line ending in `as const`, whose `const` a reader may take for the start
 * of a declaration, and it held a try inside a try. So neither is written of a function given $, and the
 * statement before one ends with a semicolon, which the directory asked for on 4 Dec (B1). And the
 * tool.check hook, which read next(e)'s answer into a name and returned objects of its own: so there
 * next(e) is written only as what a return hands back.
 *
 * It reads the source with comments, strings and regular expressions blanked out, keeping every
 * offset, so each finding names its file and line.
 */

import { dirname, join, relative } from "node:path";
import { REPO_ROOT, exists, read, readJson, rel, runGate, walk } from "./lib/gate.mjs";
import { CLOSE, OPEN, blank, closing, holesIn } from "./lib/module-code.mjs";

/** The names the directory keeps: the capability object, the registrar, a hook's third parameter. */
const KEPT = new Set(["$", "on", "next"]);
const IDENT = /[\w$]/;
/** The events whose hook answers for the person: its answer is next(e)'s own, or a refusal or a question. */
const DECIDES = new Set(["tool.check"]);
/** An answer a deciding hook may write itself: never an 'allow', nor a value read from elsewhere. */
const FIXED_ANSWER = /^\{\s*decision:\s*(['"])(?:deny|ask)\1\s*[,}]/;
/** What the review of the 1.1.0 release found, said by each of its findings still standing here. */
const REVIEW_FAILS =
  "the review of the release still finds its fault: a send the module never makes, a host that never runs the reminder, a hook that stops the event, or the code reader written twice";

/** The bracket left open around `at`, and its index; none at the top of the file. */
function enclosing(code, at) {
  let depth = 0;
  for (let i = at - 1; i >= 0; i--) {
    if (CLOSE[code[i]]) depth += 1;
    else if (OPEN[code[i]]) {
      if (depth === 0) return { char: code[i], index: i };
      depth -= 1;
    }
  }
  return undefined;
}

/** The word written just before `at`, and whether a dot comes before it (a method, not a function). */
function wordBefore(code, at) {
  let end = at;
  while (end > 0 && /\s/.test(code[end - 1])) end -= 1;
  let start = end;
  while (start > 0 && IDENT.test(code[start - 1])) start -= 1;
  let dot = start;
  while (dot > 0 && /\s/.test(code[dot - 1])) dot -= 1;
  return { word: code.slice(start, end), start, isMethod: code[dot - 1] === "." || code[dot - 1] === "?" };
}

/** The first character of code at or after `at`, past spaces and newlines. */
function charFrom(code, at) {
  let i = at;
  while (i < code.length && /\s/.test(code[i])) i += 1;
  return { char: code[i] ?? "", index: i };
}

/** The names a parameter list declares, each with its offset; destructured ones are not read. */
function paramNames(code, open, shut) {
  const names = [];
  let depth = 0;
  let start = open + 1;
  for (let i = open + 1; i <= shut; i++) {
    if (OPEN[code[i]] || code[i] === "<") depth += 1;
    else if ((CLOSE[code[i]] || code[i] === ">") && i < shut) depth -= 1;
    if ((code[i] === "," && depth === 0) || i === shut) {
      const part = code.slice(start, i);
      const name = part.match(/^\s*(?:\.\.\.)?([A-Za-z_$][\w$]*)/);
      if (name) names.push({ name: name[1], at: start + part.indexOf(name[1]) });
      start = i + 1;
    }
  }
  return names;
}

/** Every function's parameter list: a function's, an arrow's in brackets, a bare arrow's one name. */
function functionsIn(code) {
  const found = [];
  for (const m of code.matchAll(/\bfunction\b\s*\*?\s*([A-Za-z_$][\w$]*)?\s*(?:<[^>()]*>)?\s*\(/g)) {
    const open = m.index + m[0].length - 1;
    const lineStart = code.lastIndexOf("\n", m.index) + 1;
    const topLevel = /^(?:export\s+(?:default\s+)?)?(?:async\s+)?function\b/.test(code.slice(lineStart, m.index + 8));
    found.push({ kind: "function", name: m[1], open, shut: closing(code, open), topLevel });
  }
  for (let open = code.indexOf("("); open >= 0; open = code.indexOf("(", open + 1)) {
    const shut = closing(code, open);
    let next = charFrom(code, shut + 1);
    if (next.char === ":") {
      // A return type before the arrow: read on to `=>` while nothing ends the expression first.
      let i = next.index + 1;
      let depth = 0;
      while (i < code.length && !(depth === 0 && code.startsWith("=>", i)) && !(depth === 0 && /[,;)}\]]/.test(code[i]))) {
        if (OPEN[code[i]] || code[i] === "<") depth += 1;
        else if (CLOSE[code[i]] || (code[i] === ">" && code[i - 1] !== "=")) depth -= 1;
        i += 1;
      }
      next = { char: code.slice(i, i + 2), index: i };
    }
    if (code.startsWith("=>", next.index) && !/\bfunction\b\s*[\w$]*\s*$/.test(code.slice(Math.max(0, open - 60), open))) {
      found.push({ kind: "arrow", open, shut, topLevel: false });
    }
  }
  for (const m of code.matchAll(/(?<![\w$])([A-Za-z_$][\w$]*)\s*=>/g)) {
    const before = wordBefore(code, m.index);
    const prior = code.slice(0, before.start).trimEnd().at(-1) ?? "";
    // One name then =>, its arrow's one parameter: after `async`, or where no expression ends.
    if (before.word === "async" ? !before.isMethod : before.word === "" && !/[\w$.)\]]/.test(prior)) {
      found.push({ kind: "arrow", open: m.index - 1, shut: m.index + m[1].length, topLevel: false, bare: { name: m[1], at: m.index } });
    }
  }
  return found;
}

/** Whether the arrow opening at `open` is a hook: an argument of on(...), or of a .catch on one. */
function hookOf(code, open) {
  const around = enclosing(code, open);
  if (around?.char !== "(") return undefined;
  const { word, isMethod } = wordBefore(code, around.index);
  if (word === "on" && !isMethod) return "hook";
  if (word === "catch" && isMethod) return "catch";
  return undefined;
}

/** Whether the arrow opening at `open` is the module's own `register`. */
const isRegister = (code, open) => /\bregister\s*(?::\s*Register\s*)?=\s*(?:async\s*)?$/.test(code.slice(Math.max(0, open - 80), open));

/** The names a file imports, by where from: `read` from 'claude-code'. */
function importsOf(src) {
  const from = new Map();
  for (const m of src.matchAll(/^import\s+(?!type\b)\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/gm)) {
    for (const part of m[1].split(",")) {
      const local = part.trim().split(/\s+as\s+/).pop()?.trim();
      if (local) from.set(local, m[2]);
    }
  }
  return from;
}

/** Each use of $ in a function handed to a method that is not the engine's own ($.clock.after is): a list's map, a promise's then. */
function handedOn(code, functions) {
  const uses = new Set();
  for (const f of functions) {
    if (f.kind !== "arrow") continue;
    const start = f.bare ? f.bare.at : f.open;
    const around = enclosing(code, start);
    if (around?.char !== "(" || !wordBefore(code, around.index).isMethod || /(?<![\w$.])\$\s*\.\s*\w+\s*\.\s*\w+\s*$/.test(code.slice(0, around.index))) continue;
    const from = code.indexOf("=>", f.shut);
    for (const m of code.slice(from, closing(code, around.index)).matchAll(/(?<![\w$.])\$(?![\w$])/g)) uses.add(from + m.index);
  }
  return uses;
}

/** The functions the module imports from the engine: their names are the engine's in every file of the plugin. */
const engineNames = (file) => [...importsOf(read(file))].filter(([, from]) => from === "claude-code").map(([name]) => name);

/** Each place a file gives one of the engine's names to something else: a member, a key, a parameter or a local. */
function namesTaken(file, names) {
  if (names.length === 0) return [];
  const code = blank(read(file));
  const any = names.join("|");
  const taken = [];
  for (const m of code.matchAll(new RegExp(`(?<![\\w$.])(${any})\\s*\\??\\s*:|\\b(?:const|let|var|function)\\s+(${any})(?![\\w$])`, "g"))) {
    // A question mark before it is a condition's, whose two answers a colon parts.
    if (m[1] !== undefined && code.slice(0, m.index).trimEnd().at(-1) === "?") continue;
    const name = m[1] ?? m[2];
    taken.push({ file: rel(file), line: code.slice(0, m.index).split("\n").length, message: `gives the name ${name} to something else than the engine's own ${name}(), which the module imports: the directory could not follow it, so name it for what it holds` });
  }
  return taken;
}

/** Where the line that declares a function begins. */
const lineOfFunction = (code, f) => code.lastIndexOf("\n", code.lastIndexOf("function", f.open)) + 1;

/** Each function at the top of the file, by what about it stood in no form the directory took: it refused $ passed to one that had both (1.5.0 and 6d47a3e, 24 Dec 2026). */
function unreadAt(code, functions) {
  const why = new Map();
  for (const f of functions) {
    if (f.kind !== "function" || !f.topLevel || !f.name) continue;
    const reasons = [];
    if (/\bas\s+const$/.test(code.slice(0, lineOfFunction(code, f)).trimEnd())) reasons.push("stands right after a line ending in `as const`: put another declaration between them, or give that list its type");
    const body = code.indexOf("{\n", f.shut);
    const text = code.slice(body, closing(code, body));
    for (const m of text.matchAll(/(?<![\w$.])try\s*\{/g)) {
      const open = m.index + m[0].length - 1;
      if (/(?<![\w$.])try\s*\{/.test(text.slice(open + 1, closing(text, open)))) {
        reasons.push("holds a try inside a try: write them one after the other");
        break;
      }
    }
    if (reasons.length > 0) why.set(f.name, reasons);
  }
  return why;
}

/** Whether what a deciding hook returns at `at` is next(e) with its own event, or an object written there with a fixed 'deny' or 'ask'. */
function isPlainAnswer(src, code, at, event, next) {
  const start = charFrom(code, at).index;
  const call = code.slice(start).match(/^([\w$]+)\s*\(\s*([\w$]+)\s*\)/);
  if (call) return call[1] === next && call[2] === event && /^[^\S\n]*(?:[;}]|\n|$)/.test(code.slice(start + call[0].length));
  if (code[start] !== "{") return false;
  const shut = closing(code, start);
  const text = src.slice(start, shut + 1);
  return FIXED_ANSWER.test(text) && !code.slice(start, shut).includes("...") && /^[^\S\n]*(?:[;}]|\n|$)/.test(code.slice(shut + 1));
}

/** Each answer of a deciding hook the directory could not confirm leaves the decision with the person. */
function answersOf(src, code, functions) {
  const faults = [];
  for (const m of code.matchAll(/(?<![\w$.])on\s*\(/g)) {
    const open = m.index + m[0].length - 1;
    const event = src.slice(open + 1).match(/^\s*(['"])([^'"]+)\1/)?.[2];
    if (!DECIDES.has(event)) continue;
    const shut = closing(code, open);
    const hook = functions.find((f) => f.kind === "arrow" && f.open > open && f.shut < shut && enclosing(code, f.open)?.index === open);
    const [, own, next] = hook === undefined || hook.bare ? [] : paramNames(code, hook.open, hook.shut).map((one) => one.name);
    if (next === undefined) {
      faults.push([m.index, `registers ${event} with a hook not written there as ($, e, next) => ...`]);
      continue;
    }
    const body = charFrom(code, code.indexOf("=>", hook.shut) + 2).index;
    const returns = code[body] === "{" ? [...code.slice(body, closing(code, body)).matchAll(/(?<![\w$.])return\b/g)].map((r) => body + r.index + r[0].length) : [body];
    for (const at of returns) if (!isPlainAnswer(src, code, at, own, next)) faults.push([at, `answers ${event} with something other than return next(${own}) or an object written there with a fixed 'deny' or 'ask'`]);
    // next.origin tells who asks; every other next is a call, and its answer is only handed back.
    const end = code[body] === "{" ? closing(code, body) : shut;
    for (const m of code.slice(body, end).matchAll(new RegExp(`(?<![\\w$.])${next.replace("$", "\\$")}(?![\\w$])(?!\\s*\\.\\s*origin\\b)`, "g"))) {
      const at = body + m.index;
      if (at !== body && wordBefore(code, at).word !== "return") faults.push([at, `uses ${next}(${own}) in ${event} other than as what a return hands back: the directory could not confirm the decision stays the person's`]);
    }
  }
  return faults;
}

/** Each finding the directory's reading rule gives one file. */
function shapeOf(file, isModule) {
  const src = read(file);
  const code = blank(src);
  const lineAt = (at) => code.slice(0, at).split("\n").length;
  const findings = [];
  const say = (at, message) => findings.push({ file: rel(file), line: lineAt(at), message });
  const imported = importsOf(src);
  const functions = functionsIn(code);
  const unread = unreadAt(code, functions);
  const topLevel = new Set(functions.filter((f) => f.kind === "function" && f.topLevel && f.name).map((f) => f.name));
  const declared = new Set();
  const place = isModule ? "" : ", in a file that is not the plugin's listed module (a plugin lists one, and only it may take $ or on)";

  // Who may take a kept name as a parameter: in the module, a function declared at its top ($ and
  // on), a hook, its .catch handler and register; nothing at all in any other file.
  for (const f of functions) {
    const names = f.bare ? [f.bare] : paramNames(code, f.open, f.shut);
    for (const { name, at } of names) {
      declared.add(at);
      if (!KEPT.has(name)) continue;
      const hook = f.kind === "arrow" ? hookOf(code, f.bare ? f.bare.at : f.open) : undefined;
      const allowed =
        isModule &&
        ((f.kind === "function" && f.topLevel && name !== "next") ||
          hook !== undefined ||
          (f.kind === "arrow" && isRegister(code, f.bare ? f.bare.at : f.open) && name === "on"));
      if (!allowed) {
        const what =
          f.kind === "function"
            ? `the ${f.topLevel ? "" : "nested "}function ${f.name ?? "(unnamed)"}`
            : hook !== undefined
              ? "a hook"
              : "an arrow function that is not a hook";
        say(at, `${what} declares a parameter named ${name}, a name the directory keeps for $, on or a hook's next${place}`);
      }
    }
  }

  // Declarations of a kept name: a variable, or a destructured one.
  for (const m of code.matchAll(/\b(?:const|let|var)\s+([$\w]+)(?![\w$])/g)) {
    if (KEPT.has(m[1])) say(m.index, `declares a local named ${m[1]}, a name the directory keeps for $, on or a hook's next: name it for what it holds`);
  }
  for (const m of code.matchAll(/\b(?:const|let|var)\s*\{([^}]*)\}/g)) {
    for (const part of m[1].split(",")) {
      const name = part.split(":").pop()?.split("=")[0]?.trim();
      if (name && KEPT.has(name)) say(m.index, `destructures a local named ${name}, a name the directory keeps for $, on or a hook's next`);
    }
  }

  // Every use of $ and on: $.noun.method(...), on('event', hook) on a line of its own, or one whole
  // argument to a function declared at the top of this file (the engine's own read and update too).
  for (const m of code.matchAll(/(?<![\w$.])(\$|on)(?![\w$])/g)) {
    const at = m.index;
    const name = m[1];
    if (declared.has(at)) continue;
    const after = charFrom(code, at + name.length);
    if (name === "$" && /^\$\s*\.\s*[A-Za-z_]\w*\s*\.\s*[A-Za-z_]\w*/.test(code.slice(at, at + 200))) continue;
    if (name === "on" && after.char === "(") {
      const lineStart = code.lastIndexOf("\n", at) + 1;
      const shut = closing(code, after.index);
      if (code.slice(lineStart, at).trim() !== "") say(at, "a registration that does not start its own line: write on('event', hook) on a line of its own");
      if (!/^['"]/.test(charFrom(code, after.index + 1).char)) say(at, "a registration whose event is not written as a plain string: write on('event', hook)");
      const then = charFrom(code, shut + 1);
      if (then.char === ".") {
        say(then.index, "a registration with a call chained on it (.catch): write on('event', hook) alone and recover inside the hook with try/catch");
      }
      continue;
    }
    // A word after it is prose; a colon, an object's key. Neither is the registrar.
    if (name === "on" && /^[\w'"’:]/.test(after.char)) continue;
    const prior = code.slice(0, at).trimEnd().at(-1);
    if ((prior === "(" || prior === ",") && (after.char === ")" || after.char === ",")) {
      const call = enclosing(code, at);
      const callee = call?.char === "(" ? wordBefore(code, call.index) : { word: "" };
      if (callee.word === "" || callee.isMethod) {
        say(at, `passes ${name} to something other than a function declared at the top of this file`);
      } else if (imported.get(callee.word) === "claude-code") {
        // The engine's own state helpers take $ as a whole argument.
      } else if (!topLevel.has(callee.word)) {
        say(at, `passes ${name} to ${callee.word}, which is not a function declared at the top of this file`);
      } else if (!isModule) {
        say(at, `passes ${name} to ${callee.word}${place}`);
      } else {
        for (const why of unread.get(callee.word) ?? []) say(at, `passes ${name} to ${callee.word}, which ${why}`);
      }
      continue;
    }
    say(at, `uses ${name} other than as ${name === "$" ? "$.noun.method(...)" : "on('event', hook)"} or as one whole argument`);
  }
  // A template's ${...} is code too, blanked above with the template: a value is named before it goes in.
  for (const { at, code: hole, hasRegex } of holesIn(src)) {
    if (hasRegex) say(at, "holds a regular expression inside a template's ${...}: take the text into a name first");
    for (const m of hole.matchAll(/(?<![\w$.])\$(?![\w$])/g)) say(at + m.index, "uses $ inside a template's ${...}: take the value into a name first");
  }
  for (const f of functions) {
    if (f.kind !== "function" || !f.topLevel || !/^\(\s*\$(?![\w$])/.test(code.slice(f.open))) continue;
    const before = code.slice(0, lineOfFunction(code, f)).trimEnd();
    if (before !== "" && !/;$|(?:^|\n)\}$/.test(before)) say(lineOfFunction(code, f), `${f.name} is given $ and stands right after a statement with no semicolon: end that statement with one`);
  }
  for (const at of handedOn(code, functions)) say(at, "uses $ in a function handed to a method (.map, .then): use it in a loop, or after an await, in the function that was given $");
  for (const [at, message] of answersOf(src, code, functions)) say(at, message);
  return findings.sort((a, b) => a.line - b.line);
}

runGate({
  id: "module-shape",
  purpose: "Anthropic's plugin directory can read every plugin's hooks module (its check of 4 Dec 2026, B1 to B3 and B7, and its two scans of 24 Dec 2026).",
  rule: "$ and on are passed only whole to a function declared at the top of the listed module, each $ call is $.noun.method(...), each registration is on('event', hook) on its own line with no chained .catch, no other declaration is named $, on or next, nor takes the name of an engine function the module imports, no template holds $ or a regular expression in its ${...}, no callback of a method uses $, no function given $ follows a line ending in `as const` or holds a try inside a try, the statement before one ends with a semicolon, and a tool.check hook returns next(e) or an object with a fixed 'deny' or 'ask', and reads next(e)'s answer nowhere",
  assert(findings) {
    for (const hooks of ["plugins", "store"].flatMap((top) => walk(join(REPO_ROOT, top))).filter((file) => file.endsWith("/hooks.json"))) {
      const doc = readJson(hooks, findings);
      if (!Array.isArray(doc?.modules)) continue;
      const modules = new Set(doc.modules.map((m) => join(dirname(hooks), m)));
      for (const m of modules) if (!exists(m)) findings.push({ file: rel(hooks), message: `lists the module ${relative(dirname(hooks), m)}, which is not there` });
      // Every code file of the plugin is read: a helper the module imports is where $ must not go.
      const plugin = dirname(dirname(hooks));
      const engine = [...new Set([...modules].filter((m) => exists(m)).flatMap(engineNames))];
      for (const file of walk(plugin).filter((f) => /\.(?:ts|tsx|js|jsx|mjs)$/.test(f))) {
        findings.push(...namesTaken(file, engine), ...(file.endsWith(".d.ts") ? [] : shapeOf(file, modules.has(file))));
      }
    }
    // The code reader is written once: two copies drifted apart (the review of 1.1.0), so a check
    // that declares its own reads the module differently from the others.
    const READER = join(REPO_ROOT, "scripts", "checks", "lib", "module-code.mjs");
    for (const file of walk(join(REPO_ROOT, "scripts", "checks")).filter((f) => f.endsWith(".mjs") && f !== READER)) {
      for (const m of read(file).matchAll(/^function\s+(blank|closing)\s*\(/gm)) {
        findings.push({ file: rel(file), line: read(file).slice(0, m.index).split("\n").length, message: `${REVIEW_FAILS}: declares its own ${m[1]}(), the code reader written twice; import it from scripts/checks/lib/module-code.mjs` });
      }
    }
  },
});
