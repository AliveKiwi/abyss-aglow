import type { Sprite } from 'pixi.js'
import math from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import type { PaidSpin } from '../../protocol/round'
import layout from '../data/layout.json' with { type: 'json' }
import presentation from '../data/presentation.json' with { type: 'json' }
import type { createMotionClock } from '../motion/clock'

const { paylineColors, paylineStyle } = layout
const { dimNonWinning, showAllLines } = presentation.win
const fadeInMs = 120

type Lines = readonly { line: number }[]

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

/** Created by AA-068. Modified by AA-069, AA-117. */
export async function createLines(cells: readonly { sprite: Sprite }[], pulse: (elapsedMs: number) => void) {
  const { Color, Graphics } = await import('pixi.js')
  const layer = new Graphics({ label: 'paylines' })
  // Keep even a full screen of outlined paths in Pixi's existing sprite batch.
  layer.context.batchMode = 'batch'
  // Reels keep the same sprites on rotation. Read their current positions when drawing.
  // Callback created by AA-068. Modified by AA-117.
  const paths = math.paylines.map(rows => rows.map(
    // Callback created by AA-068.
    (row, reel) => cells[row * math.grid.reels + reel].sprite))
  const [red, green, blue] = new Color(dimNonWinning.tint).toUint8RgbArray()
  let active: { lines: PaidSpin['lineWins'], finish?: () => void } | undefined
  let prepared: Lines | undefined
  let pending: Generator<void> | undefined
  let build: (() => void) | undefined

  /** Created by AA-117. */
  function onPrepared(callback: () => void) {
    build = callback
  }

  /** Pause after layout and after each pair of strokes. Created by AA-117. */
  function* draw(lines: Lines) {
    layer.clear()
    // Callback created by AA-117.
    const routes = lines.map(({ line }) => paths[line - 1])
    yield
    for (const [i, { line }] of lines.entries()) {
      const points = pathPoints(routes[i], routes)
      layer.poly(points, false).stroke({ color: paylineStyle.outline, width: paylineStyle.outlineWidth })
      layer.poly(points, false).stroke({ color: paylineColors[line - 1], width: paylineStyle.width })
      yield
    }
    // Convert the finished strokes to triangles before the first visible frame.
    if (!active && lines.length) build?.()
  }

  /** Created by AA-117. */
  function prepareNext() {
    if (pending?.next().done) pending = undefined
  }

  /** A late reply or rotation can leave work for the reveal. Created by AA-117. */
  function finishPaths() {
    while (pending) prepareNext()
  }

  /** Created by AA-068. Modified by AA-117. */
  function arrange() {
    const lines = active?.lines ?? prepared
    if (!lines) return
    pending = draw(lines)
    if (active) finishPaths()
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

  /** Build confirmed paths while the reels are still moving. Created by AA-117. */
  function prepare(lines: Lines) {
    if (!lines.length && !prepared) return
    // Reject invalid replies here, while the request can still catch the error.
    for (const { line } of lines) {
      if (!Number.isInteger(line) || !paths[line - 1]) throw new Error('Unknown winning payline')
    }
    layer.visible = false
    prepared = lines
    pending = draw(lines)
  }

  /** A replay or line cycle can supply a different group without a spin. Created by AA-117. */
  function reveal(lines: PaidSpin['lineWins']) {
    if (prepared === lines) finishPaths()
    else arrange()
    prepared = undefined
    layer.visible = true
  }

  /** Created by AA-069. Modified by AA-117. */
  function focus(lines: PaidSpin['lineWins'], winners: ReadonlySet<number>) {
    clear()
    active = { lines }
    layer.alpha = 1
    for (const [index, { sprite }] of cells.entries()) {
      if (!winners.has(index)) sprite.tint = dimNonWinning.tint
    }
    reveal(lines)
  }

  /** Created by AA-068. Modified by AA-069, AA-117. */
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

    // Callback created by AA-068. Modified by AA-069, AA-117.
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
      reveal(lines)
    })
  }

  return { layer, onPrepared, prepare, prepareNext, show, focus, arrange, clear }
}
