import type { Play, SceneTrack } from '../audio/mixer'
import motion from '../data/motion.json' with { type: 'json' }
import type { createMotionClock } from '../motion/clock'
import type { ReelWindow } from '../reels/window'
import { hudValues, type Feature, type HudView } from './hud'

export type TransitionView = {
  reduced?: { active: boolean }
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

/** Created by AA-079. Modified by AA-080, AA-088, AA-095, AA-108. */
export function playTransition(view: TransitionView, next: 'base' | Feature) {
  const returning = next === 'base'
  const direction = returning ? 'surface' : 'dive'
  const reduced = view.reduced?.active
  const timing = motion.transition[direction]
  const durationMs = reduced ? 300 : timing.durationMs
  const covered = reduced ? 150 : timing.cues.covered
  const stop = view.play(returning ? 'fs_outro_surface' : 'fs_intro_dive')
  let elapsed = 0
  // A slow frame can hold the fully covered picture while the scene changes.
  let drawnAt = 0

  /** Created by AA-108. */
  function draw(at = drawnAt) {
    drawnAt = at
    const opacity = at < covered ? at / covered : (durationMs - at) / (durationMs - covered)
    view.draw(opacity, reduced ? 0.5 : at / durationMs)
  }

  /** Created by AA-079. Modified by AA-080, AA-088, AA-095, AA-108. */
  function swap() {
    draw(covered)
    changeScene(view, next)
  }

  // Callback created by AA-079. Modified by AA-088, AA-095, AA-108.
  return new Promise<void>(resolve => {
    // Callback created by AA-079. Modified by AA-088, AA-095, AA-108.
    const detach = view.clock.onFrame(delta => {
      const previous = elapsed
      elapsed = Math.min(durationMs, elapsed + delta)
      if (previous < covered && elapsed >= covered) {
        swap()
        if (elapsed < durationMs) return
      }
      draw(elapsed)
      if (elapsed < durationMs) return
      detach()
      if (returning) stop?.()
      resolve()
    }, draw)
  })
}
