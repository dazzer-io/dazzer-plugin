/**
 * @purpose Holds plugins/dazzer, and store/claude, the copy filed in Anthropic's plugin directory, to
 * Claude Code's own strict check with that directory's rules, on the Claude Code package-lock.json
 * pins: no error and no warning. That check reads the types contract (types/index.d.ts) as standing
 * alone, and types the hooks module against it, so a value the module keeps that the contract does
 * not name, or names in another shape, is refused here. The check passes a plugin with no module too,
 * so the store copy is first held to carrying one.
 */

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { validateStrict } from "../../scripts/baseline.mjs";

const inStore = (path) => new URL(`../../store/claude/${path}`, import.meta.url);

test("Anthropic's store copy names the module and holds it", () => {
  const isNamed = existsSync(inStore("hooks/hooks.json")) && readFileSync(inStore("hooks/hooks.json"), "utf8").includes("./recall.tsx");
  assert.ok(isNamed && existsSync(inStore("hooks/recall.tsx")), "the store copy carries no reminders");
});

for (const folder of ["plugins/dazzer", "store/claude"]) {
  test(`Claude Code's strict directory check passes ${folder} with no error and no warning`, () => {
    const run = validateStrict(folder);
    const found = run.error ? run.error.message : `${run.stdout}${run.stderr}`.trim();
    assert.ok(run.status === 0, `Claude Code's strict directory check refuses ${folder}\n${found}`);
  });
}
