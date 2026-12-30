/**
 * @purpose Holds how long one of the hooks module's tests may run to the place it runs: a minute on a
 * person's computer, where other jobs' tests share the machine, and Claude Code's own five seconds
 * everywhere else, so a crowded computer fails no run for time alone and a test that hangs or grows
 * slow still fails on GitHub before a merge.
 *
 * SEEN IN CLAUDE CODE'S OWN TEST RUNNER, not read from the code: a made-up test that takes longer than
 * five seconds runs beside the real plugin, given its time the way every suite is, under a stand-in for
 * each place. Both limits are written out here, so a change to either goes red whichever file makes it.
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

import { testLimit } from "../../scripts/baseline.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SUITES = join(ROOT, "tests", "dazzer-plate");
const FAILS = "a test's time limit is wrong for the place it runs";

/** Each place, and whether it keeps the strict limit. Only an unset name is a person's computer. */
const PLACES = [
  ["a person's computer", {}, false],
  ["a runner of our own", { RUNNER_ENVIRONMENT: "self-hosted" }, true],
  ["GitHub's own machine", { RUNNER_ENVIRONMENT: "github-hosted" }, true],
  ["a place with an unknown name", { RUNNER_ENVIRONMENT: "somewhere-new" }, true],
  ["a place with an empty name", { RUNNER_ENVIRONMENT: "" }, true],
];

/** Two tests of 5.5 seconds, one with options of its own, as the suites write both. */
const SLOW = `
import { test } from './limit'

declare function setTimeout(run: () => void, ms: number): unknown

const wait = () => new Promise<void>(resolve => setTimeout(resolve, 5_500))
test('slow, with no options', wait)
test('slow, with options', { options: { startup_hold_seconds: 0 } }, wait)
`;

/** Runs the two in a child, so the place is read as a real run reads it. */
const RUN = `
import { cpSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const [baseline, plugin, limit, slow] = process.argv.slice(1);
const { testPlugin, writeWords } = await import(baseline);
const run = testPlugin(plugin, (tests) => {
  cpSync(limit, join(tests, "limit.ts"));
  writeWords(tests);
  writeFileSync(join(tests, "slow.test.ts"), slow);
});
process.stdout.write((run.stdout ?? "") + (run.stderr ?? ""));
process.exitCode = run.status ?? 1;
`;

function slowTestsOn(env) {
  const { RUNNER_ENVIRONMENT: _place, ...base } = process.env;
  const args = [pathToFileURL(join(ROOT, "scripts", "baseline.mjs")).href, join(ROOT, "plugins", "dazzer"), join(SUITES, "limit.ts"), SLOW];
  const run = spawnSync(process.execPath, ["--input-type=module", "-e", RUN, ...args], { cwd: ROOT, encoding: "utf8", env: { ...base, ...env } });
  return { status: run.status, said: `${run.stdout}${run.stderr}` };
}

for (const [place, env, isStrict] of PLACES) {
  test(`on ${place}, a test gets ${isStrict ? "Claude Code's own limit" : "a minute"}`, () => {
    assert.equal(testLimit(env), isStrict ? null : 60_000, `${FAILS}: ${place}`);
  });
}

test("on a person's computer, a test of more than five seconds passes", () => {
  const { status, said } = slowTestsOn({});
  assert.equal(status, 0, `${FAILS}: a slow test was stopped on a person's computer\n${said}`);
  assert.match(said, /^\s*2 pass\s*$/m, said);
});

test("on GitHub, the same test is stopped at five seconds", () => {
  const { status, said } = slowTestsOn({ RUNNER_ENVIRONMENT: "github-hosted" });
  assert.notEqual(status, 0, `${FAILS}: a slow test passed on GitHub\n${said}`);
  assert.equal(said.match(/timed out after 5000 ms/g)?.length, 2, `${FAILS}: GitHub's limit is not five seconds\n${said}`);
});

test("every suite of the module takes its tests from the one place that sets their time", () => {
  const files = readdirSync(SUITES).filter((name) => /\.tsx?$/.test(name) && name !== "limit.ts");
  assert.ok(files.length > 1, "no suite was read");
  const around = files.filter((name) => /import\s*\{[^}]*\btest\b[^}]*\}\s*from\s*['"]claude-code\/testing['"]/.test(readFileSync(join(SUITES, name), "utf8")));
  assert.deepEqual(around, [], `${FAILS}: these take Claude Code's test directly, so a crowded computer stops them at five seconds`);
});
