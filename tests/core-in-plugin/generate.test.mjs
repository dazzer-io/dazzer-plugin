/**
 * @purpose Holds the generator to what the add-on carries now: only Dazzer's seven rules, never a core
 * (docs/decisions/0006-the-add-on-carries-only-the-rules.md). A source/core/ left in the tree, whole
 * or unreadable, is never read: the plugin generated beside it is byte for byte the plugin of a tree
 * with none, and no record of a carried core is written or accepted.
 *
 * Every case runs the repository's own generator on a copy of this tree under the system's temporary
 * folder, with a made-up core written into the copy's source/core/. Nothing here is one of Dazzer's
 * real ways.
 *
 * It holds the generator to Anthropic's store copy too: written from nothing, it is the plugin's module
 * whole, with no script and no command, and the open copy beside it runs nothing.
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const scratch = mkdtempSync(join(tmpdir(), "dazzer-core-in-plugin-"));
after(() => rmSync(scratch, { recursive: true, force: true }));

/** What every assertion here says when the generator still reads a core. */
const FAILS = "core in plugin: source/core was read";
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const GENERATOR = "scripts/generate.mjs";
const SKILLS = "plugins/dazzer/skills";
const RECORD = "plugins/dazzer/hooks/core-carried.ts";

/** The made-up core: two ways, the second with a program. */
const QUILL = {
  key: "quill-notes",
  files: {
    "SKILL.md": '---\nname: quill-notes\ndescription: "Use when the person asks for quill notes on a meeting."\n---\n\n# Quill notes\n\nWrite one note for each thing the meeting settled.\n',
  },
};
const LANTERN = {
  key: "lantern-check",
  files: {
    "SKILL.md": '---\nname: lantern-check\ndescription: "Use when the person wants the lanterns in a list counted."\n---\n\n# Lantern check\n\nRun the counting program on the list.\n',
    "scripts/count_lanterns.py": 'import sys\n\nprint(sum(1 for line in sys.stdin if "lantern" in line))\n',
  },
};

let copies = 0;
/** A copy of this tree's sources, scripts and plugins, as the generator's own selftest copies it, with no source/core/. */
function copyOfTree() {
  const copy = join(scratch, String((copies += 1)));
  for (const part of ["source", "scripts", "plugins", ".claude-plugin", "tools.manifest.json", "docs/submission", "docs/install.md", "docs/how-it-works.md", "README.md"]) {
    cpSync(join(ROOT, part), join(copy, part), { recursive: true });
  }
  rmSync(join(copy, "source", "core"), { recursive: true, force: true });
  return copy;
}

/** Writes source/core/ in the copy as Dazzer's old core pipeline did: each way's files, and the digest naming them. */
function writeCore(copy, ways) {
  for (const way of ways) {
    for (const [path, text] of Object.entries(way.files)) {
      mkdirSync(dirname(join(copy, "source", "core", way.key, path)), { recursive: true });
      writeFileSync(join(copy, "source", "core", way.key, path), text);
    }
  }
  const digest = {
    version: 12,
    digest: sha256("made-up set 12"),
    ways: ways.map((way) => ({ key: way.key, name: way.key, version: 3, files: Object.entries(way.files).map(([path, text]) => ({ path, sha256: sha256(text) })) })),
  };
  writeFileSync(join(copy, "source", "core", "digest.json"), `${JSON.stringify(digest, null, 2)}\n`);
}

/** Runs the copy's generator on the copy; what it printed and how it ended. */
function run(copy, ...args) {
  const env = { ...process.env, DAZZER_REPO_ROOT: copy };
  const result = spawnSync(process.execPath, [join(copy, GENERATOR), ...args], { cwd: copy, encoding: "utf8", env });
  return { said: `${result.stdout}${result.stderr}`, status: result.status };
}

/** Every file under the copy's plugins/, each path to its bytes' sha256. */
const pluginsOf = (copy) =>
  Object.fromEntries(
    readdirSync(join(copy, "plugins"), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => [relative(copy, join(entry.parentPath, entry.name)), sha256(readFileSync(join(entry.parentPath, entry.name)))])
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  );

