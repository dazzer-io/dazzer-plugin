// What Dazzer keeps, read against every event the hooks tests' fakes of computer_report receive, so
// a value Dazzer would refuse fails the plugin's own tests rather than reaching a release.
//
// THE COPY. scripts/baseline.mjs writes source/report-shapes.json, Dazzer's own export of what
// computer_report keeps, into the test copy as ./report-shapes, and ./sent-events says whether this
// run records what was sent (DAZZER_SENT_EVENTS), as it writes ./words: the test runner gives a test
// no file system and no JSON import, so both reach it as modules.
//
// THE READER reads only the keywords that export writes. A keyword it cannot read anywhere in a
// kind's shape, or a kind the copy does not name, refuses the event rather than passing it.
//
// A REFUSAL FAILS THE TEST IT HAPPENED IN. The module catches whatever a fake throws, so a fake only
// notes a refusal; `test` here runs each test as the kit does and then expects none was noted,
// even when the test failed on its own.
// Printing is the one way a test hands out what it saw, so a run that records prints each event on
// one line behind MARK, for the baseline to collect.

import { expect, test as kitTest } from 'claude-code/testing'

import shapes from './report-shapes'
import recording from './sent-events'

/** What a test says when the plugin sent an event Dazzer's shapes refuse. */
export const SENT = 'sent to Dazzer: an event the plugin sent is one Dazzer refuses'
/** The mark before each event a recording run prints; scripts/baseline.mjs reads the same. */
export const MARK = 'dazzer-sent-event '

type Schema = boolean | { [keyword: string]: unknown }
export type Shapes = Record<string, Schema>

