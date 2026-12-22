import { Cache, type Sprite, Texture, TextureSource } from 'pixi.js'
import { onTestFinished } from 'vitest'
import { createReelWindow } from '../../src/client/reels/window'
import math from '../../src/game-data/abyss-aglow.math.json' with { type: 'json' }

/** Created by AA-051. Modified by AA-055, AA-059, AA-060, AA-065, AA-068, AA-079. */
export async function setupWindow(set: keyof typeof math.reelSets = 'base') {
  for (const { id } of math.symbols) {
    const source = new TextureSource({ width: 512, height: 512 })
    Cache.set(id, new Texture({ source, label: id }))
    Cache.set(id + '_blur', new Texture({ source, label: id + '_blur' }))
  }
  Cache.set('winFrame', new Texture({ source: new TextureSource({ width: 580, height: 580 }) }))
  Cache.set('anticipationGlow', new Texture({ source: new TextureSource({ width: 310, height: 770 }) }))
  const view = await createReelWindow(set)
  // Callback created by AA-051. Modified by AA-055, AA-059, AA-060, AA-065, AA-068, AA-079.
  onTestFinished(() => {
    view.sea.destroy()
    view.lines.layer.destroy()
    view.highlights.winners.destroy()
    view.highlights.frames.destroy({ children: true })
    Cache.get<Texture>('winFrame').destroy(true)
    Cache.remove('winFrame')
    Cache.get<Texture>('anticipationGlow').destroy(true)
    Cache.remove('anticipationGlow')
    view.layer.destroy({ children: true })
    view.moving.destroy({ children: true })
    for (const { id } of math.symbols) {
      Cache.get<Texture>(id).destroy(true)
      Cache.remove(id)
      Cache.get<Texture>(id + '_blur').destroy()
      Cache.remove(id + '_blur')
    }
  })
  // Preserve the live reel-set getter while exposing the settled sprites to tests.
  return Object.assign(view, { sprites: view.layer.children as Sprite[] })
}
