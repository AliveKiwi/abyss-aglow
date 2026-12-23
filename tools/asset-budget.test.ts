import { expect, test } from 'vitest'
import { checkStartup } from './asset-budget'

const page = { name: 'https://game.test/', encodedBodySize: 1_000, decodedBodySize: 4_000 }
const reels = { name: 'https://game.test/assets/art/reels/reel_panel.webp', encodedBodySize: 5_998_999 }

// Created by AA-114.
test('the compressed page and artwork may use the last byte below 6 MB', () => {
  expect(checkStartup([page, reels])).toBe(5_999_999)
})

// Created by AA-114.
test('an unknown transfer size cannot lower the total', () => {
  // Callback created by AA-114.
  expect(() => checkStartup([page, { ...reels, encodedBodySize: -1 }])).toThrow('reel_panel.webp')
})

// Created by AA-114.
test.each([1, 2])('an extra %i byte response reaches or exceeds the limit', encodedBodySize => {
  // Callback created by AA-114.
  expect(() => checkStartup([page, reels, { name: 'https://game.test/api/init', encodedBodySize }]))
    .toThrow(/6,000,000/)
})

// Created by AA-114.
test.each([
  'audio/music/mus_freespins_loop.ogg', 'audio/music/mus_bigwin_loop.m4a?v=1',
  'art/backgrounds/bg_freespins_landscape.webp', 'art/backgrounds/bg_freespins_portrait.webp',
  'art/lettering/title_free_spins.png', 'art/lettering/title_mega_win.png',
  'art/fx/fx_sunburst.png', 'animation/coin_spin.json', 'art/fonts/abyss_gold.png',
  'audio/sfx/coin_shower_loop.ogg', 'audio/sfx/bigwin_start.m4a', 'audio/sfx/max_win.ogg',
])('even one byte of %s must wait for play', path => {
  const early = { name: 'https://game.test/assets/' + path, encodedBodySize: 1 }
  // Callback created by AA-114.
  expect(() => checkStartup([page, early])).toThrow(path.split('?')[0])
})
