import { playFreeSpin } from '../../src/server/rounds/free'
import { playPaidSpin } from '../../src/server/rounds/paid'
import { baseStops } from './base-stops'
import { freeDraw } from './free-spin'
import { initReply } from './init'

/** Created by AA-081. */
export function startFeature(scenario: string) {
  const session = structuredClone(initReply)
  const stops = baseStops(scenario)
  let reel = 0
  // Callback created by AA-080.
  const trigger = playPaidSpin(session, 5, () => stops[reel++])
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

/** Created by AA-054. Modified by AA-080, AA-081. */
export function withOneFreeSpinLeft() {
  const session = startFeature('base_trigger_3')
  for (let turn = 1; turn <= 9; turn++) {
    playFeatureTurn(session, session.round!.id, turn === 1 ? 'free_two_wilds_win' : 'free_no_win_no_wild')
  }
  return session
}
