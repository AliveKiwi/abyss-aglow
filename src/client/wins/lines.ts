import type { Sprite } from 'pixi.js'
import math from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import type { PaidSpin } from '../../protocol/round'
import layout from '../data/layout.json' with { type: 'json' }
import presentation from '../data/presentation.json' with { type: 'json' }
import type { createMotionClock } from '../motion/clock'

const { paylineColors, paylineStyle } = layout
const { dimNonWinning, showAllLines } = presentation.win
const fadeInMs = 120

/** Created by AA-068. */
function pathPoints(route: Sprite[], routes: Sprite[][]) {
  const points = [route[0].x, route[0].y]
  for (let i = 1; i < route.length; i++) {
    const from = route[i - 1]
    const to = route[i]
    // Without a little space between shared segments, later lines can hide entire paths.
    // Callback created by AA-068.
    const shared = routes.filter(other => other[i - 1] === from && other[i] === to)
    const lane = shared.indexOf(route) - (shared.length - 1) / 2
    if (lane) {
      const dx = to.x - from.x
      const dy = to.y - from.y
      const offset = lane * paylineStyle.outlineWidth / Math.hypot(dx, dy)
      // Shift perpendicular to the segment, then meet again at the cell centre.
      for (const t of [0.25, 0.75]) {
        points.push(from.x + dx * t - dy * offset, from.y + dy * t + dx * offset)
      }
    }
    points.push(to.x, to.y)
  }
  return points
}

/** Created by AA-068. Modified by AA-069. */
export async function createLines(cells: readonly { sprite: Sprite }[], pulse: (elapsedMs: number) => void) {
  const { Color, Graphics } = await import('pixi.js')
  const layer = new Graphics({ label: 'paylines' })
  const [red, green, blue] = new Color(dimNonWinning.tint).toUint8RgbArray()
  let active: { lines: PaidSpin['lineWins'], finish?: () => void } | undefined

  /** Created by AA-068. */
  function arrange() {
    if (!active) return
    layer.clear()
    // Callback created by AA-068.
    const routes = active.lines.map(({ line }) => math.paylines[line - 1].map(
      // Callback created by AA-068.
      (row, reel) => cells[row * math.grid.reels + reel].sprite))
    for (const [i, { line }] of active.lines.entries()) {
      const points = pathPoints(routes[i], routes)
      layer.poly(points, false).stroke({ color: paylineStyle.outline, width: paylineStyle.outlineWidth })
      layer.poly(points, false).stroke({ color: paylineColors[line - 1], width: paylineStyle.width })
    }
  }

  /** Created by AA-068. Modified by AA-069. */
  function clear() {
    if (!active) return
    active.finish?.()
    pulse(0)
    for (const { sprite } of cells) sprite.tint = 0xffffff
    active = undefined
    layer.clear()
  }

  /** Created by AA-069. */
  function focus(lines: PaidSpin['lineWins'], winners: ReadonlySet<number>) {
    clear()
    active = { lines }
    layer.alpha = 1
    for (const [index, { sprite }] of cells.entries()) {
      if (!winners.has(index)) sprite.tint = dimNonWinning.tint
    }
    arrange()
  }

  /** Created by AA-068. Modified by AA-069. */
  function show(
    clock: ReturnType<typeof createMotionClock>,
    lines: PaidSpin['lineWins'],
    winners: ReadonlySet<number>,
  ) {
    clear()
    if (!winners.size) return Promise.resolve()
    // Callback created by AA-068.
    const others = cells.filter((_, index) => !winners.has(index))
    layer.alpha = 0
    let elapsed = 0

    /** Created by AA-068. */
    function step(delta: number) {
      const dimming = elapsed < dimNonWinning.duration
      elapsed += delta
      if (elapsed >= showAllLines) return clear()
      pulse(elapsed)
      layer.alpha = Math.min(1, elapsed / fadeInMs)
      if (!dimming) return
      const fraction = Math.min(1, elapsed / dimNonWinning.duration)
      /** Created by AA-068. */
      const channel = (end: number) => Math.round(255 + (end - 255) * fraction)
      const tint = (channel(red) << 16) | (channel(green) << 8) | channel(blue)
      for (const { sprite } of others) sprite.tint = tint
    }

    // Callback created by AA-068. Modified by AA-069.
    return new Promise<void>(resolve => {
      const detach = clock.onFrame(step)
      active = {
        lines,
        /** Created by AA-068. Modified by AA-069. */
        finish() {
          detach()
          resolve()
        },
      }
      arrange()
    })
  }

  return { layer, show, focus, arrange, clear }
}
