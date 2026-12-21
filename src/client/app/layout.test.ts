import { expect, test } from 'vitest'
import designs from '../data/layout.json' with { type: 'json' }
import { fitLayout } from './layout'

// Created by AA-048.
test('a wide desktop keeps the full landscape game and crops only the background', () => {
  const layout = fitLayout(2400, 1080)

  expect(layout.orientation).toBe('landscape')
  expect(layout.design).toEqual({ width: 1920, height: 1080 })
  expect(layout.safe).toEqual({ x: 0, y: 0, width: 2400, height: 1080 })
  expect(layout.stage).toEqual({ x: 240, y: 0, scale: 1 })
  expect(layout.background).toEqual({ x: 0, y: -135, scale: 1.25 })
})

// Created by AA-048.
test('a tall phone centers the portrait stage and fills the extra height with background', () => {
  const layout = fitLayout(360, 800)

  expect(layout.orientation).toBe('portrait')
  expect(layout.design).toEqual({ width: 1080, height: 1920 })
  expect(layout.safe).toEqual({ x: 0, y: 0, width: 360, height: 800 })
  expect(layout.stage).toEqual({ x: 0, y: 80, scale: 1 / 3 })
  expect(layout.background).toEqual({ x: -45, y: 0, scale: 5 / 12 })
})

// Created by AA-048.
test('a phone cutout and gesture area shrink only the game', () => {
  const layout = fitLayout(360, 640, { top: 36, bottom: 28 })

  expect(layout.safe).toEqual({ x: 0, y: 36, width: 360, height: 576 })
  expect(layout.design).toEqual({ width: 1080, height: 1920 })
  expect(layout.stage).toEqual({ x: 18, y: 36, scale: 0.3 })
  expect(layout.background).toEqual({ x: 0, y: 0, scale: 1 / 3 })

  const spin = designs.portrait.buttons.spin
  const { x, y, scale } = layout.stage
  expect(x + spin.center[0] * scale).toBe(180)
  expect(y + spin.center[1] * scale).toBe(549)
  expect(y + (spin.center[1] + spin.diameter / 2) * scale).toBe(591)
})

// Created by AA-048.
test('turning the phone moves the insets to the sides without stretching the game', () => {
  const layout = fitLayout(640, 360, { left: 36, right: 28 })

  expect(layout.orientation).toBe('landscape')
  expect(layout.safe).toEqual({ x: 36, y: 0, width: 576, height: 360 })
  expect(layout.stage).toEqual({ x: 36, y: 18, scale: 0.3 })
  expect(layout.background).toEqual({ x: 0, y: 0, scale: 1 / 3 })
})

// Created by AA-048.
test.each([
  { width: 360, height: 640, insets: { top: 36, bottom: 28 } },
  { width: 640, height: 360, insets: { left: 36, right: 28 } },
])('every button fits inside the safe area at $width × $height', ({ width, height, insets }) => {
  const { orientation, stage, safe } = fitLayout(width, height, insets)
  const buttons = Object.entries(designs[orientation].buttons)
  expect(buttons).toHaveLength(8)
  for (const [name, { center, diameter }] of buttons) {
    const x = stage.x + center[0] * stage.scale
    const y = stage.y + center[1] * stage.scale
    const radius = diameter * stage.scale / 2
    expect(diameter, name).toBeGreaterThanOrEqual(76)
    expect(x - radius, name).toBeGreaterThanOrEqual(safe.x)
    expect(x + radius, name).toBeLessThanOrEqual(safe.x + safe.width)
    expect(y - radius, name).toBeGreaterThanOrEqual(safe.y)
    expect(y + radius, name).toBeLessThanOrEqual(safe.y + safe.height)
  }
})

// Created by AA-048.
test('a square window uses landscape and keeps fractional pixels', () => {
  const layout = fitLayout(600, 600)
  expect(layout.orientation).toBe('landscape')
  expect(layout.stage).toEqual({ x: 0, y: 131.25, scale: 0.3125 })
})

// Created by AA-048.
test('a window shorter than the insets leaves no playable height during resize', () => {
  const layout = fitLayout(640, 60, { top: 36, bottom: 28 })
  expect(layout.safe.height).toBe(0)
  expect(layout.stage.scale).toBe(0)
})
