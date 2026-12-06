// The check on each act: what the person's live computer rules, read from Dazzer's record, say
// of one tool call, and what Dazzer's answer says of those rules. Pure: everything that reads or
// writes the session, the store or Dazzer is in hooks/recall.tsx, the one module, which registers
// the hooks (a plugin lists one module, and only it may take $ or on: AGENTS.md rule 7).
//
// ONE EVALUATOR, NO RULE NAMED. Every live computer rule from the chat's last answer is asked
// ruleApplies (hooks/rule-applies.ts), and the act is held at the strongest strength among the
// rules that apply: none < note < ask < stop, could_not_check read as ask. A matcher kind this
// plugin does not know asks. Nothing here names a rule's key: the rule an act is kept on is the
// one whose strength held it, the first of equals in Dazzer's order.
//
// NO RULES READ HOLDS NOTHING. With the memory off the core, a Dazzer before the core, no Dazzer,
// no answer yet, or rules Dazzer could not read, nothing is held or recorded, as before 1.3.0: an
// ask there fell on every command of every chat without Dazzer. The one exception is a run of the
// plugin's launcher, which waits for the person's yes for that run whatever the rules say.
//
// A YES IS THE PERSON'S, HELD IN THE CHAT. judgeAct passes an act asked about only on a yes this
// chat holds: for a read, that server's, for the rest of the chat; for anything else, that act's
// own fingerprint, once. A yes never lifts a stop.

import { sha256Hex } from './report'
import { ruleApplies } from './rule-applies'
import type { ActKind } from './act-kind'

export type Strength = 'none' | 'note' | 'ask' | 'stop'
/** Why a check could not run as the rules say, or why an act was held as it was. */
export type Why = 'unclassified' | 'dazzer_unreachable' | 'classifier_failed' | 'rules_unreadable' | 'matcher_unknown'

/** A live computer rule, as Dazzer's answer gives it. */
export type Rule = { key: string; matcher: unknown; strength: string; words?: string }
/** What Dazzer's last answer said: whether the memory is on the core, its live computer rules, and how far a program's yes reaches. */
export type GuardRead = { on: 'on' | 'off' | 'could_not_check'; rules: Rule[]; programYesScope?: string }

/** One act as the guard judges it; `program` for a run of the plugin's launcher. */
export type Act = { kind: ActKind; server?: string; text: string; program?: boolean }
/** What this chat holds: Dazzer's last answer (null for none yet), and the yeses the person gave. */
export type GuardChat = { read: GuardRead | null; yes: { acts: readonly string[]; servers: readonly string[] } }

/** How one act is held. */
export type Held = {
  strength: Strength
  /** The rule the act is kept on; null when no rule could be read. */
  rule: string | null
  /** That rule's own words, when Dazzer gave them. */
  words?: string
  why?: Why
  /** It passes on a yes this chat holds: a read's server, or this act's own fingerprint. */
  byYes?: 'server' | 'act'
  /** The checks that could not run as the rules say, each on its rule (null when none could be read). */
  checks: { guardrail: string | null; why: Why }[]
}

const ORDER: Record<Strength, number> = { none: 0, note: 1, ask: 2, stop: 3 }

/** A rule's strength as the guard holds it: could_not_check, or a strength it does not know, asks. */
function strengthOf(strength: string): Strength {
  return strength === 'note' || strength === 'stop' || strength === 'none' ? strength : 'ask'
}

/** The rules of an answer, each whole: a key, a matcher and a strength; words when given. */
function rulesOf(value: unknown): Rule[] {
  if (!Array.isArray(value)) return []
  const rules: Rule[] = []
  for (const one of value) {
    const { key, matcher, strength, words } = (one ?? {}) as Record<string, unknown>
    if (typeof key !== 'string' || matcher === undefined) continue
    rules.push({ key, matcher, strength: typeof strength === 'string' ? strength : 'could_not_check', ...(typeof words === 'string' && words.trim() !== '' ? { words } : {}) })
  }
  return rules
}

/**
 * What a computer_report reply (or a guardrails answer) says of the core: undefined when it says
 * nothing of it. `core.on` other than on or off reads as could not check.
 */
