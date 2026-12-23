import { expect, test, vi } from 'vitest'
import { featureEntry } from '../../../tests/fixtures/feature-entry'
import { hasPublicFile } from '../../../tests/fixtures/public-file'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import { playFeatureTurn, startFeature } from '../../../tests/fixtures/saved-feature'
import type { FreeSpin } from '../../protocol/round'
import audio from '../data/audio.json' with { type: 'json' }
import { createMotionClock } from '../motion/clock'
import type { Orientation } from '../reels/frame'
import { createReelMotion } from '../reels/start'
import { connectSpin } from '../round/request'
import { playCollect } from './collect'

/** Created by AA-082. Modified by AA-083, AA-102, AA-103, AA-104. */
async function setup(orientation: Orientation = 'landscape', scenario = 'free_wild_no_win', multiplier = 1) {
  const session = startFeature('base_trigger_4')
  session.round!.freeSpins!.multiplier = multiplier
  const server = structuredClone(session)
  const result = playFeatureTurn(server, server.round!.id, scenario)
  if (scenario === 'free_wild_no_win') {
    expect(result.spin.wildPositions).toEqual([[2, 1]])
    expect(result.spin.win).toBe(0)
  }
  // The order in the reply must not dictate the order on screen.
  result.spin.wildPositions.reverse()
  const clock = createMotionClock()
  const reels = await setupWindow('freeSpins')
  reels.arrange(orientation)
  const play = vi.fn()
  const motion = createReelMotion(clock, reels, { play })
  const finish = vi.spyOn(motion, 'finish')
  const button = Object.assign(new EventTarget(), { disabled: true, ariaLabel: '', dataset: {} })
  const hud = { show: vi.fn(), hide: vi.fn(), betweenSpins: vi.fn() }
  const draw = vi.fn()
  const meter = orientation === 'landscape' ? { x: 192, y: 470 } : { x: 230, y: 462 }
  const bump = vi.fn()
  const collect = { clock, play, cells: reels.cells, meter, draw, bump, whenLanded: motion.whenLanded }
  const win = { textContent: '' }
  const showLines = vi.fn()
  const bigWin = vi.fn()
  const count = vi.fn()
  // Callback created by AA-082.
  const request = vi.fn<typeof fetch>(async (_, init) => {
    const { requestId } = JSON.parse(String(init?.body))
    return Response.json({ ...result, requestId })
  })
  const entry = featureEntry(clock, play, hud)
  const presentation = connectSpin({
    button, keys: new EventTarget(), motion, win, message: { textContent: '' }, amount: { textContent: '' },
    paint: reels.paint, highlight: reels.highlights.show, collect, showLines, bigWin,
    counter: { count, announce: vi.fn(), skip: vi.fn() },
    ...entry.view,
  }, session, { lineBet: 5, totalBet: 100, setLocked: vi.fn(), restore: vi.fn() }, request)
  await entry.finish()
  clock.advance(450)
  // Callback created by AA-082.
  await vi.waitFor(() => expect(finish).toHaveBeenCalledOnce())

  /** Created by AA-082. */
  async function advance(ms: number) {
    clock.advance(ms)
    await Promise.resolve()
  }

  return { advance, button, play, hud, draw, win, meter, reels, showLines, count, bigWin, request, presentation, bump }
}

// Created by AA-082. Modified by AA-083.
test('a losing Wild waits for the landing, releases once at 300 ms and never celebrates a win', async () => {
  const game = await setup()
  const { button, advance, play, hud, win, draw, request } = game
  button.dispatchEvent(new Event('click'))
  await advance(310) // 120 ms to impact, 190 ms to settle.
  expect(game.presentation.phase).toBe('presenting')
  await advance(260) // The 450 ms landing pulse just finished.
  await advance(299)
  expect(play).not.toHaveBeenCalledWith('multiplier_wisp')
  expect(draw).not.toHaveBeenCalled()
  expect(hud.show).toHaveBeenLastCalledWith({ multiplier: 'x1', count: '1/15' })
  await advance(1)
  expect(play).toHaveBeenCalledWith('multiplier_wisp')
  expect(draw.mock.lastCall![0]).toEqual(expect.objectContaining({
    x: expect.closeTo(1048.69), y: expect.closeTo(454.62), scale: 1,
  }))
  await advance(479)
  expect(draw.mock.lastCall![0].x).toBeGreaterThan(192)
  await advance(1)
  expect(draw.mock.lastCall![0]).toEqual(expect.objectContaining({ x: 192, y: 470, scale: 0.6 }))
  await advance(120)
  expect(draw).toHaveBeenLastCalledWith(null, 0)
  expect(hud.show).toHaveBeenLastCalledWith({ multiplier: 'x2', count: '1/15' })
  expect(win.textContent).toBe('$10.00')
  expect(game.showLines).not.toHaveBeenCalled()
  expect(game.count).not.toHaveBeenCalled()
  expect(game.bigWin).not.toHaveBeenCalled()
  // Callback created by AA-082.
  expect(play.mock.calls.filter(([id]) => id === 'multiplier_wisp')).toHaveLength(1)
  await advance(449)
  expect(request).toHaveBeenCalledOnce()
  await advance(1)
  expect(request).toHaveBeenCalledTimes(2)
})

