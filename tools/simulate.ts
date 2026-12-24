import gameData from '../src/game-data/abyss-aglow.math.json' with { type: 'json' }
import { resolveFreeSpin, startFreeSpins } from '../src/rules/free-spins'
import { resolvePaidSpin } from '../src/rules/paid-spin'
import { drawStops, type IntegerDraw } from '../src/server/rounds/stops'

const { base, freeSpins } = gameData.reelSets
const { lineBetLevels, defaultLineBetIndex } = gameData.bet
const lineBet = lineBetLevels[defaultLineBetIndex]

/** Repeatable 32-bit draws for offline simulation only. Created by AA-121. */
export function seededDraw(seed: number): IntegerDraw {
  const range = 2 ** 32
  if (!Number.isInteger(seed) || seed < 0 || seed >= range) {
    throw new RangeError('Expected an unsigned 32-bit seed')
  }
  let state = seed

  /** Step through 32-bit states and mix each with MurmurHash3's fmix32. Created by AA-121. */
  function nextWord() {
    state = (state + 0x9e3779b9) >>> 0
    let value = Math.imul(state ^ (state >>> 16), 0x85ebca6b)
    value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35)
    return (value ^ (value >>> 16)) >>> 0
  }

  /** Created by AA-121. */
  return function draw(maxExclusive) {
    if (!Number.isInteger(maxExclusive) || maxExclusive < 1 || maxExclusive > range) {
      throw new RangeError('Invalid reel length')
    }
    // Drop the last partial group so each stop has equally many possible inputs.
    const limit = range - range % maxExclusive
    let value = nextWord()
    while (value >= limit) value = nextWord()
    return value % maxExclusive
  }
}

/**
 * One stake per paid spin. Returns and event rates are unrounded ratios.
 * Created by AA-121. Modified by AA-122.
 */
export function simulate(rounds: number, draw: IntegerDraw, onProgress?: (completed: number) => void) {
  if (!Number.isSafeInteger(rounds) || rounds <= 0) throw new RangeError('Expected a positive whole round count')

  const interval = Math.ceil(rounds / 10)
  let baseLineCredits = 0
  let baseScatterCredits = 0
  let freeSpinCredits = 0
  let freeSpinsPlayed = 0
  let hits = 0
  let triggers = 0

  for (let i = 0; i < rounds; i++) {
    // The previous round, including any retriggers, is complete before the next draw.
    if (i > 0 && i % interval === 0) onProgress?.(i)
    const paid = resolvePaidSpin(drawStops(base, draw), base)
    const scatter = paid.scatter?.pay ?? 0
    baseLineCredits += paid.win - scatter
    baseScatterCredits += scatter
    if (paid.win > 0) hits++

    if (paid.freeSpinsAwarded === 0) continue
    triggers++
    let state = startFreeSpins(paid, lineBet)
    while (state.freeSpins?.remaining) {
      const { spin, next } = resolveFreeSpin(drawStops(freeSpins, draw), state)
      freeSpinsPlayed++
      freeSpinCredits += spin.win
      state = next
    }
  }
  onProgress?.(rounds)

  const stakeCredits = rounds * gameData.bet.lines
  const totalWinCredits = baseLineCredits + baseScatterCredits + freeSpinCredits
  return {
    rounds, stakeCredits, freeSpinsPlayed, baseLineCredits, baseScatterCredits,
    freeSpinCredits, totalWinCredits, hits, triggers,
    baseLineRtp: baseLineCredits / stakeCredits,
    baseScatterRtp: baseScatterCredits / stakeCredits,
    freeSpinRtp: freeSpinCredits / stakeCredits,
    rtp: totalWinCredits / stakeCredits,
    hitRate: hits / rounds,
    triggerRate: triggers / rounds,
  }
}
