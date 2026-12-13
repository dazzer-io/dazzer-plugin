#!/usr/bin/env node
/**
 * @purpose Keeps the shared leak check in the job Keyed reads, which Gates (required by main beside
 * the security scan and CodeQL) waits on, so no change reaches this public repository carrying a
 * private name. A test file once carried a private work list here in public for six weeks, because
 * nothing read the files for private names.
 *
 * The leak check and the checklist's keyed mode are the only steps handed the organisation's key, so
 * they run in the workflow's job keyed, which runs nothing else: any code in a job can read every
 * secret the job holds. Its steps call dazzer-io/.github/leak-check and dazzer-io/.github/checklist
 * pinned to a full commit (so a moved tag cannot change what runs), after a checkout that fetches
 * every ref, and the job grants no more than contents: read. No line outside that job, the
 * workflow's own env included, names the secrets context in any form, and the job itself names no
 * secret but LEAK_CHECK_KEY. The job gates waits on keyed and always runs, and its first step tests
 * keyed's result and exits 1 unless keyed passed, so Gates is never green without the leak check.
 * Each of those rules is first seen refusing a fault planted in a sample workflow, on every run.
 *
 * Everything this repository takes from the shared dazzer-io/.github sits at one commit, PIN below,
 * in six places: the leak check step, the workflow lint Gates runs (that repository's
 * scripts/actionlint.mjs, checked out at the same commit), the checklist steps in Gates, the engineer
 * review in engineer-review.yml, the CodeQL caller in codeql.yml and the Scorecard gate in
 * scorecard.yml. Any of them at another commit is refused, so the pins move together:
 *
 *   node scripts/checks/check-leak-gate.mjs --repin <40-hex commit>
 *
 * moves PIN and all six places in one change, and refuses a commit dazzer-io/.github main does not
 * hold. Dependabot must not offer that repository's commits, since a bump of one pin alone fails Gates
 * and holds back the rest of its group: .github/dependabot.yml ignores it. A weekly reading of the
 * public repositories raises an issue when PIN falls behind dazzer-io/.github main, naming the
 * command above.
 */

import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { REPO_ROOT, exists, lines, read, runGate } from "./lib/gate.mjs";

