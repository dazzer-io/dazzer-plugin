#!/usr/bin/env node
/**
 * @purpose Puts a copy before the store's own test and writes down what the store said of it, from the
 * store's own page, so nobody types the outcome: the check that lets a version out
 * (scripts/checks/check-store-test.mjs) reads only this.
 *
 *   node scripts/store-test.mjs rules [--taken]
 *   node scripts/store-test.mjs send
 *   node scripts/store-test.mjs policy <an outside model's answer on the version the store refused>
 *        <its answers on this copy> --model <model> --read <when, ISO>
 *   node scripts/store-test.mjs record <the page's text, saved> --read <when it was tested, ISO>
 *
 * rules reads every page of Anthropic's rules source/store-test.json names and opens every link in the
 * copy's README and manifest. A page that says what it said when it was last read is marked read now. One
 * that changed is refused with its new lines, until somebody has read them, put right what they ask, and
 * run it with --taken, which shows them once more. tests/store-test/rules.json keeps a short hash of each
 * line, never the words.
 *
 * send, which needs that reading from the last day, puts the commit checked out on the branch
 * source/store-test.json names, never by force: where that branch holds an older version merged here as
 * one commit of its own, it goes on from there with a commit that holds exactly the files checked out.
 *
 * The page is step 1 of the store's submission form (source/store-test.json's page), after Validate or
 * Re-validate on that branch; the test hands nothing in. The tested commit is read from the page and
 * must be here, and the size the page gives must be the copy's, since the form can be pointed at another
 * folder. A line is written for a pass and for a refusal, and a refusal ends with exit code 1.
 *
 * The page said "Validation passed" of the refused 1.5.0 as well, with "3 policy holds" behind it. So a
 * pass is only this: it finished as passed, its summary counts warnings and nothing else, no line speaks
 * of a hold, every finding is of a kind known to let a version through, and it lists as many warnings as
 * it counts, so a page saved in part is no pass either.
 */

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { POLICY, POLICY_PROMPT, RULES, RUNS, SETTINGS, copyDigest, copySize, isRulesReadNear, textDigest } from "./checks/check-store-test.mjs";
import { REPO_ROOT } from "./checks/lib/gate.mjs";

/** The kinds of finding a version passes with; any other holds it, one nobody has seen included. */
const LETS_THROUGH = new Set(["Passed", "Passed with warnings", "Warning", "Note"]);
/** A line that speaks of a hold in any layout, its label or its count. */
const saysHeld = (line) => /policy hold/i.test(line) || /^(?:Blocking|Blocks|Will be refused)\b/.test(line);
const UNITS = { B: 1, kB: 1e3, MB: 1e6 };

/** What the store's page says: the branch, commit and size it tested, its verdict, what held it and its warnings. */
export function readPage(text) {
  const lines = text.split(/\r?\n/).map((line) => line.trim());
  const source = lines.map((line) => line.match(/^(\S+) @ ([0-9a-f]{7,40}) · \d+ checks?$/)).find(Boolean);
  if (!source) throw new Error("the page names no commit it tested: save the whole page after the test has finished");
  const tested = lines.map((line) => line.match(/^\d+ files?, ([\d.]+) (B|kB|MB)\b/)).find(Boolean);
  if (!tested) throw new Error("the page says no size of what it tested: save the whole page after the test has finished");
  const unit = UNITS[tested[2]];

  const findings = lines.flatMap((line, at) => {
    const kind = line.match(/^([A-Z][A-Za-z ]*):$/)?.[1];
    return kind !== undefined && lines[at + 1] ? [{ kind, title: lines[at + 1] }] : [];
  });
  const held = findings.filter((one) => !LETS_THROUGH.has(one.kind)).map((one) => `${one.kind}: ${one.title}`);
  const warnings = findings.filter((one) => one.kind === "Warning").map((one) => one.title);

  const finished = lines.find((line) => line.startsWith("Validation finished:"));
  if (finished !== "Validation finished: passed") held.push(finished ?? "the page does not say the test finished");
  const summary = lines.find((line) => /^Validation (?!finished:)\w+/.test(line));
  const counted = summary?.match(/^Validation passed: (\d+) warnings?$/);
  if (!counted) held.push(summary ?? "the page has no summary of the test");
  else if (Number(counted[1]) !== warnings.length) held.push(`the page counts ${counted[1]} warnings and lists ${warnings.length}: save the whole page`);
  if (held.length === 0) held.push(...lines.filter(saysHeld));
  return { branch: source[1], commit: source[2], size: { bytes: Math.round(Number(tested[1]) * unit), within: unit / 20 }, verdict: held.length === 0 ? "passed" : "refused", held, warnings };
}

