import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }

/** Created by AA-013. */
export function totalStake(lineBet: number) {
  const { lines, lineBetLevels } = gameData.bet
  if (!lineBetLevels.includes(lineBet)) {
    throw new RangeError('Invalid line bet')
  }

  return lineBet * lines
}
