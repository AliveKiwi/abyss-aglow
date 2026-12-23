import { expect, test, vi } from 'vitest'
import { featureEntry } from '../../../tests/fixtures/feature-entry'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import { playFeatureTurn, startFeature, withOneFreeSpinLeft } from '../../../tests/fixtures/saved-feature'
import type { FreeSpinRequest } from '../../protocol/spin'
import { createMotionClock } from '../motion/clock'
import { createReelMotion } from '../reels/start'
import { connectSpin } from '../round/request'

/** Created by AA-081. Modified by AA-102, AA-103, AA-104. */
async function setup(session = startFeature('base_trigger_4')) {
  const server = structuredClone(session)
  const clock = createMotionClock()
  const reels = await setupWindow('freeSpins')
  reels.arrange('landscape')
  const play = vi.fn()
  const motion = createReelMotion(clock, reels, { play })
  const finish = vi.spyOn(motion, 'finish')
  const hud = { show: vi.fn(), hide: vi.fn(), betweenSpins: vi.fn() }
  const button = Object.assign(new EventTarget(), { disabled: true, ariaLabel: '', dataset: {} })
  const keys = new EventTarget()
  const bet = { lineBet: 5, totalBet: 100, setLocked: vi.fn(), restore: vi.fn() }
  const win = { textContent: '' }
  const message = { textContent: '' }
  const amount = { textContent: '$1,249.00' }
  const paint = vi.fn(reels.paint)
  const request = vi.fn<typeof fetch>()
  let release!: (response: Response) => void
  // Callback created by AA-081.
  request.mockImplementation(() => {
    // Callback created by AA-081.
    return new Promise(resolve => { release = resolve })
  })
  const entry = featureEntry(clock, play, hud)
  const presentation = connectSpin({
    button, keys, motion, win, message, amount, paint, highlight: reels.highlights.show,
    ...entry.view,
    cycle: { clock, reels, play },
    // Callback created by AA-081.
    showLines: (lines, winners) => reels.lines.show(clock, lines, winners),
  }, session, bet, request)
  await entry.finish()

  /** Created by AA-081. */
  function sent(): FreeSpinRequest {
    return JSON.parse(String(request.mock.lastCall![1]!.body))
  }

  /** Created by AA-081. */
  async function answer(scenario: string, wrongRound = false) {
    const { roundId, requestId } = sent()
    const result = playFeatureTurn(server, roundId, scenario)
    if (wrongRound) result.round.id = 'different-round'
    release(Response.json({ ...result, requestId }))
    // Callback created by AA-081.
    await vi.waitFor(() => {
      if (wrongRound) expect(presentation.phase).toBe('blocked')
      else expect(finish).toHaveBeenCalledWith(result.spin)
    })
    return result
  }

  /** Created by AA-081. */
  async function advance(ms: number) {
    clock.advance(ms)
    // Let an awaited reel stop or line display finish before we advance the next frame.
    await Promise.resolve()
  }

  return { advance, session, button, keys, bet, hud, win, message, amount, paint, play, reels,
    presentation, request, sent, answer }
}

// Created by AA-081. Modified by AA-101.
test('450 ms starts one free request, a held reply cannot overlap, and a blank spin costs nothing', async () => {
  const game = await setup()
  const { advance, request, sent, hud, button, amount, win, message } = game
  await advance(449)
  expect(request).not.toHaveBeenCalled()
  expect(hud.show).toHaveBeenLastCalledWith({ multiplier: 'x1', count: '0/15' })
  await advance(1)
  expect(request).toHaveBeenCalledTimes(1)
  expect(request.mock.calls[0]).toEqual(['/api/freespin', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: expect.any(String),
    signal: expect.any(AbortSignal),
  }])
  const first = sent()
  expect(first).toEqual({
    sessionId: game.session.sessionId, roundId: game.session.round!.id, requestId: expect.stringMatching(/\S/),
  })
  expect(message.textContent).toBe('FREE SPIN 1 OF 15')
  expect(hud.show).toHaveBeenLastCalledWith({ multiplier: 'x1', count: '1/15' })
  expect(hud.betweenSpins).toHaveBeenLastCalledWith(false)
  expect(button).toMatchObject({ ariaLabel: 'STOP', disabled: false })
  expect(amount.textContent).toBe('$1,249.00')
  expect(win.textContent).toBe('$10.00')
  await advance(5_000)
  game.keys.dispatchEvent(Object.assign(new Event('keydown'), { code: 'Space' }))
  button.dispatchEvent(new Event('click'))
  expect(button.disabled).toBe(true)
  expect(request).toHaveBeenCalledTimes(1)
  const result = await game.answer('free_no_win_no_wild')
  await advance(309)
  expect(game.paint).toHaveBeenCalledTimes(1)
  await advance(1)
  expect(game.play).toHaveBeenCalledWith('reel_stop_all')
  expect(game.paint).toHaveBeenLastCalledWith(result.spin.window)
  expect(hud.show).toHaveBeenCalledTimes(2)
  expect(win.textContent).toBe('$10.00')
  expect(amount.textContent).toBe('$1,249.00')
  expect(hud.betweenSpins).toHaveBeenLastCalledWith(true)
  await advance(449)
  expect(request).toHaveBeenCalledTimes(1)
  await advance(1)
  expect(request).toHaveBeenCalledTimes(2)
  expect(sent().requestId).not.toBe(first.requestId)
  expect(sent().roundId).toBe(first.roundId)
  expect(hud.show).toHaveBeenLastCalledWith({ multiplier: 'x1', count: '2/15' })
})