const WORKFLOW = ".github/workflows/gates.yml";
const REVIEW = ".github/workflows/engineer-review.yml";
const CODEQL = ".github/workflows/codeql.yml";
const SCORECARD = ".github/workflows/scorecard.yml";
const DEPENDABOT = ".github/dependabot.yml";
const SHARED = "dazzer-io/.github";
const ACTION = `${SHARED}/leak-check`;
const CHECKLIST = `${SHARED}/checklist`;
const REVIEW_CALL = `${SHARED}/.github/workflows/engineer-review.yml`;
const CODEQL_CALL = `${SHARED}/.github/workflows/codeql.yml`;
const GATE = `${SHARED}/scorecard-gate`;
/** The shared .github's commit every pin here names. */
const PIN = "10e020929cd2787d43e92ba59143b9de9ce4d166";
const MISSING = "no pinned leak check in Gates";
const NO_LINT = "no pinned workflow lint in Gates";
const UNCANCELLED = /^\s*if:\s*\$\{\{\s*!cancelled\(\)\s*\}\}\s*$/;
const FULL = /^[0-9a-f]{40}$/;
/** Every `uses: dazzer-io/.github/...@ref` and the lint checkout's `ref:`, in the files that hold them. */
const SHARED_USE = /(dazzer-io\/\.github\/[^@\s]+@)([0-9a-f]{40})(?: # dazzer-io\/\.github main(?:, [^\n]*)?)?/g;
const LINT_REF = /(repository: dazzer-io\/\.github\n\s*ref: )([0-9a-f]{40})/;

// --repin <commit>: move PIN and every shared pin to one commit of dazzer-io/.github main, or nothing.
const at = process.argv.indexOf("--repin");
if (at !== -1) {
  const to = process.argv[at + 1] ?? "";
  const refuse = (why) => { process.stderr.write(`--repin refused: ${why}; nothing was changed\n`); process.exit(1); };
  if (!FULL.test(to)) refuse(`"${to}" is not a full 40-character commit`);
  // Read from main's own history, fetched without its files, rather than GitHub's API, which an
  // unsigned caller can run out of within the hour.
  const dir = mkdtempSync(join(tmpdir(), "repin-"));
  const git = (...args) => spawnSync("git", ["-C", dir, ...args], { encoding: "utf8" });
  git("init", "-q", "--bare");
  const fetched = git("fetch", "-q", "--filter=blob:none", `https://github.com/${SHARED}`, "main");
  const held = fetched.status === 0 && git("merge-base", "--is-ancestor", to, "FETCH_HEAD").status === 0;
  rmSync(dir, { recursive: true, force: true });
  if (fetched.status !== 0) refuse(`${SHARED} main could not be fetched: ${(fetched.stderr || fetched.error?.message || "").trim()}`);
  if (!held) refuse(`${SHARED} main does not hold ${to}`);
  const day = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const self = "scripts/checks/check-leak-gate.mjs";
  for (const file of [self, WORKFLOW, REVIEW, CODEQL, SCORECARD]) {
    const path = join(REPO_ROOT, file);
    const before = read(path);
    const after = file === self
      ? before.replace(/^const PIN = "[0-9a-f]{40}";$/m, `const PIN = "${to}";`)
      : before.replace(SHARED_USE, (_, use) => `${use}${to} # ${SHARED} main, ${day}`).replace(LINT_REF, (_, key) => `${key}${to}`);
    if (after !== before) writeFileSync(path, after);
  }
  process.stdout.write(`PIN and every shared pin now name ${SHARED} ${to}; run node scripts/baseline.mjs\n`);
  process.exit(0);
}

/** The lines of one top-level key's block under `jobs:`, found by indentation. */
function jobBlock(all, job) {
  const start = all.findIndex((l) => l.text === `  ${job}:`);
  if (start < 0) return [];
  const end = all.findIndex((l, i) => i > start && /^ {0,2}\S/.test(l.text));
  return all.slice(start + 1, end < 0 ? all.length : end);
}

/** The steps of a job, each as its lines, split on the `- ` that opens each one. */
function stepsOf(block) {
  const at = block.findIndex((l) => /^ {4}steps:\s*$/.test(l.text));
  if (at < 0) return [];
  const steps = [];
  for (const l of block.slice(at + 1)) {
    if (/^ {4}\S/.test(l.text)) break;
    if (/^ {6}- /.test(l.text)) steps.push([]);
    if (steps.length > 0 && !l.text.trimStart().startsWith("#")) steps.at(-1).push(l);
  }
  return steps;
}

/** A step's `uses:` and a step's or job's `key: value`, read from its lines. */
const uses = (step) => step.map((l) => l.text.match(/^\s*(?:- )?uses:\s*(\S+)/)?.[1]).find(Boolean);
const value = (step, key) => step.map((l) => l.text.match(new RegExp(`^\\s*(?:- )?${key}:\\s*(\\S+)`))?.[1]).find(Boolean);
const named = (step, action) => (uses(step) ?? "").split("@")[0] === action;

/** What a job's permissions grant, as "contents: read". */
function grantsOf(job) {
  const perm = job.findIndex((l) => /^ {4}permissions:\s*$/.test(l.text));
  const grants = [];
  if (perm >= 0) for (const l of job.slice(perm + 1)) { if (!/^ {6}\S/.test(l.text)) break; grants.push(l.text.trim()); }
  return grants.join(", ");
}

/** A YAML comment opens at a # at the line's start or after a space, and names nothing. */
const uncommented = (text) => text.replace(/(^|\s)#.*$/, "");

/**
 * The secrets and the first gates step, read from the workflow's lines. Any code in a job can read
 * every secret the job was handed, and every job reads the workflow's own env, so outside the keyed
 * job no line names the secrets context in any form (secrets.NAME, secrets['NAME'], or the whole
 * context, as toJSON(secrets) or secrets: inherit), and inside it only secrets.LEAK_CHECK_KEY. The
 * gates job is never green, nor skipped (a skipped required check reads as passed), without the
 * keyed job passing: its first step tests the keyed result and exits 1.
 */
function wiringOf(all) {
  const findings = [];
  const keyed = new Set(jobBlock(all, "keyed").map((l) => l.n));
  for (const l of all) {
    const text = uncommented(l.text);
    if (!keyed.has(l.n) && /\bsecrets\b/.test(text)) {
      findings.push({ line: l.n, message: "names the secrets context outside the keyed job: any code in a job reads every secret it is handed, and every job reads the workflow's env, so only the keyed job holds the key" });
    } else if (keyed.has(l.n) && /\bsecrets\b(?!\.LEAK_CHECK_KEY\b)/.test(text)) {
      findings.push({ line: l.n, message: "the keyed job names a secret other than secrets.LEAK_CHECK_KEY, the one key its two readers need" });
    }
  }
  const first = stepsOf(jobBlock(all, "gates"))[0];
  if (!first?.some((l) => /^\s*(?:- )?if:\s*needs\.keyed\.result\s*!=\s*'success'\s*$/.test(l.text))) {
    findings.push({ line: first?.[0]?.n, message: "the gates job's first step does not test the keyed job's result (if: needs.keyed.result != 'success'), so Gates could pass without the leak check" });
  }
  if (!first?.some((l) => /^\s*(?:run:\s*)?exit 1\s*$/.test(l.text))) {
    findings.push({ line: first?.[0]?.n, message: "the gates job's first step does not exit 1, so it cannot fail when the keyed job did not pass, and Gates could pass without the leak check" });
  }
  return findings;
}

/** The smallest workflow wiringOf passes, and [the fault, the text it replaces, its replacement, words the refusal must carry]. */
const SAMPLE = [
  "jobs:",
  "  keyed:",
  "    steps:",
  "      - uses: dazzer-io/.github/leak-check@main",
  "        with:",
  "          key: ${{ secrets.LEAK_CHECK_KEY }}",
  "  gates:",
  "    env:",
  "      MODE: plain",
  "    steps:",
  "      - name: Fail unless the keyed reads passed",
  "        if: needs.keyed.result != 'success'",
  "        run: exit 1",
  "  other:",
  "    steps:",
  "      - run: echo the other job",
  "",
].join("\n");
const OUTSIDE = "names the secrets context outside the keyed job";
const PLANTS = [
  ["a secret by name in the gates job", "      MODE: plain\n", "      MODE: plain\n      PLANTED: ${{ secrets.ANOTHER_KEY }}\n", OUTSIDE],
  ["a secret by index in another job", "      - run: echo the other job", "      - run: echo ${{ secrets['ANOTHER_KEY'] }}", OUTSIDE],
  ["the whole secrets context in the gates job", "      MODE: plain\n", "      MODE: plain\n      PLANTED: ${{ toJSON(secrets) }}\n", OUTSIDE],
  ["a secret in the workflow's env", "jobs:\n", "env:\n  PLANTED: ${{ secrets.ANOTHER_KEY }}\n\njobs:\n", OUTSIDE],
  ["another secret in the keyed job", "secrets.LEAK_CHECK_KEY", "secrets.ANOTHER_KEY", "a secret other than secrets.LEAK_CHECK_KEY"],
  ["a first gates step that does not test the keyed result", "        if: needs.keyed.result != 'success'\n", "", "does not test the keyed job's result"],
  ["a first gates step that does not exit 1", "        run: exit 1", "        run: echo the keyed reads did not pass", "does not exit 1"],
];

runGate({
  id: "leak-gate",
  purpose: "The shared leak check runs in the job Keyed reads, the one job holding the key, Gates waits on it, and every shared pin names one commit.",
  rule: `dependabot.yml ignores ${SHARED}; the job keyed alone names a secret, LEAK_CHECK_KEY and no other, calling ${ACTION}@${PIN} and ${CHECKLIST}@${PIN} in mode keyed after a checkout that fetches every ref, granting only contents: read; no line outside it, the workflow's env included, names the secrets context in any form; the job gates needs keyed, always runs, and its first step tests keyed's result and exits 1; the leak check, the workflow lint checkout, the checklist, the engineer review, the CodeQL caller and the Scorecard gate all name ${PIN}`,
  assert(findings) {
    const path = join(REPO_ROOT, WORKFLOW);
    if (!exists(path)) {
      findings.push({ file: WORKFLOW, message: `${MISSING}: the workflow is not there` });
      return;
    }
    const all = lines(read(path));
    const keyed = jobBlock(all, "keyed");
    const keyedSteps = stepsOf(keyed);
    const gates = jobBlock(all, "gates");
    const steps = stepsOf(gates);

    // The job keyed: the checkout, the leak check and the checklist's keyed mode, granting contents: read.
    const leak = keyedSteps.filter((s) => named(s, ACTION));
    if (leak.length === 0) {
      findings.push({ file: WORKFLOW, message: `${MISSING}: no step of the keyed job uses ${ACTION}` });
    }
    const checkout = keyedSteps.find((s) => uses(s)?.startsWith("actions/checkout@"));
    if (!checkout) {
      findings.push({ file: WORKFLOW, message: "the keyed job checks nothing out, so the leak check has no files to read" });
    } else if (!checkout.some((l) => /^\s*fetch-depth:\s*0\s*$/.test(l.text))) {
      findings.push({ file: WORKFLOW, line: checkout[0].n, message: "the keyed job's checkout does not fetch every ref (fetch-depth: 0), so the leak check reads one commit" });
    }
    if (checkout && leak.length > 0 && keyedSteps.indexOf(leak[0]) < keyedSteps.indexOf(checkout)) {
      findings.push({ file: WORKFLOW, line: leak[0][0].n, message: "the leak check runs before the checkout, so it reads an empty workspace" });
    }
    if (!keyedSteps.some((s) => named(s, CHECKLIST) && value(s, "mode") === "keyed")) {
      findings.push({ file: WORKFLOW, message: `the keyed job runs no ${CHECKLIST} in mode: keyed, so the checklist's keyed items are never read` });
    }
    if (keyed.length > 0 && grantsOf(keyed) !== "contents: read") {
      findings.push({ file: WORKFLOW, message: `the keyed job grants "${grantsOf(keyed) || "nothing named"}"; the leak check needs contents: read and nothing more` });
    }

    // Where the secrets are and whether Gates can pass without the keyed job, each rule first seen
    // refusing its planted fault, so a rule gone blind fails rather than passing by finding nothing.
    for (const [name, from, to, expect] of PLANTS) {
      const planted = SAMPLE.replace(from, to);
      const said = wiringOf(lines(planted)).map((f) => f.message).join("\n");
      if (planted === SAMPLE || !said.includes(expect)) findings.push({ file: "scripts/checks/check-leak-gate.mjs", message: `the planted fault "${name}" was not refused with "${expect}", so that rule is blind` });
    }
    for (const f of wiringOf(lines(SAMPLE))) findings.push({ file: "scripts/checks/check-leak-gate.mjs", message: `the clean sample was refused: ${f.message}` });
    findings.push(...wiringOf(all).map((f) => ({ file: WORKFLOW, ...f })));
    if (value(gates, "needs") !== "keyed" || !gates.some((l) => /^ {4}if:\s*\$\{\{\s*always\(\)\s*\}\}\s*$/.test(l.text))) {
      findings.push({ file: WORKFLOW, message: "the gates job does not wait on the keyed job and always run (needs: keyed, if: ${{ always() }})" });
    }
    const gatesCheckout = steps.find((s) => uses(s)?.startsWith("actions/checkout@") && !value(s, "repository"));
    if (gatesCheckout && !gatesCheckout.some((l) => /^\s*fetch-depth:\s*0\s*$/.test(l.text))) {
      findings.push({ file: WORKFLOW, line: gatesCheckout[0].n, message: "the gates job's checkout does not fetch every ref (fetch-depth: 0), so the checklist reads one commit of history" });
    }
    if (!steps.some((s) => named(s, CHECKLIST))) {
      findings.push({ file: WORKFLOW, message: `the gates job runs no ${CHECKLIST}` });
    }
    if (grantsOf(gates) !== "contents: read") {
      findings.push({ file: WORKFLOW, message: `the gates job grants "${grantsOf(gates) || "nothing named"}"; its checks need contents: read and nothing more` });
    }

    // The workflow lint: the shared .github checked out at PIN into a folder of its own, then its
    // scripts/actionlint.mjs run from that folder, both even when an earlier gate failed.
    const lintOut = steps.find((s) => uses(s)?.startsWith("actions/checkout@") && value(s, "repository") === SHARED);
    if (!lintOut) {
      findings.push({ file: WORKFLOW, message: `${NO_LINT}: no step checks out ${SHARED} for its actionlint` });
    } else {
      const ref = value(lintOut, "ref") ?? "";
      const dir = value(lintOut, "path") ?? "";
      if (ref !== PIN) {
        findings.push({ file: WORKFLOW, line: lintOut[0].n, message: `${NO_LINT}: ${SHARED} is checked out at "${ref || "its default branch"}", not ${PIN}` });
      }
      if (!dir || !lintOut.some((l) => /^\s*persist-credentials:\s*false\s*$/.test(l.text))) {
        findings.push({ file: WORKFLOW, line: lintOut[0].n, message: `${NO_LINT}: the ${SHARED} checkout needs a path of its own and persist-credentials: false` });
      }
      const runs = steps.filter((s) => dir && s.some((l) => l.text.includes(`node ${dir}/scripts/actionlint.mjs`)));
      if (dir && runs.length === 0) {
        findings.push({ file: WORKFLOW, message: `${NO_LINT}: no step runs node ${dir}/scripts/actionlint.mjs` });
      }
      for (const step of [lintOut, ...runs]) {
        if (!step.some((l) => UNCANCELLED.test(l.text))) {
          findings.push({ file: WORKFLOW, line: step[0].n, message: "a workflow lint step does not run when an earlier gate failed (if: ${{ !cancelled() }})" });
        }
      }
      if (runs.length > 0 && steps.indexOf(runs[0]) < steps.indexOf(lintOut)) {
        findings.push({ file: WORKFLOW, line: runs[0][0].n, message: `${NO_LINT}: actionlint runs before ${SHARED} is checked out` });
      }
    }

    // Every place that takes from the shared .github, each present and each at PIN: a pin moved
    // alone is refused, so a re-pin moves them together (--repin).
    const places = [[WORKFLOW, ACTION], [WORKFLOW, CHECKLIST], [REVIEW, REVIEW_CALL], [CODEQL, CODEQL_CALL], [SCORECARD, GATE]];
    for (const file of [WORKFLOW, REVIEW, CODEQL, SCORECARD]) {
      const at = join(REPO_ROOT, file);
      if (!exists(at)) {
        findings.push({ file, message: `the workflow is not there, so ${places.filter(([f]) => f === file).map(([, a]) => a).join(" and ")} is not called` });
        continue;
      }
      const calls = lines(read(at)).map((l) => ({ n: l.n, ref: l.text.match(/^\s*(?:- )?uses:\s*(\S+)/)?.[1] })).filter((c) => c.ref?.startsWith(`${SHARED}/`));
      for (const [, action] of places.filter(([f]) => f === file)) {
        if (!calls.some((c) => c.ref.split("@")[0] === action)) findings.push({ file, message: `nothing calls ${action}, pinned at ${PIN}` });
      }
      for (const c of calls) {
        const [action, ref = ""] = c.ref.split("@");
        if (ref !== PIN) {
          findings.push({ file, line: c.n, message: `${action} is ${FULL.test(ref) ? `pinned at ${ref}` : `used at "${ref || "no ref"}"`}, not the shared .github's commit ${PIN}; move every pin together with --repin` });
        }
      }
    }

    // Dependabot: the shared .github is re-pinned by hand, never offered as an update.
    const botPath = join(REPO_ROOT, DEPENDABOT);
    const ignoredName = (text) => {
      const body = text.trim().replace(/^-\s*/, "");
      if (!body.startsWith("dependency-name:")) return "";
      return body.slice("dependency-name:".length).replace(/\s+#.*$/, "").trim().replace(/^["']|["']$/g, "");
    };
    const ignored = exists(botPath) && lines(read(botPath)).some((l) => ignoredName(l.text) === SHARED);
    if (!ignored) {
      findings.push({ file: DEPENDABOT, message: `Dependabot still offers the shared .github pin: ${DEPENDABOT} has no ignore for ${SHARED}, so its first newer commit fails Gates and holds back the group` });
    }
  },
});
