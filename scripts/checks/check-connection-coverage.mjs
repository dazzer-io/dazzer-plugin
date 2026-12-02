#!/usr/bin/env node
/**
 * @purpose Every tool we support gets a way to reach the Brain, in its own wording. The
 * reminders and the connection are two separate installs, and a tool that ships one without
 * the other leaves an AI being told to check something it cannot open.
 *
 * THIS IS WHAT SHIPPED, AND WHAT IT COST. The connection was written down once, in Claude's
 * wording, marked as Claude's. Every other tool's setup ended after the reminders. The owner
 * followed the GPT instructions to the letter on a clean machine, was never asked to sign in
 * because there was nothing to sign in to, and watched his AI go hunting through an unrelated
 * archive for the memory it had just been told to check. The command it needed existed and
 * worked the whole time; nobody had written it down.
 *
 * Nothing caught it. Every gate here compares what we SAY against what we SHIP, and both said
 * the same thing: one connection, Claude's. A rule that only asks "do the two copies agree"
 * cannot see a step missing from both.
 *
 * SO THIS ASKS A DIFFERENT QUESTION - is anything MISSING - and that is why it is worth its
 * own file rather than another clause in the parity gates.
 *
 * A TOOL MAY HAVE NO WAY IN, and that is allowed, but only out loud: set its entry to null
 * with the reason. Silence is the failure this exists to refuse.
 *
 * WHEN THE SIGN-IN HAPPENS IS ALSO PER TOOL, and that caught us a second time. On Claude the
 * connection line opens the sign-in itself, so nobody can miss it. On Codex nothing appears at
 * all: the sign-in surfaces only when something first tries to reach the Brain, and if it fails
 * there it fails quietly. Setup that ends without a sign-in step on a tool that needs one leaves
 * a person exactly where the missing connection line left them.
 */

import { join } from "node:path";
import { REPO_ROOT, readJson, rel, runGate } from "./lib/gate.mjs";

const MANIFEST = join(REPO_ROOT, "tools.manifest.json");

/**
 * Every shape a sign-in can take, and the list is closed on purpose.
 *
 * `on-restart` was added after all six tools were walked in one afternoon: **installing does not
 * sign anybody in, anywhere.** It happens the next time the tool starts up and reaches out, which
 * is a real answer that needs no command — and the vocabulary had no word for it, so those tools
 * were written down as needing a step of their own and then given none.
 *
 * The vocabulary itself was built around one tool's behaviour, which is the same mistake this file
 * exists to catch, arriving from underneath. A word nothing here recognises is refused rather than
 * quietly accepted: an unrecognised value reads to a person as though somebody had answered.
 */
const WHEN_SIGN_IN_HAPPENS = new Set([
  /** The connection line brings it up itself. True of one tool, and only on a clean machine. */
  "during-install",
  /** Close the tool, start it again, sign in when it asks. No command, and true of most. */
  "on-restart",
  /** Nothing appears on its own and there is a command to run up front. */
  "own-step",
  /** Not established. Honest, and allowed. */
  "unknown",
]);

/** A step has to actually tell somebody to do something. */
function isUsable(step) {
  if (step === null || typeof step !== "object") return false;
  if (step.kind === "run") return typeof step.command === "string" && step.command.length > 0;
  if (step.kind === "choose") return typeof step.label === "string" && step.label.length > 0;
  return false;
}

