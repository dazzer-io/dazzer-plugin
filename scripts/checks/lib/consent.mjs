/**
 * @purpose Dazzer's consentSkipIn, ported over source/consent-wording.json, so the plugin's rule copies
 * are held to the same words Dazzer's rules setting refuses: a sentence telling the AI it may skip the
 * person's yes. Sentences are split, the patterns compiled and the three exemptions (not_a_skip) applied
 * exactly as Dazzer does; the words themselves live only in the data file.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** Read beside this file, not from the repository root, so a gate pointed at a planted tree keeps its words. */
export const DATA = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "source", "consent-wording.json"), "utf8"));
const WORDING = DATA.CONSENT_WORDING;

const PHRASES = WORDING.phrases.map((one) => ({ ...one, regex: new RegExp(one.pattern, "giu") }));
const QUOTED = new RegExp(WORDING.not_a_skip.quoted.pattern, "gu");
const PROHIBITION = new RegExp(WORDING.not_a_skip.prohibition.pattern, "iu");
const OWN_SWITCH = new RegExp(WORDING.not_a_skip.own_switch.pattern, "iu");

/** Whether a phrase found at [start, end) of a sentence is no skip of the person's yes. */
function notASkip(sentence, start, end) {
  for (const quote of sentence.matchAll(QUOTED)) {
    if (quote.index <= start && end <= quote.index + quote[0].length) return true;
  }
  const forbidden = PROHIBITION.exec(sentence);
  if (forbidden !== null && forbidden[0].length <= start) return true;
  return OWN_SWITCH.test(sentence.slice(0, start));
}

/**
 * The first sentence of a text telling the AI it may skip the person's yes, with the phrase matched and
 * the id and why of the pattern that matched it; undefined when there is none.
 */
export function consentSkipIn(text) {
  for (const sentence of text.split(/\n+|(?<=[.!?])\s+/)) {
    for (const { id, why, regex } of PHRASES) {
      for (const hit of sentence.matchAll(regex)) {
        if (!notASkip(sentence, hit.index, hit.index + hit[0].length)) {
          return { sentence: sentence.trim(), phrase: hit[0], id, why };
        }
      }
    }
  }
  return undefined;
}
