import gameData from '../../src/game-data/abyss-aglow.math.json' with { type: 'json' }
import type { InitReply } from '../../src/protocol/init'

const { lines, lineBetLevels, defaultLineBetIndex } = gameData.bet
const { id, mathVersion, theoreticalRtp } = gameData.game

export const initReply: InitReply = {
  sessionId: 's-1',
  currency: { code: 'USD', symbol: '$', minorUnits: 2, symbolBefore: true },
  balance: 125_000,
  bet: { lines, lineBetLevels, defaultLineBetIndex },
  math: { id, version: mathVersion, rtp: theoreticalRtp },
  settings: {
    minSpinTimeMs: 0,
    autoplayAllowed: true,
    quickSpinAllowed: true,
    slamStopAllowed: true,
    celebrateWinsBelowBet: true,
  },
  round: null,
}