// Created by AA-081.
test('two Scatters hold reels four and five, then both lines finish before the next delay', async () => {
  const { advance, request, answer, play, reels, win, hud, message } = await setup()
  await advance(450)
  expect(request).toHaveBeenCalledOnce()
  const result = await answer('free_tease')
  expect(result.spin.lineWins).toHaveLength(2)
  await advance(1_499)
  expect(reels.glow.visible).toBe(false)
  await advance(1)
  expect(reels.glow.visible).toBe(true)
  expect(reels.glow.x).toBe(1190)
  await advance(1_800)
  expect(reels.glow.x).toBe(1420)
  await advance(1_990)
  expect(reels.glow.visible).toBe(false)
  await advance(1_199)
  expect(request).toHaveBeenCalledOnce()
  expect(hud.betweenSpins).toHaveBeenLastCalledWith(false)
  await advance(1)
  expect(win.textContent).toBe('$12.75')
  expect(hud.show).toHaveBeenLastCalledWith({ multiplier: 'x1', count: '1/15' })
  await advance(449)
  expect(request).toHaveBeenCalledOnce()
  expect(message.textContent).not.toContain('LINE ')
  // Callback created by AA-081.
  expect(play.mock.calls.filter(([sound]) => sound === 'payline_tick')).toHaveLength(1)
  await advance(1)
  expect(request).toHaveBeenCalledTimes(2)
})

// Created by AA-081.
test('a resumed last spin is announced, stays locked and sends no eleventh request', async () => {
  const session = withOneFreeSpinLeft()
  session.settings = { ...session.settings, slamStopAllowed: false }
  const { advance, request, answer, hud, message, win, button, bet } = await setup(session)
  await advance(450)
  expect(request).toHaveBeenCalledOnce()
  expect(message.textContent).toBe('LAST FREE SPIN')
  expect(hud.show).toHaveBeenLastCalledWith({ multiplier: 'x3', count: '10/10' })
  expect(button.disabled).toBe(true)
  const result = await answer('free_no_win_no_wild')
  expect(result.round.complete).toBe(true)
  await advance(2_290)
  button.dispatchEvent(new Event('click'))
  await advance(10_000)
  expect(request).toHaveBeenCalledOnce()
  expect(win.textContent).toBe('$3.50')
  expect(button.disabled).toBe(true)
  expect(bet.setLocked).toHaveBeenLastCalledWith(true)
})

// Created by AA-081.
test('an extra award on spin ten keeps the same round open for spin eleven', async () => {
  const { advance, request, answer, sent, hud, message } = await setup(withOneFreeSpinLeft())
  await advance(450)
  const result = await answer('free_retrigger')
  expect(result.round.freeSpins?.awarded).toBe(20)
  await advance(7_000)
  await advance(1_200)
  expect(hud.show).toHaveBeenLastCalledWith({ multiplier: 'x3', count: '10/20' })
  await advance(449)
  expect(request).toHaveBeenCalledOnce()
  await advance(1)
  expect(request).toHaveBeenCalledTimes(2)
  expect(sent().roundId).toBe(result.round.id)
  expect(message.textContent).toBe('FREE SPIN 11 OF 20')
  expect(hud.show).toHaveBeenLastCalledWith({ multiplier: 'x3', count: '11/20' })
})

// Created by AA-081.
test('reopening a completed round never schedules a turn or unlocks paid play', async () => {
  const session = withOneFreeSpinLeft()
  playFeatureTurn(session, session.round!.id, 'free_no_win_no_wild')
  const { advance, presentation, request, button } = await setup(session)
  await advance(5_000)
  expect(presentation.phase).toBe('featureComplete')
  expect(button.disabled).toBe(true)
  expect(request).not.toHaveBeenCalled()
})

// Created by AA-081.
test('a reply for another round restores the confirmed counter and blocks further spins', async () => {
  const { advance, request, answer, hud, presentation, paint, button } = await setup()
  await advance(450)
  expect(request).toHaveBeenCalledOnce()
  await answer('free_no_win_no_wild', true)
  await advance(10_000)
  expect(presentation.phase).toBe('blocked')
  expect(hud.show).toHaveBeenLastCalledWith({ multiplier: 'x1', count: '0/15' })
  expect(request).toHaveBeenCalledOnce()
  expect(paint).toHaveBeenCalledOnce()
  expect(button.disabled).toBe(true)
})
