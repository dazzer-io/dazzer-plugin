#!/usr/bin/env node
/**
 * @purpose Runs the hooks module's tests alone, as scripts/baseline.mjs runs them among everything
 * else, on a copy of plugins/dazzer and then, for what differs there, on Claude's store copy: the check script holds the one way a mod's tests run, and stays
 * whole in its own file, since tests/quiet/check-quiet-run.test.mjs runs it from a folder with no other.
 *
 *   node tests/dazzer-plate/run.mjs
 */

import { runMod } from "../../scripts/baseline.mjs";

for (const isStore of [false, true]) {
  const run = runMod("dazzer-plate", isStore);
  if (run.error) process.stderr.write(`could not run claude plugin test to its end: ${run.error.message}\n`);
  process.stdout.write(run.stdout ?? "");
  process.stderr.write(run.stderr ?? "");
  if (run.status !== 0 || run.error) process.exitCode = 1;
}
