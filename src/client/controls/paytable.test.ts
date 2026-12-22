import { expect, test } from 'vitest'
import { displayPays } from './paytable'

// Award columns follow the matching symbol counts in the public math sheet.
const rates = {
  WD: [10, 100, 500, 2000], H1: [5, 50, 200, 1000],
  H2: [40, 120, 500], H3: [25, 80, 300], H4: [20, 60, 200],
  A: [10, 40, 150], K: [10, 30, 125], Q: [5, 25, 100],
  J: [5, 20, 100], TEN: [5, 15, 75],
}

for (const [lineBet, totalBet] of [[1, 20], [5, 100], [500, 10000]]) {
  // Created by AA-092.
  test(`every award at ${lineBet}¢ per line`, () => {
    const pays = displayPays({ lineBet, totalBet })
    expect(Object.keys(pays)).toEqual([...Object.keys(rates), 'SC'])
    for (const [symbol, values] of Object.entries(rates)) {
      const expected: Record<number, number> = {}
      const firstMatch = values.length === 4 ? 2 : 3
      for (const [i, rate] of values.entries()) expected[firstMatch + i] = rate * lineBet
      expect(pays[symbol], symbol).toEqual(expected)
    }
    expect(pays.SC).toEqual({ 3: 2 * totalBet, 4: 10 * totalBet, 5: 50 * totalBet })
  })
}

// Created by AA-092.
test('reopening after a bet change refreshes amounts without changing the first table', () => {
  const bet = { lineBet: 5, totalBet: 100 }
  const first = displayPays(bet)
  bet.lineBet = 10
  bet.totalBet = 200
  expect(displayPays(bet).SC[3]).toBe(400)
  expect(first.SC[3]).toBe(200)
  expect(first.WD[2]).toBe(50)
})
