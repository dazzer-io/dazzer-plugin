/**
 * @purpose Sees the look of Dazzer's control held (scripts/checks/check-look.mjs): the shipped control
 * passes, each way its look could change is refused by name, and the record is written only from
 * pictures that match the approved ones to the pixel and were painted from what is drawn now. Each
 * change is planted in a copy of the plugin. The pictures here are a few made-up pixels.
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

import { MODES, STATES, drawStates, fileOf, recordOf } from "../../scripts/checks/lib/look.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CHECK = join(ROOT, "scripts", "checks", "check-look.mjs");
const CONTROL = join("plugins", "dazzer", "hooks", "control.tsx");
const LET_THROUGH = "a control that does not match the approved look was let through";

const scratch = mkdtempSync(join(tmpdir(), "dazzer-look-"));
after(() => rmSync(scratch, { recursive: true, force: true }));

const check = (root) => {
  const run = spawnSync(process.execPath, [CHECK], { cwd: root, encoding: "utf8", env: { ...process.env, DAZZER_REPO_ROOT: root } });
  return { status: run.status, said: `${run.stdout}${run.stderr}` };
};

/** A copy of what the check reads, for a change to be planted in. */
function copyOf(name) {
  const root = join(scratch, name.replace(/\W+/g, "-"));
  for (const path of [join("plugins", "dazzer"), join("tests", "look", "approved.json")]) cpSync(join(ROOT, path), join(root, path), { recursive: true });
  return root;
}

test("the shipped control is the approved one", () => {
  const { status, said } = check(ROOT);
  assert.equal(status, 0, said);
});

/** [the change, the shipped code, the changed code, a state it shows in, words the refusal names it by]. */
const PLANTS = [
  ["a colour", "const ACCENT = 'permission'", "const ACCENT = 'success'", "on-closed", '{"color":"success"}} where {"type":"Text","props":{"color":"permission"}} was approved'],
  ["a word", "const LINE_OFF = 'Dazzer is off'", "const LINE_OFF = 'Dazzer is paused'", "off-open", '"Dazzer is paused in this chat" where "Dazzer is off in this chat" was approved'],
  ["a size", "height={1.4} paddingX", "height={1.6} paddingX", "narrow", '"height":1.6'],
  ["an added element", "      {close}\n    </Box>\n  )\n}", "      <Text>New</Text>\n      {close}\n    </Box>\n  )\n}", "long-name", '"New", which was not approved'],
  ["a removed element", "        </Box>\n        {close}\n", "        </Box>\n", "not-connected-open", 'no longer draws {"type":"Button","props":{"key":"close"'],
  ["the switch's drawing", 'r="6" fill="#fff"', 'r="5" fill="#fff"', "on-open", 'r=\\"5\\"'],
];
for (const [name, shipped, changed, state, words] of PLANTS) {
  test(`${name} changed is refused, naming the state and what differs`, () => {
    const root = copyOf(name);
    const file = join(root, CONTROL);
    const code = readFileSync(file, "utf8");
    assert.equal(code.split(shipped).length, 2, `the control no longer holds ${shipped} once, so nothing was planted`);
    writeFileSync(file, code.replace(shipped, () => changed));
    const { status, said } = check(root);
    assert.equal(status, 1, `${LET_THROUGH}: ${name}`);
    const finding = said.split("\n").find((line) => line.includes(`the state "${state}" does not match the approved look: `));
    assert.ok(finding?.includes(words), `${name} was not named in ${state}: ${said}`);
  });
}

test("a state with no approved pictures on record is refused", () => {
  const root = copyOf("no record");
  const file = join(root, "tests", "look", "approved.json");
  const record = JSON.parse(readFileSync(file, "utf8"));
  delete record.states.narrow.pictures.light;
  writeFileSync(file, JSON.stringify(record));
  const { status, said } = check(root);
  assert.equal(status, 1, `${LET_THROUGH}: a state with no approved picture`);
  assert.match(said, /the state "narrow" does not match the approved look: its approved pictures are not on record/);
});

// ---------------------------------------------------------------------------------------------
// The record.

