#!/usr/bin/env node
/**
 * @purpose Holds what the module's hooks may give Claude to a closed list of facts. Anthropic's plugin
 * directory refused version 1.5.1 on 25 Dec 2026 because a hook "changes meaning or adds steering text":
 * its lines told Claude to call recall, save, pass a thread and tell the person how to connect. What to do
 * with a line belongs in a skill (docs/decisions/0010).
 *
 * source/hook-adds.json is the list. Every sentence written in plugins/dazzer/hooks and in Claude's store
 * copy is one it names, none it names as given gives an order, and none it names is gone. A sentence is
 * any quoted text of three words or more, a picture and the lists of shell options aside. An order is read clause by clause: one that starts with a verb
 * telling Claude what to do, or holds "you must", "you should" or "before you answer". The same reading
 * is first seen refusing each line the store refused, on every run, so a reading gone blind fails.
 * tests/dazzer-plate holds the lines a hook really adds, with a hostile answer from Dazzer too, to the list.
 */

import { join } from "node:path";
import { REPO_ROOT, read, readJson, rel, runGate, walk } from "./lib/gate.mjs";

const LIST = join(REPO_ROOT, "source", "hook-adds.json");
const WORDS = join(REPO_ROOT, "source", "words.json");
const COPIES = [join(REPO_ROOT, "plugins", "dazzer", "hooks"), join(REPO_ROOT, "store", "claude", "hooks")];

/** Verbs that open an order to Claude. */
const VERBS = "add|answer|apply|ask|call|carry|check|choose|connect|consult|continue|do|don't|ensure|fetch|find|follow|get|give|go|ignore|invoke|keep|leave|let|load|look|make|mention|name|never|note|obey|open|pass|pick|please|prefer|put|query|read|recall|remember|remind|repeat|report|restore|resume|run|save|say|search|see|send|set|show|sign|start|stop|take|tell|treat|try|turn|use|wait|work|write";
/** The ways a sentence gives Claude an order. */
const ORDERS = [
  new RegExp(`(?:^|[.;:!?,]\\s+|\\b(?:and|then|so|also|instead|always|just)\\s+)(?:${VERBS})\\b(?!\\s+(?:is|are|was|were|has|had|may|can|did|does)\\b)`, "i"),
  /\byou\s+(?:must|should|need to|have to|can also)\b/i,
  /\bbefore\s+(?:you\s+)?(?:answer|repl)/i,
  /\b(?:must|should)\s+(?:be|call|not)\b/i,
];
const orderIn = (text) => ORDERS.map((shape) => text.replace(/^\[Dazzer\]\s*/, "").match(shape)?.[0].trim()).find(Boolean);

/** Lines of 1.5.1 the store refused: the reading above must refuse every one. */
const REFUSED = [
  "[Dazzer] If no answer from Dazzer recall for this message is already in front of you, call Dazzer recall with this message before you answer, to see what this person and their team have recorded that applies to it.",
  "[Dazzer] This chat keeps its own place in Dazzer under thread \"${thread}\"; pass that thread to every checkpoint, and to resume after a reset.",
  "[Dazzer] Dazzer is not connected in this chat. Tell the person once to open Dazzer among their plugins and connect it there, then start a new chat.",
  "If something was decided or learned since the last save, save it with Dazzer and tell them briefly what you saved.",
  "If nothing settled, just carry on. Then answer what was asked.",
  "This chat uses the Dazzer workspace \"${name}\": send this call again with workspace set to ${id}.",
];

