import { expect, test } from 'vitest'
import { brushPool, type Brush } from './lights'
import { drawBurst, traceLine } from './ocean'

/** Created by AA-144. */
function recording() {
  const dots: number[][] = []
  // Callback created by AA-144.
  const paint: Brush = (_, x, y, width, height, color, opacity, angle = 0) => {
    dots.push([x, y, width, height, color, opacity, angle])
  }
  return { paint, dots }
}

// Created by AA-144.
test('the leading light follows the winning diagonal and clears before the next result', () => {
  const { dots, paint } = recording()
  const route = [{ x: 0, y: 0 }, { x: 100, y: 100 }, { x: 200, y: 0 }]
  traceLine(paint, route, 0.5, 0x00ffff)
  expect(dots.length).toBeGreaterThan(5)
  expect(dots.at(-1)?.slice(0, 2)).toEqual([100, 100])
  dots.length = 0
  traceLine(paint, route, 1.5, 0x00ffff)
  expect(dots).toEqual([])
})

// Created by AA-144.
test('each win tier adds more lights, stays bounded and respects reduced motion', () => {
  let count = 0
  for (const tier of ['big', 'mega', 'epic'] as const) {
    const { dots, paint } = recording()
    drawBurst(paint, tier, 600, true)
    expect(dots.length).toBe(0)
    drawBurst(paint, tier, 600, false)
    expect(dots.length).toBeGreaterThan(count)
    expect(dots.length).toBeLessThan(280)
    expect(dots.flat().every(Number.isFinite)).toBe(true)
    count = dots.length
  }
})

// Created by AA-144.
test('reusing the pool hides surplus lights when an effect stops', () => {
  const objects: { visible: boolean }[] = []
  // Callback created by AA-144.
  const pool = brushPool(() => {
    const light = { visible: false }
    objects.push(light)
    return light
  })
  pool.next()
  pool.next()
  pool.finish()
  pool.next()
  pool.finish()
  expect(objects).toEqual([{ visible: true }, { visible: false }])
  pool.finish()
  expect(objects[0].visible).toBe(false)
})
