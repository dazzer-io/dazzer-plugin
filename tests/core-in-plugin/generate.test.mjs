/**
 * @purpose Holds the generator and its checks to what the core in the plugin promises: each way of
 * source/core/ is written as a skill byte for byte with its programs and then refused by --check and
 * the copy check, since the add-on carries only Dazzer's seven rules (D108, source/manifest.json's
 * rules), the record says what was carried, a core file changed by hand is refused, and a core
 * pulled back leaves the rulebook plugin exactly.
 *
 * Every case runs the repository's own scripts on a copy of this tree under the system's temporary
 * folder, with a made-up core of two ways written into the copy's source/core/. Nothing here is
 * one of Dazzer's real ways.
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

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const GENERATOR = "scripts/generate.mjs";
const COPY_CHECK = "scripts/checks/check-rulebook-copy.mjs";
const NOT_RESTATED = "scripts/checks/check-rules-not-restated.mjs";
const SKILLS = "plugins/dazzer/skills";
const RECORD = "plugins/dazzer/hooks/core-carried.ts";

/** The made-up core: two ways, the second with a program and its evals. */
const QUILL = {
  key: "quill-notes",
  name: "Keeping quill notes",
  version: 3,
  files: {
    "SKILL.md": '---\nname: quill-notes\ndescription: "Use when the person asks for quill notes on a meeting."\n---\n\n# Quill notes\n\nWrite one note for each thing the meeting settled, in the words the meeting used.\n',
    "references/inkwell.md": "# The inkwell\n\nA note is one line. A second line is a second note.\n",
  },
};
const LANTERN = {
  key: "lantern-check",
  name: "Counting lanterns",
  version: 5,
  files: {
    "SKILL.md": '---\nname: lantern-check\ndescription: "Use when the person wants the lanterns in a list counted."\n---\n\n# Lantern check\n\nRun the counting program on the list, then say the count it prints.\n',
    "scripts/count_lanterns.py": 'import sys\n\nprint(sum(1 for line in sys.stdin if "lantern" in line))\n',
    "evals/evals.json": '{ "evals": [{ "ask": "How many lanterns are on this list?", "expect": "a count" }] }\n',
  },
};

/** A way's digest lines, as the core's digest names them. */
const digestWay = (way) => ({
  key: way.key,
  name: way.name,
  version: way.version,
  files: Object.entries(way.files).map(([path, text]) => ({ path, sha256: sha256(Buffer.from(text)) })),
});

/** The sha256 over a way's "<path> <sha256>" lines, sorted by their bytes, a line break between them. */
const manifestDigest = (way) =>
  sha256(
    Buffer.concat(
      digestWay(way)
        .files.map((file) => Buffer.from(`${file.path} ${file.sha256}`))
        .sort(Buffer.compare)
        .flatMap((line, at) => (at === 0 ? [line] : [Buffer.from("\n"), line])),
    ),
  );

let copies = 0;
/** A copy of this tree's sources, scripts and plugins, as the generator's own selftest copies it. */
function copyOfTree() {
  const copy = join(scratch, String((copies += 1)));
  for (const part of ["source", "scripts", "plugins", ".claude-plugin", "tools.manifest.json", "docs/submission", "docs/install.md", "docs/how-it-works.md", "README.md"]) {
    cpSync(join(ROOT, part), join(copy, part), { recursive: true });
  }
  return copy;
}

/** Writes source/core/ in the copy: each way's files, and the digest naming them. */
function writeCore(copy, ways, version = 12) {
  rmSync(join(copy, "source", "core"), { recursive: true, force: true });
  for (const way of ways) {
    for (const [path, text] of Object.entries(way.files)) {
      mkdirSync(dirname(join(copy, "source", "core", way.key, path)), { recursive: true });
      writeFileSync(join(copy, "source", "core", way.key, path), text);
    }
  }
  mkdirSync(join(copy, "source", "core"), { recursive: true });
  writeFileSync(join(copy, "source", "core", "digest.json"), `${JSON.stringify({ version, digest: sha256(`made-up set ${version}`), ways: ways.map(digestWay) }, null, 2)}\n`);
}

/** Runs one of the copy's own scripts on the copy; what it printed and how it ended. */
function run(copy, script, ...args) {
  const env = { ...process.env, DAZZER_REPO_ROOT: copy };
  delete env.DAZZER_TOOL_WORDING;
  const result = spawnSync(process.execPath, [join(copy, script), ...args], { cwd: copy, encoding: "utf8", env });
  return { said: `${result.stdout}${result.stderr}`, status: result.status };
}

