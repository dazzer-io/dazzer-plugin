/**
 * @purpose Holds plugins/dazzer to Claude Code's own strict check with the rules of Anthropic's plugin
 * directory, on the Claude Code package-lock.json pins: no error and no warning. That check reads the
 * types contract (plugins/dazzer/types/index.d.ts) as standing alone, and types the hooks module
 * against it, so a value the module keeps that the contract does not name, or names in another shape,
 * is refused here.
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { validateStrict } from "../../scripts/baseline.mjs";

test("Claude Code's strict directory check passes plugins/dazzer with no error and no warning", () => {
  const run = validateStrict("plugins/dazzer");
  const found = run.error ? run.error.message : `${run.stdout}${run.stderr}`.trim();
  assert.ok(run.status === 0, `Claude Code's strict directory check refuses plugins/dazzer\n${found}`);
});