/** What a web page holds that nobody reads as words, and the tags a line ends at. */
const UNREAD = /^(?:script|style|svg)$/;
const ENDS_LINE = /^(?:\/(?:p|li|h\d|div|tr)|br)$/;

/** The words of a web page's article, with a line for each of its parts. */
function articleWords(article) {
  let words = "";
  let unread;
  // Split at each tag, so every second part is one.
  article.split(/(<[^<>]*>)/).forEach((part, at) => {
    if (at % 2 === 0) {
      if (unread === undefined) words += part;
      return;
    }
    const tag = part.match(/^<(\/?[a-z0-9]*)/i)[1].toLowerCase();
    if (unread !== undefined) {
      if (tag === `/${unread}`) unread = undefined;
    } else if (UNREAD.test(tag) && !part.endsWith("/>")) unread = tag;
    else if (ENDS_LINE.test(tag)) words += "\n";
  });
  return words;
}

/** A page of the rules as lines of words. A page with no article is Markdown, and every sign in it is kept. */
export function ruleLines(text) {
  const article = text.match(/<article[\s\S]*<\/article>/)?.[0];
  return (article === undefined ? text : articleWords(article)).split("\n").map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
}

/** The page's lines as short hashes, those not there when it was last read, and how many are gone. */
export function compareRules(before, lines) {
  const hashes = lines.map((line) => createHash("sha256").update(line).digest("hex").slice(0, 12));
  const known = new Set(before);
  return { lines: hashes, added: lines.filter((_, at) => !known.has(hashes[at])), gone: [...known].filter((one) => !hashes.includes(one)).length };
}

const rulesKept = () => (existsSync(join(REPO_ROOT, RULES)) ? JSON.parse(readFileSync(join(REPO_ROOT, RULES), "utf8")) : {});
/** When the page of the rules read longest ago was read, or undefined where one was never read. */
const rulesRead = ({ rules: { pages } }) => {
  const kept = rulesKept();
  return pages.every((page) => kept[page]) ? pages.map((page) => kept[page].read).sort()[0] : undefined;
};

/** A page, or the reason there is none. Some of Claude's own pages answer nobody who is not signed in. */
async function open(url) {
  try {
    const answer = await fetch(url, { headers: { "user-agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(30000) });
    return { status: answer.status, text: await answer.text() };
  } catch (error) {
    return { status: 0, text: error.message };
  }
}

/** Reads the rules and opens the copy's links; what is left for somebody to read or put right. */
async function readRules({ copy, rules: { pages } }, isTaken) {
  const kept = rulesKept();
  const left = [];
  for (const page of pages) {
    const { status, text } = await open(page);
    const lines = ruleLines(text);
    // A page that is only a frame, or an error in the shape of a page, holds no rules.
    if (status !== 200 || lines.length < 20) {
      left.push(`${page} could not be read (${status}, ${lines.length} lines)`);
      continue;
    }
    const now = compareRules(kept[page]?.lines, lines);
    const isChanged = now.added.length > 0 || now.gone > 0;
    if (isChanged) console.log(`${page} changed since it was last read, ${now.added.length} new lines and ${now.gone} gone:${now.added.map((line) => `\n    ${line}`).join("")}`);
    if (isChanged && !isTaken) left.push(`${page} waits to be read: put right what its new lines ask, then run this with --taken`);
    else kept[page] = { read: new Date().toISOString(), lines: now.lines };
  }
  writeFileSync(join(REPO_ROOT, RULES), `${JSON.stringify(Object.fromEntries(pages.filter((page) => kept[page]).map((page) => [page, kept[page]])), null, 1)}\n`);
  // An address in code marks is named, not linked.
  const said = ["README.md", ".claude-plugin/plugin.json"].map((path) => readFileSync(join(REPO_ROOT, copy, path), "utf8")).join("\n").replace(/`[^`\n]*`/g, " ");
  for (const link of new Set(said.match(/https:\/\/[^\s"'`<>()\]]+/g)?.map((one) => one.replace(/[.,;:]+$/, "")))) {
    const { status } = await open(link);
    if (status === 0 || status === 404 || status === 410 || status >= 500) left.push(`${copy} links to ${link}, which does not open (${status})`);
  }
  return left;
}

