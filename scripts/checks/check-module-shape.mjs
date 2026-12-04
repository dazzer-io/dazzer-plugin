#!/usr/bin/env node
/**
 * @purpose Keeps a plugin's hooks module in the shape Anthropic's plugin directory can read. On
 * 4 Dec 2026 its check refused plugins/dazzer as "not completely readable" (B7) over three lines:
 * a local named `on` in hooks/plate.tsx (B1, B2) and `$` passed to a helper imported from
 * ./plate (B3). Its rule: write each call on the capability object as $.noun.method(...), each
 * registration as on("event", hook) on a line of its own, and pass $ or the on function only as
 * one whole argument to a function declared at the top of the same file; no other declaration may
 * take the names it keeps for $, on or a hook's third parameter (next). A plugin lists one module,
 * so every function given $ or on lives in that module file and nowhere else.
 *
 * It reads the source with comments, strings and regular expressions blanked out, keeping every
 * offset, so each finding names its file and line.
 */

import { dirname, join, relative } from "node:path";
import { REPO_ROOT, exists, read, readJson, rel, runGate, walk } from "./lib/gate.mjs";

/** The names the directory keeps: the capability object, the registrar, a hook's third parameter. */
const KEPT = new Set(["$", "on", "next"]);
const IDENT = /[\w$]/;

/** The source with comments, strings, templates and regular expressions blanked, newlines kept. */
function blank(src) {
  const blanked = (text) => text.replace(/[^\n]/g, " ");
  let out = "";
  let i = 0;
  /** The last character of code written, and the word it ends, to tell a regex from a division. */
  const before = () => {
    const code = out.trimEnd();
    return { char: code.at(-1) ?? "", word: code.match(/[\w$]+$/)?.[0] ?? "" };
  };
  while (i < src.length) {
    const c = src[i];
    const d = src[i + 1];
    if (c === "/" && d === "/") {
      const end = src.indexOf("\n", i);
      const j = end < 0 ? src.length : end;
      out += blanked(src.slice(i, j));
      i = j;
    } else if (c === "/" && d === "*") {
      const end = src.indexOf("*/", i + 2);
      const j = end < 0 ? src.length : end + 2;
      out += blanked(src.slice(i, j));
      i = j;
    } else if (c === "'" || c === '"') {
      // A quote string ends at its line: an apostrophe in JSX text blanks that line's end, no more.
      let j = i + 1;
      while (j < src.length && src[j] !== c && src[j] !== "\n") j += src[j] === "\\" ? 2 : 1;
      const closed = src[j] === c;
      out += c + blanked(src.slice(i + 1, j)) + (closed ? c : "");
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
      out += "`" + blanked(src.slice(i + 1, j)) + "`";
      i = j + 1;
    } else if (c === "/" && (/^$|[(,=:[!&|?{};+\-*%~^]/.test(before().char) || ["return", "typeof", "case"].includes(before().word))) {
      let j = i + 1;
      let inClass = false;
      while (j < src.length && src[j] !== "\n" && !(src[j] === "/" && !inClass)) {
        if (src[j] === "\\") j += 1;
        else if (src[j] === "[") inClass = true;
        else if (src[j] === "]") inClass = false;
        j += 1;
      }
      while (IDENT.test(src[j + 1] ?? "")) j += 1;
      out += "/" + blanked(src.slice(i + 1, j + 1));
      i = j + 1;
    } else {
      out += c;
      i += 1;
    }
  }
  return out;
}

const OPEN = { "(": ")", "[": "]", "{": "}" };
const CLOSE = { ")": "(", "]": "[", "}": "{" };

/** The index of the bracket closing the one at `at`; the text's end when it never closes. */
function closing(code, at) {
  let depth = 0;
  for (let i = at; i < code.length; i++) {
    if (OPEN[code[i]]) depth += 1;
    else if (CLOSE[code[i]] && --depth === 0) return i;
  }
  return code.length;
}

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

/** The names a file imports, by where from: `read` from 'claude-code', `knownServers` from './plate'. */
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

/** Each finding the directory's reading rule gives one file. */
function shapeOf(file, isModule) {
  const src = read(file);
  const code = blank(src);
  const lineAt = (at) => code.slice(0, at).split("\n").length;
  const findings = [];
  const say = (at, message) => findings.push({ file: rel(file), line: lineAt(at), message });
  const imported = importsOf(src);
  const functions = functionsIn(code);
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
    // A word after it is JSX text ("Waiting on your AI."); a colon, an object's key. Neither is the registrar.
    if (name === "on" && /^[\w'"’:]/.test(after.char)) continue;
    const prior = code.slice(0, at).trimEnd().at(-1);
    if ((prior === "(" || prior === ",") && (after.char === ")" || after.char === ",")) {
      const call = enclosing(code, at);
      const callee = call?.char === "(" ? wordBefore(code, call.index) : { word: "" };
      if (callee.word === "" || callee.isMethod) {
        say(at, `passes ${name} to something other than a function declared at the top of this file`);
      } else if (imported.get(callee.word) === "claude-code") {
        // The engine's own state helpers take $ as a whole argument.
      } else if (imported.has(callee.word)) {
        say(at, `passes ${name} to ${callee.word}, imported from ${imported.get(callee.word)}: the directory reads $ or on passed only to a function declared at the top of the same file`);
      } else if (!topLevel.has(callee.word)) {
        say(at, `passes ${name} to ${callee.word}, which is not a function declared at the top of this file`);
      } else if (!isModule) {
        say(at, `passes ${name} to ${callee.word}${place}`);
      }
      continue;
    }
    say(at, `uses ${name} other than as ${name === "$" ? "$.noun.method(...)" : "on('event', hook)"} or as one whole argument`);
  }
  return findings.sort((a, b) => a.line - b.line);
}

runGate({
  id: "module-shape",
  purpose: "Anthropic's plugin directory can read every plugin's hooks module (its check of 4 Dec 2026, B1 to B3 and B7).",
  rule: "$ and on are passed only whole to a function declared at the top of the listed module, each $ call is $.noun.method(...), each registration is on('event', hook) on its own line with no chained .catch, and no other declaration is named $, on or next",
  assert(findings) {
    for (const hooks of walk(join(REPO_ROOT, "plugins")).filter((file) => file.endsWith("/hooks.json"))) {
      const doc = readJson(hooks, findings);
      if (!Array.isArray(doc?.modules)) continue;
      const modules = new Set(doc.modules.map((m) => join(dirname(hooks), m)));
      for (const m of modules) if (!exists(m)) findings.push({ file: rel(hooks), message: `lists the module ${relative(dirname(hooks), m)}, which is not there` });
      // Every code file of the plugin is read: a helper the module imports is where $ must not go.
      const plugin = dirname(dirname(hooks));
      for (const file of walk(plugin).filter((f) => /\.(?:ts|tsx|js|jsx|mjs)$/.test(f) && !f.endsWith(".d.ts"))) {
        findings.push(...shapeOf(file, modules.has(file)));
      }
    }
  },
});
