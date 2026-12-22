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

/** Created by AA-079. Modified by AA-080. */
export function playDive(view: TransitionView, feature: Feature) {
  const { durationMs, cues: { covered } } = motion.transition.dive
  let justCovered = false
  view.play('fs_intro_dive')
  // Callback created by AA-079. Modified by AA-080.
  const dive = view.clock.play('transition', 'dive', cue => {
    if (cue !== presentation.freeSpins.intro.swapOnEvent) return
    // A slow frame can cross the marker without landing exactly on it.
    justCovered = true
    view.draw(1, covered / durationMs)
    changeScene(view, feature)
  })
  // Callback created by AA-079.
  return new Promise<void>(resolve => {
    // Callback created by AA-079.
    const detach = view.clock.onFrame(() => {
      const t = dive.positionMs
      if (justCovered && t < durationMs) {
        justCovered = false
        return
      }
      const opacity = t < covered ? t / covered : (durationMs - t) / (durationMs - covered)
      view.draw(opacity, t / durationMs)
      if (t < durationMs) return
      detach()
      resolve()
    })
  })
}
