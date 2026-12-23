import { Container, Sprite, Texture } from 'pixi.js'
import { expect, test, vi } from 'vitest'
import { initReply } from '../../../tests/fixtures/init'
import { hasPublicFile, readPublicText } from '../../../tests/fixtures/public-file'
import clips from '../data/audio.json' with { type: 'json' }
import presentation from '../data/presentation.json' with { type: 'json' }
import { createMotionClock } from '../motion/clock'
import { createMoneyFormatter } from '../session/money'
import { createBigWin } from './big-win'
import { startCoinShower } from './coins'

/** Created by AA-076. */
function coinField(height: number) {
  const layer = new Container<Sprite>()
  // Callback created by AA-076.
  const frames = Array.from({ length: 12 }, () => new Texture())
  // Callback created by AA-076.
  const create = vi.fn(() => layer.addChild(new Sprite({ anchor: 0.5 })))
  // Callback created by AA-076.
  const random = () => 0.5
  return { width: 1_920, height, frames, create, layer, random, amount: { x: 960, y: 690, scale: 1 } }
}

/** Created by AA-076. */
function live(coins: ReturnType<typeof coinField>) {
  // Callback created by AA-076.
  return coins.layer.children.filter(sprite => sprite.visible)
}

// Created by AA-076.
test.each([
  { tier: 'big', rate: 18 },
  { tier: 'mega', rate: 30 },
  { tier: 'epic', rate: 45 },
] as const)('$tier emits $rate coins in one second across uneven frames', ({ tier, rate }) => {
  const coins = coinField(1_080)
  const shower = startCoinShower(coins, vi.fn())
  for (const time of [17, 99, 391, 620, 999]) shower.advanceTo(time, tier)
  expect(live(coins)).toHaveLength(rate - 1)
  shower.advanceTo(1_000, tier)
  expect(live(coins)).toHaveLength(rate)
  shower.stop()
})

// Created by AA-076.
test('a coin starts above the screen, changes frame every 50 ms and falls 225 px in half a second', () => {
  const coins = coinField(1_080)
  // Callback created by AA-076.
  coins.random = () => 0.75
  const shower = startCoinShower(coins, vi.fn())
  shower.advanceTo(500, 'big')
  const coin = live(coins).at(-1)!
  const { x, y } = coin
  expect(y + coin.height / 2).toBeCloseTo(0)
  expect(coin.texture).toBe(coins.frames[9])
  shower.advanceTo(549, 'big')
  expect(coin.texture).toBe(coins.frames[9])
  shower.advanceTo(550, 'big')
  expect(coin.texture).toBe(coins.frames[10])
  shower.advanceTo(1_000, 'big')
  expect(coin.y - y).toBeCloseTo(225)
  expect(coin.x).toBeGreaterThan(x)
  expect(coin.rotation).toBeGreaterThan(0)
  shower.advanceTo(1_100, 'big')
  expect(coin.texture).toBe(coins.frames[9])
  shower.stop()
})

// Created by AA-076.
test('a coin dims behind the digits and brightens again below them', () => {
  const coins = coinField(1_080)
  const shower = startCoinShower(coins, vi.fn())
  shower.advanceTo(500, 'big')
  const coin = live(coins).at(-1)!
  expect(coin.alpha).toBe(1)
  shower.advanceTo(1_400, 'big')
  expect(coin.x).toBe(coins.amount.x)
  expect(Math.abs(coin.y - coins.amount.y)).toBeLessThan(10)
  expect(coin.alpha).toBeLessThan(0.2)
  shower.advanceTo(1_500, 'big')
  expect(coin.alpha).toBe(1)
  shower.stop()
})

// Created by AA-076.
test('a long shower reuses sprites and a stopped shower stays empty', () => {
  const coins = coinField(1_080)
  const stop = vi.fn()
  const play = vi.fn().mockReturnValue(stop)
  const shower = startCoinShower(coins, play)
  shower.advanceTo(1_000, 'epic')
  const first = [...live(coins)]
  expect(first).toHaveLength(45)
  expect(first[0].y).toBeGreaterThan(800)
  shower.advanceTo(1_200, 'epic')
  expect(first[0].visible).toBe(true)
  expect(first[0].y).toBeLessThan(0)
  for (let time = 1_250; time <= 30_000; time += 50) shower.advanceTo(time, 'epic')
  // Half the acceleration is 900. After 1.2 s the coin has fallen 1,296 px.
  expect(coins.create.mock.calls.length).toBeLessThanOrEqual(54)
  expect(live(coins).length).toBeGreaterThanOrEqual(45)
  for (const sprite of first) expect(sprite.destroyed).toBe(false)
  shower.stop()
  shower.stop()
  shower.advanceTo(31_000, 'epic')
  expect(coins.layer.children).toHaveLength(0)
  for (const sprite of first) expect(sprite.destroyed).toBe(true)
  expect(play).toHaveBeenCalledExactlyOnceWith('coin_shower_loop')
  expect(stop).toHaveBeenCalledOnce()
})

