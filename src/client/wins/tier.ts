import presentation from '../data/presentation.json' with { type: 'json' }

// Compare the highest minimum first, without reordering the shared settings.
// Callback created by AA-070.
const tiers = [...presentation.win.tiers, ...presentation.bigWin.tiers].sort((a, b) => b.minBet - a.minBet)

/** Created by AA-070. */
export function winTier(win: number, totalBet: number) {
  if (!Number.isSafeInteger(win) || win < 0 || !Number.isSafeInteger(totalBet) || totalBet <= 0) {
    throw new RangeError('Expected a non-negative win and positive bet in integer minor units')
  }
  if (win === 0) return 'none'
  for (const { id, minBet } of tiers) {
    if (win >= minBet * totalBet) return id
  }
  throw new Error('No tier configured for this win')
}
