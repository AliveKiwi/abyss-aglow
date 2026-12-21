import { Cache, type Sprite, Texture, TextureSource } from 'pixi.js'
import { expect, onTestFinished, test } from 'vitest'
import { anglerWin } from '../../../tests/fixtures/paid-spin'
import math from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import { createReelWindow } from './window'

// The base_trigger_3 reply sends one array per reel.
const trigger = [
  ['SC', 'H3', 'H2'], ['H2', 'A', 'K'], ['SC', 'H3', 'H4'],
  ['A', 'H3', 'A'], ['SC', 'H4', 'A'],
]

/** Created by AA-051. */
async function setupWindow() {
  for (const { id } of math.symbols) {
    const source = new TextureSource({ width: 512, height: 512 })
    Cache.set(id, new Texture({ source, label: id }))
  }
  const view = await createReelWindow()
  // Callback created by AA-051.
  onTestFinished(() => {
    view.layer.destroy({ children: true })
    for (const { id } of math.symbols) {
      Cache.get<Texture>(id).destroy(true)
      Cache.remove(id)
    }
  })
  return { ...view, sprites: view.layer.children as Sprite[] }
}

// Created by AA-051.
test('a new session keeps all 15 cells hidden until a result arrives', async () => {
  const view = await setupWindow()
  expect(view.layer.visible).toBe(false)
  expect(view.sprites).toHaveLength(15)
  view.paint(trigger)
  expect(view.layer.visible).toBe(true)
})

// Created by AA-051.
test('the server columns put scatters on reels 1, 3 and 5 and draw lower rows in front', async () => {
  const view = await setupWindow()
  view.arrange('landscape')
  view.paint(trigger)

  expect(view.sprites).toHaveLength(15)
  // Callback created by AA-051.
  expect(view.sprites.map(sprite => sprite.texture.label)).toEqual([
    'SC', 'H2', 'SC', 'A', 'SC',
    'H3', 'A', 'H3', 'H3', 'H4',
    'H2', 'K', 'H4', 'A', 'A',
  ])
  for (const [index, sprite] of view.sprites.entries()) {
    expect(sprite.x).toBe([500, 730, 960, 1190, 1420][index % 5])
    expect(sprite.y).toBe([280, 510, 740][Math.floor(index / 5)])
    expect(sprite.anchor).toMatchObject({ x: 0.5, y: 0.5 })
    expect(sprite.width).toBeCloseTo(243.8)
    expect(sprite.height).toBeCloseTo(243.8)
  }
})

// Created by AA-051.
test('turning upright keeps the result and fits the symbols to the smaller cells', async () => {
  const view = await setupWindow()
  view.arrange('landscape')
  view.paint(trigger)
  const lastScatter = view.sprites[4]

  view.arrange('portrait')
  expect(view.sprites[4]).toBe(lastScatter)
  expect(lastScatter.texture.label).toBe('SC')
  expect(lastScatter).toMatchObject({ x: 956, y: 694 })
  expect(lastScatter.width).toBeCloseTo(220.48)
  expect(lastScatter.height).toBeCloseTo(220.48)
  expect(view.sprites[14]).toMatchObject({ x: 956, y: 1110 })
})

// Created by AA-051.
test('a second reply changes the pictures on the same 15 sprites', async () => {
  const view = await setupWindow()
  view.arrange('landscape')
  view.paint(trigger)
  const original = [...view.sprites]

  view.paint(anglerWin.spin.window)
  expect(view.layer.children).toHaveLength(15)
  for (const [index, sprite] of original.entries()) {
    expect(view.layer.children[index] === sprite, `sprite ${index} reused`).toBe(true)
    const id = anglerWin.spin.window[index % 5][Math.floor(index / 5)]
    expect(sprite.texture).toBe(Cache.get(id))
  }
  expect(view.sprites[6].texture).toBe(Cache.get('WD'))
})

// Created by AA-051.
test('a non-symbol picture cannot replace part of the previous result', async () => {
  const view = await setupWindow()
  view.paint(trigger)
  const broken = structuredClone(anglerWin.spin.window)
  broken[4][2] = 'frame'
  Cache.set('frame', Texture.WHITE)
  // Callback created by AA-051.
  onTestFinished(() => { Cache.remove('frame') })

  // Callback created by AA-051.
  expect(() => view.paint(broken)).toThrow('Unknown symbol')
  expect(view.sprites[0].texture).toBe(Cache.get('SC'))
  expect(view.sprites[14].texture).toBe(Cache.get('A'))
})
