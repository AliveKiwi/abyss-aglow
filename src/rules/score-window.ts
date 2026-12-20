import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }
import { scoreLine } from './line-win'
import { tracePayline } from './paylines'

type ReelWindow = Parameters<typeof tracePayline>[0]

const { paylines, paytable } = gameData

export function scoreWindow(window: ReelWindow) {
  const lineWins = []
  let lineCredits = 0

  for (let line = 1; line <= paylines.length; line++) {
    const cells = tracePayline(window, paylines, line)
    const win = scoreLine(cells, paytable)
    if (win.symbol === null) continue

    lineWins.push({ line, ...win })
    lineCredits += win.pay
  }

  return { lineWins, lineCredits }
}
