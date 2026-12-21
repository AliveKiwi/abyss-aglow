type Position = readonly [reel: number, row: number]

/** pay and multipliedPay are in credits. Each amount and the spin's win are in minor units. */
type Award = {
  count: number
  positions: Position[]
  pay: number
  amount: number
}

type LineWin = Award & { line: number, symbol: string }
type ScatterWin = Award & { payTotalBets: number }

type SpinDetails = {
  stops: number[]
  window: string[][]
  wildPositions: Position[]
  scatterPositions: Position[]
  multiplier: number
  win: number
  freeSpinsAwarded: number
}

export type PaidSpin = SpinDetails & {
  type: 'base'
  lineWins: LineWin[]
  scatter: ScatterWin | null
}

export type FreeSpin = SpinDetails & {
  type: 'free'
  index: number
  multiplierBefore: number
  lineWins: (LineWin & { multipliedPay: number })[]
  scatter: (ScatterWin & { multipliedPay: number }) | null
  capReached?: true
  uncappedWin?: number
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
export type SavedRound = Round & { spins: (PaidSpin | FreeSpin)[] }
