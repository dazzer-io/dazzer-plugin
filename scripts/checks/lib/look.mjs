/**
 * @purpose Draws Dazzer's control (plugins/dazzer/hooks/control.tsx) in each approved state, holds
 * what is drawn to the record of what was approved (tests/look/approved.json), and compares two
 * folders of pictures to write that record. scripts/checks/check-look.mjs is the command.
 *
 * The control is drawn by the plugin's own module inside `claude plugin test`, so a tree here is
 * what a desktop chat is handed. Every name, workspace and id in it is made up.
 */

import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { inflateSync } from "node:zlib";

import { testPlugin } from "../../baseline.mjs";

/** The approved states: what the chat kept of the control (nothing, in a chat nobody touched), whether Dazzer is connected, and the window's columns. */
export const STATES = {
  "on-open": {},
  "on-closed": { kept: { isOpen: false } },
  "off-open": { kept: { isOn: false } },
  "off-closed": { kept: { isOn: false, isOpen: false } },
  "not-connected-open": { isConnected: false, kept: { isOpen: true } },
  "not-connected-closed": { isConnected: false },
  "long-name": { kept: { pick: 519 } },
  narrow: { columns: 50 },
};
export const MODES = ["dark", "light"];

/** Draws every state and prints each one's trees, as a test because only the test kit draws. */
const DRAWING = `
import { mock, test } from 'claude-code/testing'
import { UNTOUCHED } from '../hooks/control'

declare function setTimeout(run: () => void, ms: number): unknown

const LIST = [{ workspace_id: 412, name: 'Northwind' }, { workspace_id: 88, name: 'Personal' }, { workspace_id: 519, name: 'Dazzer Field Notes' }]
const ANSWER = { results: [], workspaces: { home: 412, list: LIST, named_by: { workspace: ['recall'], workspace_id: ['computer_report'] } } }
const STATES: Record<string, { kept?: object; isConnected?: boolean; columns?: number }> = ${JSON.stringify(STATES)}

for (const [state, { kept, isConnected = true, columns = 100 }] of Object.entries(STATES)) {
  test(state, { options: { startup_hold_seconds: 0 } }, async ($, on) => {
    const clock = mock.clock(on, { now: Date.parse('2026-12-21T09:00:00Z') })
    mock.store(on, {})
    on('state.get', { plugin: 'dazzer', key: 'control' } as never, () => ({ value: { value: kept === undefined ? null : { ...UNTOUCHED, ...kept }, version: 1 } }) as never)
    on('tool.list', () => ({ value: isConnected ? ['recall', 'computer_report'].map(name => ({ name: 'mcp__claude_ai_Dazzer__' + name, description: name, mcp: true })) : [] }))
    on('state.get', { plugin: 'engine', key: 'servers' }, () => ({ value: { value: isConnected ? [{ name: 'claude.ai Dazzer', scope: 'claudeai', state: 'connected' }] : [], version: 1 } }) as never)
    on('session.id', () => ({ value: 'chat-7f3a' }))
    on('mcp.call', () => ({ value: { content: [{ type: 'text', text: JSON.stringify(ANSWER) }], isError: false } }) as never)
    const button = await $.ui.mount({ plugin: 'dazzer', component: 'SessionMode', surface: 'desktop', props: { modes: [] } } as never)
    const line = await $.ui.mount({ plugin: 'dazzer', component: 'AbovePrompt', surface: 'desktop', props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 20, bodyColumns: columns, scroll: { bodyRows: 20, offset: 0 }, view: {} } } as never)
    // The list of workspaces is asked for from a timer, and its answer draws both again.
    for (let n = 0; n < 3; n++) {
      await clock.advance(1)
      for (let turn = 0; turn < 10; turn++) await new Promise<void>(resolve => setTimeout(resolve, 1))
    }
    console.log('TREE ' + JSON.stringify([state, { button: await button.drawn(), line: await line.drawn() }]))
  })
}
`;

/** Each state's two trees, the button's and the line's, as the plugin in `folder` draws them. */
export function drawStates(folder) {
  const run = testPlugin(folder, (tests) => writeFileSync(join(tests, "look.test.tsx"), DRAWING));
  const printed = `${run.stdout ?? ""}${run.stderr ?? ""}`;
  const drawn = Object.fromEntries([...printed.matchAll(/^TREE (.*)$/gm)].map(([, json]) => JSON.parse(json)));
  if (run.error || run.status !== 0 || Object.keys(STATES).some((state) => !drawn[state])) {
    throw new Error(`the control could not be drawn: ${run.error?.message ?? printed.trim()}`);
  }
  return drawn;
}

/** A tree as one line for each element, its parents' depth before it; the engine's own numbers, which change from run to run, are left out. */
function linesOf(tree, depth = 0) {
  const at = "  ".repeat(depth);
  if (tree === null || typeof tree !== "object") return [at + JSON.stringify(tree)];
  const { children = [], press, part: _part, ref: _ref, ...own } = tree;
  return [at + JSON.stringify({ ...own, ...(press ? { press: true } : {}) }), ...children.flatMap((child) => linesOf(child, depth + 1))];
}
const elementsOf = ({ button, line }) => [...linesOf(button), ...linesOf(line)];

const sha256 = (...parts) => parts.reduce((hash, part) => hash.update(part), createHash("sha256")).digest("hex");

/** One state's fingerprint: the same for the same button and line, whichever run drew them. */
export const fingerprintOf = (trees) => sha256(elementsOf(trees).join("\n"));

