import { expect, test } from 'vitest'
import math from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import { infoPages } from './info'

// Created by AA-093.
test('Info includes every numbered path, both special symbols, cap and return', () => {
  const pages = infoPages({ lineBet: 5, totalBet: 100 })
  const text = JSON.stringify(pages)
  for (const phrase of ['except SCATTER', 'Lure Multiplier', '25 more free spins', '5,000', '96.06%']) {
    expect.soft(text).toContain(phrase)
  }
  const paths = pages.flatMap(
    // Callback created by AA-093.
    page => page.lines ?? [])
  expect(paths).toHaveLength(20)
  expect(paths[3]).toEqual({ number: 4, rows: [0, 1, 2, 1, 0] })
  for (const [i, path] of paths.entries()) {
    expect(path).toEqual({ number: i + 1, rows: math.paylines[i] })
  }
})

// Created by AA-093.
test('opening Info again uses the selected line bet', () => {
  expect(infoPages({ lineBet: 5, totalBet: 100 })[0].pays?.WD[2]).toBe(50)
  expect(infoPages({ lineBet: 10, totalBet: 200 })[0].pays?.WD[2]).toBe(100)
})
