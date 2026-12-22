import { playFreeSpin } from '../../src/server/rounds/free'
import { playPaidSpin } from '../../src/server/rounds/paid'
import { baseStops } from './base-stops'
import { freeDraw } from './free-spin'
import { initReply } from './init'

/** Created by AA-054. Modified by AA-080. */
export function withOneFreeSpinLeft() {
  const session = { ...initReply }
  const stops = baseStops('base_trigger_3')
  let reel = 0
  // Callback created by AA-080.
  const trigger = playPaidSpin(session, 5, () => stops[reel++])
  if ('error' in trigger) throw new Error(trigger.error.message)
  for (let turn = 1; turn <= 9; turn++) {
    const draw = freeDraw(turn === 1 ? 'free_two_wilds_win' : 'free_no_win_no_wild')
    const result = playFreeSpin(session, trigger.round.id, draw)
    if ('error' in result) throw new Error(result.error.message)
  }
  return session
}
