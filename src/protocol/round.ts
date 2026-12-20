type Position = readonly [reel: number, row: number]

/** pay is in credits. Each amount and the spin's win are in minor units. */
export type PaidSpin = {
  type: 'base'
  stops: number[]
  window: string[][]
  wildPositions: Position[]
  scatterPositions: Position[]
  multiplier: number
  lineWins: {
    line: number
    symbol: string
    count: number
    positions: Position[]
    pay: number
    amount: number
  }[]
  scatter: {
    count: number
    positions: Position[]
    payTotalBets: number
    pay: number
    amount: number
  } | null
  win: number
  freeSpinsAwarded: number
}

export type Round = {
  id: string
  lineBet: number
  totalBet: number
  complete: boolean
  acknowledged: boolean
  totalWin: number
  capped: boolean
  freeSpins: {
    awarded: number
    played: number
    remaining: number
    multiplier: number
    featureWin: number
  } | null
}

/** The session keeps the same round fields plus the spins needed to resume it. */
export type SavedRound = Round & { spins: PaidSpin[] }