/** The keywords Dazzer's export writes; format is read only beside the pattern that holds it. */
const READ = new Set(['$schema', 'type', 'const', 'enum', 'pattern', 'format', 'minLength', 'maxLength', 'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'minItems', 'maxItems', 'properties', 'required', 'additionalProperties', 'items', 'anyOf', 'if', 'then', 'dependentRequired'])

/** The first part of a shape this reader cannot read, or undefined when it reads all of it. */
function unreadable(schema: unknown, at: string): string | undefined {
  if (typeof schema === 'boolean') return undefined
  if (schema === null || typeof schema !== 'object' || Array.isArray(schema)) return `${at} is no shape`
  const s = schema as Record<string, unknown>
  for (const keyword of Object.keys(s)) if (!READ.has(keyword)) return `${at} has the keyword ${keyword}, which this reader cannot read`
  if ('format' in s && !('pattern' in s)) return `${at} has a format with no pattern beside it`
  if ('type' in s && !['string', 'integer', 'number', 'boolean', 'object', 'array', 'null'].includes(s.type as string)) return `${at} has a type this reader cannot read`
  const parts: [string, unknown][] = [
    ...Object.entries((s.properties ?? {}) as Record<string, unknown>).map(([name, one]): [string, unknown] => [`${at}.${name}`, one]),
    ...((s.anyOf ?? []) as unknown[]).map((one, n): [string, unknown] => [`${at}.anyOf.${n}`, one]),
    ...(['additionalProperties', 'items', 'if', 'then'] as const).filter(k => k in s).map((k): [string, unknown] => [`${at}.${k}`, s[k]]),
  ]
  for (const [where, part] of parts) {
    const why = unreadable(part, where)
    if (why !== undefined) return why
  }
  return undefined
}

const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value)

function typeOf(value: unknown): string {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'array'
  if (typeof value === 'number') return Number.isInteger(value) ? 'integer' : 'number'
  return typeof value
}

/** Why the value breaks the shape, as `<path>: <reason>`, or undefined when the shape keeps it. */
function broken(value: unknown, schema: Schema, path: string): string | undefined {
  if (schema === true) return undefined
  if (schema === false) return `${path}: is not kept at all`
  const s = schema
  const say = (why: string) => `${path}: ${JSON.stringify(value)} ${why}`
  if (s.type !== undefined && !(typeOf(value) === s.type || (s.type === 'number' && typeOf(value) === 'integer'))) return say(`is not ${s.type}`)
  if ('const' in s && value !== s.const) return say(`is not ${JSON.stringify(s.const)}`)
  if (s.enum !== undefined && !(s.enum as unknown[]).includes(value)) return say(`is not one of ${(s.enum as unknown[]).join(', ')}`)
  if (typeof value === 'string') {
    const length = [...value].length
    if (s.minLength !== undefined && length < (s.minLength as number)) return say(`is shorter than ${s.minLength}`)
    if (s.maxLength !== undefined && length > (s.maxLength as number)) return say(`is longer than ${s.maxLength}`)
    if (s.pattern !== undefined && !new RegExp(s.pattern as string, 'u').test(value)) return say(`does not match ${s.pattern}`)
  }
  if (typeof value === 'number') {
    if (s.minimum !== undefined && value < (s.minimum as number)) return say(`is below ${s.minimum}`)
    if (s.maximum !== undefined && value > (s.maximum as number)) return say(`is above ${s.maximum}`)
    if (s.exclusiveMinimum !== undefined && value <= (s.exclusiveMinimum as number)) return say(`is not above ${s.exclusiveMinimum}`)
    if (s.exclusiveMaximum !== undefined && value >= (s.exclusiveMaximum as number)) return say(`is not below ${s.exclusiveMaximum}`)
  }
  if (Array.isArray(value)) {
    if (s.minItems !== undefined && value.length < (s.minItems as number)) return say(`has fewer than ${s.minItems} items`)
    if (s.maxItems !== undefined && value.length > (s.maxItems as number)) return say(`has more than ${s.maxItems} items`)
    if (s.items !== undefined) {
      for (const [n, item] of value.entries()) {
        const why = broken(item, s.items as Schema, `${path}.${n}`)
        if (why !== undefined) return why
      }
    }
  }
  if (isObject(value)) {
    for (const name of (s.required ?? []) as string[]) if (!Object.hasOwn(value, name)) return `${path}.${name}: is required and missing`
    const properties = (s.properties ?? {}) as Record<string, Schema>
    for (const [name, field] of Object.entries(value)) {
      const shape = Object.hasOwn(properties, name) ? properties[name]! : (s.additionalProperties as Schema | undefined)
      if (shape === undefined) continue
      if (shape === false && !Object.hasOwn(properties, name)) return `${path}.${name}: is no field this kind carries`
      const why = broken(field, shape, `${path}.${name}`)
      if (why !== undefined) return why
    }
    for (const [name, needs] of Object.entries((s.dependentRequired ?? {}) as Record<string, string[]>)) {
      if (!Object.hasOwn(value, name)) continue
      for (const other of needs) if (!Object.hasOwn(value, other)) return `${path}.${name}: is sent without ${other}`
    }
  }
  if (s.anyOf !== undefined && (s.anyOf as Schema[]).every(one => broken(value, one, path) !== undefined)) return say('matches none of the shapes it may take')
  if (s.if !== undefined && broken(value, s.if as Schema, path) === undefined && s.then !== undefined) return broken(value, s.then as Schema, path)
  return undefined
}

/** Why Dazzer's copied shapes refuse the event as it goes over the wire, or undefined when they keep it. */
export function refusalOf(event: unknown, copy: Shapes = shapes as Shapes): string | undefined {
  const sent: unknown = JSON.parse(JSON.stringify(event) ?? 'null')
  const kind = isObject(sent) ? sent.kind : undefined
  if (typeof kind !== 'string' || !Object.hasOwn(copy, kind)) return `${JSON.stringify(kind)}: is no kind the copy of Dazzer's shapes names`
  const cannot = unreadable(copy[kind], kind)
  if (cannot !== undefined) return `${kind}: refused unread, since ${cannot}`
  return broken(sent, copy[kind]!, kind)
}

/** The refusals the current test's fakes noted. */
const refused: string[] = []

/** What a fake of computer_report does first with the events it received: prints each when this run records, then reads it. */
export function received(events: readonly unknown[]): void {
  for (const event of events) {
    if (recording) console.log(`${MARK}${JSON.stringify(event)}`)
    const why = refusalOf(event)
    if (why !== undefined) refused.push(why)
  }
}

/** The kit's test, failing a test whose fakes received an event Dazzer would refuse. */
export const test = ((name: string, ...rest: unknown[]) => {
  const body = rest.pop() as (...args: unknown[]) => unknown
  const held = async (...args: unknown[]) => {
    refused.length = 0
    let failed: unknown
    try {
      await body(...args)
    } catch (error) {
      failed = error
    }
    const sent = refused.splice(0)
    if (failed !== undefined && sent.length === 0) throw failed
    // A refusal is said even when the test failed first: that event is the one Dazzer would drop.
    const also = failed === undefined ? '' : `, and the test failed: ${String((failed as { message?: unknown } | null)?.message ?? failed).split('\n')[0]}`
    expect(sent, `${SENT}${also}`).toEqual([])
  }
  // The kit may read how many arguments a test takes, so the wrapper takes as many.
  Object.defineProperty(held, 'length', { value: body.length })
  return (kitTest as (...args: unknown[]) => unknown)(name, ...rest, held)
}) as typeof kitTest
