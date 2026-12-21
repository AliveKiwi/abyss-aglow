import { expect, test } from 'vitest'
import { allowedImport, sourceImports } from './check-imports'

// Created by AA-005. Modified by AA-029 (new cases).
test.each([
  ['src/client/main.ts', '../server/address'],
  ['src/client/main.ts', './app/../../server/address'],
  ['src/client/main.ts', 'node:fs'],
  ['src/client/main.ts', 'src/server/address'],
  ['src/server/main.ts', 'reference/handoff/data.json'],
  ['src/server/main.ts', './http/forced-stops.ts'],
  ['src/server/http/server.ts', './forced-stops'],
  ['src/server/http/forced-stops.ts', '../../../tests/fixtures/qa-forcing.json'],
  ['src/protocol/reply.ts', '../server/address'],
  ['src/rules/score.ts', 'pixi.js'],
  ['src/client/app/title.ts', '../../rules/score'],
  ['src/rules/score.ts', '../client/app/title'],
  ['src/rules/score.ts', '../server/address'],
  ['src/server/main.ts', '../../../studio/data.json'],
  ['src/server/main.ts', '../../reference/handoff/math/data.json'],
])('%s must reject %s', (file, specifier) => {
  expect(allowedImport(file, specifier)).toBe(false)
})

// Created by AA-005. Modified by AA-029 (new cases).
test.each([
  ['src/client/main.ts', './app/title'],
  ['src/client/main.ts', 'pixi.js'],
  ['src/client/session/api.ts', '../../protocol/reply'],
  ['src/client/main.ts', '../game-data/abyss-aglow.math.json'],
  ['src/server/main.ts', '../rules/score'],
  ['src/server/main.ts', '../protocol/reply'],
  ['src/server/http/forced-stops.test.ts', './forced-stops'],
  ['src/rules/score.ts', '../game-data/abyss-aglow.math.json'],
  ['src/rules/score.test.ts', '../../tests/fixtures/test-vectors.json'],
])('%s may import %s', (file, specifier) => {
  expect(allowedImport(file, specifier)).toBe(true)
})

// Created by AA-005.
test('the actual source respects the import boundaries', () => {
  const imports = sourceImports()
  expect(imports.length).toBeGreaterThan(0)
  // Callback created by AA-005.
  expect(imports.filter(({ file, specifier }) => !allowedImport(file, specifier))).toEqual([])
})
