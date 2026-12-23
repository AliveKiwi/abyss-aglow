import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { initReply } from '../../../tests/fixtures/init'
import { playFeatureTurn, withOneFreeSpinLeft } from '../../../tests/fixtures/saved-feature'
import { setupSpinControls } from '../../../tests/fixtures/spin-controls'
import { createAutoplay } from '../controls/autoplay'
import { createMotionClock } from '../motion/clock'

// Callback created by AA-103.
beforeEach(() => { vi.useFakeTimers() })
// Callback created by AA-103.
afterEach(() => { vi.useRealTimers() })

/** Created by AA-103. Modified by AA-105. */
async function start(path: 'spin' | 'freespin' | 'ack') {
  const session = path === 'spin' ? initReply : withOneFreeSpinLeft()
  if (path === 'ack') playFeatureTurn(session, session.round!.id, 'free_no_win_no_wild')
  const clock = createMotionClock()
  const autoplay = createAutoplay(clock, true)
  const selectScene = vi.fn()
  const hud = { show: vi.fn(), hide: vi.fn(), betweenSpins: vi.fn() }
  const panel = Object.assign(new EventTarget(), { disabled: true, hidden: true })
  const game = setupSpinControls(session, undefined, {
    autoplay,
    welcome: vi.fn().mockResolvedValue(undefined),
    transition: {
      clock, hud, reels: { selectScene }, prepare: vi.fn().mockResolvedValue(true),
      draw: vi.fn(), music: vi.fn(), play: vi.fn(),
    },
    outro: { button: panel, open: vi.fn(), play: vi.fn(), musicLevel: vi.fn() },
  })
  await vi.advanceTimersByTimeAsync(0)
  if (path === 'spin') autoplay.start(10)
  else clock.advance(path === 'ack' ? 5_000 : 450)
  await vi.advanceTimersByTimeAsync(0)

  /** Created by AA-103. */
  function paths() {
    // Callback created by AA-103.
    return game.request.mock.calls.map(([url]) => url)
  }

  /** Created by AA-103. */
  async function reply(body: unknown) {
    game.answer(body)
    await vi.advanceTimersByTimeAsync(0)
  }

  /** Created by AA-103. */
  async function reject(code: string) {
    await reply({ error: { code, message: 'Refused', retryable: false } })
  }

  expect(paths()).toEqual(['/api/' + path])
  return { ...game, session, clock, autoplay, selectScene, hud, paths, reply, reject }
}

// Created by AA-103.
test('ROUND_IN_PROGRESS reads the saved Deep Dive once and cancels the remaining paid spins', async () => {
  const game = await start('spin')
  expect(game.autoplay.remaining).toBe(9)
  await game.reject('ROUND_IN_PROGRESS')
  expect(game.paths()).toEqual(['/api/spin', '/api/init'])
  expect(game.autoplay.active).toBe(false)
  expect(game.button.disabled).toBe(true)
  expect(game.message.textContent).toBe('Checking your round…')
  expect(game.changes.at(-1)).toBe('$1,250.00')
  expect(game.request.mock.lastCall![1]?.method).toBe('POST')
  expect(JSON.parse(String(game.request.mock.lastCall![1]?.body))).toEqual({
    sessionToken: 'practice-a', gameId: initReply.math.id, clientVersion: '1.0.0',
  })
  game.space()
  game.tap(2_000)
  game.clock.advance(10_000)
  expect(game.paths()).toHaveLength(2)

  const saved = withOneFreeSpinLeft()
  await game.reply(saved)
  expect(game.paint).toHaveBeenCalledExactlyOnceWith(saved.round!.spins.at(-1)!.window)
  expect(game.changes.at(-1)).toBe('$1,249.00')
  expect(game.win.textContent).toBe('$3.50')
  expect(game.presentation.phase).toBe('featurePending')
  expect(game.hud.show).toHaveBeenLastCalledWith({ count: '9/10', multiplier: 'x3' })
  expect(game.button.disabled).toBe(true)
  game.space()
  game.clock.advance(450)
  expect(game.paths()).toEqual(['/api/spin', '/api/init', '/api/freespin'])
  expect(game.sent()).toMatchObject({ roundId: saved.round!.id })
  await game.reject('NO_ROUND_IN_PROGRESS')
  expect(game.paths().at(-1)).toBe('/api/init')
  await game.reply({ ...initReply, balance: 125_250 })
  expect(game.presentation.phase).toBe('idle')
  expect(game.changes.at(-1)).toBe('$1,252.50')
})

