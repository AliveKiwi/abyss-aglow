import { expect, test } from 'vitest'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import math from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import { createStrip } from './strip'

// Created by AA-058.
test('one turn uses both real neighbours, wraps smoothly and releases the mask', async () => {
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
  expect(strip.layer.mask).toBeTruthy()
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