// Created by AA-076.
test('a long EPIC count never keeps more than 120 coins and skipping clears them and the loop', async () => {
  const clock = createMotionClock()
  const coins = coinField(1_080)
  const button = Object.assign(new EventTarget(), { hidden: true, ariaLabel: '' })
  const stop = vi.fn()
  // Callback created by AA-076.
  const play = vi.fn((id: string) => id === 'coin_shower_loop' ? stop : undefined)
  const view = { coins, button, draw: vi.fn(), setTitle: vi.fn(), close: vi.fn() }
  const bigWin = createBigWin(clock, play, view)
  const done = bigWin(12_000, 100, createMoneyFormatter(initReply.currency))
  clock.advance(8_000)
  expect(view.setTitle).toHaveBeenLastCalledWith('epic', 8_000)
  // Keep every new coin in flight for all three seconds of this stress test.
  coins.height = 100_000
  for (let tick = 0; tick < 60; tick++) {
    clock.advance(50)
    expect(live(coins).length).toBeLessThanOrEqual(120)
  }
  expect(live(coins)).toHaveLength(120)
  expect(coins.create).toHaveBeenCalledTimes(120)
  expect(play).toHaveBeenCalledWith('coin_shower_loop')
  const sprites = [...coins.layer.children]
  expect(view.draw).toHaveBeenLastCalledWith('$112.00', 11_000, 1)
  button.dispatchEvent(new Event('click'))
  expect(view.draw).toHaveBeenLastCalledWith('$120.00', 13_000, 1)
  expect(coins.layer.children).toHaveLength(0)
  expect(stop).toHaveBeenCalledOnce()
  clock.advance(500)
  button.dispatchEvent(new Event('click'))
  await done
  clock.advance(20_000)
  for (const sprite of sprites) expect(sprite.destroyed).toBe(true)
  expect(coins.layer.children).toHaveLength(0)
  expect(coins.create).toHaveBeenCalledTimes(120)
  expect(stop).toHaveBeenCalledOnce()
})

// Created by AA-076.
test('a late frame spends half a second in BIG and half in MEGA', async () => {
  const clock = createMotionClock()
  const coins = coinField(100_000)
  const button = Object.assign(new EventTarget(), { hidden: true, ariaLabel: '' })
  const view = { coins, button, draw: vi.fn(), setTitle: vi.fn(), close: vi.fn() }
  const stop = vi.fn()
  // Callback created by AA-076.
  const bigWin = createBigWin(clock, id => id === 'coin_shower_loop' ? stop : undefined, view)
  const done = bigWin(5_300, 100, String)
  clock.advance(3_500)
  expect(live(coins)).toHaveLength(63)
  clock.advance(1_000)
  expect(live(coins)).toHaveLength(63 + 9 + 15)
  clock.advance(500)
  expect(live(coins)).toHaveLength(102)
  clock.advance(5_250)
  await done
  expect(coins.layer.children).toHaveLength(0)
  expect(stop).toHaveBeenCalledOnce()
})

// Created by AA-076.
test('the spinning coin ships with all 12 frames and the matching image', () => {
  const path = presentation.bigWin.coinShower.sprite
  expect(path).toBe('/assets/animation/coin_spin.json')
  expect(hasPublicFile(path)).toBe(true)
  const sheet = JSON.parse(readPublicText(path))
  expect(sheet.meta.image).toBe('coin_spin.png')
  expect(hasPublicFile('/assets/animation/' + sheet.meta.image)).toBe(true)
  expect(sheet.animations.coin_spin).toHaveLength(12)
  for (const name of sheet.animations.coin_spin) expect(sheet.frames[name].frame).toMatchObject({ w: 128, h: 128 })
})

// Created by AA-076.
test('the coin sound loops at the supplied level in both formats', () => {
  expect(clips.coin_shower_loop).toEqual({
    bus: 'sfx', loop: true, volume: 0.45,
    ogg: '/assets/audio/sfx/coin_shower_loop.ogg', m4a: '/assets/audio/sfx/coin_shower_loop.m4a',
  })
  for (const format of ['ogg', 'm4a'] as const) expect(hasPublicFile(clips.coin_shower_loop[format])).toBe(true)
})

// Created by AA-108.
test('a turn repositions the same coins without changing their age or emitting more', () => {
  const field = coinField(1_080)
  const shower = startCoinShower(field, vi.fn())
  shower.advanceTo(800, 'big')
  const coins = live(field)
  const { y, texture } = coins[0]
  expect(coins[0].x).toBe(960)
  field.width = 1_080
  field.height = 1_920
  shower.reproject()
  expect(coins[0].x).toBe(540)
  expect(coins[0].y).toBe(y)
  expect(coins[0].texture).toBe(texture)
  field.height = 300
  shower.reproject()
  expect(coins[0].visible).toBe(false)
  field.height = 1_080
  field.width = 1_920
  shower.reproject()
  expect(coins[0].visible).toBe(true)
  expect(coins[0].x).toBe(960)
  expect(field.create).toHaveBeenCalledTimes(coins.length)
  shower.stop()
  shower.reproject()
  expect(field.layer.children).toHaveLength(0)
})
