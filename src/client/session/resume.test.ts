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

/** Created by AA-104. Modified by AA-105. */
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
    collect: {
      clock, play, cells: [], meter: { x: 0, y: 0 }, draw: vi.fn(), bump: vi.fn(), whenLanded: vi.fn(),
    },
    counter: { count: vi.fn(), announce: vi.fn(), skip: vi.fn() },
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

// Created by AA-105.
test.each([
  {
    scenario: 'free_two_wilds_win', multiplier: 'x3', total: '$3.50',
    window: [['A', 'TEN', 'SC'], ['WD', 'TEN', 'Q'], ['J', 'A', 'H4'], ['WD', 'K', 'TEN'], ['H2', 'J', 'A']],
  },
  {
    scenario: 'free_three_wilds', multiplier: 'x4', total: '$3.00',
    window: [['Q', 'J', 'H2'], ['WD', 'H2', 'K'], ['H4', 'J', 'H1'], ['WD', 'K', 'TEN'], ['A', 'WD', 'K']],
  },
])('resuming $scenario waits on the settled screen before asking for spin two', async ({
  scenario, multiplier, total, window,
}) => {
  const saved = startFeature('base_trigger_3')
  const roundId = saved.round!.id
  playFeatureTurn(saved, roundId, scenario)
  const game = await reopen(saved)

  expect(game.selectScene).toHaveBeenCalledExactlyOnceWith('freeSpins')
  expect(game.paint).toHaveBeenCalledExactlyOnceWith(window)
  expect(game.hud.show).toHaveBeenCalledExactlyOnceWith({ count: '1/10', multiplier })
  expect(game.win.textContent).toBe(total)
  expect(game.stake.textContent).toBe('$1.00')
  expect(game.amount.textContent).toBe('$1,249.00')
  expect(game.welcome).toHaveBeenCalledOnce()
  for (const control of [game.button, game.plus, game.minus]) expect(control.disabled).toBe(true)
  game.keys.dispatchEvent(Object.assign(new Event('keydown'), { code: 'Space' }))
  await game.advance(60_000)
  expect(game.request).not.toHaveBeenCalled()
  expect(game.play).not.toHaveBeenCalled()
  expect(game.intro.open).not.toHaveBeenCalled()

  const next = playFeatureTurn(structuredClone(saved), roundId, 'free_no_win_no_wild')
  // Callback created by AA-105.
  game.request.mockImplementationOnce(async (_, init) => {
    const { requestId } = JSON.parse(String(init?.body))
    return Response.json({ ...next, requestId })
  })
  game.accept()
  await game.advance(0)
  await game.advance(449)
  expect(game.paint).toHaveBeenCalledOnce()
  expect(game.hud.show).toHaveBeenCalledOnce()
  expect(game.request).not.toHaveBeenCalled()
  expect(game.play).not.toHaveBeenCalled()
  await game.advance(1)
  expect(game.request).toHaveBeenCalledExactlyOnceWith('/api/freespin', expect.anything())
  expect(JSON.parse(String(game.request.mock.calls[0][1]?.body))).toEqual({
    sessionId: saved.sessionId, roundId, requestId: expect.any(String),
  })
  expect(game.paint).toHaveBeenLastCalledWith(next.spin.window)
  expect(game.hud.show).toHaveBeenLastCalledWith({ count: '2/10', multiplier })
  expect(game.win.textContent).toBe(total)
  expect(game.welcome).toHaveBeenCalledOnce()
})

// Created by AA-105.
test('a second reload keeps the retrigger and the Wilds in the total without collecting either again', async () => {
  const saved = startFeature('base_trigger_3', 10)
  const id = saved.round!.id
  playFeatureTurn(saved, id, 'free_retrigger')
  const last = playFeatureTurn(saved, id, 'free_two_wilds_win')
  expect(last.spin.win).toBe(300)
  expect(last.round.freeSpins).toMatchObject({ featureWin: 700, played: 2, awarded: 20, remaining: 18 })
  const before = structuredClone(saved)

  for (let reload = 0; reload < 2; reload++) {
    const game = await reopen(saved)
    await game.advance(60_000)
    expect(game.welcome).toHaveBeenCalledOnce()
    expect(game.stake.textContent).toBe('$2.00')
    expect(game.amount.textContent).toBe('$1,248.00')
    expect(game.paint).toHaveBeenCalledExactlyOnceWith(last.spin.window)
    expect(game.highlight).toHaveBeenCalledExactlyOnceWith(new Set([0, 1, 7]))
    expect(game.hud.show).toHaveBeenCalledExactlyOnceWith({ count: '2/20', multiplier: 'x3' })
    expect(game.win.textContent).toBe('$11.00')
    expect(game.collect.whenLanded).not.toHaveBeenCalled()
    expect(game.collect.bump).not.toHaveBeenCalled()
    expect(game.counter.count).not.toHaveBeenCalled()
    expect(game.play).not.toHaveBeenCalled()
    expect(game.request).not.toHaveBeenCalled()
    expect(saved).toEqual(before)
  }
})

// Created by AA-105.
test('a quiet half-bet result keeps its Wild and money without restoring celebration frames', async () => {
  const saved = startFeature('base_trigger_3')
  saved.settings.celebrateWinsBelowBet = false
  const last = playFeatureTurn(saved, saved.round!.id, 'free_half_bet')
  expect(last.spin.win).toBe(50)
  const game = await reopen(saved)
  expect(game.paint).toHaveBeenCalledExactlyOnceWith(last.spin.window)
  expect(game.hud.show).toHaveBeenCalledExactlyOnceWith({ count: '1/10', multiplier: 'x2' })
  expect(game.win.textContent).toBe('$2.50')
  expect(game.highlight).toHaveBeenCalledExactlyOnceWith(new Set())
})