// The plugin of a tree that never had a core, generated once and compared with each below.
const plain = copyOfTree();
const plainRun = run(plain);
const PLAIN = pluginsOf(plain);

const CORES = [
  ["a whole core of two ways, one with a program", (copy) => writeCore(copy, [QUILL, LANTERN])],
  ["a core whose digest cannot be read", (copy) => {
    writeCore(copy, [QUILL]);
    writeFileSync(join(copy, "source", "core", "digest.json"), "{ not json");
  }],
  ["a core naming a way that is not there", (copy) => {
    writeCore(copy, [LANTERN]);
    rmSync(join(copy, "source", "core", LANTERN.key), { recursive: true });
  }],
];

for (const [what, plant] of CORES) {
  test(`${what} in source/core is never read: the plugin is the plugin of a tree with none`, () => {
    assert.equal(plainRun.status, 0, `the generator refused a tree with no core:\n${plainRun.said}`);
    const copy = copyOfTree();
    plant(copy);
    const wrote = run(copy);
    assert.equal(wrote.status, 0, `${FAILS}: the generator refused a tree beside ${what}:\n${wrote.said}`);
    for (const way of [QUILL, LANTERN]) assert.ok(!existsSync(join(copy, SKILLS, way.key)), `${FAILS}: ${SKILLS}/${way.key} was written from source/core`);
    assert.ok(!existsSync(join(copy, RECORD)), `${FAILS}: ${RECORD} records a carried core`);
    assert.deepEqual(pluginsOf(copy), PLAIN, `${FAILS}: the plugin beside ${what} differs from the plugin of a tree with none`);
    const checked = run(copy, "--check");
    assert.equal(checked.status, 0, `${FAILS}: node ${GENERATOR} --check refused a tree beside ${what}:\n${checked.said}`);
  });
}

test("the add-on's skills are exactly the seven rules and the one of its own, and a record of a carried core left in the plugin is refused", () => {
  const { rules, ownSkills } = JSON.parse(readFileSync(join(plain, "source", "manifest.json"), "utf8"));
  const shipped = readdirSync(join(plain, SKILLS), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  assert.deepEqual(shipped.sort(), [...rules, ...ownSkills].sort(), "the add-on's skills are not exactly the rules and the skills of its own source/manifest.json names");
  const copy = copyOfTree();
  writeFileSync(join(copy, RECORD), 'export const CORE_CARRIED = { "version": 0, "ways": [] } as const\n');
  const checked = run(copy, "--check");
  assert.ok(
    checked.status === 1 && checked.said.includes("core-carried.ts is not written by the generator"),
    `${FAILS}: node ${GENERATOR} --check took ${RECORD} as one of its own:\n${checked.said}`,
  );
});

test("Anthropic's store copy is written with the plugin's module, no script and no command, and the open copy runs nothing", () => {
  assert.equal(plainRun.status, 0, `the generator refused the tree:\n${plainRun.said}`);
  const REMINDERS = "the store copy carries no reminders";
  const filesUnder = (folder) => readdirSync(join(plain, folder), { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => relative(join(plain, folder), join(entry.parentPath, entry.name)));
  const claude = filesUnder("store/claude");
  const code = (names) => names.filter((name) => /\.tsx?$/.test(name)).sort();
  assert.ok(claude.includes("hooks/recall.tsx") && claude.includes("skills/reading-dazzer-lines/SKILL.md"), REMINDERS);
  assert.deepEqual(code(claude), code(filesUnder("plugins/dazzer")), `${REMINDERS}: its code is not the plugin's`);
  assert.deepEqual(JSON.parse(readFileSync(join(plain, "store/claude/hooks/hooks.json"), "utf8")), { modules: ["./recall.tsx"] }, REMINDERS);
  assert.deepEqual(claude.filter((name) => name.startsWith("scripts/") || /\.(?:sh|py|m?js)$/.test(name)), [], "the store copy holds a script");
  assert.deepEqual(filesUnder("store/dazzer").filter((name) => /^(?:hooks|scripts|types)\/|\.(?:tsx?|sh|py|m?js)$/.test(name)), [], "the open copy runs something");
});
