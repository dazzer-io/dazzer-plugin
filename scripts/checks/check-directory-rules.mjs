#!/usr/bin/env node
/**
 * @purpose Holds Anthropic's copy, store/claude, to what Dazzer serves its directory and to
 * Anthropic's rules, so the listing never drifts from the server it is filed for.
 *
 * source/directory-facts.json is Dazzer's own export for the directory route: its address, Anthropic's
 * published rules as data (each with its page, quote and matchers) and each tool with its title, hints
 * and effects. source/directory.json's facts pins the file by SHA-256, as source/rulebook/digest.json
 * pins the rulebook, so a hand edit is refused rather than read. From the pinned file this refuses:
 *   - a tool with an effect the third-party-sign-in rule names (a sign-in typed into a page for another
 *     system), or one whose name or title carries a marker the staff-listed rule names;
 *   - a tool that sends, deletes, changes access or reads other people's recordings or messages
 *     (contract C3's effects) not named, with its title on the same line, in store/claude's README;
 *   - tools that read other people's recordings with a README that says nothing the
 *     records-others-untold rule reads as telling those people;
 *   - listing text the copy ships (its README and its plugin.json description) that orders calls, by
 *     the orders-calls rule's patterns, read case-insensitively as the facts say;
 *   - a server in store/claude/.mcp.json at another address than the facts'.
 * The patterns are the facts' own: none is copied here, so the server's rules and this check are one.
 */

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT, exists, lines, read, readJson, rel, runGate } from "./lib/gate.mjs";

const FACTS = join(REPO_ROOT, "source", "directory-facts.json");
const PIN = join(REPO_ROOT, "source", "directory.json");
const COPY = join(REPO_ROOT, "store", "claude");
const README = join(COPY, "README.md");
const LISTING = join(COPY, ".claude-plugin", "plugin.json");
const SERVERS = join(COPY, ".mcp.json");
/** The effects a listing must disclose (contract C3); third_party_sign_in is refused outright. */
const DISCLOSED = ["sends", "deletes", "changes_access", "records_others"];

runGate({
  id: "directory-rules",
  rule: "source/directory-facts.json matches its pin, offers no third-party sign-in or staff tool, and store/claude names every tool that sends, deletes, changes access or records others, says how recorded people are told, orders no calls, and connects at the facts' address",
  assert(findings) {
    const fail = (file, message, line) => findings.push({ file: rel(file), message, line });
    if (!exists(FACTS)) return fail(FACTS, "is missing, so nothing says what Dazzer serves Anthropic's directory");

    // (a) The facts are the export's bytes.
    const pin = readJson(PIN, findings)?.facts?.sha256;
    const sha = createHash("sha256").update(readFileSync(FACTS)).digest("hex");
    if (sha !== pin) fail(FACTS, `differs from its pin in source/directory.json's facts (${sha.slice(0, 12)} where it says ${String(pin).slice(0, 12)}): take Dazzer's export again, never edit it by hand`);

    const facts = readJson(FACTS, findings);
    if (facts === undefined) return;
    const tools = Array.isArray(facts.tools) ? facts.tools : (fail(FACTS, "lists no tools"), []);
    const rules = Array.isArray(facts.rules?.rules) ? facts.rules.rules : [];
    /** The rules of one kind; a kind the facts lack is a finding, never a check that passes by reading nothing. */
    const ofKind = (kind) => {
      const found = rules.filter((rule) => rule?.kind === kind);
      if (found.length === 0) fail(FACTS, `holds no rule of kind ${kind}, so that rule cannot be read`);
      return found;
    };
    const matcher = (source) => new RegExp(source, "i");

    // (b) No tool sends a person to type a sign-in for another system, and none is staff's.
    const signIn = new Set(ofKind("third-party-sign-in").flatMap((rule) => rule.effects ?? []));
    const staff = ofKind("staff-listed").flatMap((rule) => (rule.patterns ?? []).map(matcher));
    for (const tool of tools) {
      for (const effect of tool?.effects ?? []) if (signIn.has(effect)) fail(FACTS, `offers ${tool.name} with the effect ${effect}: Anthropic's directory takes sign-in by OAuth only`);
      const marked = [tool?.name, tool?.title, tool?.annotations?.title].filter((text) => typeof text === "string").find((text) => staff.some((pattern) => pattern.test(text)));
      if (marked !== undefined) fail(FACTS, `offers ${tool.name}, marked for staff (${JSON.stringify(marked)}): the directory route withholds staff tools`);
    }

    const readme = exists(README) ? read(README) : (fail(README, "is missing, so the listing says nothing of what Dazzer's tools can change"), "");

    // (c) Each tool that can change something is named, with its title, on one line of the README.
    for (const tool of tools) {
      const effects = (tool?.effects ?? []).filter((effect) => DISCLOSED.includes(effect));
      if (effects.length === 0) continue;
      if (!readme.split("\n").some((line) => line.includes(`\`${tool.name}\``) && line.includes(tool.title))) {
        fail(README, `does not name ${tool.name} (${tool.title}), which ${effects.join(", ")}: run node scripts/generate.mjs`);
      }
    }

    // (d) Where tools read other people's recordings, the README says how those people are told.
    for (const rule of ofKind("records-others-untold")) {
      const reading = tools.filter((tool) => (tool?.effects ?? []).includes(rule.effect)).map((tool) => tool.name);
      if (reading.length > 0 && !(rule.told ?? []).some((source) => matcher(source).test(readme))) {
        fail(README, `says nothing of how people on a recording are told, and ${reading.join(", ")} read their recordings (${rule.page})`);
      }
    }

    // (e) No listing text the copy ships orders a call.
    const orders = ofKind("orders-calls").flatMap((rule) => (rule.patterns ?? []).map((source) => ({ rule, pattern: matcher(source) })));
    const listing = exists(LISTING) ? readJson(LISTING, findings) : undefined;
    const texts = [...lines(readme).map(({ n, text }) => [README, text, n]), [LISTING, typeof listing?.description === "string" ? listing.description : "", undefined]];
    for (const [file, text, n] of texts) {
      for (const { rule, pattern } of orders) {
        const found = text.match(pattern);
        if (found) fail(file, `orders a call with ${JSON.stringify(found[0])}: "${rule.quote}" (${rule.page})`, n);
      }
    }

    // (f) The copy connects at the address Dazzer serves the directory on.
    const servers = Object.entries((exists(SERVERS) ? readJson(SERVERS, findings) : undefined)?.mcpServers ?? {});
    if (servers.length === 0) fail(SERVERS, `declares no server, and the directory is served at ${facts.address}`);
    for (const [key, server] of servers) {
      if (server?.url !== facts.address) fail(SERVERS, `declares ${key} at ${server?.url}, and source/directory-facts.json serves the directory at ${facts.address}`);
    }
  },
});
