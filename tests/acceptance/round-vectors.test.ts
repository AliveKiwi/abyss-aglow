import { expect, test } from 'vitest'
import gameData from '../../src/game-data/abyss-aglow.math.json' with { type: 'json' }
import { resolveFreeSpin, startFreeSpins } from '../../src/rules/free-spins'
import { resolvePaidSpin } from '../../src/rules/paid-spin'
import vectors from '../fixtures/test-vectors.json' with { type: 'json' }

const { lineBetLevels, defaultLineBetIndex } = gameData.bet
const lineBet = lineBetLevels[defaultLineBetIndex]

/** Created by AA-039. */
function playAt<T>(label: string, play: () => T) {
  try {
    return play()
  } catch (cause) {
    throw new Error(`${label} failed`, { cause })
  }
}

// Created by AA-039.
test('the handoff supplies all six scripted rounds', () => {
  expect(vectors.rounds).toHaveLength(6)
})

for (const [roundIndex, round] of vectors.rounds.entries()) {
  const name = `Round ${roundIndex + 1}`

  // Created by AA-039.
  test(`${name} — ${round.description}`, () => {
    const { spins, freeSpinsPlayed, finalMultiplier, totalWin, capped } = round.expect
    const start = `${name}, spin 0`
    // Callback created by AA-039.
    const { paid, initial } = playAt(start, () => {
      const { wildPositions, scatterPositions, ...paid } = resolvePaidSpin(round.baseStops, gameData.reelSets.base)
      return { paid, initial: startFreeSpins(paid, lineBet) }
    })
    expect(paid, start).toStrictEqual(spins[0])

    let state = initial
    let awarded = spins[0].freeSpinsAwarded
    let featureWin = 0
    expect(state, start).toStrictEqual({
      lineBet, totalWin: spins[0].win,
      freeSpins: { awarded, played: 0, remaining: awarded, multiplier: 1, featureWin },
    })

    for (const [offset, stops] of round.freeSpinStops.entries()) {
      const index = offset + 1
      const label = `${name}, spin ${index}`
      const expected = spins[index]
      // Callback created by AA-039.
      const { spin, next } = playAt(label, () => resolveFreeSpin(stops, state))
      const { wildPositions, scatterPositions, ...free } = spin
      expect(free, label).toStrictEqual({ ...expected, index, multiplierBefore: spins[offset].multiplier })

      awarded += expected.freeSpinsAwarded
      featureWin += expected.win
      const complete = index === spins.length - 1
      expect(next, label).toStrictEqual({
        lineBet, totalWin: spins[0].win + featureWin, capped: complete && capped, complete,
        freeSpins: {
          awarded, played: index, remaining: expected.freeSpinsRemaining,
          multiplier: expected.multiplier, featureWin,
        },
      })
      state = next
    }

    const end = `${name}, after spin ${round.freeSpinStops.length}`
    expect(spins, end).toHaveLength(round.freeSpinStops.length + 1)
    expect(state, end).toMatchObject({
      totalWin, capped, complete: true,
      freeSpins: { played: freeSpinsPlayed, multiplier: finalMultiplier, remaining: 0 },
    })
  })
}
