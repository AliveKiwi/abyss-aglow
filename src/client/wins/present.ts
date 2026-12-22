import type { InitReply } from '../../protocol/init'
import type { FreeSpin, PaidSpin, Round } from '../../protocol/round'
import presentation from '../data/presentation.json' with { type: 'json' }
import { winningCells } from './highlight'
import { winTier } from './tier'

/** Created by AA-072. Modified by AA-073. */
export function planWin(spin: PaidSpin | FreeSpin, round: Round, settings: InitReply['settings']) {
  const cells = winningCells(spin)
  const paid = spin.type === 'base' && round.complete
  const tier = paid ? winTier(spin.win, round.totalBet) : undefined

  if (paid && !settings.celebrateWinsBelowBet && spin.win > 0 && spin.win < round.totalBet) {
    // Keep the confirmed frames empty even if the next request fails.
    return { quiet: true, cells: new Set<number>(), ordinary: undefined, big: false }
  }

  // Callback created by AA-070. Modified by AA-071, AA-072.
  const ordinary = presentation.win.tiers.find(({ id }) => id === tier)
  // Callback created by AA-073.
  const big = presentation.bigWin.tiers.some(({ id }) => id === tier)
  return { quiet: false, cells, ordinary, big }
}
