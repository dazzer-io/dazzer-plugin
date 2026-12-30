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
 *   - a tool that sends, deletes, changes access, reads other people's recordings or messages, or
 *     reports to Dazzer (contract C3's effects) not named, with its title on the same line, in store/claude's README;
 *   - tools that read other people's recordings with a README that says nothing the
 *     records-others-untold rule reads as telling those people, or that leaves out any of
 *     source/words.json's toolEffects.told, how each recorder tells them;
 *   - listing text the copy ships (its README and its plugin.json description), or a listing text
 *     drafted in source/directory.json's drafts, that orders calls, by the orders-calls rule's
 *     patterns, read case-insensitively as the facts say;
 *   - a server in store/claude/.mcp.json at another address than the facts'.
 * The patterns are the facts' own: none is copied here, so the server's rules and this check are one.
 *
 * And in both store copies, a claim about where data goes broader than Dazzer's privacy page: each
 * pattern source/manifest.json's store.privacy refuses, in a copy's README or any string of its
 * manifest. A copy once said what the AI reads and saves goes to Dazzer and nowhere else.
 *
 * And in both, a listing that says less than the tools do: for each kind of effect source/manifest.json's
 * store.says names that a served tool has, the copy's plugin.json description and its README's first
 * paragraph each carry one of its words. Anthropic refused 1.3.17 for a listing that said less.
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
const WORDS = join(REPO_ROOT, "source", "words.json");
const MANIFEST = join(REPO_ROOT, "source", "manifest.json");
/** Every string in this JSON, with the path of keys that holds it. */
const strings = (value, at = "") =>
  typeof value === "string" ? [[at, value]] : value !== null && typeof value === "object" ? Object.entries(value).flatMap(([key, child]) => strings(child, at ? `${at}.${key}` : key)) : [];
/** The effects a listing must disclose (contract C3); third_party_sign_in is refused outright. */
const DISCLOSED = ["sends", "deletes", "changes_access", "records_others", "reports_to_dazzer"];

runGate({
  id: "directory-rules",
  rule: "source/directory-facts.json matches its pin, offers no third-party sign-in or staff tool, and store/claude names every tool that sends, deletes, changes access, records others or reports to Dazzer, says how recorded people are told, orders no calls, and connects at the facts' address, and neither store copy claims more about where data goes than the privacy page",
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

    // (d) Where tools read other people's recordings, the README says how those people are told: in a line
    // that speaks of a meeting or a recorder, since Dazzer itself is "told" things all over the page.
    const onRecording = readme.split("\n").filter((line) => /\b(?:meetings?|recorders?)\b/i.test(line)).join("\n");
    for (const rule of ofKind("records-others-untold")) {
      const reading = tools.filter((tool) => (tool?.effects ?? []).includes(rule.effect)).map((tool) => tool.name);
      if (reading.length > 0 && !(rule.told ?? []).some((source) => matcher(source).test(onRecording))) {
        fail(README, `says nothing of how people on a recording are told, and ${reading.join(", ")} read their recordings (${rule.page})`);
      }
      // Every way a call comes to be recorded, as the words say each tells the people on it.
      const told = readJson(WORDS, findings)?.toolEffects?.told;
      if (reading.length > 0 && !(Array.isArray(told) && told.length > 0)) fail(WORDS, "toolEffects.told says nothing of how each recorder tells the people on a call");
      for (const line of reading.length > 0 && Array.isArray(told) ? told : []) {
        if (!readme.includes(line)) fail(README, `leaves out how one recorder tells the people on a call: ${JSON.stringify(line)}: run node scripts/generate.mjs`);
      }
    }

    // (e) No listing text the copy ships orders a call.
    const orders = ofKind("orders-calls").flatMap((rule) => (rule.patterns ?? []).map((source) => ({ rule, pattern: matcher(source) })));
    const listing = exists(LISTING) ? readJson(LISTING, findings) : undefined;
    const drafts = [].concat(readJson(PIN, findings)?.drafts ?? []).map((draft) => [PIN, `${draft?.id}: ${draft?.text}`, undefined]);
    const texts = [...lines(readme).map(({ n, text }) => [README, text, n]), [LISTING, typeof listing?.description === "string" ? listing.description : "", undefined], ...drafts];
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

    // (g) Neither copy claims more about where data goes than Dazzer's privacy page.
    const store = readJson(MANIFEST, findings)?.store;
    const privacy = store?.privacy;
    const claims = [].concat(privacy?.refuses ?? []).map(matcher);
    if (claims.length === 0) fail(MANIFEST, "store.privacy refuses nothing, so no copy's data claim is held to the privacy page");
    for (const folder of Object.values(store?.folders ?? {})) {
      const dir = join(REPO_ROOT, folder);
      const manifests = ["plugin.json", ".claude-plugin/plugin.json"].map((path) => join(dir, path)).filter(exists);
      const said = [
        ...(exists(join(dir, "README.md")) ? lines(read(join(dir, "README.md"))).map(({ n, text }) => [join(dir, "README.md"), text, n]) : []),
        ...manifests.flatMap((file) => strings(readJson(file, findings) ?? {}).map(([, text]) => [file, text, undefined])),
      ];
      for (const [file, text, n] of said) {
        const found = claims.map((pattern) => text.match(pattern)).find(Boolean);
        if (found) fail(file, `claims ${JSON.stringify(found[0])} of where data goes, and ${privacy.page} says: "${privacy.says}"`, n);
      }
    }

    // (h) What a person reads first in each copy says every kind of thing its tools do.
    const says = store?.says;
    const kinds = Object.entries(says?.effects ?? {}).filter(([effect]) => tools.some((tool) => (tool?.effects ?? []).includes(effect)));
    if (kinds.length === 0) fail(MANIFEST, "store.says names no effect a served tool has, so no copy's listing is held to what the tools do");
    for (const folder of Object.values(store?.folders ?? {})) {
      const dir = join(REPO_ROOT, folder);
      const manifest = ["plugin.json", ".claude-plugin/plugin.json"].map((path) => join(dir, path)).find(exists);
      const page = join(dir, "README.md");
      const first = (exists(page) ? read(page) : "").split(/\n\s*\n/).map((block) => block.trim()).find((block) => block !== "" && !block.startsWith("#")) ?? "";
      const places = [[page, "first paragraph", first]];
      if (manifest !== undefined) places.push([manifest, "description", String(readJson(manifest, findings)?.description ?? "")]);
      for (const [effect, words] of kinds) {
        for (const [file, where, text] of places) {
          if (![].concat(words).some((source) => matcher(source).test(text))) fail(file, `its ${where} does not say that a tool ${effect}: "${says.quote}" (${says.page})`);
        }
      }
    }
  },
});
