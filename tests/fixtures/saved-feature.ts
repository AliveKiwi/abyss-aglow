import { playFreeSpin } from '../../src/server/rounds/free'
import { playPaidSpin } from '../../src/server/rounds/paid'
import { baseStops } from './base-stops'
import { freeDraw } from './free-spin'
import { initReply } from './init'
import vectors from './test-vectors.json' with { type: 'json' }

/** Created by AA-081. Modified by AA-104. */
export function startFeature(scenario: string, lineBet = 5) {
  const session = structuredClone(initReply)
  const stops = baseStops(scenario)
  let reel = 0
  // Callback created by AA-080.
  const trigger = playPaidSpin(session, lineBet, () => stops[reel++])
  if ('error' in trigger) throw new Error(trigger.error.message)
  if (!session.round) throw new Error('Expected a free-spin award')
  return session
}

/** Created by AA-081. */
export function playFeatureTurn(session: typeof initReply, roundId: string, scenario: string) {
  const result = playFreeSpin(session, roundId, freeDraw(scenario))
  if ('error' in result) throw new Error(result.error.message)
  return result
}

/** Created by AA-054. Modified by AA-080, AA-081, AA-106. */
export function withOneFreeSpinLeft(firstSpin = 'free_two_wilds_win') {
  const session = startFeature('base_trigger_3')
  for (let turn = 1; turn <= 9; turn++) {
    playFeatureTurn(session, session.round!.id, turn === 1 ? firstSpin : 'free_no_win_no_wild')
  }
  return session
}

/** Created by AA-087. */
export function withCapPending(roundNumber: 4 | 5) {
  const vector = vectors.rounds[roundNumber - 1]
  const session = structuredClone(initReply)
  let reel = 0
  // Callback created by AA-087.
  const trigger = playPaidSpin(session, 5, () => vector.baseStops[reel++])
  if ('error' in trigger) throw new Error(trigger.error.message)
  for (const stops of vector.freeSpinStops.slice(0, -1)) {
    reel = 0
    // Callback created by AA-087.
    const turn = playFreeSpin(session, trigger.round.id, () => stops[reel++])
    if ('error' in turn) throw new Error(turn.error.message)
  }
  return session
}
