import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { initReply } from '../../../tests/fixtures/init'
import { playFeatureTurn, startFeature, withCapPending, withOneFreeSpinLeft } from '../../../tests/fixtures/saved-feature'
import { createBetControl } from '../controls/bet'
import { createMotionClock } from '../motion/clock'
import { connectSpin } from '../round/request'
import { createBigWin } from '../wins/big-win'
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

/** Created by AA-104. Modified by AA-105, AA-106, AA-114. */
async function reopen(session = initReply) {
  const clock = createMotionClock()
  const stake = { textContent: '' }
  const plus = button()
  const minus = button()
  const bet = createBetControl({ label: { textContent: '' }, amount: stake, plus, minus }, session)
  const balances: string[] = []
  const amount = {
    /** Created by AA-106. */
    get textContent() { return balances.at(-1) ?? '' },
    /** Created by AA-106. */
    set textContent(value: string) { balances.push(value) },
  }
  const progress = { hidden: false, value: 0 }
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
  const openingBalances: string[] = []
  /** Created by AA-106. */
  function recordBalance() { openingBalances.push(amount.textContent) }
  const layer = { button: button(), setTitle: vi.fn(recordBalance), draw: vi.fn(), close: vi.fn() }
  const outro = {
    button: button(), play, musicLevel: vi.fn(), open: vi.fn(recordBalance),
    maximum: { clock, load: vi.fn().mockResolvedValue(layer) },
  }
  const view = {
    button: spin, keys, amount, win, message: { textContent: '' }, paint, highlight, welcome, intro, transition,
    outro, bigWin: vi.fn(createBigWin(clock, play, layer)),
    trigger: { clock, play, highlights: { show: highlight, scaleWinners: vi.fn() } },
    collect: {
      clock, play, cells: [], meter: { x: 0, y: 0 }, draw: vi.fn(), bump: vi.fn(), whenLanded: vi.fn(),
    },
    counter: { count: vi.fn(), announce: vi.fn(), skip: vi.fn() },
  }
  // Match main.ts, where the loader connects play before returning the session to showBalance.
  let presentation!: ReturnType<typeof connectSpin>
  // Callback created by AA-104. Modified by AA-106.
  await showBalance({ amount, label: { textContent: '' }, progress }, async () => {
    presentation = connectSpin(view, session, bet, request)
    return { status: 'ready', session }
  })

  /** Created by AA-104. */
  async function advance(ms: number) {
    clock.advance(ms)
    await vi.advanceTimersByTimeAsync(0)
  }

  /** Created by AA-104. */
  function accept() { tap() }

  return {
    ...view, stake, plus, minus, play, selectScene, hud, request, presentation, accept, advance,
    balances, openingBalances, layer,
  }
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

// Created by AA-106.
test('the paid tenth spin opens the total with its balance already visible and waits for one dismissal', async () => {
  const saved = withOneFreeSpinLeft()
  const roundId = saved.round!.id
  const last = playFeatureTurn(saved, roundId, 'free_no_win_no_wild')
  const game = await reopen(saved)
  await game.advance(0)
  expect(game.paint).toHaveBeenCalledExactlyOnceWith(last.spin.window)
  expect(game.hud.show).toHaveBeenCalledExactlyOnceWith({ count: '10/10', multiplier: 'x3' })
  expect(game.win.textContent).toBe('$3.50')
  expect(game.welcome).not.toHaveBeenCalled()
  expect(game.bigWin).not.toHaveBeenCalled()
  expect(game.outro.open).toHaveBeenCalledExactlyOnceWith('TOTAL WIN', '$3.50', 'IN 10 FREE SPINS')
  expect(game.openingBalances).toEqual(['$1,252.50'])
  expect(game.button.disabled).toBe(true)
  await game.advance(1_499)
  game.outro.button.dispatchEvent(new Event('click'))
  expect(game.request).not.toHaveBeenCalled()
  await game.advance(1)
  // Callback created by AA-106.
  game.request.mockImplementationOnce(async (_, init) => {
    const { requestId } = JSON.parse(String(init?.body))
    return Response.json({ requestId, balance: saved.balance })
  })
  game.outro.button.dispatchEvent(new Event('click'))
  game.outro.button.dispatchEvent(new Event('click'))
  await game.advance(0)
  expect(game.request).toHaveBeenCalledExactlyOnceWith('/api/ack', expect.anything())
  expect(JSON.parse(String(game.request.mock.calls[0][1]?.body))).toEqual({
    sessionId: saved.sessionId, roundId, requestId: expect.any(String),
  })
  expect(game.amount.textContent).toBe('$1,252.50')
  await game.advance(1_800)
  expect(game.balances).toEqual(['', '$1,252.50'])
  expect(game.presentation.phase).toBe('idle')
  expect(game.button.disabled).toBe(false)
})

// Created by AA-106.
test('a large last screen celebrates the whole round while WIN and the paid balance stay still', async () => {
  const saved = withOneFreeSpinLeft('free_no_win_no_wild')
  const last = playFeatureTurn(saved, saved.round!.id, 'free_largest_screen')
  const game = await reopen(saved)
  expect(game.paint).toHaveBeenCalledExactlyOnceWith(last.spin.window)
  expect(game.hud.show).toHaveBeenCalledExactlyOnceWith({ count: '10/10', multiplier: 'x6' })
  expect(game.bigWin).toHaveBeenCalledExactlyOnceWith(108_800, 100, expect.any(Function))
  expect(game.openingBalances).toEqual(['$2,337.00'])
  expect(game.win.textContent).toBe('$1,088.00')
  game.layer.button.dispatchEvent(new Event('click'))
  expect(game.layer.draw).toHaveBeenLastCalledWith('$1,088.00', expect.any(Number), 1)
  expect(game.outro.open).not.toHaveBeenCalled()
  game.layer.button.dispatchEvent(new Event('click'))
  await game.advance(0)
  expect(game.outro.open).toHaveBeenCalledExactlyOnceWith('TOTAL WIN', '$1,088.00', 'IN 10 FREE SPINS')
  expect(game.balances).toEqual(['', '$2,337.00'])
  expect(game.request).not.toHaveBeenCalled()
})

// Created by AA-106.
test.each([
  { vector: 4, scenario: 'free_five_wilds_line', played: 3, multiplier: 'x16' },
  { vector: 5, scenario: 'free_retrigger_5', played: 7, multiplier: 'x15' },
] as const)('a cap on turn $played restores one EPIC and the actual count with no more spins', async ({
  vector, scenario, played, multiplier,
}) => {
  const saved = withCapPending(vector)
  const last = playFeatureTurn(saved, saved.round!.id, scenario)
  const game = await reopen(saved)
  await game.advance(0)
  expect(game.paint).toHaveBeenCalledExactlyOnceWith(last.spin.window)
  expect(game.hud.show).toHaveBeenCalledExactlyOnceWith({ count: played + '/10', multiplier })
  expect(game.layer.setTitle).toHaveBeenCalledExactlyOnceWith('epic', 0)
  expect(game.layer.draw).toHaveBeenCalledWith('$5,000.00', 0, 1)
  expect(game.openingBalances).toEqual(['$6,249.00'])
  expect(game.win.textContent).toBe('$5,000.00')
  expect(game.message.textContent).toBe('MAXIMUM WIN REACHED')
  expect(game.welcome).not.toHaveBeenCalled()
  expect(game.bigWin).not.toHaveBeenCalled()
  expect(game.collect.whenLanded).not.toHaveBeenCalled()
  await game.advance(2_999)
  expect(game.outro.open).not.toHaveBeenCalled()
  await game.advance(1)
  expect(game.outro.open).toHaveBeenCalledExactlyOnceWith('TOTAL WIN', '$5,000.00', `IN ${played} FREE SPINS`)
  expect(game.play.mock.calls).toEqual([['max_win'], ['fs_total_win']])
  await game.advance(4_999)
  expect(game.request).not.toHaveBeenCalled()
  expect(game.amount.textContent).toBe('$6,249.00')
})

// Created by AA-106.
test('an acknowledgement cannot credit the settled win again', async () => {
  const saved = withOneFreeSpinLeft()
  const last = playFeatureTurn(saved, saved.round!.id, 'free_no_win_no_wild')
  const game = await reopen(saved)
  await game.advance(0)
  // Callback created by AA-106.
  game.request.mockImplementationOnce(async (_, init) => {
    const { requestId } = JSON.parse(String(init?.body))
    return Response.json({ requestId, balance: saved.balance + last.round.totalWin })
  })
  await game.advance(5_000)
  await game.advance(1_800)
  expect(game.request).toHaveBeenCalledExactlyOnceWith('/api/ack', expect.anything())
  expect(game.amount.textContent).toBe('$1,252.50')
  expect(game.button.disabled).toBe(true)
  expect(game.message.textContent).toContain('Reload')
})
