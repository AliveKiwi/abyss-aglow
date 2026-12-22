import type { Play } from '../audio/mixer'
import { createReelSounds } from '../audio/reels'
import layout from '../data/layout.json' with { type: 'json' }
import presentation from '../data/presentation.json' with { type: 'json' }
import type { createMotionClock } from '../motion/clock'
import { createAnticipation } from './anticipation'
import { createLandings } from './land'
import { normalPace, type Pace } from './pace'
import { landingAt, planStops, type Landing, type ReelResult } from './stop'
import type { ReelWindow } from './window'

/** Created by AA-059. Modified by AA-066. */
export function startAt(reel: number, elapsedMs: number, quick = false) {
  const { startStagger, windUp, accelerate, speed } = presentation.reels
  const age = elapsedMs - reel * startStagger
  if (age < 0) return
  if (!quick && age < windUp.duration) {
    return { distance: 0 - windUp.distance * age / windUp.duration, speed: 0 }
  }
  const forward = quick ? age : age - windUp.duration
  const ramp = Math.min(forward, accelerate)
  const current = speed * ramp / accelerate
  // With linear acceleration the average speed is half the current speed.
  const accelerating = (current / 2) * ramp / 1000
  const cruising = speed * (forward - ramp) / 1000
  return { distance: accelerating + cruising - (quick ? 0 : windUp.distance), speed: current }
}

/** Created by AA-059. Modified by AA-060, AA-061, AA-063, AA-064, AA-065, AA-066. */
export function createReelMotion(
  clock: ReturnType<typeof createMotionClock>,
  view: ReelWindow,
  options: { play?: Play } = {},
) {
  const anticipation = createAnticipation(view, options.play)
  const specials = createLandings(clock, view)
  const sounds = createReelSounds(options.play)
  const { strips, cells } = view
  let pace = normalPace
  let elapsed = 0
  let detach: (() => void) | undefined
  const origin = Array<number>(strips.length).fill(0)

  let landings: Landing[] | undefined
  let complete: (() => void) | undefined

  /** Created by AA-059. Modified by AA-060, AA-061, AA-063, AA-064, AA-065, AA-066. */
  function frame(deltaMs: number) {
    elapsed += deltaMs
    for (const [i, strip] of strips.entries()) {
      const step = startAt(i, elapsed, pace.quick)
      if (!step) continue
      if (!strip.layer.visible) {
        for (const cell of cells) if (cell.reel === i) cell.sprite.visible = false
        strip.layer.visible = true
      }
      const landing = landings?.[i]
      if (landings && landing?.holdAt !== undefined && !landing.hit && elapsed >= landing.holdAt) {
        const age = elapsed - landing.holdAt
        anticipation.show(i, landings, age)
        step.distance += (landing.approachSpeed - step.speed) * age / 1000
        step.speed = landing.approachSpeed
      }
      // Moving a picture down brings an earlier strip index into the top row.
      const cellsDown = step.distance / layout.landscape.reels.cell
      if (!landing || elapsed < landing.brakeAt) {
        strip.roll(origin[i] - cellsDown, step.speed)
        continue
      }
      if (landing.settled) continue
      if (!landing.seated) {
        // A slow frame may cross both the blurred approach and the impact.
        strip.roll(origin[i] - cellsDown, step.speed)
        strip.reseat(landingAt(landing, landing.brakeAt).top)
        landing.seated = true
      }
      const point = landingAt(landing, elapsed)
      strip.roll(point.top, point.speed)
      if (!landing.hit && elapsed >= landing.impact) {
        if (landing.holdAt !== undefined) anticipation.end()
        landing.hit = true
        sounds.impact(i, specials.hit(i, landing.column, elapsed - landing.impact))
      }
      if (elapsed >= landing.settleAt) {
        strip.stop()
        landing.settled = true
      }
    }
    if (landings && elapsed >= landings.at(-1)!.settleAt) {
      detach?.()
      for (const [i, landing] of landings.entries()) origin[i] = landing.target
      complete?.()
    }
  }

  /** Created by AA-059. Modified by AA-063, AA-064, AA-066. */
  function start(selected: Pace = normalPace) {
    pace = selected
    specials.reset()
    sounds.start()
    elapsed = 0
    frame(0)
    detach = clock.onFrame(frame)
  }

  /** Created by AA-059. Modified by AA-061, AA-063, AA-065. */
  function cancel() {
    anticipation.end()
    sounds.stop()
    landings = undefined
    complete = undefined
    detach?.()
    for (const strip of strips) {
      strip.stop()
      strip.layer.visible = false
    }
    for (const cell of cells) cell.sprite.visible = true
  }

  /** Created by AA-059. Modified by AA-061, AA-065, AA-066. */
  function finish(spin: ReelResult) {
    landings = planStops(spin, elapsed, view.set, pace)
    // Callback created by AA-061.
    return new Promise<void>(resolve => {
      complete = resolve
      frame(0)
    })
  }

  return { start, cancel, finish }
}
