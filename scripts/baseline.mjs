#!/usr/bin/env node
/**
 * @purpose Runs every check and every test in one command, so a change that breaks something
 * fails loudly and names what broke. Every gate runs whatever came before it, so one failure
 * never hides the rest.
 *
 *   node scripts/baseline.mjs                    every check and every test
 *   SHELL_UNDER_TEST=bash node scripts/baseline.mjs --shell-suites
 *                                                the shell suites only, under a second shell
 *   node scripts/baseline.mjs --reports <folder>   also writes, into that emptied folder, JUnit XML
 *                                                for every test gate it runs, so a check can read which
 *                                                test files ran (a mod test file with no test that passed
 *                                                or failed is written skipped, never run); and, for each
 *                                                node --test folder, the lcov report of what that suite's
 *                                                own process ran. A gate it did not run writes nothing.
 *
 * No runner here writes coverage for plugins/dazzer's hooks module or for the shell and Python
 * scripts (claude plugin test wrote none on 7 Dec 2026; sh writes none), so the checklist's CL6 reads
 * unknown for them until one does.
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
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
/** Run, not imported: an import (to check modCases alone) empties no folder and runs no gate. */
const RUN_DIRECTLY = Boolean(process.argv[1]) && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
const TESTS = join(ROOT, "tests");
const CHECK = (name) => ({ cmd: "node", args: [`scripts/checks/${name}.mjs`] });
const SHELL_ONLY = process.argv.includes("--shell-suites");
/** Room for a long test log, so an overflow is reported as one rather than as a failed start. */
const MAX_OUTPUT = 64 * 1024 * 1024;

/** Where the test reports go, emptied first, so a report left from an earlier run never reads as this one's. */
const REPORTS_AT = process.argv.indexOf("--reports");
const REPORTS = REPORTS_AT === -1 ? null : resolve(process.argv[REPORTS_AT + 1] ?? "");
if (RUN_DIRECTLY && REPORTS_AT !== -1) {
  if (!process.argv[REPORTS_AT + 1] || process.argv[REPORTS_AT + 1].startsWith("--")) {
    process.stderr.write("--reports needs the folder to write the test reports into\n");
    process.exit(2);
  }
  // Emptying the folder must never remove this repository.
  if (!relative(REPORTS, ROOT).startsWith("..")) {
    process.stderr.write(`--reports ${REPORTS} is this repository or holds it, and the folder is emptied first\n`);
    process.exit(2);
  }
  rmSync(REPORTS, { recursive: true, force: true });
  mkdirSync(REPORTS, { recursive: true });
}

/** Text safe inside an XML attribute or element: the five escapes, and no control character XML forbids. */
const xml = (text) =>
  [...String(text)]
    .filter((ch) => ch.charCodeAt(0) >= 32 || ["\t", "\n", "\r"].includes(ch))
    .join("")
    .replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);

/**
 * One JUnit file for a gate: a testcase per test file it ran, a failure carrying what it printed, a
 * file none of whose tests ran carrying <skipped/>, as node's own junit reporter marks a skipped test.
 */
function writeJunit(name, suite, cases) {
  const failures = cases.filter((c) => c.failure !== undefined).length;
  const skipped = cases.filter((c) => c.failure === undefined && c.skipped).length;
  const body = cases.map((c) => {
    const open = `    <testcase name="${xml(c.file)}" classname="${xml(suite)}" file="${xml(c.file)}"`;
    if (c.failure !== undefined) return `${open}>\n      <failure message="${xml(c.message)}">${xml(c.failure)}</failure>\n    </testcase>`;
    if (c.skipped) return `${open}>\n      <skipped message="no test in it passed or failed"/>\n    </testcase>`;
    return `${open}/>`;
  });
  const text = `<?xml version="1.0" encoding="utf-8"?>\n<testsuites>\n  <testsuite name="${xml(suite)}" tests="${cases.length}" failures="${failures}" skipped="${skipped}">\n${body.join("\n")}\n  </testsuite>\n</testsuites>\n`;
  writeFileSync(join(REPORTS, name), text);
}

/**
 * The files the mod runner printed as run (its "tests/<file>:" lines, which name the copy's tests/
 * folder), mapped back to tests/<suite>/<file>, each failed when a "(fail)" line follows it. A run
 * that failed with no file's failure printed fails every file, since it cannot say which. A file
 * with neither a "(pass)" nor a "(fail)" line under it ran no test, so it is skipped, never run.
 */
