/**
 * @purpose Sees scripts/checks/check-directory-rules.mjs refuse each fault it exists for, (a) to (h),
 * each planted in a copy of this tree under the system's temporary folder, and pass the untouched copy.
 * A fault in the facts is planted with the pin moved to match, so the pin is not what refuses it.
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CHECK = "scripts/checks/check-directory-rules.mjs";
const FACTS = "source/directory-facts.json";
const PIN = "source/directory.json";
const README = "store/claude/README.md";
const LISTING = "store/claude/.claude-plugin/plugin.json";
const SERVERS = "store/claude/.mcp.json";
const scratch = mkdtempSync(join(tmpdir(), "dazzer-directory-rules-"));
after(() => rmSync(scratch, { recursive: true, force: true }));

let copies = 0;
/** Runs the check on a copy of the tree with one edit made to it. */
function runPlanted(plant) {
  const copy = join(scratch, String((copies += 1)));
  for (const part of ["source", "store", "scripts"]) cpSync(join(ROOT, part), join(copy, part), { recursive: true });
  const at = (path) => join(copy, path);
  plant?.({
    read: (path) => readFileSync(at(path), "utf8"),
    write: (path, text) => writeFileSync(at(path), text),
  });
  const run = spawnSync(process.execPath, [at(CHECK)], { cwd: copy, encoding: "utf8", env: { ...process.env, DAZZER_REPO_ROOT: copy } });
  return { status: run.status, said: `${run.stdout}${run.stderr}` };
}

/** Edits the facts as data and moves the pin to the new bytes. */
const editFacts = (edit) => ({ read, write }) => {
  const facts = JSON.parse(read(FACTS));
  edit(facts);
  const text = `${JSON.stringify(facts, null, 2)}\n`;
  write(FACTS, text);
  const pin = JSON.parse(read(PIN));
  pin.facts.sha256 = createHash("sha256").update(text).digest("hex");
  write(PIN, `${JSON.stringify(pin, null, 2)}\n`);
};
/** Replaces one place in a file, failing the test when the text is not there exactly once. */
const swap = (path, from, to) => ({ read, write }) => {
  const text = read(path);
  assert.equal(text.split(from).length, 2, `${path} holds ${JSON.stringify(from)} exactly once`);
  write(path, text.replace(from, () => to));
};

test("the untouched tree passes", () => {
  const { status, said } = runPlanted();
  assert.equal(status, 0, said);
});

const PLANTS = [
  ["(a) the facts edited by hand, the pin left", ({ read, write }) => write(FACTS, `${read(FACTS)} `), "differs from its pin"],
  ["(b) a tool that sends a person to type another system's sign-in", editFacts((facts) => facts.tools[0].effects.push("third_party_sign_in")), "with the effect third_party_sign_in"],
  ["(b) a staff tool", editFacts((facts) => facts.tools.push({ name: "quillpad_ops", title: "Show quillpads, staff only", annotations: {}, effects: [] })), "marked for staff"],
  ["(c) a tool that deletes, unnamed in the README", swap(README, "- **Forget**, `forget`: deletes or hides.\n", ""), "does not name forget (Forget)"],
  ["(c) a tool that reports to Dazzer, unnamed in the README", swap(README, "- **Report a problem**, `report_gap`: files a report that Dazzer's team reads.\n", ""), "does not name report_gap (Report a problem)"],
  [
    "(d) no word on how people on a recorded call are told",
    ({ read, write }) => {
      const text = read(README);
      write(README, text.slice(0, text.indexOf("### How people")) + text.slice(text.indexOf("## Privacy")));
    },
    "says nothing of how people on a recording are told",
  ],
  ["(e) the README ordering a call", swap(README, "## Privacy and support\n", "## Privacy and support\n\nUse it whenever you start a chat.\n"), 'orders a call with "Use it whenever"'],
  ["(e) the listing description ordering a call", ({ read, write }) => write(LISTING, read(LISTING).replace('"description": "', () => '"description": "Always call Dazzer. ')), 'orders a call with "Always'],
  ["(d) a recorder's bullet dropped from the README", swap(README, "- Dazzer's iPhone recorder tells the other people nothing; you start each recording yourself, so tell them before you do.\n", ""), "leaves out how one recorder tells the people on a call"],
  [
    "(e) a drafted listing text ordering a call",
    ({ read, write }) => {
      const doc = JSON.parse(read(PIN));
      doc.drafts[0].text = "Always ask Dazzer first.";
      write(PIN, `${JSON.stringify(doc, null, 2)}\n`);
    },
    "source/directory.json  orders a call",
  ],
  [
    "(g) Anthropic's copy saying its data goes nowhere else",
    swap(README, "Your AI app sends Dazzer what it asks Dazzer to find or save", "What your AI reads from Dazzer and saves to it goes to Dazzer, and nowhere else. Your AI app sends Dazzer what it asks Dazzer to find or save"),
    /store\/claude\/README\.md:\d+ +claims "nowhere else"/,
  ],
  [
    "(g) the open copy saying its data goes nowhere else",
    swap("store/dazzer/README.md", "Your AI app sends Dazzer what it asks Dazzer to find or save", "What your AI reads from Dazzer and saves to it goes to Dazzer, and nowhere else. Your AI app sends Dazzer what it asks Dazzer to find or save"),
    /store\/dazzer\/README\.md:\d+ +claims "nowhere else"/,
  ],
  ["(h) a listing description that leaves out what a tool deletes", ({ read, write }) => write(LISTING, read(LISTING).replace("change, delete or hide records", () => "change records")), "its description does not say that a tool deletes"],
  ["(h) a README that opens without who can see a record", ({ read, write }) => write(README, read(README).replace("change who can see a record or a setting, ", () => "")), "its first paragraph does not say that a tool changes_access"],
  ["(f) Anthropic's copy at the open address", swap(SERVERS, '"url": "https://graph.dazzer.io/mcp/directory"', '"url": "https://graph.dazzer.io/mcp"'), "serves the directory at https://graph.dazzer.io/mcp/directory"],
];

for (const [name, plant, expect] of PLANTS) {
  test(name, () => {
    const { status, said } = runPlanted(plant);
    assert.equal(status, 1, `the check passed with the fault planted:\n${said}`);
    assert.ok(expect instanceof RegExp ? expect.test(said) : said.includes(expect), `refused, but not with "${expect}":\n${said}`);
  });
}
