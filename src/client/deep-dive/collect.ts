import type { Sprite } from 'pixi.js'
import type { FreeSpin } from '../../protocol/round'
import type { Play } from '../audio/mixer'
import layout from '../data/layout.json' with { type: 'json' }
import motion from '../data/motion.json' with { type: 'json' }
import presentation from '../data/presentation.json' with { type: 'json' }
import type { createMotionClock } from '../motion/clock'
import type { ReelWindow } from '../reels/window'

type Point = { x: number, y: number }
export type LureFrame = Point & { scale: number, heading: number, trail: number, alpha: number }
export type CollectView = {
  clock: ReturnType<typeof createMotionClock>
  play: Play
  cells: ReelWindow['cells']
  meter: Point
  draw: (frame: LureFrame | null) => void
  whenLanded: () => Promise<void> | undefined
}

const { wildCollect } = presentation.freeSpins
const { durationMs, cues: { orb_release: release } } = motion.sym_wild.collect
const fade = durationMs - release - wildCollect.orbFlight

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

/** Created by AA-082. */
export async function playCollect(view: CollectView, [reel, row]: FreeSpin['wildPositions'][number]) {
  const { clock, cells, meter, draw, play } = view
  // Callback created by AA-082.
  const cell = cells.find(cell => cell.reel === reel && cell.row === row)
  if (!cell) throw new Error('Wild outside the reel window')
  const { sprite } = cell
  const landing = view.whenLanded()
  if (landing) await landing
  // Callback created by AA-082.
  const collect = clock.play('sym_wild', 'collect', cue => {
    if (cue === wildCollect.releaseEvent) play('multiplier_wisp')
  })
  const rotation = sprite.rotation
  // Callback created by AA-082.
  await new Promise<void>(resolve => {
    // Callback created by AA-082.
    const detach = clock.onFrame(() => {
      const age = collect.positionMs
      if (age < release) {
        sprite.rotation = rotation - 0.09 * Math.sin(Math.PI * age / release)
        return
      }
      sprite.rotation = rotation
      // Read both ends again when the phone turns, preserving the same elapsed time.
      draw(flightFrame(lurePoint(sprite), meter, age))
      if (age < durationMs) return
      detach()
      draw(null)
      resolve()
    })
  })
}