/** What differs between two lists of elements, in words: what stands between their equal start and end. */
function whatDiffers(now, was) {
  const shorter = Math.min(now.length, was.length);
  let start = 0;
  while (start < shorter && now[start] === was[start]) start += 1;
  let end = 0;
  while (end < shorter - start && now.at(-1 - end) === was.at(-1 - end)) end += 1;
  const between = (list) => list.slice(start, list.length - end).map((one) => one.trim()).join(", ");
  const [added, gone] = [between(now), between(was)];
  if (!gone) return `it draws ${added}, which was not approved`;
  return added ? `it draws ${added} where ${gone} was approved` : `it no longer draws ${gone}`;
}

/** Each state whose drawing is not the approved one, as [state, what differs]. */
export function differences(drawn, approved) {
  return Object.keys(STATES).flatMap((state) => {
    const was = approved?.states?.[state];
    if (!was?.tree || !was.elements || MODES.some((mode) => !was.pictures?.[mode]?.picture)) return [[state, "its approved pictures are not on record"]];
    return fingerprintOf(drawn[state]) === was.tree ? [] : [[state, whatDiffers(elementsOf(drawn[state]), was.elements)]];
  });
}

/** Where a state's trees and pictures are, in a folder of either. */
export const fileOf = {
  tree: (state, part) => `${state}-${part}.json`,
  picture: (state, mode) => `${state}-${mode}.png`,
};

/** A PNG's pixels. Only the kind the painter writes is read: 8 bits a channel, in colour, not interlaced. */
function pixelsOf(file) {
  const bytes = readFileSync(file);
  const [width, height] = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  const channels = { 2: 3, 6: 4 }[bytes[25]];
  if (bytes.toString("latin1", 1, 4) !== "PNG" || bytes[24] !== 8 || channels === undefined || bytes[28] !== 0) throw new Error("is not a picture the painter writes");
  const packed = [];
  for (let at = 8; at < bytes.length; at += 12 + bytes.readUInt32BE(at)) {
    if (bytes.toString("latin1", at + 4, at + 8) === "IDAT") packed.push(bytes.subarray(at + 8, at + 8 + bytes.readUInt32BE(at)));
  }
  const raw = inflateSync(Buffer.concat(packed));
  const row = width * channels;
  const pixels = Buffer.alloc(row * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const at = y * row + x;
      const left = x >= channels ? pixels[at - channels] : 0;
      const up = y > 0 ? pixels[at - row] : 0;
      const corner = x >= channels && y > 0 ? pixels[at - row - channels] : 0;
      let guess = 0;
      if (filter === 1) guess = left;
      else if (filter === 2) guess = up;
      else if (filter === 3) guess = (left + up) >> 1;
      else if (filter === 4) {
        // The PNG standard's Paeth filter: whichever neighbour is nearest to left + up - corner.
        const [a, b, c] = [Math.abs(up - corner), Math.abs(left - corner), Math.abs(left + up - 2 * corner)];
        guess = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      pixels[at] = raw[y * (row + 1) + 1 + x] + guess;
    }
  }
  return { size: `${width} x ${height}`, channels, pixels };
}

/** How many pixels differ between two pictures of one size. */
function pixelsApart(one, other) {
  let count = 0;
  for (let at = 0; at < one.pixels.length; at += one.channels) {
    if (one.pixels.compare(other.pixels, at, at + one.channels, at, at + one.channels) !== 0) count += 1;
  }
  return count;
}

/** Why a picture was not painted from what the control draws now; undefined when it was. */
function whyStale(folder, state, mode, trees) {
  const files = ["button", "line"].map((part) => join(folder, fileOf.tree(state, part)));
  if (!files.every(existsSync)) return "the trees it was painted from are not beside it";
  const [button, line] = files.map((file) => JSON.parse(readFileSync(file, "utf8")));
  if (fingerprintOf({ button, line }) !== fingerprintOf(trees)) return "it was painted from another tree than the control draws now";
  const painted = statSync(join(folder, fileOf.picture(state, mode))).mtimeMs;
  return files.some((file) => statSync(file).mtimeMs > painted) ? "it is older than the trees beside it, so it was not painted from them" : undefined;
}

/**
 * The record to keep once every picture of the candidate is the approved one, pixel by pixel, and
 * each problem that forbids it. `app` is the version of the Claude app that painted both folders.
 */
export function recordOf(drawn, candidate, approved, app) {
  const problems = [];
  const states = {};
  for (const state of Object.keys(STATES)) {
    const pictures = {};
    for (const mode of MODES) {
      const name = fileOf.picture(state, mode);
      const missing = [candidate, approved].filter((folder) => !existsSync(join(folder, name)));
      if (missing.length > 0) {
        problems.push(`${name} is missing from ${missing.join(" and ")}`);
        continue;
      }
      try {
        const stale = whyStale(candidate, state, mode, drawn[state]);
        const [now, was] = [candidate, approved].map((folder) => pixelsOf(join(folder, name)));
        const apart = now.size === was.size && now.channels === was.channels ? pixelsApart(now, was) : undefined;
        if (stale) problems.push(`${name}: ${stale}`);
        else if (apart === undefined) problems.push(`${name} does not match the approved look: it is ${now.size}, and the approved one is ${was.size}`);
        else if (apart > 0) problems.push(`${name} does not match the approved look: ${apart} of its pixels differ`);
        pictures[mode] = { picture: sha256(was.size, was.pixels), app };
      } catch (error) {
        problems.push(`${name} could not be read: ${error.message}`);
      }
    }
    states[state] = { tree: fingerprintOf(drawn[state]), elements: elementsOf(drawn[state]), pictures };
  }
  return { record: { states }, problems };
}