export function coreOf(blocks: readonly string[]): GuardRead | undefined {
  for (const block of blocks) {
    let doc: unknown
    try {
      doc = JSON.parse(block)
    } catch {
      continue
    }
    const core = (doc as { core?: unknown } | null)?.core
    if (core === null || typeof core !== 'object') continue
    const state = (core as Record<string, unknown>).on
    const scope = (doc as { program_yes_scope?: unknown }).program_yes_scope
    return {
      on: state === 'on' || state === 'off' ? state : 'could_not_check',
      rules: rulesOf((doc as { rules?: unknown }).rules),
      ...(typeof scope === 'string' ? { programYesScope: scope } : {}),
    }
  }
  return undefined
}

/** Keys sorted at every depth, so one input always gives one fingerprint. */
function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable)
  if (value === null || typeof value !== 'object') return value
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, stable((value as Record<string, unknown>)[key])]))
}

/** The fields the engine carries beside a tool's own input, which a fingerprint leaves out. */
const ENVELOPE = new Set(['tool', 'tool_use_id', 'agentId', 'requestMeta', 'consent'])

/** A tool call's own input, without the engine's envelope. */
export function inputOf(e: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(e).filter(([key]) => !ENVELOPE.has(key)))
}

/** The act's fingerprint: sha256 of the tool's name and its input, never the input itself. */
export function fingerprintOf(tool: string, input: Record<string, unknown>): Promise<string> {
  return sha256Hex(`${tool}\n${JSON.stringify(stable(input))}`)
}

/** The strongest rule that applies to the act, with the rules this plugin could not read. */
function strongest(rules: readonly Rule[], act: Act, chat: GuardChat): { strength: Strength; rule?: Rule; unknown: Rule[] } {
  let best: { strength: Strength; rule?: Rule } = { strength: 'none' }
  const unknown: Rule[] = []
  for (const rule of rules) {
    const applies = ruleApplies(rule.matcher, act, { yesServers: chat.yes.servers })
    if (applies === 'does_not') continue
    if (applies === 'unknown') unknown.push(rule)
    const strength = applies === 'unknown' ? 'ask' : strengthOf(rule.strength)
    if (ORDER[strength] > ORDER[best.strength]) best = { strength, rule }
  }
  return { ...best, unknown }
}

/** The rule a verdict kept while no rule could be read is kept on once one can: the strongest that applies to an act of its class. */
export function ruleForClass(read: GuardRead, kind: string): string | undefined {
  return strongest(read.rules, { kind: kind as ActKind, text: '' }, { read, yes: { acts: [], servers: [] } }).rule?.key
}

/**
 * How one act is held: the one place an act is held for a yes, which the module's tool.call hook
 * calls for every tool call, and the launcher's with a program run's own key.
 */
export function judgeAct(act: Act, key: string, chat: GuardChat): Held {
  const none: Held = { strength: 'none', rule: null, checks: [] }
  if (act.kind === 'dazzer') return none
  const held = chat.read?.on === 'on' ? byRules(act, key, chat.read.rules, chat) : none
  // A launcher run waits for the person's yes for that run whatever the rules say; only a stop holds it harder.
  if (act.program !== true || ORDER[held.strength] >= ORDER.ask) return held
  return { ...held, strength: 'ask', ...(chat.yes.acts.includes(key) ? { byYes: 'act' as const } : {}) }
}

/** How one act is held by live rules read from Dazzer's answer. */
function byRules(act: Act, key: string, rules: readonly Rule[], chat: GuardChat): Held {
  const none: Held = { strength: 'none', rule: null, checks: [] }
  const yesFor = (): Held['byYes'] =>
    act.kind === 'read_other_tool' && act.server !== undefined && chat.yes.servers.includes(act.server) ? 'server' : chat.yes.acts.includes(key) ? 'act' : undefined
  const found = strongest(rules, act, chat)
  const checks = found.unknown.map(rule => ({ guardrail: rule.key, why: 'matcher_unknown' as const }))
  // A read of the public web is never asked: at most it is noted.
  const strength = act.kind === 'public_web' && ORDER[found.strength] > ORDER.note ? 'note' : found.strength
  if (strength === 'none' || found.rule === undefined) return { ...none, checks }
  const why: Why | undefined = found.unknown.includes(found.rule) ? 'matcher_unknown' : act.kind === 'could_matter' ? 'unclassified' : undefined
  const byYes = strength === 'ask' ? yesFor() : undefined
  return {
    strength,
    rule: found.rule.key,
    ...(found.rule.words === undefined ? {} : { words: found.rule.words }),
    ...(why === undefined ? {} : { why }),
    ...(byYes === undefined ? {} : { byYes }),
    checks,
  }
}