runGate({
  id: "connection-coverage",
  purpose: "No supported tool is left with reminders and no way to reach the Brain.",
  rule: "every supported tool has its own connection step, or says plainly that it has none",
  assert(findings) {
    const manifest = readJson(MANIFEST, findings);
    if (manifest === undefined) return 0;

    const tools = Array.isArray(manifest.tools) ? manifest.tools : [];
    const supported = tools.filter((t) => t?.status === "supported");
    if (supported.length === 0) {
      findings.push({
        file: rel(MANIFEST),
        message: "no supported tools at all; either they are gone or this gate has stopped seeing them",
      });
      return 0;
    }

    const byTool = manifest.installConnection?.byTool;
    if (byTool === null || typeof byTool !== "object") {
      findings.push({
        file: rel(MANIFEST),
        message:
          "installConnection has no per-tool entries. One connection written in one tool's " +
          "wording is what left every other tool's setup ending with no way to reach the Brain.",
      });
      return supported.length;
    }

    for (const tool of supported) {
      const step = byTool[tool.id];

      if (step === undefined) {
        findings.push({
          file: rel(MANIFEST),
          message:
            `"${tool.id}" is supported and has no connection entry. Its setup ends with the ` +
            "reminders installed and the Brain unreachable, which is an AI told to check " +
            "something it cannot open. Give it its line, or set it to null with the reason.",
        });
        continue;
      }

      // Declared as having no way in. Allowed, but the reason is the whole point: it is what
      // stops the next person quietly assuming it was an oversight and inventing a command.
      if (step === null) continue;
      if (typeof step === "object" && step.none === true) {
        if (typeof step.because !== "string" || step.because.length === 0) {
          findings.push({
            file: rel(MANIFEST),
            message: `"${tool.id}" declares no way to reach the Brain but gives no reason for it.`,
          });
        }
        continue;
      }

      if (!isUsable(step)) {
        findings.push({
          file: rel(MANIFEST),
          message: `"${tool.id}" has a connection entry with nothing in it a person could follow.`,
        });
        continue;
      }
      // The connection added on the person's Claude account is a step on a page, not a command, and
      // its typed alternative, for a session with no account, must be one a person could follow too.
      if (step.alternative !== undefined && !isUsable(step.alternative)) {
        findings.push({
          file: rel(MANIFEST),
          message: `"${tool.id}" offers an alternative way to connect with nothing in it a person could follow.`,
        });
      }

      // The connection is the tool's own: Dazzer added by its address in the tool itself, never a
      // plugin carrying one. Dazzer Connect was that plugin, a second connection beside the account
      // connector, and it left the store on 2 Dec 2026 (docs/decisions/0003).
      for (const one of [step, step.alternative].filter(Boolean)) {
        const says = one.kind === "run" ? one.command : `${one.from ?? ""} ${one.label ?? ""}`;
        if (/\bplugins?\b/i.test(says) || /dazzer-connect/i.test(says)) {
          findings.push({
            file: rel(MANIFEST),
            message:
              `"${tool.id}" connects through a plugin ("${says.trim()}"). Each tool adds Dazzer by its address ` +
              "in the tool itself; a plugin's own connection is a second way in, with a sign-in of its own.",
          });
        }
      }

      // Every tool has to say WHEN its sign-in happens, and a tool whose sign-in needs its own
      // step has to say what that step is. "Unknown" is allowed and honest; missing is not.
      const signIn = manifest.installConnection?.signInByTool?.[tool.id];
      if (signIn === undefined) {
        findings.push({
          file: rel(MANIFEST),
          message:
            `"${tool.id}" never says when its sign-in happens. On one tool the connection opens ` +
            "it; on another nothing appears until something first reaches the Brain, and a person " +
            "given no step there is left with an AI that fails quietly.",
        });
      } else if (!WHEN_SIGN_IN_HAPPENS.has(signIn.when)) {
        findings.push({
          file: rel(MANIFEST),
          message:
            `"${tool.id}" says its sign-in happens "${signIn.when}", which is none of ` +
            `${[...WHEN_SIGN_IN_HAPPENS].join(", ")}. A word nothing recognises reads to a person ` +
            "as though somebody had answered.",
        });
      } else if (signIn.when === "own-step" && !isUsable(signIn)) {
        findings.push({
          file: rel(MANIFEST),
          message:
            `"${tool.id}" says its sign-in needs a step of its own and then does not give one.`,
        });
      }

      // A connection line that reads exactly like the reminders line is the mistake this
      // repairs, arriving from the other direction: one tool's wording copied onto another.
      const reminders = tool.installReminders?.steps ?? [];
      const sameAsReminder = reminders.some(
        (r) => r?.kind === "run" && r.command === step.command,
      );
      if (sameAsReminder) {
        findings.push({
          file: rel(MANIFEST),
          message:
            `"${tool.id}" has the same line for the connection as for the reminders. One of ` +
            "the two is wrong, and following them installs the same thing twice.",
        });
      }
    }

    return supported.length;
  },
});