// Created by AA-103.
test.each(['freespin', 'ack'] as const)('NO_ROUND_IN_PROGRESS on %s restores the settled balance once', async path => {
  const game = await start(path)
  await game.reject('NO_ROUND_IN_PROGRESS')
  expect(game.paths()).toEqual(['/api/' + path, '/api/init'])
  await game.reply({ ...initReply, balance: 125_250 })
  expect(game.presentation.phase).toBe('idle')
  expect(game.selectScene).toHaveBeenLastCalledWith('base')
  expect(game.hud.hide).toHaveBeenCalledOnce()
  expect(game.changes.at(-1)).toBe('$1,252.50')
  expect(game.button.disabled).toBe(false)
  game.clock.advance(10_000)
  expect(game.paths()).toHaveLength(2)
  game.space()
  expect(game.paths()).toEqual(['/api/' + path, '/api/init', '/api/spin'])
  expect(game.changes.at(-1)).toBe('$1,251.50')
})

// Created by AA-103.
test.each(['spin', 'freespin', 'ack'] as const)('SESSION_EXPIRED on %s waits for an explicit reload', async path => {
  const game = await start(path)
  await game.reject('SESSION_EXPIRED')
  expect(game.message.textContent).toBe('Your session has ended. Please reload the game.')
  expect(game.presentation.phase).toBe('blocked')
  expect(game.button.disabled).toBe(true)
  expect(game.bet.setLocked).toHaveBeenLastCalledWith(true)
  expect(game.autoplay.active).toBe(false)
  game.tap(2_000)
  game.space()
  game.autoplay.start(10)
  game.clock.advance(10_000)
  await vi.runAllTimersAsync()
  expect(game.paths()).toEqual(['/api/' + path])
})

// Created by AA-103.
test('the same round can advance from a rejected free spin to a credited summary and then close', async () => {
  const game = await start('freespin')
  const finished = structuredClone(game.session)
  playFeatureTurn(finished, finished.round!.id, 'free_no_win_no_wild')
  await game.reject('NO_ROUND_IN_PROGRESS')
  await game.reply(finished)
  expect(game.presentation.phase).toBe('featureComplete')
  expect(game.changes.at(-1)).toBe('$1,252.50')
  game.clock.advance(5_000)
  await vi.advanceTimersByTimeAsync(0)
  expect(game.paths().at(-1)).toBe('/api/ack')
  await game.reject('NO_ROUND_IN_PROGRESS')
  expect(game.paths()).toEqual(['/api/freespin', '/api/init', '/api/ack', '/api/init'])
  await game.reply({ ...finished, round: null })
  expect(game.changes.at(-1)).toBe('$1,252.50')
  expect(game.presentation.phase).toBe('idle')
})

// Created by AA-103.
test.each(['freespin', 'ack'] as const)('a refresh cannot automatically repeat the same rejected %s', async path => {
  const game = await start(path)
  await game.reject('NO_ROUND_IN_PROGRESS')
  await game.reply(game.session)
  game.clock.advance(10_000)
  await vi.runAllTimersAsync()
  expect(game.paths()).toEqual(['/api/' + path, '/api/init'])
  expect(game.presentation.phase).toBe('blocked')
  expect(game.message.textContent).toContain('Reload')
})

// Created by AA-103.
test('a second missing round without a successful turn cannot loop through new round IDs', async () => {
  const game = await start('freespin')
  await game.reject('NO_ROUND_IN_PROGRESS')
  const other = withOneFreeSpinLeft()
  await game.reply(other)
  game.clock.advance(450)
  expect(game.sent()).toMatchObject({ roundId: other.round!.id })
  await game.reject('NO_ROUND_IN_PROGRESS')
  game.clock.advance(10_000)
  expect(game.paths()).toEqual(['/api/freespin', '/api/init', '/api/freespin'])
  expect(game.presentation.phase).toBe('blocked')
})

// Created by AA-103.
test.each([
  { error: { code: 'ROUND_IN_PROGRESS' } },
  { ...initReply, balance: -1 },
  { ...initReply, sessionId: 'somebody-else' },
  { ...initReply, round: undefined },
])('an unusable refresh cannot enable another stake', async reply => {
  const game = await start('spin')
  await game.reject('ROUND_IN_PROGRESS')
  await game.reply(reply)
  game.space()
  game.clock.advance(10_000)
  expect(game.paths()).toEqual(['/api/spin', '/api/init'])
  expect(game.changes.at(-1)).toBe('$1,250.00')
  expect(game.presentation.phase).toBe('blocked')
  expect(game.message.textContent).toContain('Reload')
})

// Created by AA-103.
test('expiry during the refresh also asks for a manual reload', async () => {
  const game = await start('spin')
  await game.reject('ROUND_IN_PROGRESS')
  await game.reject('SESSION_EXPIRED')
  expect(game.message.textContent).toBe('Your session has ended. Please reload the game.')
  expect(game.button.disabled).toBe(true)
  expect(game.paths()).toEqual(['/api/spin', '/api/init'])
})
