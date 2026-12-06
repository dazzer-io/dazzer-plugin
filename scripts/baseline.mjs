#!/usr/bin/env node
/**
 * @purpose Runs every check and every test in one command, so a change that breaks something
 * fails loudly and names what broke. Every gate runs whatever came before it, so one failure
 * never hides the rest.
 *
 *   node scripts/baseline.mjs                    every check and every test
 *   SHELL_UNDER_TEST=bash node scripts/baseline.mjs --shell-suites
 *                                                the shell suites only, under a second shell
 *
 * Tests are found, so a new file in tests/ cannot sit unrun, and the known suites are also named,
 * so deleting one fails rather than leaving everything green:
 *   tests/*.test.sh             a shell suite; it runs the shipped script under SHELL_UNDER_TEST
 *   tests/<mod>/*.test.ts       a mod's tests (a plugin whose hooks/hooks.json lists modules), run
 *                               by `claude plugin test` on a copy of plugins/<mod> with the tests in
 *                               its tests/ folder, because that command runs only tests inside the
 *                               mod's folder and nothing that installs may carry one. tests/dazzer-plate
 *                               runs on plugins/dazzer, whose hooks module it tests: the folder keeps
 *                               the name of the plugin that folded into it (docs/decisions/0003), whose
 *                               pane 1.2 cut (docs/decisions/0004-four-things.md)
 *   tests/<name>/*.test.mjs     a suite of the repository's own scripts, run by `node --test`
 *
 * `claude plugin test` comes from the Claude Code version package-lock.json pins
 * (`npm ci --ignore-scripts`); only when that is not installed does it fall back to `claude` on
 * the PATH, and it says so.
 */

import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TESTS = join(ROOT, "tests");
const CHECK = (name) => ({ cmd: "node", args: [`scripts/checks/${name}.mjs`] });
const SHELL_ONLY = process.argv.includes("--shell-suites");
/** Room for a long test log, so an overflow is reported as one rather than as a failed start. */
const MAX_OUTPUT = 64 * 1024 * 1024;

const GATES = [
  // Every per-tool file is written from source/ by scripts/generate.mjs, and each of its checks is
  // seen refusing a planted fault on every run.
  { id: "generated", name: "every per-tool file matches the generator", cmd: "node", args: ["scripts/generate.mjs", "--check"] },
  { id: "generated-selftest", name: "every generator check refuses its planted fault", cmd: "node", args: ["scripts/generate.mjs", "--selftest"] },

  // The two constraints that exist because something broke in the field.
  { id: "connection-isolation", name: "no plugin ships a connection; no hook calls a server", ...CHECK("check-connection-isolation") },
  { id: "store-copy", name: "the store copies run nothing and are never in the Claude store", ...CHECK("check-store-copy") },

  // What installs on a person's machine.
  { id: "trigger-paths", name: "every trigger resolves to a real script", ...CHECK("check-trigger-paths") },
  { id: "shell-contract", name: "shipped shell obeys the defect-class rules", ...CHECK("check-shell-contract") },
  { id: "rules-not-restated", name: "everything shipped is a trigger, never a rule", ...CHECK("check-rules-not-restated") },
  { id: "rulebook-copy", name: "the rulebook's skills are Dazzer's bytes", ...CHECK("check-rulebook-copy") },
  { id: "module-shape", name: "Anthropic's directory can read the hooks module", ...CHECK("check-module-shape") },

  // What people are told, against what ships.
  { id: "docs-truth", name: "settings and removal steps match the code", ...CHECK("check-docs-truth") },
  { id: "install-parity", name: "printed and rendered install steps agree", ...CHECK("check-install-parity") },
  { id: "readme-discloses", name: "the README says what the module sends, to where and when", ...CHECK("check-readme-discloses") },
  { id: "connection-coverage", name: "every tool has a way to reach the Brain", ...CHECK("check-connection-coverage") },
  { id: "front-page", name: "the plugin page opens like the org page", ...CHECK("check-front-page") },

  // What a stranger can read: Gates runs the shared leak check, pinned, on every change.
  { id: "leak-gate", name: "Gates runs the pinned leak check", ...CHECK("check-leak-gate") },
  { id: "public-text", name: "public text names no internal decision, person or private path", ...CHECK("check-public-text") },
];

/**
 * A test folder named for a plugin that folded into another, and the plugin its tests now run on.
 * Kept by its old name so the module's tests keep their history.
 */