// Created by AA-082. Modified by AA-083.
test.each([
  ['landscape', 1048.69, 454.62, 620.35, 372.31, 192, 470],
  ['portrait', 620.21, 851.92, 425.10, 566.96, 230, 462],
] as const)('%s follows the scaled lure tip, curved midpoint and meter', async (layout, x, y, midX, midY, endX, endY) => {
  const { advance, draw } = await setup(layout)
  await advance(2_290)
  await advance(300)
  expect(draw.mock.lastCall![0]).toEqual(expect.objectContaining({
    x: expect.closeTo(x), y: expect.closeTo(y), scale: 1,
  }))
  await advance(120)
  const quarter = draw.mock.lastCall![0]
  expect(quarter.x).toBeCloseTo(x + (endX - x) * (1 - Math.SQRT1_2) / 2, 1)
  await advance(120)
  expect(draw.mock.lastCall![0]).toEqual(expect.objectContaining({
    x: expect.closeTo(midX), y: expect.closeTo(midY), scale: expect.closeTo(0.8),
  }))
  await advance(240)
  expect(draw.mock.lastCall![0]).toEqual(expect.objectContaining({ x: endX, y: endY, scale: 0.6 }))
})

// Created by AA-082. Modified by AA-083.
test('a slow frame crosses release once and rotation redirects the same flight', async () => {
  const { advance, reels, meter, draw, play, hud } = await setup()
  const wild = reels.sprites[7]
  await advance(2_290)
  await advance(150)
  expect(wild.rotation).not.toBe(0)
  await advance(390) // Skip across release to the halfway point.
  expect(wild.rotation).toBe(0)
  expect(draw.mock.lastCall![0].x).toBeCloseTo(620.35)
  reels.arrange('portrait')
  Object.assign(meter, { x: 230, y: 462 })
  await advance(120)
  expect(draw.mock.lastCall![0]).toEqual(expect.objectContaining({
    x: expect.closeTo(287.14), y: expect.closeTo(474.10),
  }))
  await advance(120)
  expect(draw.mock.lastCall![0]).toEqual(expect.objectContaining({ x: 230, y: 462 }))
  await advance(120)
  expect(hud.show).toHaveBeenLastCalledWith({ multiplier: 'x2', count: '1/15' })
  // Callback created by AA-082.
  expect(play.mock.calls.filter(([id]) => id === 'multiplier_wisp')).toHaveLength(1)
  const frames = draw.mock.calls.length
  await advance(400)
  expect(draw).toHaveBeenCalledTimes(frames)
})

// Created by AA-082.
test('the gold orb, wisp and both local copies of the flight sound ship with the game', () => {
  for (const file of ['art/fx/fx_lure_orb.png', 'art/fx/fx_wisp.png',
    'audio/sfx/multiplier_wisp.ogg', 'audio/sfx/multiplier_wisp.m4a']) {
    expect.soft(hasPublicFile('/assets/' + file), file).toBe(true)
  }
  expect(audio).toMatchObject({
    multiplier_wisp: {
      bus: 'sfx', loop: false, volume: 0.6,
      ogg: '/assets/audio/sfx/multiplier_wisp.ogg', m4a: '/assets/audio/sfx/multiplier_wisp.m4a',
    },
  })
})

// Created by AA-083.
test.each([
  ['free_two_wilds_win', [[818.69, 224.62], [1_278.69, 224.62]]],
  ['free_three_wilds', [[818.69, 224.62], [1_278.69, 224.62], [1_508.69, 454.62]]],
  ['free_five_wilds_line', [
    [588.69, 454.62], [818.69, 454.62], [1_048.69, 454.62], [1_278.69, 454.62], [1_508.69, 454.62],
  ]],
] as const)('%s releases from left to right every 160 ms even with a reversed reply', async (scenario, tips) => {
  const { advance, draw, play, reels } = await setup('landscape', scenario)
  await advance(2_600) // Even a last-reel landing has finished.
  play.mockClear()
  /** Created by AA-083. */
  function launches() {
    // The first meter note plays before the fifth launch.
    // Callback created by AA-083.
    return play.mock.calls.filter(([id]) => id === 'multiplier_wisp').length
  }
  for (const [index, [x, y]] of tips.entries()) {
    await advance(index === 0 ? 299 : 159)
    expect(launches()).toBe(index)
    await advance(1)
    expect(launches()).toBe(index + 1)
    expect(draw).toHaveBeenLastCalledWith(expect.objectContaining({
      x: expect.closeTo(x), y: expect.closeTo(y), scale: 1,
    }), index)
  }
  await advance(900)
  for (const sprite of reels.sprites) expect(sprite.rotation).toBe(0)
})

