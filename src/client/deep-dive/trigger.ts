import type { PaidSpin } from '../../protocol/round'
import type { Play, Sound } from '../audio/mixer'
import motion from '../data/motion.json' with { type: 'json' }
import presentation from '../data/presentation.json' with { type: 'json' }
import type { createMotionClock } from '../motion/clock'
import type { ReelWindow } from '../reels/window'
import { winningCells } from '../wins/highlight'

export type TriggerView = {
  clock: ReturnType<typeof createMotionClock>
  play: Play
  highlights: Pick<ReelWindow['highlights'], 'show' | 'scaleWinners'>
}

const trigger = presentation.freeSpins.trigger
const { durationMs, cues: { trigger_hit: hit } } = motion.sym_scatter.trigger

/** Created by AA-077. */
function scatterScale(age: number) {
  // Grow to the sound cue, then ease back to the settled size.
  const fraction = age <= hit ? age / hit : (durationMs - age) / (durationMs - hit)
  // Leave space between the lettering on adjacent Scatters.
  return 1 + 0.12 * Math.sin(Math.PI / 2 * fraction)
}

/** Created by AA-077. Modified by AA-085. */
export function playTrigger(
  { clock, play, highlights }: TriggerView, scatter: NonNullable<PaidSpin['scatter']>,
  kind: keyof typeof trigger.sound = 'baseGameTrigger',
) {
  const end = kind === 'retrigger' ? presentation.freeSpins.retrigger.bannerTime : durationMs + trigger.thenHold
  // One motion drives the entire group, even when the spin also paid on lines.
  highlights.show(winningCells({ lineWins: [], scatter }))
  // Callback created by AA-077. Modified by AA-085.
  const pulse = clock.play('sym_scatter', 'trigger', cue => {
    if (cue === trigger.soundOnEvent) play(trigger.sound[kind] as Sound)
  })
  let elapsed = 0
  // Callback created by AA-077. Modified by AA-085.
  return new Promise<void>(resolve => {
    // Callback created by AA-077. Modified by AA-085.
    const detach = clock.onFrame(delta => {
      elapsed += delta
      highlights.scaleWinners(scatterScale(pulse.positionMs))
      // The motion stops at durationMs. A late frame can also spend part of the hold.
      if (elapsed < end) return
      detach()
      resolve()
    })
  })
}
