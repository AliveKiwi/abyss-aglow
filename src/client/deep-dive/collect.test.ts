import { expect, test, vi } from 'vitest'
import { hasPublicFile } from '../../../tests/fixtures/public-file'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import { playFeatureTurn, startFeature } from '../../../tests/fixtures/saved-feature'
import audio from '../data/audio.json' with { type: 'json' }
import { createMotionClock } from '../motion/clock'
import type { Orientation } from '../reels/frame'
import { createReelMotion } from '../reels/start'
import { connectSpin } from '../round/request'

/** Created by AA-082. */
async function setup(orientation: Orientation = 'landscape') {
  const session = startFeature('base_trigger_4')
  const server = structuredClone(session)
  const result = playFeatureTurn(server, server.round!.id, 'free_wild_no_win')
  expect(result.spin.wildPositions).toEqual([[2, 1]])
  expect(result.spin.win).toBe(0)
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
  const collect = { clock, play, cells: reels.cells, meter, draw, whenLanded: motion.whenLanded }
  const win = { textContent: '' }
  const showLines = vi.fn()
  const bigWin = vi.fn()
  const count = vi.fn()
  // Callback created by AA-082.
  const request = vi.fn<typeof fetch>(async (_, init) => {
    const { requestId } = JSON.parse(String(init?.body))
    return Response.json({ ...result, requestId })
  })
  const presentation = connectSpin({
    button, keys: new EventTarget(), motion, win, message: { textContent: '' }, amount: { textContent: '' },
    paint: reels.paint, highlight: reels.highlights.show, collect, showLines, bigWin,
    counter: { count, announce: vi.fn(), skip: vi.fn() },
    transition: { clock, play, reels: { selectScene: vi.fn() }, hud, prepare: vi.fn(), draw: vi.fn(), music: vi.fn() },
  }, session, { lineBet: 5, totalBet: 100, setLocked: vi.fn() }, request)
  clock.advance(450)
  // Callback created by AA-082.
  await vi.waitFor(() => expect(finish).toHaveBeenCalledOnce())

  /** Created by AA-082. */
  async function advance(ms: number) {
    clock.advance(ms)
    await Promise.resolve()
  }

  return { advance, button, play, hud, draw, win, meter, reels, showLines, count, bigWin, request, presentation }
}

// Created by AA-082.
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
  expect(draw).toHaveBeenLastCalledWith(expect.objectContaining({
    x: expect.closeTo(1048.69), y: expect.closeTo(454.62), scale: 1,
  }))
  await advance(479)
  expect(draw.mock.lastCall![0].x).toBeGreaterThan(192)
  await advance(1)
  expect(draw).toHaveBeenLastCalledWith(expect.objectContaining({ x: 192, y: 470, scale: 0.6 }))
  await advance(120)
  expect(draw).toHaveBeenLastCalledWith(null)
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

// Created by AA-082.
test.each([
  ['landscape', 1048.69, 454.62, 620.35, 372.31, 192, 470],
  ['portrait', 620.21, 851.92, 425.10, 566.96, 230, 462],
] as const)('%s follows the scaled lure tip, curved midpoint and meter', async (layout, x, y, midX, midY, endX, endY) => {
  const { advance, draw } = await setup(layout)
  await advance(2_290)
  await advance(300)
  expect(draw).toHaveBeenLastCalledWith(expect.objectContaining({
    x: expect.closeTo(x), y: expect.closeTo(y), scale: 1,
  }))
  await advance(120)
  const quarter = draw.mock.lastCall![0]
  expect(quarter.x).toBeCloseTo(x + (endX - x) * (1 - Math.SQRT1_2) / 2, 1)
  await advance(120)
  expect(draw).toHaveBeenLastCalledWith(expect.objectContaining({
    x: expect.closeTo(midX), y: expect.closeTo(midY), scale: expect.closeTo(0.8),
  }))
  await advance(240)
  expect(draw).toHaveBeenLastCalledWith(expect.objectContaining({ x: endX, y: endY, scale: 0.6 }))
})

// Created by AA-082.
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
  expect(draw).toHaveBeenLastCalledWith(expect.objectContaining({
    x: expect.closeTo(287.14), y: expect.closeTo(474.10),
  }))
  await advance(120)
  expect(draw).toHaveBeenLastCalledWith(expect.objectContaining({ x: 230, y: 462 }))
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
