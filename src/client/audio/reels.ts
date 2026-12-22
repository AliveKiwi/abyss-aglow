import type { Play, Stop } from './mixer'

const stops = ['reel_stop_1', 'reel_stop_2', 'reel_stop_3', 'reel_stop_4', 'reel_stop_5'] as const

/** Created by AA-063. */
export function createReelSounds(play?: Play) {
  let endLoop: Stop | undefined

  /** Created by AA-063. */
  function start() {
    play?.('ui_spin')
    endLoop = play?.('reel_spin_loop')
  }

  /** Created by AA-063. */
  function stop() {
    endLoop?.()
    endLoop = undefined
  }

  /** Created by AA-063. */
  function impact(reel: number) {
    play?.(stops[reel])
    if (reel === stops.length - 1) stop()
  }

  return { start, impact, stop }
}