// Created by AA-083.
test('five overlapping bumps each advance the meter 100 ms after arrival', async () => {
  const { advance, bump, hud, showLines, win, request } = await setup('landscape', 'free_five_wilds_line')
  await advance(2_600)
  expect(hud.show).toHaveBeenLastCalledWith({ multiplier: 'x1', count: '1/15' })
  hud.show.mockClear()
  for (let step = 1; step <= 5; step++) {
    await advance(step === 1 ? 779 : 59)
    expect(bump).toHaveBeenCalledTimes(step - 1)
    await advance(1)
    expect(bump).toHaveBeenCalledTimes(step)
    await advance(99)
    expect(hud.show).toHaveBeenCalledTimes(step - 1)
    expect(showLines).not.toHaveBeenCalled()
    expect(win.textContent).toBe('$10.00')
    await advance(1)
    expect(hud.show).toHaveBeenNthCalledWith(step, { multiplier: 'x' + (step + 1), count: '1/15' })
  }
  await advance(400)
  expect(hud.show).toHaveBeenCalledTimes(5)
  expect(showLines).toHaveBeenCalledOnce()
  expect(request).toHaveBeenCalledOnce()
})

// Created by AA-083.
test('a slow frame plays each cue in time order and only the pitch stops at eight', async () => {
  const { advance, play, hud, bump } = await setup('landscape', 'free_five_wilds_line', 7)
  await advance(2_600)
  play.mockClear()
  hud.show.mockClear()
  await advance(940)
  const wisp = ['multiplier_wisp']
  expect(play.mock.calls).toEqual([wisp, wisp, wisp, wisp, ['multiplier_up_7'], wisp])
  expect(bump.mock.calls).toEqual([[160], [0]])
  await advance(580)
  expect(bump).toHaveBeenCalledTimes(5)
  // Callback created by AA-083.
  expect(hud.show.mock.calls.map(([values]) => values.multiplier)).toEqual(['x8', 'x9', 'x10', 'x11', 'x12'])
  expect(play.mock.calls.slice(6)).toEqual(Array(4).fill(['multiplier_up_8']))
  await advance(20)
  await advance(400)
  expect(hud.show).toHaveBeenCalledTimes(5)
  expect(play).toHaveBeenCalledTimes(10)
})

// Created by AA-083.
test('a tie on one reel runs top to bottom and the next round has no pending cues', async () => {
  const clock = createMotionClock()
  const reels = await setupWindow('freeSpins')
  reels.arrange('landscape')
  const draw = vi.fn()
  const play = vi.fn()
  const show = vi.fn()
  const view = {
    clock, cells: reels.cells, draw, play, meter: { x: 192, y: 470 }, bump: vi.fn(), whenLanded: vi.fn(),
  }
  // An artificial tie tests row order independently of today's reel strips.
  const wildPositions: FreeSpin['wildPositions'] = [[3, 0], [0, 2], [0, 1]]
  const first = playCollect(view, { wildPositions, multiplierBefore: 1, multiplier: 4 }, show)
  for (const [slot, [x, y]] of [[588.69, 454.62], [588.69, 684.62], [1_278.69, 224.62]].entries()) {
    clock.advance(slot ? 160 : 300)
    expect(draw).toHaveBeenLastCalledWith(expect.objectContaining({
      x: expect.closeTo(x), y: expect.closeTo(y),
    }), slot)
  }
  clock.advance(600)
  await first
  expect(wildPositions).toEqual([[3, 0], [0, 2], [0, 1]])
  expect(show.mock.calls).toEqual([[2], [3], [4]])
  play.mockClear()
  draw.mockClear()
  show.mockClear()
  await playCollect(view, { wildPositions: [], multiplierBefore: 1, multiplier: 1 }, show)
  clock.advance(5_000)
  expect(draw).not.toHaveBeenCalled()
  expect(play).not.toHaveBeenCalled()
  expect(show).not.toHaveBeenCalled()
  const next = playCollect(view, { wildPositions: [[2, 1]], multiplierBefore: 1, multiplier: 2 }, show)
  clock.advance(900)
  await next
  expect(play.mock.calls).toEqual([['multiplier_wisp'], ['multiplier_up_1']])
  expect(show.mock.calls).toEqual([[2]])
})

// Created by AA-083.
test('all eight meter notes ship in both formats at the studio playback level', () => {
  for (let pitch = 1; pitch <= 8; pitch++) {
    const id = 'multiplier_up_' + pitch
    const ogg = '/assets/audio/sfx/' + id + '.ogg'
    const m4a = '/assets/audio/sfx/' + id + '.m4a'
    expect.soft(hasPublicFile(ogg), ogg).toBe(true)
    expect.soft(hasPublicFile(m4a), m4a).toBe(true)
    expect.soft(audio).toMatchObject({ [id]: { bus: 'sfx', loop: false, volume: 0.9, ogg, m4a } })
  }
})
