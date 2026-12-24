import { expect, test } from 'vitest'
import { evaluate, healthy, storageLevel, type State } from './monitor'

const ok = { page: true, health: true, days: 31, bytes: 10_000 }

// Created by AA-137.
test('a working page cannot hide a broken API or a guest cookie', () => {
  expect(healthy('/api/health', 200, '{"ok":true}', false)).toBe(true)
  expect(healthy('/api/health', 503, '{"ok":true}', false)).toBe(false)
  expect(healthy('/api/health', 200, '{"ok":true,"other":0}', false)).toBe(false)
  expect(healthy('/api/health', 200, '{"ok":"true"}', false)).toBe(false)
  expect(healthy('/api/health', 200, '{"ok":true}', true)).toBe(false)
  expect(healthy('/', 200, '<p>maintenance</p>', false)).toBe(false)
})

// Created by AA-137.
test('two failed probes alert once, a good API clears it once', () => {
  const state: State = {}
  const down = { ...ok, health: false }
  expect(evaluate(state, down)).toEqual([])
  expect(evaluate(state, down)).toEqual(['Alert · API'])
  expect(evaluate(state, down)).toEqual([])
  expect(evaluate(state, ok)).toEqual(['Recovered · API'])
  expect(evaluate(state, ok)).toEqual([])
})

// Created by AA-137.
test('missing telemetry stays unknown, high storage and a short certificate alert immediately', () => {
  expect(storageLevel([])).toBeUndefined()
  expect(storageLevel([{max: { storedBytes: 2e9 }}, {max: {storedBytes: 2e9}}])).toBe(4e9)
  expect(evaluate({}, { ...ok, days: 14, bytes: 4e9 })).toEqual(['Alert · TLS', 'Alert · storage'])
  const state: State = {}
  evaluate(state, { ...ok, bytes: 4e9 })
  expect(evaluate(state, { ...ok, bytes: undefined })).not.toContain('Recovered · storage')
  expect(evaluate(state, ok)).toContain('Recovered · storage')
})
