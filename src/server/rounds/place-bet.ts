import gameData from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import { totalStake } from '../../rules/bet'
import { drawStops, type IntegerDraw } from './stops'

const messages = {
  INVALID_BET: 'Invalid line bet.',
  INSUFFICIENT_FUNDS: 'Not enough balance for this bet.',
  ROUND_IN_PROGRESS: 'A round is already in progress.',
}

/** Created by AA-024. Modified by AA-026. */
export function rejectBet(code: keyof typeof messages) {
  return { error: { code, message: messages[code], retryable: false } } as const
}

/** Created by AA-024. */
export function placeBet(session: { balance: number }, lineBet: number, draw?: IntegerDraw) {
  let totalBet: number
  try {
    totalBet = totalStake(lineBet)
  } catch (error) {
    if (!(error instanceof RangeError)) throw error
    return rejectBet('INVALID_BET')
  }

  if (session.balance < totalBet) return rejectBet('INSUFFICIENT_FUNDS')

  const stops = drawStops(gameData.reelSets.base, draw)
  session.balance -= totalBet
  return { balance: session.balance, totalBet, stops }
}
