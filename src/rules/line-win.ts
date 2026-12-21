import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }
import type { tracePayline } from './paylines'

type Line = Readonly<ReturnType<typeof tracePayline>>
type Paytable = Record<string, Partial<Record<number, number>>>

const { wild, scatter } = gameData

const noWin = Object.freeze({
  symbol: null,
  count: 0,
  pay: 0,
  positions: Object.freeze([]),
})

/** Created by AA-018. */
function scoreAs(cells: Line, paytable: Paytable, symbol: string) {
  let count = 0
  for (const cell of cells) {
    if (cell.symbol !== symbol && cell.symbol !== wild.symbol) break
    count++
  }

  const pay = paytable[symbol]?.[count]
  if (!pay) return noWin

  // Callback created by AA-017.
  const positions = cells.slice(0, count).map(cell => cell.position)
  return { symbol, count, pay, positions }
}

/** Created by AA-017. Modified by AA-018. */
export function scoreLine(cells: Line, paytable: Paytable) {
  const first = cells[0]?.symbol
  if (!first || first === scatter.symbol) return noWin
  if (first !== wild.symbol) return scoreAs(cells, paytable, first)

  const wildOnly = scoreAs(cells, paytable, wild.symbol)
  // Callback created by AA-018.
  const target = cells.find(cell => cell.symbol !== wild.symbol)?.symbol
  if (!target || !wild.substitutesFor.includes(target)) return wildOnly

  const substituted = scoreAs(cells, paytable, target)
  return substituted.pay >= wildOnly.pay ? substituted : wildOnly
}
