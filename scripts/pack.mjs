#!/usr/bin/env node
/**
 * @purpose Writes the two store copies as the zip files the stores take: Claude's plugin upload takes
 * a plugin file, and OpenAI's plugin directory and Perplexity take a zip with plugin.json at its root.
 * Made by hand, a zip can carry a stray manifest, hooks or another version unseen, and two zips of one
 * version can differ.
 *
 *   node scripts/pack.mjs    writes dist/dazzer-claude-<version>.zip from store/claude and
 *                            dist/dazzer-open-<version>.zip from store/dazzer, the version read from
 *                            source/manifest.json, each copy's files at the zip's root
 *
 * Entries are sorted by path and carry one fixed time and fixed modes, so two packs of one tree are
 * byte-equal whatever the files' times on disk. dist/ is never committed: the zips are made on demand.
 * scripts/checks/check-archives.mjs holds what goes in them.
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateRawSync } from "node:zlib";

/** The two copies and the name each zip takes. */
export const COPIES = [
  { kind: "claude", folder: "store/claude" },
  { kind: "open", folder: "store/dazzer" },
];

/**
 * What source/words.json says of the plugin, as it is true of Claude's copy, which holds no script: each
 * entry of its storeSays puts `is` in place of what runs from `from` through `to`, wherever that stands.
 * The generator writes that copy's README by it, and check-readme-discloses reads the README by it.
 */
export const sayOfStore = (text, says) =>
  (says ?? []).reduce((said, { from, to, is }) => {
    let out = "";
    for (let rest = said; ; ) {
      const at = rest.indexOf(from);
      const end = at < 0 ? -1 : rest.indexOf(to, at);
      if (end < 0) return out + rest;
      out += rest.slice(0, at) + is;
      rest = rest.slice(end + to.length);
    }
  }, text);

export const zipName = (kind, version) => `dazzer-${kind}-${version}.zip`;

/** 1 January 1980, the earliest time a zip can say, as MS-DOS date and time. */
const DOS_DATE = (1 << 5) | 1;
const DOS_TIME = 0;
/** A regular file readable by all, as Unix stores it in the high half of the external attributes. */
const FILE_MODE = (0o100644 << 16) >>> 0;
/** Made by Unix (3), zip version 2.0, the version that reads deflate. */
const MADE_BY = (3 << 8) | 20;
const NEEDED = 20;
/** The names are UTF-8. */
const FLAGS = 0x0800;
const DEFLATE = 8;

/** Every file under a folder as a sorted zip path. The generator leaves the Finder's .DS_Store alone, so it is left out here. */
function filesOf(folder) {
  const out = [];
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (entry.isDirectory() || entry.name === ".DS_Store") continue;
    const path = relative(folder, join(entry.parentPath, entry.name)).split(sep).join("/");
    // A link or anything else not a plain file would be dropped or followed unseen.
    if (!entry.isFile()) throw new Error(`${folder}/${path} is not a plain file, so it cannot be packed as one`);
    out.push(path);
  }
  return out.sort();
}

/** The zip of a folder's files, its files at the zip's root. */
export function zip(folder) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const path of filesOf(folder)) {
    const data = readFileSync(join(folder, ...path.split("/")));
    const packed = deflateRawSync(data, { level: 9 });
    const name = Buffer.from(path, "utf8");
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(NEEDED, 4);
    local.writeUInt16LE(FLAGS, 6);
    local.writeUInt16LE(DEFLATE, 8);
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc32(data), 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(MADE_BY, 4);
    local.copy(central, 6, 4, 28);
    // Comment length, disk, internal attributes stay 0.
    central.writeUInt32LE(FILE_MODE, 38);
    central.writeUInt32LE(offset, 42);
    locals.push(local, name, packed);
    centrals.push(central, name);
    offset += local.length + name.length + packed.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(centrals.length / 2, 8);
  end.writeUInt16LE(centrals.length / 2, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

/** Writes both zips of the repository at root into out, and returns each kind's path. */
export function pack(root, out) {
  const { version } = JSON.parse(readFileSync(join(root, "source", "manifest.json"), "utf8"));
  if (typeof version !== "string" || !/^[\w.+-]+$/.test(version)) throw new Error(`source/manifest.json's version ${JSON.stringify(version)} cannot name a file`);
  mkdirSync(out, { recursive: true });
  const written = {};
  for (const { kind, folder } of COPIES) {
    if (!existsSync(join(root, folder))) throw new Error(`${folder} is missing: run node scripts/generate.mjs`);
    written[kind] = join(out, zipName(kind, version));
    writeFileSync(written[kind], zip(join(root, folder)));
  }
  return written;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(process.env.DAZZER_REPO_ROOT ?? join(dirname(fileURLToPath(import.meta.url)), ".."));
  for (const path of Object.values(pack(root, join(root, "dist")))) process.stdout.write(`wrote ${relative(root, path)}\n`);
}