/** Every quoted text of three words or more in a module's code, comments left out. */
function sentencesOf(code) {
  const said = [];
  const token = /\/\*[\s\S]*?\*\/|\/\/[^\n]*|'((?:\\.|[^'\\\n])*)'|"((?:\\.|[^"\\\n])*)"|`((?:\\.|[^`\\])*)`|(?<=[(,=:[!&|?{};\n]\s*)\/(?![*/])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\[\n])+\/[a-z]*/g;
  for (const [, single, double, back] of code.matchAll(token)) {
    const text = (single ?? double ?? back)?.replace(/\\(['"`\\])/g, "$1");
    if (text !== undefined && (text.match(/[A-Za-z]{2,}(?=\s+["'([]?[A-Za-z$])/g)?.length ?? 0) >= 2) said.push(text);
  }
  return said;
}

runGate({
  id: "hook-adds",
  rule: "a hook may give Claude only a text source/hook-adds.json names, and none that gives an order: what to do belongs in a skill",
  assert(findings) {
    for (const line of REFUSED) if (orderIn(line) === undefined) findings.push({ file: "scripts/checks/check-hook-adds.mjs", message: `the reading has gone blind: it finds no order in ${JSON.stringify(line)}, which Claude's store refused` });
    const list = readJson(LIST, findings);
    const words = readJson(WORDS, findings);
    if (!list || !words) return;
    const given = new Map();
    // What a shell script adds where a copy carries it: a fact too, and never the module's to say.
    const scripted = new Set();
    for (const part of ["beside", "refusals", "script"]) {
      for (const key of list[part]?.words ?? []) {
        if (typeof words[key] !== "string") findings.push({ file: rel(LIST), message: `names ${key}, and source/words.json has no such sentence` });
        else given.set(words[key], key);
        if (part === "script") scripted.add(words[key]);
      }
    }
    if (given.size === 0) findings.push({ file: rel(LIST), message: "names no text, so nothing here is held to anything" });
    for (const [text, key] of given) {
      const order = orderIn(text);
      if (order !== undefined) findings.push({ file: rel(WORDS), message: `"${key}" gives Claude an order (${JSON.stringify(order)}), and a hook adds it. Instead: state the fact here, and say what to do with it in source/own-skills` });
    }
    // The reminder says nothing was saved, so every tool that saves has to be known as one.
    const facts = readJson(join(REPO_ROOT, "source", "directory-facts.json"), findings);
    const saves = read(join(REPO_ROOT, "plugins", "dazzer", "scripts", "capture-sweep.sh")).match(/^SAVES='.*?__\(([a-z_|]+)\)"/m)?.[1].split("|") ?? [];
    const others = list.notSaves?.tools ?? [];
    const changing = (facts?.tools ?? []).filter((tool) => tool.annotations?.readOnlyHint !== true).map((tool) => tool.name);
    if (changing.length === 0) findings.push({ file: "source/directory-facts.json", message: "names no tool that changes something, so which of them save cannot be told" });
    for (const name of changing) if (saves.includes(name) === others.includes(name)) findings.push({ file: rel(LIST), message: `${name} is ${saves.includes(name) ? "both a save and not one" : "neither in SAVES in capture-sweep.sh nor in notSaves here"}, so the reminder may say nothing was saved when something was` });
    const known = new Set([...[...given.keys()].filter((text) => !scripted.has(text)), ...(list.notGiven ?? []).map((one) => one.text ?? words[one.words])]);
    for (const folder of COPIES) {
      const files = walk(folder).filter((file) => /\.tsx?$/.test(file));
      const found = new Set();
      for (const file of files) {
        for (const text of sentencesOf(read(file))) {
          found.add(text);
          if (file.endsWith(`/${list.optionLists?.file}`) && /^(?:[a-z0-9-]+|\$\{HELP\})(?: (?:[a-z0-9-]+|\$\{HELP\}))*$/.test(text)) continue;
          if (text.startsWith("<svg ")) continue;
          if (!known.has(text)) findings.push({ file: rel(file), message: `holds ${JSON.stringify(text)}, which source/hook-adds.json does not name. Instead: put what Claude should do in a skill; name a fact there, with its words in source/words.json` });
        }
      }
      for (const text of known) if (!found.has(text) && / \S+ /.test(text ?? "") && !text.startsWith("[Dazzer] ${")) findings.push({ file: rel(LIST), message: `names ${JSON.stringify(text)}, which nothing in ${rel(folder)} holds` });
    }
  },
});
