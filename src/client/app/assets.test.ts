import { expect, test, vi } from 'vitest'
import { hasPublicFile } from '../../../tests/fixtures/public-file'
import math from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import layout from '../data/layout.json' with { type: 'json' }
import { baseArtwork, loadBaseArtwork } from './assets'

// Created by AA-049.
test('every symbol the server can return has its own static picture', () => {
  for (const { id, asset } of math.symbols) {
    expect(baseArtwork).toHaveProperty(id, `/assets/art/symbols/${asset}.png`)
  }
})

// Created by AA-049.
test('startup includes both base layouts and no feature artwork', () => {
  const { landscape, portrait } = layout
  expect(baseArtwork).toMatchObject({
    landscapeBackground: `/assets/${landscape.background.file}.webp`,
    portraitBackground: `/assets/${portrait.background.file}.webp`,
    wideLogo: `/assets/${landscape.logo.file}`,
    stackedLogo: `/assets/${portrait.logo.file}`,
    panel: `/assets/${landscape.reels.panel}`,
    frame: `/assets/${landscape.reels.frame}`,
  })
  expect(baseArtwork.panel).toBe(`/assets/${portrait.reels.panel}`)
  expect(baseArtwork.frame).toBe(`/assets/${portrait.reels.frame}`)
  expect(Object.keys(baseArtwork)).toHaveLength(6 + math.symbols.length)
})

// Created by AA-049.
test('every registered URL points to a nonempty file in the public site', () => {
  for (const url of Object.values(baseArtwork)) {
    expect(hasPublicFile(url), url).toBe(true)
  }
})

// Created by AA-049.
test('Pixi gets each name and URL and the last picture takes progress from 94% to 100%', async () => {
  const report = vi.fn()
  // Callback created by AA-049.
  await loadBaseArtwork(report, async (images, progress) => {
    expect(images).toHaveLength(17)
    for (const [alias, src] of Object.entries(baseArtwork)) {
      expect(images).toContainEqual({ alias, src })
    }
    progress(16 / 17)
    progress(1)
  })
  expect(report.mock.calls).toEqual([[94], [100]])
})

// Created by AA-049.
test('a missing Wild stops startup and late progress cannot cover up the error', async () => {
  const report = vi.fn()
  let lateProgress!: (fraction: number) => void
  // Callback created by AA-049.
  const pending = loadBaseArtwork(report, async (_, progress) => {
    lateProgress = progress
    progress(15 / 17)
    throw new Error('Missing sym_wild.png')
  })
  await expect(pending).rejects.toThrow('Missing sym_wild.png')
  lateProgress(16 / 17)
  expect(report.mock.calls).toEqual([[88]])
})
