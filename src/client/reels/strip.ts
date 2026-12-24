import type { Texture } from 'pixi.js'
import math from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import layout from '../data/layout.json' with { type: 'json' }
import presentation from '../data/presentation.json' with { type: 'json' }
import type { Orientation } from './frame'

/** Created by AA-058. Modified by AA-060, AA-079, AA-118. */
export async function createStrip(reel: number, set: keyof typeof math.reelSets) {
  const { Assets, Container, Sprite } = await import('pixi.js')
  // One image pair per symbol, shared by repeated stops on both strips.
  const pairs = new Map<string, { sharp: Texture, blur: Texture }>()
  for (const { id } of math.symbols) {
    pairs.set(id, { sharp: Assets.get<Texture>(id), blur: Assets.get<Texture>(id + '_blur') })
  }
  /** Created by AA-118. */
  function pictures(name: keyof typeof math.reelSets) {
    // Callback created by AA-118.
    return math.reelSets[name][reel].map(id => pairs.get(id)!)
  }
  const strips = { base: pictures('base'), freeSpins: pictures('freeSpins') }
  let symbols = strips[set]
  const layer = new Container({ label: 'strip' })
  // Callback created by AA-058.
  const sprites = Array.from({ length: math.grid.rows + 2 }, () =>
    layer.addChild(new Sprite({ anchor: 0.5 })))
  let cell = layout.landscape.reels.cell
  let position = 0
  let blurred = false

  /** Created by AA-058. Modified by AA-060, AA-118. */
  function draw() {
    const nearest = Math.round(position)
    let wrapped = ((nearest - 1) % symbols.length + symbols.length) % symbols.length
    for (let i = 0; i < sprites.length; i++) {
      const sprite = sprites[i]
      const index = nearest + i - 1
      const texture = blurred ? symbols[wrapped].blur : symbols[wrapped].sharp
      if (++wrapped === symbols.length) wrapped = 0
      if (sprite.texture !== texture) sprite.texture = texture
      sprite.position.set(cell / 2, (index - position + 0.5) * cell)
    }
  }

  /** Created by AA-058. Modified by AA-118. */
  function arrange(orientation: Orientation) {
    const { windowTopLeft: [x, y], cell: size } = layout[orientation].reels
    cell = size
    layer.position.set(x + reel * cell, y)
    for (const sprite of sprites) {
      sprite.scale.set(cell * layout.symbols.displayScaleOfCell / layout.symbols.textureSize)
    }
    draw()
  }

  /** Created by AA-060. */
  function reseat(top: number) {
    if (!blurred) return false
    position = top
    draw()
    return true
  }

  /** Created by AA-058. Modified by AA-060, AA-118. */
  function roll(top: number, speed = 0) {
    blurred = speed > presentation.reels.blurAbove
    position = top
    if (!sprites[0].visible) {
      sprites[0].visible = true
      sprites.at(-1)!.visible = true
    }
    draw()
  }

  /** Created by AA-058. Modified by AA-060, AA-118. */
  function stop() {
    if (blurred) {
      blurred = false
      draw()
    }
    sprites[0].visible = false
    sprites.at(-1)!.visible = false
  }

  /** Created by AA-079. Modified by AA-118. */
  function select(next: keyof typeof math.reelSets) {
    symbols = strips[next]
    draw()
  }

  stop()
  return { layer, sprites, roll, reseat, arrange, stop, select }
}
