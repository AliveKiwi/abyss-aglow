import { expect, test } from 'vitest'
import qa from '../../tests/fixtures/qa-forcing.json' with { type: 'json' }
import vectors from '../../tests/fixtures/test-vectors.json' with { type: 'json' }
import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }
import { scoreWindow } from './score-window'
import { buildWindow } from './window'

function baseWindow(id: string) {
  const scenario = qa.scenarios.find(example => example.id === id)
  if (!scenario || scenario.reelSet !== 'base') throw new Error(`Missing base scenario: ${id}`)
  return buildWindow(gameData.reelSets.base, scenario.stops)
}

test('seven winning lines add up to 55 credits', () => {
  const { lineWins, lineCredits } = scoreWindow(baseWindow('base_win_medium'))

  expect(lineWins.map(win => [win.line, win.pay])).toEqual([
    [1, 5], [4, 5], [7, 5], [10, 25], [12, 5], [17, 5], [20, 5],
  ])
  expect(lineCredits).toBe(55)
})

test('a clean loss has no winning lines and pays zero', () => {
  expect(scoreWindow(baseWindow('base_no_win'))).toEqual({ lineWins: [], lineCredits: 0 })
})

test('line 10 keeps the wild in the four winning Queen positions', () => {
  const { lineWins } = scoreWindow(baseWindow('base_win_medium'))

  expect(lineWins).toContainEqual({
    line: 10, symbol: 'Q', count: 4, pay: 25, positions: [[0, 1], [1, 2], [2, 1], [3, 0]],
  })
})

test('lines 1, 16 and 17 each pay for the same two Octopuses', () => {
  const pair = vectors.windowEvaluation.find(
    example => example.description === 'H1 pays from 2 of a kind',
  )!

  expect(scoreWindow(pair.window)).toEqual({ lineWins: pair.expect.lineWins, lineCredits: 15 })
})
