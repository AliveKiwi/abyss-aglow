import type { Play, SceneTrack } from '../audio/mixer'
import motion from '../data/motion.json' with { type: 'json' }
import presentation from '../data/presentation.json' with { type: 'json' }
import type { createMotionClock } from '../motion/clock'
import type { ReelWindow } from '../reels/window'
import { hudValues, type Feature, type HudView } from './hud'

export type TransitionView = {
  clock: ReturnType<typeof createMotionClock>
  reels: Pick<ReelWindow, 'selectScene'>
  hud?: HudView
  prepare: () => Promise<boolean>
  play: Play
  music: (track: SceneTrack) => void
  draw: (opacity: number, progress: number) => void
}

/** Created by AA-079. Modified by AA-080. */
export function changeScene(view: TransitionView, next: 'base' | Feature) {
  view.reels.selectScene(next === 'base' ? 'base' : 'freeSpins')
  view.music(next === 'base' ? 'mus_base_loop' : 'mus_freespins_loop')
  if (next === 'base') view.hud?.hide()
  else view.hud?.show(hudValues(next))
}

/** Created by AA-079. Modified by AA-080, AA-088. */
export function playTransition(view: TransitionView, next: 'base' | Feature) {
  const returning = next === 'base'
  const panel = returning ? presentation.freeSpins.outro : presentation.freeSpins.intro
  const direction = returning ? 'surface' : 'dive'
  const { durationMs, cues: { covered } } = motion.transition[direction]
  let justCovered = false
  const stop = view.play(returning ? 'fs_outro_surface' : 'fs_intro_dive')
  // Callback created by AA-079. Modified by AA-080, AA-088.
  const animation = view.clock.play('transition', direction, cue => {
    if (cue !== panel.swapOnEvent) return
    // A slow frame can cross the marker without landing exactly on it.
    justCovered = true
    view.draw(1, covered / durationMs)
    changeScene(view, next)
  })
  // Callback created by AA-079. Modified by AA-088.
  return new Promise<void>(resolve => {
    // Callback created by AA-079. Modified by AA-088.
    const detach = view.clock.onFrame(() => {
      const t = animation.positionMs
      if (justCovered && t < durationMs) {
        justCovered = false
        return
      }
      const opacity = t < covered ? t / covered : (durationMs - t) / (durationMs - covered)
      view.draw(opacity, t / durationMs)
      if (t < durationMs) return
      detach()
      if (returning) stop?.()
      resolve()
    })
  })
}