const RUNS_ON = { "dazzer-plate": "dazzer" };
const pluginOf = (entry) => RUNS_ON[entry] ?? entry;

/** The suites that must be there: found tests that vanish would otherwise just stop running. */
const REQUIRED = ["capture-sweep", "own-place", "dazzer-plate", "core-in-plugin"];
/** The required suites that are folders, which a shell-suites run leaves out. */
const FOLDER_SUITES = ["dazzer-plate", "core-in-plugin"];

/** The cases the sweep suite keeps, each the kind that once hid a defect. */
const SWEEP_CASES = {
  "shrink:": "a conversation that gets shorter, then grows again, as a context reset makes it",
  "escape:": "a session name trying to write outside the folder the plugin owns",
  "setting:": "a mistyped setting, which must fall back rather than misbehave",
};

/**
 * What a shell suite needs to see a failure at all: every line that runs its subject runs it under
 * the shell it was handed, or the second-shell run tests the first shell again, and keeps what the
 * subject prints to the error channel, the habit whose absence once hid three defects.
 */
function suiteContract(entry) {
  const text = readFileSync(join(TESTS, entry), "utf8");
  // Every line that runs the subject: "$SUBJECT" as the command run, not a word printed or tested.
  const runs = [];
  text.split("\n").forEach((line, i) => {
    if (line.trimStart().startsWith("#") || !line.includes('"$SUBJECT"')) return;
    const command = line.slice(0, line.indexOf('"$SUBJECT"')).split(/\|\||&&|[|;(]/).pop().trim();
    if (!/^(printf|echo|test|case)\b|^\[|^[A-Za-z_][A-Za-z0-9_]*=$/.test(command)) runs.push({ n: i + 1, line, command });
  });
  const out = [];
  if (runs.length === 0) out.push('never runs "$SUBJECT", so it tests nothing this run can name');
  for (const { n, line, command } of runs) {
    if (!/"\$SHELL_UNDER_TEST"$/.test(command)) {
      out.push(`line ${n} runs "$SUBJECT" without "$SHELL_UNDER_TEST", so a run under a second shell tests the first one again`);
    }
    if (!/2>\s*"\$/.test(line) || /2>\s*(\/dev\/null|&1)/.test(line)) {
      out.push(`line ${n} does not keep what its subject prints to the error channel in a file of its own, so it cannot assert that channel is empty`);
    }
  }
  if (entry === "capture-sweep.test.sh") {
    for (const [tag, why] of Object.entries(SWEEP_CASES)) if (!text.includes(`"${tag}`)) out.push(`has no case tagged "${tag}": ${why}`);
  }
  return out;
}

/** A plugin whose hooks file lists modules is a mod, and only a mod's tests run as a folder. */
function isMod(plugin) {
  try {
    return Array.isArray(JSON.parse(readFileSync(join(ROOT, "plugins", plugin, "hooks", "hooks.json"), "utf8")).modules);
  } catch {
    return false;
  }
}

/** The Claude Code that runs a mod's tests: the pinned one when installed, else the one on the PATH. */
function claudeCode() {
  const pinned = join(ROOT, "node_modules", "@anthropic-ai", "claude-code", "cli-wrapper.cjs");
  if (existsSync(pinned)) return { cmd: "node", args: [pinned] };
  process.stdout.write("note: the pinned Claude Code is not installed (npm ci --ignore-scripts), so the module's tests run on the claude on the PATH, whatever version that is\n");
  return { cmd: "claude", args: [] };
}

/** Every test file, each as a gate. A file in tests/ that nothing here can run fails the run. */
function testGates() {
  const gates = [];
  for (const entry of existsSync(TESTS) ? readdirSync(TESTS).sort() : []) {
    const path = join(TESTS, entry);
    if (statSync(path).isFile() && entry.endsWith(".test.sh")) {
      gates.push({ id: entry.replace(/\.test\.sh$/, ""), name: `tests/${entry}`, cmd: "sh", args: [`tests/${entry}`], broken: suiteContract(entry) });
    } else if (SHELL_ONLY) {
      continue;
    } else if (statSync(path).isDirectory() && isMod(pluginOf(entry))) {
      gates.push({ id: entry, name: `tests/${entry}/, on a copy of plugins/${pluginOf(entry)}`, mod: entry });
    } else if (statSync(path).isDirectory() && readdirSync(path).some((file) => file.endsWith(".test.mjs"))) {
      const suites = readdirSync(path).filter((file) => file.endsWith(".test.mjs")).sort().map((file) => `tests/${entry}/${file}`);
      gates.push({ id: entry, name: `tests/${entry}/, by node --test`, cmd: "node", args: ["--test", ...suites] });
    } else {
      gates.push({ id: entry, name: `tests/${entry}`, unrunnable: true });
    }
  }
  for (const id of REQUIRED) {
    if (SHELL_ONLY && FOLDER_SUITES.includes(id)) continue;
    if (!gates.some((gate) => gate.id === id)) gates.push({ id, name: `tests/${id}`, missing: true });
  }
  return gates;
}

/** Runs a mod's tests on a copy of its plugin folder, with the tests in the copy's tests/ folder. */
function runMod(suite) {
  const scratch = mkdtempSync(join(tmpdir(), "dazzer-mod-"));
  try {
    const plugin = pluginOf(suite);
    const copy = join(scratch, plugin);
    cpSync(join(ROOT, "plugins", plugin), copy, { recursive: true });
    cpSync(join(TESTS, suite), join(copy, "tests"), { recursive: true });
    // The test runner loads only code and gives a test no file system, so the words the README is
    // written from reach the tests as a module: the module's suite holds its sends to them.
    writeFileSync(join(copy, "tests", "words.ts"), `export default ${readFileSync(join(ROOT, "source", "words.json"), "utf8").trim()}\n`);
    const { cmd, args } = claudeCode();
    // The runner is a whole Claude Code: kept from updating itself or reporting home mid-test.
    const env = { ...process.env, CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1", DISABLE_AUTOUPDATER: "1" };
    const run = spawnSync(cmd, [...args, "plugin", "test", copy], { cwd: ROOT, encoding: "utf8", env, maxBuffer: MAX_OUTPUT });
    // A run that passes having run nothing proves nothing.
    const passed = Number(`${run.stdout ?? ""}${run.stderr ?? ""}`.match(/^\s*(\d+) pass\s*$/m)?.[1] ?? 0);
    if (run.status === 0 && !(passed > 0)) return { ...run, status: 1, stderr: [run.stderr, "reported no passing test, so nothing shows it ran any"].filter(Boolean).join("\n") };
    return run;
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

const failed = [];
for (const gate of [...(SHELL_ONLY ? [] : GATES), ...testGates()]) {
  let run;
  if (gate.missing) {
    run = { status: 1, stdout: "", stderr: "is missing: it is one of the suites this run requires, so deleting it fails rather than going quiet" };
  } else if (gate.unrunnable) {
    run = { status: 1, stdout: "", stderr: "nothing runs this: a shell suite is named tests/<name>.test.sh, and a folder runs only as the tests of a mod named in plugins/ (today, tests/dazzer-plate on plugins/dazzer) or as the *.test.mjs files it holds" };
  } else if (gate.broken?.length > 0) {
    run = { status: 1, stdout: "", stderr: gate.broken.join("\n") };
  } else if (gate.mod) {
    run = runMod(gate.mod);
  } else {
    run = spawnSync(gate.cmd, gate.args, { cwd: ROOT, encoding: "utf8", env: { ...process.env, DAZZER_REPO_ROOT: ROOT }, maxBuffer: MAX_OUTPUT });
  }
  if (run.error?.code === "ENOBUFS") {
    run = { status: 1, stdout: "", stderr: `printed more than ${MAX_OUTPUT / 1024 / 1024} MB, so its output was cut off there` };
  } else if (run.error) {
    run = { status: 1, stdout: "", stderr: `could not start ${gate.mod ? "claude plugin test" : gate.cmd}: ${run.error.message}` };
  }

  if (run.status === 0) {
    process.stdout.write(`ok   ${gate.id.padEnd(20)} ${gate.name}\n`);
    continue;
  }
  failed.push(gate.id);
  process.stdout.write(`FAIL ${gate.id.padEnd(20)} ${gate.name}\n`);
  const body = `${run.stdout ?? ""}${run.stderr ?? ""}`.trimEnd();
  if (body) process.stdout.write(`${body.replace(/^/gm, "     ")}\n`);
}

if (failed.length > 0) {
  process.stdout.write(`\n${failed.length} failed: ${failed.join(", ")}\n`);
  process.exit(1);
}
process.stdout.write(`\nall ${SHELL_ONLY ? "shell suites" : "gates"} green\n`);
