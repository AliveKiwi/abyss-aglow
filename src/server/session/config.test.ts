import { expect, test } from 'vitest'
import { getPublicConfig } from './config'

// Created by AA-007.
test('the server exposes only the public bet and math fields for /init', () => {
  expect(getPublicConfig()).toStrictEqual({
    bet: {
      lines: 20,
      lineBetLevels: [1, 2, 3, 4, 5, 10, 15, 20, 25, 50, 100, 150, 200, 250, 500],
      defaultLineBetIndex: 4,
    },
    math: { id: 'abyss-aglow', version: '1.0.0', rtp: '96.06%' },
  })
})

// Created by AA-007.
test('the default level selects a line bet of 5 minor units', () => {
  const { lineBetLevels, defaultLineBetIndex } = getPublicConfig().bet
  expect(lineBetLevels[defaultLineBetIndex]).toBe(5)
})

// Created by AA-007.
test('changing one result leaves the configured bet levels intact', () => {
  const { lineBetLevels, defaultLineBetIndex } = getPublicConfig().bet
  lineBetLevels[defaultLineBetIndex] = 99

  expect(getPublicConfig().bet.lineBetLevels[defaultLineBetIndex]).toBe(5)
})
