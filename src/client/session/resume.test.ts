import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { initReply } from '../../../tests/fixtures/init'
import { playFeatureTurn, startFeature, withOneFreeSpinLeft } from '../../../tests/fixtures/saved-feature'
import { createBetControl } from '../controls/bet'
import { createMotionClock } from '../motion/clock'
import { connectSpin } from '../round/request'
import { showBalance } from './balance'
import { resumeRoute } from './resume'

// Callback created by AA-104.
beforeEach(() => { vi.useFakeTimers() })
// Callback created by AA-104.
afterEach(() => { vi.useRealTimers() })

/** Created by AA-104. */
function button() {
  return Object.assign(new EventTarget(), { disabled: true, hidden: true, ariaLabel: '', dataset: {} })
}

/** Created by AA-104. */
async function reopen(session = initReply) {
  const clock = createMotionClock()
  const stake = { textContent: '' }
  const plus = button()
  const minus = button()
  const bet = createBetControl({ label: { textContent: '' }, amount: stake, plus, minus }, session)
  const amount = { textContent: '' }
  const progress = { hidden: false, value: 0 }
  // Callback created by AA-104.
  await showBalance({ amount, label: { textContent: '' }, progress }, async () => ({ status: 'ready', session }))
  let tap!: () => void
  // Callback created by AA-104.
  const welcome = vi.fn(() => new Promise<void>(
    // Callback created by AA-104.
    resolve => { tap = resolve },
  ))
  const intro = {
    button: button(), open: vi.fn().mockResolvedValue(undefined), draw: vi.fn(), close: vi.fn(), musicLevel: vi.fn(),
  }
  const play = vi.fn()
  const hud = { show: vi.fn(), hide: vi.fn(), betweenSpins: vi.fn() }
  const selectScene = vi.fn()
  const transition = {
    clock, hud, play, music: vi.fn(), reels: { selectScene }, draw: vi.fn(), prepare: vi.fn().mockResolvedValue(true),
  }
  const paint = vi.fn()
  const highlight = vi.fn()
  const spin = button()
  const keys = new EventTarget()
  const win = { textContent: '' }
  const request = vi.fn<typeof fetch>()
  const view = {
    button: spin, keys, amount, win, message: { textContent: '' }, paint, highlight, welcome, intro, transition,
    trigger: { clock, play, highlights: { show: highlight, scaleWinners: vi.fn() } },
  }
  const presentation = connectSpin(view, session, bet, request)

  /** Created by AA-104. */
  async function advance(ms: number) {
    clock.advance(ms)
    await vi.advanceTimersByTimeAsync(0)
  }

  /** Created by AA-104. */
  function accept() { tap() }

  return { ...view, stake, plus, minus, play, selectScene, hud, request, presentation, accept, advance }
}

// Created by AA-104.
test('the $2 trigger waits on its original base screen for a tap, then dives before requesting spin one', async () => {
  const saved = startFeature('base_trigger_3', 10)
  const game = await reopen(saved)
  expect(game.stake.textContent).toBe('$2.00')
  expect(game.amount.textContent).toBe('$1,248.00')
  expect(game.win.textContent).toBe('$4.00')
  expect(game.paint).toHaveBeenCalledExactlyOnceWith([
    ['SC', 'H3', 'H2'], ['H2', 'A', 'K'], ['SC', 'H3', 'H4'], ['A', 'H3', 'A'], ['SC', 'H4', 'A'],
  ])
  expect(game.highlight).toHaveBeenCalledWith(new Set([0, 2, 4]))
  expect(game.welcome).toHaveBeenCalledOnce()
  expect(game.selectScene).not.toHaveBeenCalledWith('freeSpins')
  for (const control of [game.button, game.plus, game.minus]) expect(control.disabled).toBe(true)
  game.keys.dispatchEvent(Object.assign(new Event('keydown'), { code: 'Space' }))
  game.button.dispatchEvent(new Event('click'))
  await game.advance(60_000)
  expect(game.intro.open).not.toHaveBeenCalled()
  expect(game.hud.show).not.toHaveBeenCalled()
  expect(game.request).not.toHaveBeenCalled()
  expect(game.play).not.toHaveBeenCalledWith('fs_trigger')

  game.accept()
  await game.advance(0)
  expect(game.intro.open).toHaveBeenCalledExactlyOnceWith('10', 'FREE SPINS AWARDED')
  await game.advance(1_199)
  game.intro.button.dispatchEvent(new Event('click'))
  expect(game.intro.button.hidden).toBe(false)
  await game.advance(1)
  game.intro.button.dispatchEvent(new Event('click'))
  await game.advance(0)
  expect(game.play).toHaveBeenCalledExactlyOnceWith('fs_intro_dive')
  await game.advance(799)
  expect(game.selectScene).not.toHaveBeenCalledWith('freeSpins')
  await game.advance(1)
  expect(game.selectScene).toHaveBeenLastCalledWith('freeSpins')
  expect(game.hud.show).toHaveBeenLastCalledWith({ count: '0/10', multiplier: 'x1' })
  await game.advance(1_000)
  await game.advance(449)
  expect(game.request).not.toHaveBeenCalled()
  await game.advance(1)
  expect(game.request).toHaveBeenCalledExactlyOnceWith('/api/freespin', expect.anything())
  expect(JSON.parse(String(game.request.mock.calls[0][1]?.body))).toEqual({
    sessionId: saved.sessionId, roundId: saved.round!.id, requestId: expect.any(String),
  })
  expect(game.paint).toHaveBeenCalledOnce()
  expect(game.amount.textContent).toBe('$1,248.00')
})