/** The record the generator wrote, read back as data. */
const recordOf = (copy) => JSON.parse(readFileSync(join(copy, RECORD), "utf8").match(/CORE_CARRIED = ([\s\S]*) as const/)[1]);

/** Every file under a folder of the copy, each path to its bytes' sha256. */
const treeOf = (copy, folder) =>
  Object.fromEntries(
    readdirSync(join(copy, folder), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => [relative(copy, join(entry.parentPath, entry.name)), sha256(readFileSync(join(entry.parentPath, entry.name)))])
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  );

/** A copy with the made-up core generated into it. */
function copyWithCore(ways = [QUILL, LANTERN]) {
  const copy = copyOfTree();
  writeCore(copy, ways);
  const wrote = run(copy, GENERATOR);
  assert.equal(wrote.status, 0, `the generator refused the made-up core:\n${wrote.said}`);
  return copy;
}

/** What --check says of a made-up core way: it is not one of the rules the add-on may carry. */
const NOT_A_RULE = "is not one of the seven rules";

test("each way of source/core is written byte for byte with its programs, and refused as not among the seven rules", () => {
  const copy = copyWithCore();
  for (const way of [QUILL, LANTERN]) {
    for (const [path, text] of Object.entries(way.files)) {
      const shipped = join(copy, SKILLS, way.key, path);
      assert.ok(existsSync(shipped), `${way.key}/${path} was not written into the plugin`);
      assert.ok(readFileSync(shipped).equals(Buffer.from(text)), `${way.key}/${path} is not the bytes source/core holds`);
    }
  }
  // The rulebook's skills still ship beside them.
  assert.ok(existsSync(join(copy, SKILLS, "using-dazzer", "SKILL.md")), "the rulebook's skills were lost");
  const checked = run(copy, GENERATOR, "--check");
  for (const way of [QUILL, LANTERN]) {
    const words = `source/core/digest.json names ${way.key}, which ${NOT_A_RULE}`;
    assert.ok(checked.status === 1 && checked.said.includes(words), `made-up core skills shipped, and node ${GENERATOR} --check did not refuse ${way.key} as "${words}":\n${checked.said}`);
  }
  const copied = run(copy, COPY_CHECK);
  assert.equal(copied.status, 1, `${COPY_CHECK} passed made-up core skills shipped:\n${copied.said}`);
  for (const way of [QUILL, LANTERN]) assert.ok(copied.said.includes(`${SKILLS}/${way.key}/SKILL.md  is a skill that is not in source/rulebook/digest.json`), copied.said);
  const restated = run(copy, NOT_RESTATED);
  assert.equal(restated.status, 0, `${NOT_RESTATED} refused the generated core:\n${restated.said}`);
});

test("the record names the core version and each skill's version, manifest digest and files", () => {
  const copy = copyWithCore();
  const record = recordOf(copy);
  assert.equal(record.version, 12);
  assert.equal(record.digest, sha256("made-up set 12"));
  assert.deepEqual(record.ways.map((way) => way.key), ["quill-notes", "lantern-check"]);
  for (const [at, way] of [QUILL, LANTERN].entries()) {
    const carried = record.ways[at];
    assert.equal(carried.version, way.version);
    assert.equal(carried.manifest_digest, manifestDigest(way), `${way.key}: the manifest digest is not the sha256 over its sorted "<path> <sha256>" lines`);
    assert.deepEqual(
      Object.fromEntries(carried.files.map((file) => [file.path, file.sha256])),
      Object.fromEntries(digestWay(way).files.map((file) => [file.path, file.sha256])),
    );
  }
  // The plugin's README lists a core skill beside the rulebook's.
  assert.match(readFileSync(join(copy, "plugins/dazzer/README.md"), "utf8"), /- `lantern-check`: Counting lanterns\n/);
});

test("a core file changed by hand is refused, by the generator's check and by the copy check", () => {
  const copy = copyWithCore();
  const program = `${SKILLS}/lantern-check/scripts/count_lanterns.py`;
  writeFileSync(join(copy, program), `${LANTERN.files["scripts/count_lanterns.py"]}print("one more")\n`);
  // --check refuses the way as not a rule before it compares a byte.
  const checked = run(copy, GENERATOR, "--check");
  assert.ok(
    checked.status === 1 && checked.said.includes(`lantern-check, which ${NOT_A_RULE}`),
    `core in plugin: a core file was changed by hand, and node scripts/generate.mjs --check did not refuse lantern-check:\n${checked.said}`,
  );
  const copied = run(copy, COPY_CHECK);
  assert.ok(
    copied.status === 1 && copied.said.includes(`${program}  differs from what source/core/digest.json names`),
    `core in plugin: a core file was changed by hand, and the copy check did not refuse ${program}:\n${copied.said}`,
  );
});

