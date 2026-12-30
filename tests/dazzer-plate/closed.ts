// The closed list of what a hook may add, as the module's suites hold it: source/hook-adds.json, which
// scripts/checks/check-hook-adds.mjs holds the code's own sentences to. Every line a hook really adds in
// a test goes through offList, so a line that came from anywhere else, Dazzer's answer included, fails
// the test it came in.

import { expect } from 'claude-code/testing'

import { placeFacts, recallFacts } from '../hooks/facts'
import { test as plain } from './limit'
import words, { ADDS } from './words'

export const OPEN = 'a hook gave the AI words that are not on the closed list, source/hook-adds.json'

const SAYS = words as unknown as Record<string, string>
const CORRECTIONS = SAYS.startCorrections!
/** The two lines Dazzer has on the person's skills. */
const ON_SKILLS = /^\[Dazzer\] (?:Your Dazzer skills arrive in your next chat|(?:[^.!?:]|\.(?=\S| took )|(?<=(?:^|\s)\p{Lu}\p{L}{0,2})\.){1,120} took \S{1,120} away from your skills)\.$/u

/** A sentence as a pattern: each ${source} is any words on one line. */
const shapeOf = (sentence: string) => new RegExp(`^${sentence.split(/\$\{\w+\}/).map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^\\n]*')}$`)
const LINES = ADDS.beside.words.filter(key => key !== 'startFromDazzer' && key !== 'startCorrections').map(key => shapeOf(SAYS[key]!))

const isRecord = (text: string) => text !== '' && (recallFacts(text) === text || placeFacts(text) === text)
const isCorrections = (text: string) => text.startsWith(`${CORRECTIONS}\n`) && text.split('\n').slice(1).every(line => line.startsWith('- '))

/** The texts among these that are neither a line on the list nor the person's own records. */
export const offList = (context: readonly string[] | undefined): string[] =>
  (context ?? []).filter(text => !(LINES.some(line => line.test(text)) || ON_SKILLS.test(text) || isRecord(text) || isCorrections(text)))

/** What a hook added in the test now running that is not on the list: each suite's world puts it here. */
export const added: string[] = []

/** A test that also fails when a hook added anything not on the list while it ran. */
export const test = ((name: string, ...rest: unknown[]) => {
  const body = rest.pop() as (...args: unknown[]) => unknown
  const held = async ($: unknown, on: unknown) => {
    added.length = 0
    await body($, on)
    expect(added, OPEN).toEqual([])
  }
  return (plain as unknown as (...args: unknown[]) => unknown)(name, ...rest, held)
}) as unknown as typeof plain