export function modCases(suite, run) {
  const printed = `${run.stdout ?? ""}${run.stderr ?? ""}`;
  const cases = [];
  for (const line of printed.split("\n")) {
    const file = line.match(/^tests\/(\S+):\s*$/)?.[1];
    if (file) cases.push({ file: `tests/${suite}/${file}`, fails: [], passed: false });
    else if (cases.length > 0 && line.startsWith("(fail)")) cases.at(-1).fails.push(line);
    else if (cases.length > 0 && line.startsWith("(pass)")) cases.at(-1).passed = true;
  }
  const anyNamed = cases.some((c) => c.fails.length > 0);
  return cases.map(({ file, fails, passed }) =>
    fails.length > 0
      ? { file, message: `${fails.length} failed`, failure: fails.join("\n") }
      : run.status !== 0 && !anyNamed
        ? { file, message: "the run failed without naming a file", failure: printed.trimEnd() }
        : passed
          ? { file }
          : { file, skipped: true },
  );
}

const GATES = [
  // Every per-tool file is written from source/ by scripts/generate.mjs, and each of its checks is
  // seen refusing a planted fault on every run.
  { id: "generated", name: "every per-tool file matches the generator", cmd: "node", args: ["scripts/generate.mjs", "--check"] },
  { id: "generated-selftest", name: "every generator check refuses its planted fault", cmd: "node", args: ["scripts/generate.mjs", "--selftest"] },

  // The two constraints that exist because something broke in the field.
  { id: "connection-isolation", name: "no plugin ships a connection; no hook calls a server", ...CHECK("check-connection-isolation") },
  { id: "store-copy", name: "the open store copy runs nothing, Anthropic's the one module, and neither is in the Claude store list", ...CHECK("check-store-copy") },
  // Structure only: on 14 Dec 2026 it passed a copy whose description gave the web address
  // Anthropic's directory refused, so the words are store-copy's, from store.readers.
  { id: "store-validate", name: "Claude Code's strict directory check passes Anthropic's store copy", validate: true },
  // What the directory's own test would hold and files alone can show: on 23 Dec 2026 it refused 1.5.0,
  // which passed the check above. Its test itself holds the branch directory, in release.yml.
  { id: "store-test", name: "the copy for Claude's store is within the store's written limits", ...CHECK("check-store-test") },
  // The directory reads for its policy only what is handed in, and refused 1.5.1 there on 25 Dec 2026 for
  // a hook that gave orders and a README that promised more than the code does.
  { id: "hook-adds", name: "a hook adds facts and the person's own records, and nothing outside the closed list", ...CHECK("check-hook-adds") },
  { id: "claims", name: "every promise in the READMEs has a row saying what shows it", ...CHECK("check-claims") },
  // What Dazzer serves Anthropic's directory, held to Anthropic's rules as Dazzer exported them.
  { id: "directory-rules", name: "Anthropic's store copy matches what Dazzer serves its directory, by its rules", ...CHECK("check-directory-rules") },
  // The words Dazzer's rules setting refuses, held to every rule copy: Anthropic refused "needs no fresh yes".
  { id: "consent-wording", name: "no rule copy tells the AI it may skip the person's yes", ...CHECK("check-consent-wording") },
  { id: "archives", name: "the store zips carry what their stores take, byte-equal each pack", ...CHECK("check-archives") },

  // What installs on a person's machine.
  { id: "trigger-paths", name: "every trigger resolves to a real script", ...CHECK("check-trigger-paths") },
  { id: "shell-contract", name: "shipped shell obeys the defect-class rules", ...CHECK("check-shell-contract") },
  { id: "rules-not-restated", name: "everything shipped is a trigger, never a rule", ...CHECK("check-rules-not-restated") },
  { id: "rulebook-copy", name: "the rulebook's skills are Dazzer's bytes", ...CHECK("check-rulebook-copy") },
  { id: "module-shape", name: "Anthropic's directory can read the hooks module", ...CHECK("check-module-shape") },
  { id: "approved-look", name: "the control draws what its approved pictures were painted from", ...CHECK("check-look") },

  // What people are told, against what ships.
  { id: "docs-truth", name: "settings and removal steps match the code", ...CHECK("check-docs-truth") },
  { id: "install-parity", name: "printed and rendered install steps agree", ...CHECK("check-install-parity") },
  { id: "readme-discloses", name: "the README says what the module sends, to where and when", ...CHECK("check-readme-discloses") },
  { id: "connection-coverage", name: "every tool has a way to reach the Brain", ...CHECK("check-connection-coverage") },
  { id: "front-page", name: "the plugin page opens like the org page", ...CHECK("check-front-page") },

  // What a stranger can read: Gates runs the shared leak check, pinned, on every change.
  { id: "leak-gate", name: "Gates waits on the pinned leak check", ...CHECK("check-leak-gate") },
  { id: "public-text", name: "public text names no internal decision, person or private path", ...CHECK("check-public-text") },

  // What the plugin adds to a chat: a change to it ships only with a green quiet run bound to it.
  { id: "quiet-run", name: "a change to what the plugin adds has a green quiet run", ...CHECK("check-quiet-run") },
];