test("the copy check accepts only the files the core's digest names", () => {
  const copy = copyWithCore();
  // A skill in source/core the digest does not name.
  mkdirSync(join(copy, "source/core/thimble"), { recursive: true });
  writeFileSync(join(copy, "source/core/thimble/SKILL.md"), "---\nname: thimble\n---\n");
  // A file beside a shipped core skill that the digest does not name.
  writeFileSync(join(copy, SKILLS, "quill-notes", "blotter.md"), "A page nobody named.\n");
  // The generator's own check refuses the way itself, as not a rule.
  assert.ok(run(copy, GENERATOR, "--check").said.includes(`quill-notes, which ${NOT_A_RULE}`));
  // A file the digest names that is not there.
  rmSync(join(copy, "source/core/quill-notes/references/inkwell.md"));
  const { said, status } = run(copy, COPY_CHECK);
  assert.equal(status, 1, `the copy check passed:\n${said}`);
  assert.ok(said.includes("source/core/thimble/SKILL.md  is not in source/core/digest.json"), said);
  assert.ok(said.includes(`${SKILLS}/quill-notes/blotter.md  is a file in a skill's folder that is not a rulebook skill's SKILL.md`), said);
  assert.ok(said.includes("source/core/quill-notes/references/inkwell.md  is missing, and source/core/digest.json names quill-notes/references/inkwell.md"), said);
});

test("a core way named like a rulebook skill is refused", () => {
  const copy = copyOfTree();
  const before = readFileSync(join(copy, SKILLS, "using-dazzer", "SKILL.md"));
  writeCore(copy, [QUILL, { ...LANTERN, key: "using-dazzer" }]);
  const { said, status } = run(copy, GENERATOR);
  assert.equal(status, 1, `the generator wrote a core way over a rulebook skill:\n${said}`);
  assert.ok(said.includes("core way using-dazzer collides with rulebook skill using-dazzer"), said);
  assert.ok(readFileSync(join(copy, SKILLS, "using-dazzer", "SKILL.md")).equals(before), "the rulebook's skill was overwritten");
});

test("a program that is not text, or over 512 KiB, is refused by name", () => {
  for (const [bytes, words] of [
    [Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0xff, 0xfe]), "source/core/lantern-check/scripts/count_lanterns.py is not text"],
    [Buffer.alloc(512 * 1024 + 1, "a"), "source/core/lantern-check/scripts/count_lanterns.py is 524,289 bytes, over the 512 KiB"],
  ]) {
    const copy = copyOfTree();
    writeCore(copy, [QUILL, LANTERN]);
    // The file and the digest agree, so only its kind or its weight is at fault.
    writeFileSync(join(copy, "source/core/lantern-check/scripts/count_lanterns.py"), bytes);
    const digest = JSON.parse(readFileSync(join(copy, "source/core/digest.json"), "utf8"));
    digest.ways[1].files.find((file) => file.path === "scripts/count_lanterns.py").sha256 = sha256(bytes);
    writeFileSync(join(copy, "source/core/digest.json"), JSON.stringify(digest));
    const { said, status } = run(copy, GENERATOR);
    assert.equal(status, 1, `the generator carried it:\n${said}`);
    assert.ok(said.includes(words), said);
    assert.ok(!existsSync(join(copy, SKILLS, "lantern-check")), "a refused core was still written");
  }
});

