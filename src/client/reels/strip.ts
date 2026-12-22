import math from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import layout from '../data/layout.json' with { type: 'json' }
import type { Orientation } from './frame'

/** Created by AA-058. */
export async function createStrip(reel: number, set: keyof typeof math.reelSets) {
  const { Assets, Container, Graphics, Sprite } = await import('pixi.js')
  const symbols = math.reelSets[set][reel]
  const layer = new Container({ label: 'strip' })
  const mask = layer.addChild(new Graphics())
  // Callback created by AA-058.
  const sprites = Array.from({ length: math.grid.rows + 2 }, () =>
    layer.addChild(new Sprite({ anchor: 0.5 })))
  let cell = layout.landscape.reels.cell
  let position = 0

  /** Created by AA-058. */
  function draw() {
    const nearest = Math.round(position)
    for (const [i, sprite] of sprites.entries()) {
      const index = nearest + i - 1
      const wrapped = ((index % symbols.length) + symbols.length) % symbols.length
      sprite.texture = Assets.get(symbols[wrapped])
      sprite.position.set(cell / 2, (index - position + 0.5) * cell)
    }
  }

  /** Created by AA-058. */
  function arrange(orientation: Orientation) {
    const { windowTopLeft: [x, y], cell: size } = layout[orientation].reels
    cell = size
    layer.position.set(x + reel * cell, y)
    mask.clear().rect(0, 0, cell, cell * math.grid.rows).fill(0xffffff)
    for (const sprite of sprites) {
      sprite.scale.set(cell * layout.symbols.displayScaleOfCell / layout.symbols.textureSize)
    }
    draw()
  }

  /** Created by AA-058. */
  function roll(top: number) {
    position = top
    if (!layer.mask) {
      mask.visible = true
      layer.mask = mask
      for (const sprite of sprites) sprite.visible = true
    }
    draw()
  }

  /** Created by AA-058. */
  function stop() {
    layer.mask = null
    mask.visible = false
    sprites[0].visible = false
    sprites.at(-1)!.visible = false
  }

  stop()
  return { layer, sprites, roll, arrange, stop }
}
