import type { PaidSpin } from '../../protocol/round'
import layout from '../data/layout.json' with { type: 'json' }
import presentation from '../data/presentation.json' with { type: 'json' }
import type { createMotionClock } from '../motion/clock'
import type { ReelWindow } from './window'

/** Created by AA-059. */
export function startAt(reel: number, elapsedMs: number) {
  const { startStagger, windUp, accelerate, speed } = presentation.reels
  const age = elapsedMs - reel * startStagger
  if (age < 0) return
  if (age < windUp.duration) {
    return { distance: 0 - windUp.distance * age / windUp.duration, speed: 0 }
  }
  const forward = age - windUp.duration
  const ramp = Math.min(forward, accelerate)
  const current = speed * ramp / accelerate
  // With linear acceleration the average speed is half the current speed.
  const accelerating = (current / 2) * ramp / 1000
  const cruising = speed * (forward - ramp) / 1000
  return { distance: accelerating + cruising - windUp.distance, speed: current }
}

/** Created by AA-059. Modified by AA-060. */
export function createReelMotion(clock: ReturnType<typeof createMotionClock>, view: ReelWindow) {
  const { strips, cells } = view
  let elapsed = 0
  let detach: (() => void) | undefined
  let origin = Array<number>(strips.length).fill(0)

  /** Created by AA-059. Modified by AA-060. */
  function frame(deltaMs: number) {
    elapsed += deltaMs
    for (const [i, strip] of strips.entries()) {
      const step = startAt(i, elapsed)
      if (!step) continue
      if (!strip.layer.visible) {
        for (const cell of cells) if (cell.reel === i) cell.sprite.visible = false
        strip.layer.visible = true
      }
      // Moving a picture down brings an earlier strip index into the top row.
      const cellsDown = step.distance / layout.landscape.reels.cell
      strip.roll(origin[i] - cellsDown, step.speed)
    }
  }

  /** Created by AA-059. */
  function start() {
    elapsed = 0
    frame(0)
    detach = clock.onFrame(frame)
  }

  /** Created by AA-059. */
  function cancel() {
    detach?.()
    for (const strip of strips) {
      strip.stop()
      strip.layer.visible = false
    }
    for (const cell of cells) cell.sprite.visible = true
  }

  /** Created by AA-059. */
  function finish(spin: Pick<PaidSpin, 'stops'>) {
    origin = spin.stops
    cancel()
  }

  return { start, cancel, finish }
}
