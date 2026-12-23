import type { Play } from '../audio/mixer'
import { createReelSounds } from '../audio/reels'
import layout from '../data/layout.json' with { type: 'json' }
import presentation from '../data/presentation.json' with { type: 'json' }
import type { createMotionClock } from '../motion/clock'
import { createAnticipation } from './anticipation'
import { createLandings } from './land'
import { normalPace, type Pace } from './pace'
import { slamRemaining } from './slam'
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

/** Created by AA-059. Modified by AA-060, AA-061, AA-063, AA-064, AA-065, AA-066, AA-067, AA-082, AA-095, AA-117. */
export function createReelMotion(
  clock: ReturnType<typeof createMotionClock>,
  view: ReelWindow,
  options: { play?: Play, reduced?: { active: boolean } } = {},
) {
  const anticipation = createAnticipation(view, options.play)
  const specials = createLandings(clock, view)
  const sounds = createReelSounds(options.play)
  const { strips, cells } = view
  let skipWindUp = false
  let pace = normalPace
  let slammed = false
  let elapsed = 0
  let detach: (() => void) | undefined
  const origin = Array<number>(strips.length).fill(0)

  let landings: Landing[] | undefined
  let complete: (() => void) | undefined

  /** Created by AA-059. Modified by AA-060, AA-061, AA-063, AA-064, AA-065, AA-066, AA-067, AA-095, AA-117. */
  function frame(deltaMs: number) {
    elapsed += deltaMs
    // Keep the first reel's start free of payline work.
    if (landings && deltaMs > 0 && elapsed >= presentation.reels.startStagger) view.lines.prepareNext()
    for (const [i, strip] of strips.entries()) {
      const landing = landings?.[i]
      // A very early Stop can reach reels still waiting for their staggered start.
      const step = slammed && landing && elapsed >= landing.brakeAt
        ? { distance: 0, speed: presentation.reels.speed }
        : startAt(i, elapsed, skipWindUp)
      if (!step) continue
      if (!strip.layer.visible) {
        for (const cell of cells) if (cell.reel === i) cell.sprite.visible = false
        strip.layer.visible = true
      }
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
        sounds.impact(i, specials.hit(i, landing.column, elapsed - landing.impact), slammed)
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

  /** Created by AA-059. Modified by AA-063, AA-064, AA-066, AA-067, AA-095. */
  function start(selected: Pace = normalPace) {
    pace = selected
    skipWindUp = pace.quick || !!options.reduced?.active
    slammed = false
    specials.reset()
    sounds.start()
    elapsed = 0
    frame(0)
    detach = clock.onFrame(frame)
  }

  /** Created by AA-059. Modified by AA-061, AA-063, AA-065, AA-067. */
  function cancel() {
    slammed = false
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

  /** Created by AA-067. */
  function slam() {
    if (slammed || landings?.at(-1)?.hit) return
    slammed = true
    if (!landings) return
    anticipation.end()
    slamRemaining(landings, elapsed, pace.minSpinTimeMs)
    frame(0)
  }

  /** Created by AA-059. Modified by AA-061, AA-065, AA-066, AA-067, AA-117. */
  function finish(spin: ReelResult & { lineWins?: readonly { line: number }[] }) {
    landings = planStops(spin, elapsed, view.set, pace)
    if (spin.lineWins) view.lines.prepare(spin.lineWins)
    if (slammed) slamRemaining(landings, elapsed, pace.minSpinTimeMs)
    // Callback created by AA-061.
    return new Promise<void>(resolve => {
      complete = resolve
      frame(0)
    })
  }

  return { start, cancel, finish, slam, whenLanded: specials.whenLanded }
}