// Created by AA-104.
test('a null round opens idle at the default bet without an invitation or an automatic spin', async () => {
  const game = await reopen()
  await game.advance(60_000)
  expect(game.presentation.phase).toBe('idle')
  expect(game.stake.textContent).toBe('$1.00')
  expect(game.amount.textContent).toBe('$1,250.00')
  expect(game.button.disabled).toBe(false)
  expect(game.welcome).not.toHaveBeenCalled()
  expect(game.intro.open).not.toHaveBeenCalled()
  expect(game.paint).not.toHaveBeenCalled()
  expect(game.request).not.toHaveBeenCalled()
})

// Created by AA-104.
test('a round mismatch can find a 40-cent trigger and must still wait before starting its 15 spins', async () => {
  const game = await reopen()
  const saved = startFeature('base_trigger_4', 2)
  game.request.mockResolvedValueOnce(Response.json({
    error: { code: 'ROUND_IN_PROGRESS', message: 'Round open', retryable: false },
  })).mockResolvedValueOnce(Response.json(saved))
  game.button.dispatchEvent(new Event('click'))
  await game.advance(0)
  expect(game.welcome).toHaveBeenCalledOnce()
  expect(game.stake.textContent).toBe('$0.40')
  expect(game.amount.textContent).toBe('$1,249.60')
  expect(game.win.textContent).toBe('$4.00')
  expect(game.transition.prepare).not.toHaveBeenCalled()
  await game.advance(60_000)
  expect(game.request).toHaveBeenCalledTimes(2)
  game.accept()
  await game.advance(0)
  expect(game.intro.open).toHaveBeenCalledExactlyOnceWith('15', 'FREE SPINS AWARDED')
  await game.advance(4_000)
  await game.advance(1_800)
  expect(game.hud.show).toHaveBeenLastCalledWith({ count: '0/15', multiplier: 'x1' })
  expect(game.transition.prepare).toHaveBeenCalledOnce()
  expect(game.request).toHaveBeenCalledTimes(2)
})

// Created by AA-104.
test('the saved stage keeps later turns and the summary out of the trigger invitation', () => {
  expect(resumeRoute(null)).toEqual({ stage: 'idle', scene: 'base' })
  expect(resumeRoute(startFeature('base_trigger_3').round)).toMatchObject({ stage: 'trigger', scene: 'base' })
  const session = withOneFreeSpinLeft()
  expect(resumeRoute(session.round)).toMatchObject({ stage: 'freeSpins', scene: 'freeSpins' })
  playFeatureTurn(session, session.round!.id, 'free_no_win_no_wild')
  expect(resumeRoute(session.round)).toMatchObject({ stage: 'outro', scene: 'freeSpins' })
})

// Created by AA-104.
test('failed dive artwork leaves the original award locked with no new request', async () => {
  const game = await reopen(startFeature('base_trigger_3', 10))
  game.transition.prepare.mockResolvedValueOnce(false)
  game.accept()
  await game.advance(0)
  await game.advance(4_000)
  await game.advance(60_000)
  expect(game.message.textContent).toBe('Game artwork could not load. Reload the page to try again.')
  expect(game.selectScene).not.toHaveBeenCalledWith('freeSpins')
  expect(game.button.disabled).toBe(true)
  expect(game.amount.textContent).toBe('$1,248.00')
  expect(game.win.textContent).toBe('$4.00')
  expect(game.request).not.toHaveBeenCalled()
})
