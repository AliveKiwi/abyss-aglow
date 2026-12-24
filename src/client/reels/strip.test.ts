import { hasPublicFile } from '../../../tests/fixtures/public-file'
import { baseArtwork } from '../app/assets'
import { Assets } from 'pixi.js'
import { expect, test, vi } from 'vitest'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import math from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import { createStrip } from './strip'

// Created by AA-058. Modified by AA-118.
test('one turn uses both real neighbours, wraps smoothly and hides the neighbours on stop', async () => {
  const view = await setupWindow()
  const strip = await createStrip(0, 'base')
  view.layer.addChild(strip.layer)
  strip.arrange('landscape')
  const symbols = math.reelSets.base[0]
  // Callback created by AA-058.
  const ids = () => strip.sprites.map(sprite => sprite.texture.label)
  for (let top = 0; top <= symbols.length; top++) {
    strip.roll(top)
    // Callback created by AA-058.
    expect(ids()).toEqual([-1, 0, 1, 2, 3].map(row => symbols[(top + row + 50) % 50]))
  }
  strip.roll(-1)
  expect(ids()).toEqual(['H2', 'TEN', 'TEN', 'Q', 'Q'])
  expect(strip.sprites[0].visible).toBe(true)
  expect(strip.sprites[4].visible).toBe(true)
  strip.roll(-0.75)
  expect(strip.sprites[1].y).toBe(57.5)
  strip.arrange('portrait')
  expect(strip.sprites[1].y).toBe(52)
  strip.stop()
  expect(strip.layer.mask).toBeFalsy()
  expect(strip.sprites[0].visible).toBe(false)
  expect(strip.sprites[4].visible).toBe(false)
  strip.arrange('landscape')
  expect(strip.layer.mask).toBeFalsy()
})

// Created by AA-058.
test('free strips wrap at their own length', async () => {
  const view = await setupWindow()
  const strip = await createStrip(4, 'freeSpins')
  view.layer.addChild(strip.layer)
  strip.roll(44)
  const symbols = math.reelSets.freeSpins[4]
  expect(strip.sprites[0].texture.label).toBe(symbols[43])
  expect(strip.sprites[1].texture.label).toBe(symbols[0])
})

// Created by AA-060. Modified by AA-114.
test('all eleven blurred pictures come from the local game', () => {
  for (const { id, asset } of math.symbols) {
    const path = `/assets/art/symbols/blur/${asset}_blur.webp`
    expect(baseArtwork).toHaveProperty(`${id}_blur`, path)
    expect(hasPublicFile(path)).toBe(true)
  }
})

// Created by AA-060.
test('only blurred pictures can jump to a distant stop and the same sprites sharpen', async () => {
  const view = await setupWindow()
  const strip = view.strips[0]
  const original = [...strip.sprites]
  // Callback created by AA-060.
  const ids = () => strip.sprites.map(sprite => sprite.texture.label)
  strip.roll(0, 1400)
  expect(strip.reseat(34)).toBe(false)
  expect(ids()).toEqual(['TEN', 'TEN', 'Q', 'Q', 'H4'])
  strip.roll(0, 1401)
  expect(ids()[1]).toBe('TEN_blur')
  expect(strip.reseat(34)).toBe(true)
  expect(ids()[1]).toBe('H3_blur')
  strip.arrange('portrait')
  expect(ids()[1]).toBe('H3_blur')
  strip.roll(33.25, 1399)
  expect(strip.reseat(0)).toBe(false)
  expect(ids()).toEqual(['Q', 'Q', 'H3', 'A', 'H2'])
  strip.roll(33, 0)
  strip.stop()
  for (const [i, sprite] of strip.sprites.entries()) expect(sprite).toBe(original[i])
})

// Created by AA-118.
test('rolling reuses sharp and blurred textures without any asset lookups per frame', async () => {
  const view = await setupWindow()
  view.arrange('landscape')
  const strip = view.strips[0]
  using lookup = vi.spyOn(Assets, 'get')
  for (let i = 0; i < 60; i++) strip.roll(-i / 5, i < 30 ? 0 : 2900)
  expect(strip.sprites[1].texture.label).toBe(math.reelSets.base[0][38] + '_blur')
  strip.stop()
  expect(strip.sprites[1].texture.label).toBe(math.reelSets.base[0][38])
  // A return from a bonus keeps the same image pairs too.
  for (const column of view.strips) {
    column.select('freeSpins')
    column.select('base')
  }
  expect(lookup).not.toHaveBeenCalled()
})
