import gameData from '../../game-data/abyss-aglow.math.json' with { type: 'json' }

/** Created by AA-007. */
export function getPublicConfig() {
  const { lines, lineBetLevels, defaultLineBetIndex } = gameData.bet
  const { id, mathVersion, theoreticalRtp } = gameData.game

  return {
    bet: { lines, lineBetLevels: [...lineBetLevels], defaultLineBetIndex },
    math: { id, version: mathVersion, rtp: theoreticalRtp },
  }
}
