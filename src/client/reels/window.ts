import type { Sprite, Texture } from 'pixi.js'
import math from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import type { PaidSpin } from '../../protocol/round'
import layout from '../data/layout.json' with { type: 'json' }
import { createHighlights } from '../wins/highlight'
import { type Orientation, reelLayout } from './frame'

export type ReelWindow = Awaited<ReturnType<typeof createReelWindow>>

/** Created by AA-051. Modified by AA-055. */
export async function createReelWindow() {
  const { Assets, Container, Sprite } = await import('pixi.js')
  const layer = new Container({ label: 'symbols', visible: false })
  const textures = new Map<string, Texture>()
  for (const { id } of math.symbols) textures.set(id, Assets.get<Texture>(id))

  // Later children draw in front, so finish the top row before starting the next.
  const cells: { reel: number, row: number, sprite: Sprite }[] = []
  for (let row = 0; row < math.grid.rows; row++) {
    for (let reel = 0; reel < math.grid.reels; reel++) {
      const sprite = new Sprite({ anchor: 0.5 })
      cells.push({ reel, row, sprite })
      layer.addChild(sprite)
    }
  }

  const highlights = await createHighlights(cells)

  /** Created by AA-051. Modified by AA-055. */
  function arrange(orientation: Orientation) {
    const { cellCenter } = reelLayout(orientation)
    const { displayScaleOfCell, textureSize } = layout.symbols
    const scale = layout[orientation].reels.cell * displayScaleOfCell / textureSize
    for (const { reel, row, sprite } of cells) {
      sprite.position.copyFrom(cellCenter(reel, row))
      sprite.scale.set(scale)
    }
    highlights.arrange(orientation)
  }

  /** Created by AA-051. */
  function paint(symbols: PaidSpin['window']) {
    // Resolve the whole result before replacing any picture.
    // Callback created by AA-051.
    const next = cells.map(({ reel, row }) => {
      const id = symbols[reel]?.[row]
      const texture = textures.get(id)
      if (!texture) throw new Error(`Unknown symbol at [${reel}, ${row}]: ${id}`)
      return texture
    })
    for (const [index, { sprite }] of cells.entries()) sprite.texture = next[index]
    layer.visible = true
  }

  return { layer, arrange, paint, highlights }
}
