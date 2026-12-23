import { globSync } from 'node:fs'
import { expect, test } from 'vitest'
import { baseArtwork } from '../src/client/app/assets'
import { readTexture, textureBudget } from './texture-budget'

const sheet = { id: 'coins', width: 1_000, height: 500 }

// Created by AA-116.
test('twenty coins share one sheet but a second allocation costs another two MB', () => {
  const measure = textureBudget()
  expect(measure('base', [sheet])).toEqual({ count: 1, bytes: 2_000_000, peakBytes: 2_000_000 })
  expect(measure('dive', Array(20).fill(sheet))).toEqual({ count: 1, bytes: 2_000_000, peakBytes: 2_000_000 })
  expect(measure('bigWin', [{ ...sheet, id: 'copy' }])).toEqual({ count: 2, bytes: 4_000_000, peakBytes: 4_000_000 })
})

// Created by AA-116.
test('a replacement and a release lower the current total without erasing the peak', () => {
  const measure = textureBudget()
  measure('base', [sheet])
  expect(measure('dive', [
    { id: 'water', width: 1_000, height: 1_000 },
    { ...sheet, width: 500 },
    { id: 'water', released: true },
  ])).toEqual({ count: 1, bytes: 1_000_000, peakBytes: 6_000_000 })
  expect(measure('bigWin', [])).toEqual({ count: 1, bytes: 1_000_000, peakBytes: 1_000_000 })
})

// Created by AA-116.
test('the last complete pixel below 128 MB still fits', () => {
  const measure = textureBudget()
  expect(measure('base', [
    { id: 'reels', width: 7_999, height: 4_000 },
    { id: 'water', width: 1, height: 3_999 },
  ]).bytes).toBe(127_999_996)
})

// Created by AA-116.
test.each([0, 1])('a temporary allocation at the limit plus %i pixels fails before release', extra => {
  const measure = textureBudget()
  measure('base', [{ id: 'reels', width: 7_999, height: 4_000 }])
  // Callback created by AA-116.
  expect(() => measure('dive', [
    { id: 'water', width: 1, height: 4_000 + extra },
    { id: 'reels', released: true },
  ])).toThrow(/dive.*128,000,000/)
})

// Created by AA-116.
test.each([0, -1, 2.5, NaN])('rejects an invalid image width of %s', width => {
  // Callback created by AA-116.
  expect(() => textureBudget()('base', [{ ...sheet, width }])).toThrow('coins')
})

// Created by AA-116.
test('both orientations, fonts and the full coin sheet fit even with every control state retained', () => {
  const measure = textureBudget()
  const base = Object.values(baseArtwork).map(readTexture)
  expect(base).toContainEqual({ id: baseArtwork.portraitBackground, width: 1_080, height: 1_920 })
  expect(base).toContainEqual({ id: baseArtwork.stackedLogo, width: 800, height: 457 })
  const files = globSync('assets/**/*.{png,webp}', { cwd: 'public' })
  // Callback created by AA-116.
  const images = files.map(file => readTexture('/' + file.replaceAll('\\', '/')))
  expect(images).toContainEqual({ id: '/assets/animation/coin_spin.png', width: 512, height: 384 })
  const reels = measure('base', base)
  const all = measure('all phone artwork', images)
  expect(all.count).toBe(files.length)
  expect(all.bytes).toBeGreaterThan(reels.bytes)
  console.log(`Base artwork: ${reels.bytes} bytes. All ${all.count} images: ${all.bytes} bytes.`)
})
