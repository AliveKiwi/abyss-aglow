import type { Sprite } from 'pixi.js'
import math from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import motions from '../data/motion.json' with { type: 'json' }
import type { createMotionClock } from '../motion/clock'
import type { ReelWindow } from './window'

const pitches = [
  'scatter_land_1', 'scatter_land_2', 'scatter_land_3', 'scatter_land_4', 'scatter_land_5',
] as const

/** Created by AA-064. Modified by AA-068, AA-082, AA-108. */
export function createLandings(clock: ReturnType<typeof createMotionClock>, view: ReelWindow) {
  let count = 0
  const resets = new Set<() => void>()

  /** Created by AA-064. Modified by AA-068, AA-108. */
  function pulse(sprites: Sprite[], duration: number, age: number) {
    if (age >= duration) return
    // The settled sprite takes over when the moving strip is hidden.
    // Callback created by AA-064. Modified by AA-068.
    const targets = sprites.map(sprite => ({
      sprite, base: sprite.scale.x, last: sprite.scale.x,
    }))

    /** Created by AA-064. Modified by AA-068, AA-108. */
    function draw() {
      const factor = 1 + 0.12 * Math.sin(Math.PI * age / duration)
      for (const target of targets) {
        const { sprite } = target
        if (sprite.parentRenderLayer === view.highlights.winners) continue
        // A resize may have installed a new unscaled cell size.
        if (sprite.scale.x !== target.last) target.base = sprite.scale.x
        target.last = target.base * factor
        sprite.scale.set(target.last)
      }
    }

    // Callback created by AA-108.
    const detach = clock.onFrame(delta => {
      age += delta
      if (age >= duration) return reset()
      draw()
    }, draw)

    /** Created by AA-064. Modified by AA-068. */
    function reset() {
      detach()
      resets.delete(reset)
      // The pulse owns only scale. The win display may already be tinting this sprite.
      for (const { sprite, last, base } of targets) {
        if (sprite.scale.x === last) sprite.scale.set(base)
      }
    }

    resets.add(reset)
    draw()
  }

  /** Created by AA-064. */
  function hit(reel: number, column: string[], age: number) {
    // Callback created by AA-064.
    const row = column.findIndex(id => id === 'SC' || id === 'WD')
    if (row < 0) return
    const scatter = column[row] === 'SC'
    const duration = (scatter ? motions.sym_scatter : motions.sym_wild).land.durationMs
    pulse([
      view.strips[reel].sprites[row + 1],
      view.cells[row * math.grid.reels + reel].sprite,
    ], duration, age)
    return scatter ? pitches[count++] : 'wild_land'
  }

  /** Created by AA-064. */
  function reset() {
    count = 0
    for (const restore of resets) restore()
  }

  /** Created by AA-082. */
  function whenLanded() {
    if (!resets.size) return
    // The last Wild or Scatter can still be pulsing on the settled pictures.
    // Callback created by AA-082.
    return new Promise<void>(resolve => {
      // Callback created by AA-082.
      const detach = clock.onFrame(() => {
        if (resets.size) return
        detach()
        resolve()
      })
    })
  }

  return { hit, reset, whenLanded }
}
