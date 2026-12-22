import type { Play, Sound, Stop } from './mixer'

const stops = ['reel_stop_1', 'reel_stop_2', 'reel_stop_3', 'reel_stop_4', 'reel_stop_5'] as const

/** Created by AA-063. Modified by AA-064, AA-067. */
export function createReelSounds(play?: Play) {
  let endLoop: Stop | undefined
  let sharedHit = false

  /** Created by AA-063. Modified by AA-067. */
  function start() {
    sharedHit = false
    play?.('ui_spin')
    endLoop = play?.('reel_spin_loop')
  }

  /** Created by AA-063. */
  function stop() {
    endLoop?.()
    endLoop = undefined
  }

  /** Created by AA-063. Modified by AA-064, AA-067. */
  function impact(reel: number, special?: Sound, slam = false) {
    if (slam && !sharedHit) {
      play?.('reel_stop_all')
      sharedHit = true
    }
    if (special) play?.(special)
    else if (!slam) play?.(stops[reel])
    if (reel === stops.length - 1) stop()
  }

  return { start, impact, stop }
}
