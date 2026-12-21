import { assert, expect, test, vi } from 'vitest'
import { scriptedDraw } from '../../../tests/fixtures/paid-spin'
import qa from '../../../tests/fixtures/qa-forcing.json' with { type: 'json' }
import { trackBalance } from '../../../tests/fixtures/track-balance'
import { init } from '../http/init'
import { createSessionStore } from '../session/open'
import { requestFreeSpin, requestPaidSpin } from './requests'

/** Created by AA-041. */
function freeStops(id: string) {
  // Callback created by AA-041.
  const scenario = qa.scenarios.find(example => example.id === id)
  assert(scenario?.reelSet === 'freeSpins', `Missing free-spin scenario: ${id}`)
  return scenario.stops
}

const quiet = freeStops('free_no_win_no_wild')
const aces = freeStops('free_two_wilds_win')
const retrigger = freeStops('free_retrigger')
const fiveWilds = freeStops('free_five_wilds_line')
const nineLosses = Array<number[]>(9).fill(quiet)
const startup = { sessionToken: 'diver', gameId: 'abyss-aglow', clientVersion: '1.0.0' }

// Created by AA-041. Modified by AA-042.
test.each([
  {
    ending: 'a losing last spin',
    screens: [aces, ...nineLosses],
    remainingBefore: 1,
    last: { index: 10, win: 0 },
    capped: false, totalWin: 350, balance: 125_250,
  },
  {
    ending: 'a win after ten extra turns',
    screens: [...nineLosses, retrigger, ...nineLosses, aces],
    remainingBefore: 1,
    last: { index: 20, win: 150 },
    capped: false, totalWin: 550, balance: 125_450,
  },
  {
    ending: 'the win cap on spin 3',
    screens: [fiveWilds, fiveWilds, fiveWilds],
    remainingBefore: 8,
    last: { index: 3, win: 194_225, uncappedWin: 287_600, capReached: true },
    capped: true, totalWin: 500_000, balance: 624_900,
  },
])('settle once on $ending even if the final reply is lost', async ({
  screens, remainingBefore, last, capped, totalWin, balance,
}) => {
  const sessions = createSessionStore()
  const player = sessions.open(startup.sessionToken)
  const writes = trackBalance(player)
  const paid = await requestPaidSpin(player, 'paid', 5, scriptedDraw('base_trigger_3'))
  assert('spin' in paid)
  const roundId = paid.round.id
  expect(paid).toMatchObject({ balance: 124_900, round: { totalWin: 200 } })

  const stops = screens.flat()
  let reel = 0
  // Callback created by AA-041.
  const draw = vi.fn(() => stops[reel++])
  const history = [paid.spin]
  for (let index = 1; index < last.index; index++) {
    const reply = await requestFreeSpin(player, `free-${index}`, roundId, draw)
    assert('spin' in reply)
    expect(reply).toMatchObject({ balance: 124_900, round: { complete: false } })
    history.push(reply.spin)
  }

  expect(writes).toEqual([124_900])
  expect(player.round?.freeSpins?.remaining).toBe(remainingBefore)
  const first = await requestFreeSpin(player, 'last', roundId, draw)
  const retry = await requestFreeSpin(player, 'last', roundId, draw)
  assert('spin' in first)
  expect(retry).toStrictEqual(first)
  expect(first).toMatchObject({
    requestId: 'last', balance,
    round: {
      id: roundId, complete: true, acknowledged: false, capped, totalWin,
      freeSpins: { played: last.index, remaining: 0, featureWin: totalWin - 200 },
    },
    spin: { type: 'free', ...last },
  })

  const extra = await requestFreeSpin(player, 'extra', roundId, draw)
  expect(extra).toMatchObject({ error: { code: 'NO_ROUND_IN_PROGRESS', retryable: false } })
  expect(draw).toHaveBeenCalledTimes(stops.length)
  const resumed = init(startup, sessions)
  expect(writes).toEqual([124_900, balance])
  expect(resumed?.balance).toBe(balance)
  expect(resumed?.round).toStrictEqual({ ...first.round, spins: [...history, first.spin] })
})
