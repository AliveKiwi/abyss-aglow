import type { Sprite, Texture } from 'pixi.js'
import math from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import type { PaidSpin } from '../../protocol/round'
import layout from '../data/layout.json' with { type: 'json' }
import type { createReef } from '../effects/reef'
import { createHighlights } from '../wins/highlight'
import { createLines } from '../wins/lines'
import { type Orientation, reelLayout } from './frame'
import { createStrip } from './strip'

export type ReelWindow = Awaited<ReturnType<typeof createReelWindow>>

/** Created by AA-051. Modified by AA-055, AA-059, AA-065, AA-068, AA-079, AA-118, AA-144. */
export async function createReelWindow(set: keyof typeof math.reelSets = 'base') {
  const { Assets, Container, Graphics, Sprite } = await import('pixi.js')
  const sea = new Sprite({ label: 'sea' })
  let orientation: Orientation = 'landscape'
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
  const lines = await createLines(cells, highlights.pulse)
  // Clip the scrolling neighbours once for the entire window. The glow may extend past it.
  const moving = new Container({ label: 'reelMotion', visible: false })
  const columns = moving.addChild(new Container({ label: 'moving' }))
  const mask = moving.addChild(new Graphics())
  columns.mask = mask
  // Callback created by AA-059. Modified by AA-065.
  const strips = await Promise.all(math.reelSets[set].map((_, i) => createStrip(i, set)))
  for (const strip of strips) columns.addChild(strip.layer).visible = false
  const glow = moving.addChild(new Sprite({
    label: 'anticipationGlow', texture: Assets.get('anticipationGlow'),
    anchor: 0.5, visible: false, blendMode: 'add',
  }))
  let glowingReel = 0

  /** Created by AA-079. */
  function arrangeSea(next: Orientation) {
    orientation = next
    const wide = orientation === 'landscape'
    sea.texture = set === 'freeSpins'
      ? Assets.get(wide ? 'freeLandscape' : 'freePortrait')
      : Assets.get(wide ? 'landscapeBackground' : 'portraitBackground')
  }

  /** Created by AA-079. */
  function selectScene(next: keyof typeof math.reelSets) {
    set = next
    arrangeSea(orientation)
    // Change the hidden moving strips. The 15 settled sprites still show the server result.
    for (const strip of strips) strip.select(set)
  }

  /** Created by AA-065. */
  function glowAt(reel: number) {
    glowingReel = reel
    glow.position.copyFrom(cells[math.grid.reels + reel].sprite.position)
  }

  /** Created by AA-051. Modified by AA-055, AA-059, AA-065, AA-068, AA-118. */
  function arrange(orientation: Orientation) {
    for (const strip of strips) strip.arrange(orientation)
    const { window: opening, cellCenter } = reelLayout(orientation)
    mask.clear().rect(opening.x, opening.y, opening.width, opening.height).fill(0xffffff)
    const { displayScaleOfCell, textureSize } = layout.symbols
    const scale = layout[orientation].reels.cell * displayScaleOfCell / textureSize
    for (const { reel, row, sprite } of cells) {
      sprite.position.copyFrom(cellCenter(reel, row))
      sprite.scale.set(scale)
    }
    glow.scale.set(layout[orientation].reels.cell / layout.landscape.reels.cell)
    glowAt(glowingReel)
    highlights.arrange(orientation, scale)
    lines.arrange()
  }

  /** Created by AA-051. Modified by AA-068. */
  function paint(symbols: PaidSpin['window']) {
    // Resolve the whole result before replacing any picture.
    // Callback created by AA-051.
    const next = cells.map(({ reel, row }) => {
      const id = symbols[reel]?.[row]
      const texture = textures.get(id)
      if (!texture) throw new Error(`Unknown symbol at [${reel}, ${row}]: ${id}`)
      return texture
    })
    lines.clear()
    for (const [index, { sprite }] of cells.entries()) sprite.texture = next[index]
    layer.visible = true
  }

  return {
    effects: undefined as Awaited<ReturnType<typeof createReef>> | undefined,
    layer, arrange, paint, highlights, lines, moving, strips, cells, glow, glowAt, sea, arrangeSea, selectScene,
    /** Created by AA-079. */
    get set() { return set },
  }
}
