// How long one test may run, by the place it runs: scripts/baseline.mjs decides it (testLimit) and writes
// it beside this file in the copy it runs, since a test here can read neither a file nor a setting. Every
// suite takes its tests from here; tests/test-time holds that, and both limits.

import { test as plain } from 'claude-code/testing'

import { LIMIT_MS } from './words'

/** Claude Code's test, with this place's limit when it sets one; a test that names its own keeps it. */
export const test = ((name: string, ...rest: unknown[]) => {
  if (LIMIT_MS === null) return (plain as unknown as (...args: unknown[]) => unknown)(name, ...rest)
  const body = rest.pop()
  return (plain as unknown as (...args: unknown[]) => unknown)(name, { timeoutMs: LIMIT_MS, ...(rest[0] as object | undefined) }, body)
}) as unknown as typeof plain
