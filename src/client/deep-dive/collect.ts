import type { Sprite } from 'pixi.js'
import type { FreeSpin } from '../../protocol/round'
import type { Play } from '../audio/mixer'
import layout from '../data/layout.json' with { type: 'json' }
import motion from '../data/motion.json' with { type: 'json' }
import presentation from '../data/presentation.json' with { type: 'json' }
import type { createMotionClock } from '../motion/clock'
import type { ReelWindow } from '../reels/window'

type CollectSpin = Pick<FreeSpin, 'wildPositions' | 'multiplierBefore' | 'multiplier'>
type Point = { x: number, y: number }
export type LureFrame = Point & { scale: number, heading: number, trail: number, alpha: number }
export type CollectView = {
  clock: ReturnType<typeof createMotionClock>
  play: Play
  cells: ReelWindow['cells']
  meter: Point
  draw: (frame: LureFrame | null, slot: number) => void
  bump: (ageMs: number) => void
  whenLanded: () => Promise<void> | undefined
}

const { wildCollect } = presentation.freeSpins
const { durationMs, cues: { orb_release: release } } = motion.sym_wild.collect
const arrival = release + wildCollect.orbFlight
const change = arrival + motion.lure_meter.bump.cues.value_change
const fade = durationMs - arrival
const notes = [
  'multiplier_up_1', 'multiplier_up_2', 'multiplier_up_3', 'multiplier_up_4',
  'multiplier_up_5', 'multiplier_up_6', 'multiplier_up_7', 'multiplier_up_8',
] as const

/** Created by AA-082. */
function lurePoint(sprite: Sprite): Point {
  // The reel layer and HUD share the same design coordinates. The stage handles screen scaling.
  const [offsetX, offsetY] = layout.symbols.lureOffsetFromCenterPx
  return {
    x: sprite.x + offsetX * sprite.scale.x,
    y: sprite.y + offsetY * sprite.scale.y,
  }
}

/** Created by AA-082. */
function flightFrame(from: Point, meter: Point, age: number): LureFrame {
  const fraction = Math.min(1, (age - release) / wildCollect.orbFlight)
  const t = (1 - Math.cos(Math.PI * fraction)) / 2
  // A quadratic Bézier with its control point 180 design pixels above the straight midpoint.
  // The wisp faces along the tangent, so its tail follows the orb around the bend.
  const lift = 180
  const dx = meter.x - from.x
  const dy = meter.y - from.y
  return {
    x: (1 - t) * from.x + t * meter.x,
    y: (1 - t) * from.y + t * meter.y - 2 * lift * t * (1 - t),
    scale: 1 - 0.4 * t,
    heading: Math.atan2(dy - 2 * lift * (1 - 2 * t), dx),
    trail: Math.sin(Math.PI * fraction),
    alpha: Math.min(1, (durationMs - age) / fade),
  }
}

/** Created by AA-083. */
function planCollection(cells: CollectView['cells'], spin: CollectSpin) {
  const flights = [...spin.wildPositions]
    // Callback created by AA-083.
    .sort(([a, rowA], [b, rowB]) => a - b || rowA - rowB)
    // Callback created by AA-083.
    .map(([reel, row], index) => {
      // Callback created by AA-082.
      const cell = cells.find(cell => cell.reel === reel && cell.row === row)
      if (!cell) throw new Error('Wild outside the reel window')
      const { sprite } = cell
      return { sprite, rotation: sprite.rotation, delay: index * wildCollect.staggerBetweenWilds }
    })

  // A long frame can cross several flights. Keep the order of sounds and bumps across all of them.
  // Callback created by AA-083.
  const cues = flights.flatMap(({ delay }, index) => {
    // The feature starts at ×1. The first step to ×2 plays note 1, even across saved sessions.
    const step = spin.multiplierBefore + index
    const multiplier = index === flights.length - 1 ? spin.multiplier : step + 1
    return [
      { at: delay + release, kind: 'release' },
      { at: delay + arrival, kind: 'bump' },
      { at: delay + change, kind: 'change', multiplier, note: notes[Math.min(step, notes.length) - 1] },
    ] as const
  })
  // Callback created by AA-083.
  cues.sort((a, b) => a.at - b.at)
  return { flights, cues }
}

/** Created by AA-082. Modified by AA-083, AA-084, AA-108. */
export async function playCollect(view: CollectView, spin: CollectSpin, show: (multiplier: number) => void) {
  if (!spin.wildPositions.length) return
  const landing = view.whenLanded()
  if (landing) await landing

  const { flights, cues } = planCollection(view.cells, spin)
  let elapsed = 0
  let nextCue = 0

  /** Created by AA-108. */
  function drawFlights(previous = elapsed) {
    for (const [index, { sprite, rotation, delay }] of flights.entries()) {
      const age = elapsed - delay
      if (age < 0 || previous >= delay + durationMs) continue
      if (age < release) {
        sprite.rotation = rotation - 0.09 * Math.sin(Math.PI * age / release)
        continue
      }
      sprite.rotation = rotation
      // Read both ends again when the phone turns, preserving the same elapsed time.
      view.draw(age < durationMs ? flightFrame(lurePoint(sprite), view.meter, age) : null, index)
    }
  }

  // Callback created by AA-082. Modified by AA-083, AA-084, AA-108.
  await new Promise<void>(resolve => {
    // Callback created by AA-082. Modified by AA-083, AA-084, AA-108.
    const detach = view.clock.onFrame(delta => {
      const previous = elapsed
      elapsed += delta
      while (nextCue < cues.length && cues[nextCue].at <= elapsed) {
        const cue = cues[nextCue++]
        if (cue.kind === 'release') view.play('multiplier_wisp')
        else if (cue.kind === 'bump') view.bump(elapsed - cue.at)
        else {
          show(cue.multiplier)
          view.play(cue.note)
          // Winning lines may start as soon as the last number appears. Finish fading the orb separately.
          if (nextCue === cues.length) resolve()
        }
      }
      drawFlights(previous)
      if (elapsed >= flights.at(-1)!.delay + durationMs) detach()
    }, drawFlights)
  })
}