const git = (...args) => execFileSync("git", ["-C", REPO_ROOT, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const succeeds = (...args) => {
  try {
    git(...args);
    return true;
  } catch {
    return false;
  }
};

/** Puts the commit checked out on the test branch, as a move forward. */
function send(settings) {
  const { copy, branch } = settings;
  if (!isRulesReadNear(settings, rulesRead(settings), Date.now())) throw new Error("read Anthropic's rules first, with node scripts/store-test.mjs rules");
  if (git("status", "--porcelain", "--", copy) !== "") throw new Error(`${copy} holds changes that are not committed: the store would test it without them`);
  const head = git("rev-parse", "HEAD");
  let sent = head;
  if (git("ls-remote", "origin", `refs/heads/${branch}`) !== "") {
    git("fetch", "--quiet", "origin", `refs/heads/${branch}`);
    const tip = git("rev-parse", "FETCH_HEAD");
    if (git("rev-parse", `${tip}^{tree}`) === git("rev-parse", "HEAD^{tree}")) return `${branch} already holds these files, at ${tip.slice(0, 7)}`;
    if (!succeeds("merge-base", "--is-ancestor", tip, head)) sent = git("commit-tree", "HEAD^{tree}", "-p", tip, "-p", head, "-m", `The files of ${head.slice(0, 7)}, for the store's own test`);
  }
  git("push", "--quiet", "origin", `${sent}:refs/heads/${branch}`);
  return `${branch} holds the files of ${head.slice(0, 7)}, at ${sent.slice(0, 7)}`;
}

/** Writes one line for a saved page, or throws where the page is no reading of the copy. */
/** The verdicts in one reader's answer, whatever words stand around them. */
function verdictsOf(answer) {
  let said;
  try {
    said = JSON.parse(answer.slice(answer.indexOf("{"), answer.lastIndexOf("}") + 1));
  } catch {
    said = undefined;
  }
  const isVerdict = (one) => one?.verdict === "block" || one?.verdict === "pass";
  if (!isVerdict(said?.ruleA) || !isVerdict(said?.ruleB)) throw new Error("a reader's answer holds no verdict on both rules");
  const blocks = [...(said.ruleA.texts ?? []).map((one) => ["ruleA", one.text, one.judged]), ...(said.ruleB.claims ?? []).map((one) => ["ruleB", one.claim, one.judged])];
  const blocked = blocks.filter(([, , judged]) => judged === "block").map(([rule, text]) => `${rule}: ${text}`);
  for (const rule of ["ruleA", "ruleB"]) if (said[rule].verdict === "block" && !blocked.some((one) => one.startsWith(`${rule}: `))) blocked.push(`${rule}: blocked, naming nothing`);
  return { ruleA: said.ruleA.verdict, ruleB: said.ruleB.verdict, blocked };
}

/** One line of the policy record: what the readers block in this copy, and what they said of the refused one. */
export function policyLine({ copy, digest, refused, prompt, model, read, control, answers }) {
  if (answers.length === 0) throw new Error("there is no reading of this copy");
  const { ruleA, ruleB } = verdictsOf(control);
  const blocked = answers.flatMap((answer) => verdictsOf(answer).blocked);
  return { v: 1, copy, digest, read: new Date(read).toISOString(), model, prompt: textDigest(prompt), readers: answers.length, blocked: [...new Set(blocked)], control: { digest: refused, ruleA, ruleB } };
}

function record(settings, file, read) {
  const { copy } = settings;
  const text = readFileSync(file, "utf8");
  const page = readPage(text);
  const commit = git("rev-parse", "--verify", `${page.commit}^{commit}`);
  const tested = new Date(read);
  if (tested > new Date()) throw new Error(`${read} is still to come: --read is when the store tested it`);
  if (tested < Date.parse(git("show", "-s", "--format=%cI", commit))) throw new Error(`${read} is before the commit it tested was made: --read is when the store tested it`);
  const digest = copyDigest({ root: REPO_ROOT, copy, commit });
  const bytes = copySize({ root: REPO_ROOT, copy, commit });
  if (Math.abs(bytes - page.size.bytes) > page.size.within) throw new Error(`the store tested ${page.size.bytes} bytes and ${copy} holds ${bytes} at ${page.commit}: it tested another folder`);
  const line = { v: 1, copy, digest, commit, branch: page.branch, read: tested.toISOString(), verdict: page.verdict, held: page.held, warnings: page.warnings, rulesRead: rulesRead(settings), page_sha256: createHash("sha256").update(text).digest("hex") };
  mkdirSync(dirname(join(REPO_ROOT, RUNS)), { recursive: true });
  appendFileSync(join(REPO_ROOT, RUNS), `${JSON.stringify(line)}\n`);
  return { page, commit };
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, file, flag, read] = process.argv.slice(2);
  const settings = JSON.parse(readFileSync(join(REPO_ROOT, SETTINGS), "utf8"));
  try {
    if (command === "rules" && (file === undefined || file === "--taken")) {
      const left = await readRules(settings, file === "--taken");
      console.log(left.length === 0 ? "Anthropic's rules are read, and the copy's links open" : left.join("\n"));
      process.exitCode = left.length === 0 ? 0 : 1;
    } else if (command === "send" && file === undefined) {
      console.log(`${send(settings)}. Now have it tested at ${settings.page}`);
    } else if (command === "record" && file && flag === "--read" && !Number.isNaN(Date.parse(read))) {
      const { page, commit } = record(settings, file, read);
      console.log(`${page.verdict}: ${settings.copy} at ${commit.slice(0, 7)}, ${page.warnings.length} warnings${page.held.map((one) => `\n  ${one}`).join("")}`);
      process.exitCode = page.verdict === "passed" ? 0 : 1;
    } else if (command === "policy" && process.argv.includes("--model") && process.argv.includes("--read")) {
      const args = process.argv.slice(3);
      const after = (flag) => args[args.indexOf(flag) + 1];
      const [control, ...answers] = args.slice(0, Math.min(args.indexOf("--model"), args.indexOf("--read"))).map((path) => readFileSync(path, "utf8"));
      if (control === undefined) throw new Error("name the reader's answer on the refused version first");
      const digest = copyDigest({ root: REPO_ROOT, copy: settings.copy });
      const line = policyLine({ copy: settings.copy, digest, refused: settings.policy.refused, prompt: readFileSync(join(REPO_ROOT, POLICY_PROMPT), "utf8"), model: after("--model"), read: after("--read"), control, answers });
      appendFileSync(join(REPO_ROOT, POLICY), `${JSON.stringify(line)}\n`);
      console.log(line.blocked.length === 0 ? `${line.readers} readings block nothing` : line.blocked.join("\n"));
      process.exitCode = line.blocked.length === 0 ? 0 : 1;
    } else {
      console.error("usage: node scripts/store-test.mjs rules [--taken]\n       node scripts/store-test.mjs policy <answer on the refused version> <answers on this one> --model <model> --read <when, ISO>\n       node scripts/store-test.mjs send\n       node scripts/store-test.mjs record <the page's text, saved> --read <when the store tested it, ISO>");
      process.exitCode = 2;
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