/**
 * A test folder named for a plugin that folded into another, and the plugin its tests now run on.
 * Kept by its old name so the module's tests keep their history.
 */
const RUNS_ON = { "dazzer-plate": "dazzer" };
const pluginOf = (entry) => RUNS_ON[entry] ?? entry;

/** The suites that must be there: found tests that vanish would otherwise just stop running. */
const REQUIRED = ["capture-sweep", "own-place", "dazzer-plate", "core-in-plugin", "directory-rules-plants", "consent-wording", "leak-before-push", "strict-validate", "store-test", "test-time"];
/** The required suites that are folders, which a shell-suites run leaves out. */
const FOLDER_SUITES = ["dazzer-plate", "core-in-plugin", "directory-rules-plants", "consent-wording", "leak-before-push", "strict-validate", "store-test", "test-time"];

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
      if (STORE_TESTS[entry]) gates.push({ id: `${entry}-store`, name: `tests/${entry}/ ${STORE_TESTS[entry].join(", ")}, on a copy of ${STORE_COPY}`, mod: entry, isStore: true });
    } else if (statSync(path).isDirectory() && readdirSync(path).some((file) => file.endsWith(".test.mjs"))) {
      const suites = readdirSync(path).filter((file) => file.endsWith(".test.mjs")).sort().map((file) => `tests/${entry}/${file}`);
      // Node's coverage leaves test files out by default; named here, only node_modules is left out, so
      // a suite's lcov holds at least the files its own process ran.
      const reports = REPORTS
        ? [
            "--experimental-test-coverage",
            "--test-coverage-exclude=**/node_modules/**",
            "--test-reporter=spec",
            "--test-reporter-destination=stdout",
            "--test-reporter=junit",
            `--test-reporter-destination=${join(REPORTS, `node-${entry}.xml`)}`,
            "--test-reporter=lcov",
            `--test-reporter-destination=${join(REPORTS, `node-${entry}.lcov`)}`,
          ]
        : [];
      gates.push({ id: entry, name: `tests/${entry}/, by node --test`, cmd: "node", args: ["--test", ...reports, ...suites] });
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

/** Anthropic's store copy, which carries the module too, and the suites that hold what differs there. */
const STORE_COPY = "store/claude";
const STORE_TESTS = { "dazzer-plate": ["plate.test.ts", "facts.test.ts", "closed.ts", "limit.ts"] };

/**
 * How long one of a mod's tests may run, in milliseconds, or null for Claude Code's own five seconds.
 * On a person's computer other jobs' tests share the machine, so a sound test can be slow for want of a
 * turn: there it gets a minute, and GitHub still judges how slow a test is. Every GitHub runner sets
 * RUNNER_ENVIRONMENT, so only a computer where it is not set at all is a person's: an empty or unknown
 * name keeps the strict limit, since a run held too tight goes red and is seen, and one given too much
 * time hides a slow test. tests/test-time holds both limits.
 */
export function testLimit(env = process.env) {
  return env.RUNNER_ENVIRONMENT === undefined ? 60_000 : null;
}

/**
 * Runs a mod's tests on a copy of its plugin folder, with the tests in the copy's tests/ folder, or, for
 * the store, the suites in STORE_TESTS on a copy of Anthropic's store copy; tests/dazzer-plate/run.mjs
 * runs one suite alone by it.
 */
export function runMod(suite, isStore = false) {
  return testPlugin(join(ROOT, isStore ? STORE_COPY : join("plugins", pluginOf(suite))), (tests) => {
    for (const file of isStore ? STORE_TESTS[suite] : readdirSync(join(TESTS, suite))) cpSync(join(TESTS, suite, file), join(tests, file), { recursive: true });
    writeWords(tests, isStore);
  });
}

/**
 * Writes words.ts, what a mod's tests are told of the repository and of this run. The test runner loads
 * only code and gives a test no file system, so the words the README is written from reach the tests as a
 * module: the module's suite holds its sends to them. What a test cannot look for, whether this copy
 * carries a script, the plugin's version, the account connector's name, the connection file this copy
 * ships, none when it ships none, and how long one test may run here, come the same way.
 */
export function writeWords(tests, isStore = false) {
  const words = JSON.parse(readFileSync(join(ROOT, "source", "words.json"), "utf8"));
  const { version, connection: { connectorName } } = JSON.parse(readFileSync(join(ROOT, "source", "manifest.json"), "utf8"));
  const module = readFileSync(join(tests, "..", "hooks", "recall.tsx"), "utf8");
  const mcpFile = join(tests, "..", ".mcp.json");
  const mcp = existsSync(mcpFile) ? readFileSync(mcpFile, "utf8") : null;
  writeFileSync(join(tests, "words.ts"), `export default ${JSON.stringify(words)}\nexport const COPY = ${JSON.stringify({ isStore, version, connectorName, module, mcp })}\nexport const LIMIT_MS: number | null = ${testLimit()}\nexport const ADDS = ${readFileSync(join(ROOT, "source", "hook-adds.json"), "utf8")}`);
}

/** Runs `claude plugin test` on a copy of a plugin's folder, once `addTests` has filled the copy's tests/ folder; scripts/checks/lib/look.mjs draws by it. */
export function testPlugin(folder, addTests) {
  const scratch = mkdtempSync(join(tmpdir(), "dazzer-mod-"));
  try {
    const copy = join(scratch, basename(folder));
    cpSync(folder, copy, { recursive: true });
    mkdirSync(join(copy, "tests"), { recursive: true });
    addTests(join(copy, "tests"));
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

/**
 * Runs Claude Code's own strict check of a plugin's folder, with what Anthropic's plugin directory
 * refuses a submission for; tests/strict-validate holds plugins/dazzer and store/claude to it.
 */
export function validateStrict(folder) {
  const { cmd, args } = claudeCode();
  const env = { ...process.env, CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1", DISABLE_AUTOUPDATER: "1" };
  return spawnSync(cmd, [...args, "plugin", "validate", folder, "--profile", "directory", "--strict"], { cwd: ROOT, encoding: "utf8", env, maxBuffer: MAX_OUTPUT });
}

if (RUN_DIRECTLY) {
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
      run = runMod(gate.mod, gate.isStore);
    } else if (gate.validate) {
      run = validateStrict(JSON.parse(readFileSync(join(ROOT, "source", "manifest.json"), "utf8")).store?.folders?.claude);
    } else {
      run = spawnSync(gate.cmd, gate.args, { cwd: ROOT, encoding: "utf8", env: { ...process.env, DAZZER_REPO_ROOT: ROOT }, maxBuffer: MAX_OUTPUT });
    }
    // Only a suite that started counts as run: a missing, unrunnable or broken one never did.
    const ran = !gate.missing && !gate.unrunnable && !(gate.broken?.length > 0) && (!run.error || run.error.code === "ENOBUFS");
    if (run.error?.code === "ENOBUFS") {
      run = { status: 1, stdout: "", stderr: `printed more than ${MAX_OUTPUT / 1024 / 1024} MB, so its output was cut off there` };
    } else if (run.error) {
      run = { status: 1, stdout: "", stderr: `could not start ${gate.mod ? "claude plugin test" : gate.validate ? "claude plugin validate" : gate.cmd}: ${run.error.message}` };
    }
    // A gate that never ran writes nothing, so a reader names it as not run.
    if (REPORTS && ran && gate.cmd === "sh") {
      const ended = run.status === 0 ? {} : { message: `exited ${run.status ?? run.signal}`, failure: `${run.stdout ?? ""}${run.stderr ?? ""}`.trimEnd() };
      writeJunit(`sh-${gate.id}.xml`, gate.id, [{ file: gate.name, ...ended }]);
    } else if (REPORTS && ran && gate.mod) {
      const cases = modCases(gate.mod, run);
      if (cases.length > 0) writeJunit(`mod-${gate.id}.xml`, gate.id, cases);
    }

    // The exit code alone is a gate's verdict. A passing gate may still have something to tell, on
    // output lines that start "note ": those are shown under its ok line, the rest is not, and a note
    // never changes the verdict.
    if (run.status === 0) {
      process.stdout.write(`ok   ${gate.id.padEnd(20)} ${gate.name}\n`);
      for (const line of (run.stdout ?? "").split("\n")) if (line.startsWith("note ")) process.stdout.write(`     ${line}\n`);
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
}
