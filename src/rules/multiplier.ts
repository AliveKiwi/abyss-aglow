import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }

/** Created by AA-033. */
export function advanceMultiplier(multiplierBefore: number, wildsInView: number) {
  const multiplier = multiplierBefore + wildsInView * gameData.freeSpins.multiplierStepPerWild
  return { multiplierBefore, multiplier }
}