/** A PNG of rows of RGB pixels, as the painter writes one; its checksums are zero, since nothing here reads them. */
function png(rows, filters = rows.map(() => 0)) {
  const chunk = (type, data) => {
    const size = Buffer.alloc(4);
    size.writeUInt32BE(data.length);
    return Buffer.concat([size, Buffer.from(type), data, Buffer.alloc(4)]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(rows[0].length / 3, 0);
  head.writeUInt32BE(rows.length, 4);
  head.set([8, 2, 0, 0, 0], 8);
  const data = Buffer.concat(rows.map((row, y) => Buffer.from([filters[y], ...row])));
  return Buffer.concat([Buffer.from("\x89PNG\r\n\x1a\n", "latin1"), chunk("IHDR", head), chunk("IDAT", deflateSync(data)), chunk("IEND", Buffer.alloc(0))]);
}
const PIXELS = [[10, 20, 30, 40, 50, 60], [70, 80, 90, 100, 110, 120]];

const drawn = drawStates(join(ROOT, "plugins", "dazzer"));

/** A candidate folder and an approved one, whole and equal, as the painter leaves them. */
function folders(name) {
  const [candidate, approved] = ["candidate", "approved"].map((folder) => join(scratch, name, folder));
  for (const folder of [candidate, approved]) {
    mkdirSync(folder, { recursive: true });
    for (const state of Object.keys(STATES)) {
      for (const [part, tree] of Object.entries(drawn[state])) writeFileSync(join(folder, fileOf.tree(state, part)), JSON.stringify(tree));
      for (const mode of MODES) writeFileSync(join(folder, fileOf.picture(state, mode)), png(PIXELS));
    }
  }
  return [candidate, approved];
}
const problemsOf = (pair) => recordOf(drawn, ...pair, "9.9.9").problems;

test("pictures that all match are recorded, each with its fingerprint and the app's version", () => {
  const { record, problems } = recordOf(drawn, ...folders("same"), "9.9.9");
  assert.deepEqual(problems, []);
  assert.deepEqual(Object.keys(record.states), Object.keys(STATES));
  for (const { tree, pictures } of Object.values(record.states)) {
    assert.match(tree, /^[0-9a-f]{64}$/);
    for (const mode of MODES) assert.deepEqual({ ...pictures[mode], picture: pictures[mode].picture.length }, { picture: 64, app: "9.9.9" });
  }
  assert.deepEqual(Object.values(record.states).map(({ tree }) => tree), Object.values(JSON.parse(readFileSync(join(ROOT, "tests", "look", "approved.json"), "utf8")).states).map(({ tree }) => tree));
});

test("one pixel apart by one shade is refused, naming the picture and how many", () => {
  const pair = folders("one-pixel");
  writeFileSync(join(pair[0], "off-open-dark.png"), png([PIXELS[0], [70, 80, 90, 100, 111, 120]]));
  assert.deepEqual(problemsOf(pair), ["off-open-dark.png does not match the approved look: 1 of its pixels differ"]);
});

test("each way a PNG packs its rows reads as the pixels it holds", () => {
  const pair = folders("filters");
  // The second row, [70, 80, 90, 100, 110, 120], written by the difference each filter takes.
  const packed = { 1: [70, 80, 90, 30, 30, 30], 2: [60, 60, 60, 60, 60, 60], 3: [65, 70, 75, 45, 45, 45], 4: [60, 60, 60, 30, 30, 30] };
  for (const [filter, row] of Object.entries(packed)) {
    writeFileSync(join(pair[0], "narrow-light.png"), png([PIXELS[0], row], [0, Number(filter)]));
    assert.deepEqual(problemsOf(pair), [], `filter ${filter}`);
  }
});

test("another size, a state missing from either folder, and a file that is no picture are refused", () => {
  const pair = folders("others");
  writeFileSync(join(pair[0], "on-open-dark.png"), png([PIXELS[0]]));
  rmSync(join(pair[0], "long-name-light.png"));
  rmSync(join(pair[1], "off-closed-dark.png"));
  writeFileSync(join(pair[0], "narrow-dark.png"), "not a picture, though long enough to hold a header");
  assert.deepEqual(problemsOf(pair), [
    "on-open-dark.png does not match the approved look: it is 2 x 1, and the approved one is 2 x 2",
    `off-closed-dark.png is missing from ${pair[1]}`,
    `long-name-light.png is missing from ${pair[0]}`,
    "narrow-dark.png could not be read: is not a picture the painter writes",
  ]);
});

test("pictures painted from anything but what is drawn now are refused, though they match", () => {
  const pair = folders("stale");
  writeFileSync(join(pair[0], fileOf.tree("on-closed", "button")), JSON.stringify(drawn["off-closed"].button));
  rmSync(join(pair[0], fileOf.tree("narrow", "line")));
  utimesSync(join(pair[0], "off-open-light.png"), new Date(0), new Date(0));
  assert.deepEqual(problemsOf(pair), [
    "on-closed-dark.png: it was painted from another tree than the control draws now",
    "on-closed-light.png: it was painted from another tree than the control draws now",
    "off-open-light.png: it is older than the trees beside it, so it was not painted from them",
    "narrow-dark.png: the trees it was painted from are not beside it",
    "narrow-light.png: the trees it was painted from are not beside it",
  ]);
});

// ---------------------------------------------------------------------------------------------

test("no picture but the plugin's own icons, and no home folder of a real machine, is committed", () => {
  const files = spawnSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8" }).stdout.split("\0").filter(Boolean);
  assert.ok(files.length > 0, "git listed no file");
  assert.deepEqual(files.filter((file) => /\.(?:png|jpe?g|gif|webp|svg|avif|heic|bmp|tiff?|ico|pdf)$/i.test(file)), [
    "plugins/dazzer/.claude-plugin/icon.png",
    "plugins/dazzer/assets/dazzer-icon.svg",
    "store/claude/.claude-plugin/icon.png",
    "store/dazzer/assets/logo.png",
  ]);
  // Written so the pattern does not find itself here.
  for (const file of ["scripts/checks/check-look.mjs", "scripts/checks/lib/look.mjs", "tests/look/approved.json", "tests/look/look.test.mjs"]) {
    assert.doesNotMatch(readFileSync(join(ROOT, file), "utf8"), /\/(?:Users|home)\/\w|data:[i]mage|~\//, file);
  }
});