test("with no source/core after a core, no core folder is left and the plugin is the rulebook plugin", () => {
  // The tree as it would be had it never carried a core: this tree may carry Dazzer's real core,
  // which a pulled-back copy rightly no longer holds.
  const untouched = copyOfTree();
  rmSync(join(untouched, "source", "core"), { recursive: true, force: true });
  const neverCarried = run(untouched, GENERATOR);
  assert.equal(neverCarried.status, 0, neverCarried.said);
  const copy = copyWithCore();
  assert.ok(existsSync(join(copy, SKILLS, "lantern-check", "scripts", "count_lanterns.py")));
  rmSync(join(copy, "source", "core"), { recursive: true });
  const pulledBack = run(copy, GENERATOR);
  assert.equal(pulledBack.status, 0, pulledBack.said);
  assert.deepEqual(recordOf(copy), { version: 0, ways: [] });
  for (const way of [QUILL, LANTERN]) assert.ok(!existsSync(join(copy, SKILLS, way.key)), `${SKILLS}/${way.key} was left behind`);
  // Read apart from the baseline above: the skills left are exactly the rulebook's.
  const rulebook = JSON.parse(readFileSync(join(copy, "source", "rulebook", "digest.json"), "utf8")).skills.map((skill) => skill.name).sort();
  const shipped = readdirSync(join(copy, SKILLS), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
  assert.deepEqual(shipped, rulebook, "the skills left after the core was pulled back are not exactly the rulebook's");
  assert.deepEqual(treeOf(copy, "plugins"), treeOf(untouched, "plugins"), "the plugin is not exactly the plugin of a tree that never had a core");
  for (const script of [GENERATOR, COPY_CHECK]) {
    const checked = run(copy, script, ...(script === GENERATOR ? ["--check"] : []));
    assert.equal(checked.status, 0, `${script} refused the tree with no core:\n${checked.said}`);
  }
});

test("a core of no ways, and a way or a file dropped, leave nothing of theirs behind", () => {
  const copy = copyWithCore();
  // One way dropped, and one file dropped from the way that stays.
  const { "references/inkwell.md": dropped, ...kept } = QUILL.files;
  writeCore(copy, [{ ...QUILL, files: kept }], 13);
  assert.equal(run(copy, GENERATOR).status, 0);
  assert.ok(!existsSync(join(copy, SKILLS, "lantern-check")), "the dropped way's folder was left behind");
  assert.ok(!existsSync(join(copy, SKILLS, "quill-notes", "references")), "the dropped file, or its folder, was left behind");
  assert.ok(existsSync(join(copy, SKILLS, "quill-notes", "SKILL.md")));
  // The way that stays is refused as not a rule; the dropped one is named nowhere.
  const checked = run(copy, GENERATOR, "--check");
  assert.ok(checked.status === 1 && checked.said.includes(`quill-notes, which ${NOT_A_RULE}`) && !checked.said.includes("lantern-check"), checked.said);
  // The empty set, as the pipeline writes it when the core is pulled back.
  writeCore(copy, [], 0);
  assert.equal(run(copy, GENERATOR).status, 0);
  assert.equal(recordOf(copy).version, 0);
  assert.deepEqual(recordOf(copy).ways, []);
  assert.ok(!existsSync(join(copy, SKILLS, "quill-notes")), "the last way's folder was left behind");
  assert.equal(run(copy, GENERATOR, "--check").status, 0);
});

test("two versions of a way that differ only in a program carry different manifest digests", () => {
  const first = recordOf(copyWithCore()).ways[1];
  const changed = { ...LANTERN, version: 6, files: { ...LANTERN.files, "scripts/count_lanterns.py": `${LANTERN.files["scripts/count_lanterns.py"]}# counted\n` } };
  const second = recordOf(copyWithCore([QUILL, changed])).ways[1];
  const skillOf = (way) => way.files.find((file) => file.path === "SKILL.md").sha256;
  assert.equal(skillOf(first), skillOf(second), "the two versions were meant to share one SKILL.md");
  assert.notEqual(first.manifest_digest, second.manifest_digest, "a changed program left the manifest digest as it was");
  assert.equal(second.manifest_digest, manifestDigest(changed));
});

test("a core skill that repeats seven words of the rulebook is refused by the one measure", () => {
  const copy = copyOfTree();
  // A line of a rulebook skill's own body, read from the copy, at least seven words long.
  const rulebook = readFileSync(join(copy, "source/rulebook/using-dazzer/SKILL.md"), "utf8");
  const line = rulebook.split("\n---\n").slice(1).join("\n").split("\n").find((one) => one.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).length >= 7);
  assert.ok(line, "the rulebook skill holds no line of seven words to repeat");
  const restating = { ...QUILL, files: { ...QUILL.files, "references/inkwell.md": `${QUILL.files["references/inkwell.md"]}\n${line}\n` } };
  writeCore(copy, [restating, LANTERN]);
  assert.equal(run(copy, GENERATOR).status, 0);
  const { said, status } = run(copy, NOT_RESTATED);
  assert.equal(status, 1, `the measure passed a core skill restating the rulebook:\n${said}`);
  assert.ok(said.includes(`${SKILLS}/quill-notes/references/inkwell.md  restates a rule the rulebook holds`), said);
});
