import type { InitReply } from '../../protocol/init'
import type { FreeSpin, PaidSpin, Round } from '../../protocol/round'
import presentation from '../data/presentation.json' with { type: 'json' }
import { winningCells } from './highlight'
import { winTier } from './tier'

/** Created by AA-072. Modified by AA-073, AA-084. */
export function planWin(spin: PaidSpin | FreeSpin, round: Round, settings: InitReply['settings']) {
  const cells = winningCells(spin)
  const tier = spin.type === 'free' || round.complete ? winTier(spin.win, round.totalBet) : undefined

  if (!settings.celebrateWinsBelowBet && tier === 'small' && !round.capped) {
    // Keep the confirmed frames empty even if the next request fails.
    return { quiet: true, cells: new Set<number>(), ordinary: undefined, big: false }
  }

  // Callback created by AA-073.
  const big = presentation.bigWin.tiers.some(({ id }) => id === tier)
  // Deep Dive reserves Big Win for the whole round at the outro.
  const ordinaryTier = spin.type === 'free' && big ? 'large' : tier
  // Callback created by AA-070. Modified by AA-071, AA-072, AA-084.
  const ordinary = presentation.win.tiers.find(({ id }) => id === ordinaryTier)
  return { quiet: false, cells, ordinary, big: spin.type === 'base' && big }
}
