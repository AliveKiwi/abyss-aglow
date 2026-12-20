import type { tracePayline } from './paylines'

type Line = Readonly<ReturnType<typeof tracePayline>>
type Paytable = Record<string, Partial<Record<number, number>>>

const noWin = Object.freeze({
  symbol: null,
  count: 0,
  pay: 0,
  positions: Object.freeze([]),
})

export function scoreLine(cells: Line, paytable: Paytable) {
  if (cells.length === 0) return noWin

  const symbol = cells[0].symbol
  let count = 0
  for (const cell of cells) {
    if (cell.symbol !== symbol) break
    count++
  }

  const pay = paytable[symbol]?.[count]
  if (!pay) return noWin

  const positions = cells.slice(0, count).map(cell => cell.position)
  return { symbol, count, pay, positions }
}
