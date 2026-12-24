import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { initReply } from '../../../tests/fixtures/init'
import { dropFirstReply, temporaryFailure } from '../../../tests/fixtures/lost-replies'
import { exampleSpin, setupSpinControls, withOneFreeSpinLeft } from '../../../tests/fixtures/spin-controls'
import { createAutoplay } from '../controls/autoplay'
import { createMotionClock } from '../motion/clock'
import { postRound } from './retry'

// Callback created by AA-101.
beforeEach(() => { vi.useFakeTimers() })
// Callback created by AA-101.
afterEach(() => { vi.useRealTimers() })

// Created by AA-132.
test('a busy server delays the same spin by the requested whole seconds', async () => {
  const payload = { sessionId: 'guest', requestId: 'paid', lineBet: 5 }
  const saved = { ...exampleSpin('base_no_win'), requestId: payload.requestId }
  const busy = new Response(null, { status: 429, headers: { 'Retry-After': '10' } })
  const request = vi.fn<typeof fetch>().mockResolvedValueOnce(busy).mockResolvedValueOnce(Response.json(saved))
  const delay = vi.fn().mockResolvedValue(undefined)
  expect(await postRound(request, '/api/spin', payload, delay)).toEqual(saved)
  expect(delay.mock.calls).toEqual([[10_000]])
  expect(request).toHaveBeenCalledTimes(2)
  for (const [, init] of request.mock.calls) expect(init?.body).toBe(JSON.stringify(payload))
})

// Created by AA-132.
test.each(['', '0', '-1', '1.5', '11', 'later'])('a 429 with invalid spin delay "%s" stops safely', async value => {
  const response = new Response(null, { status: 429, headers: { 'Retry-After': value } })
  const request = vi.fn<typeof fetch>().mockResolvedValue(response)
  const payload = { sessionId: 'guest', requestId: 'paid', lineBet: 5 }
  await expect(postRound(request, '/api/spin', payload, vi.fn())).rejects.toThrow()
  expect(request).toHaveBeenCalledTimes(1)
})

// Created by AA-101.
test('losing the reply after a paid spin is saved costs one stake and shows the saved window once', async () => {
  const { request, bodies, session, writes, draw } = dropFirstReply()
  const game = setupSpinControls()
  game.request.mockImplementation(request)

  game.space()
  await vi.advanceTimersByTimeAsync(249)
  const saved = session.replies.get(game.sent().requestId)
  if (!saved || !('spin' in saved)) throw new Error('Expected a saved spin')
  expect(writes).toEqual([124_900])
  expect(bodies).toHaveLength(1)
  expect(game.paint).not.toHaveBeenCalled()
  game.space()
  await vi.advanceTimersByTimeAsync(1)
  expect(bodies).toEqual([bodies[0], bodies[0]])
  expect(draw).toHaveBeenCalledTimes(5)
  expect(writes).toEqual([124_900])
  expect(game.changes).toEqual(['$1,249.00'])
  expect(game.paint).toHaveBeenCalledExactlyOnceWith(saved.spin.window)
  expect(game.presentation.phase).toBe('idle')
})

// Created by AA-101.
test('a silent request times out before a fresh attempt can start', async () => {
  const game = setupSpinControls()
  // Callback created by AA-101.
  game.request.mockImplementationOnce(async (_, init) => {
    const signal = init!.signal!
    // Callback created by AA-101.
    return new Promise((_, reject) => {
      // Callback created by AA-101.
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    })
  })
  game.space()
  const first = game.request.mock.calls[0][1]!
  await vi.advanceTimersByTimeAsync(9_999)
  expect(first.signal?.aborted).toBe(false)
  await vi.advanceTimersByTimeAsync(1)
  expect(first.signal?.aborted).toBe(true)
  await vi.advanceTimersByTimeAsync(249)
  expect(game.request).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(1)
  expect(game.request).toHaveBeenCalledTimes(2)
  const second = game.request.mock.calls[1][1]!
  expect(second.signal?.aborted).toBe(false)
  expect(second.body).toBe(first.body)
  game.answer({ ...exampleSpin('base_no_win'), requestId: game.sent().requestId })
  await vi.advanceTimersByTimeAsync(0)
  expect(game.presentation.phase).toBe('idle')
  expect(vi.getTimerCount()).toBe(0)
})

// Created by AA-101.
test('three unsuccessful retries stop autoplay and block further bets until reload', async () => {
  const clock = createMotionClock()
  const autoplay = createAutoplay(clock, true)
  const game = setupSpinControls(initReply, undefined, { autoplay })
  // Callback created by AA-101.
  game.request.mockImplementation(async () => temporaryFailure())
  autoplay.start(10)
  await vi.advanceTimersByTimeAsync(1_749)
  expect(game.request).toHaveBeenCalledTimes(3)
  expect(autoplay.remaining).toBe(9)
  expect(game.presentation.phase).toBe('requesting')
  await vi.advanceTimersByTimeAsync(1)
  expect(autoplay.active).toBe(false)
  expect(autoplay.remaining).toBe(0)
  expect(game.presentation.phase).toBe('blocked')
  expect(game.message.textContent).toBe('Spin unconfirmed. Reload to check your balance.')
  expect(game.button.disabled).toBe(true)
  expect(game.paint).not.toHaveBeenCalled()
  clock.advance(5_000)
  game.space()
  await vi.runAllTimersAsync()
  expect(game.request).toHaveBeenCalledTimes(4)
  for (const [url, init] of game.request.mock.calls) {
    expect(url).toBe('/api/spin')
    expect(init?.body).toBe(game.request.mock.calls[0][1]?.body)
  }
})

// Created by AA-101.
test('temporary failures share one delay schedule and can recover on the last attempt', async () => {
  const delay = vi.fn().mockResolvedValue(undefined)
  const payload = { sessionId: 's-1', requestId: 'A', lineBet: 5 }
  const saved = { ...exampleSpin('base_no_win'), requestId: payload.requestId }
  const request = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(temporaryFailure())
    .mockRejectedValueOnce(new DOMException('No response', 'TimeoutError'))
    .mockRejectedValueOnce(new TypeError('Failed to fetch'))
    .mockResolvedValueOnce(Response.json(saved))
  expect(await postRound(request, '/api/spin', payload, delay)).toEqual(saved)
  expect(delay.mock.calls).toEqual([[250], [500], [1_000]])
  expect(request).toHaveBeenCalledTimes(4)
  for (const [, init] of request.mock.calls) expect(init?.body).toBe(JSON.stringify(payload))
})

// Created by AA-101.
test.each([
  null, { error: null },
  { error: { code: 'SERVER_ERROR', retryable: false } },
  { error: { code: 'UNKNOWN', retryable: true } },
])(
  'a malformed or permanent failure (%j) blocks without retrying', async reply => {
    const game = setupSpinControls()
    // Callback created by AA-101.
    game.request.mockImplementation(async () => Response.json(reply))
    game.space()
    await vi.runAllTimersAsync()
    expect(game.request).toHaveBeenCalledTimes(1)
    expect(game.presentation.phase).toBe('blocked')
  },
)

// Created by AA-101. Modified by AA-103.
test.each(['INSUFFICIENT_FUNDS', 'INVALID_BET', 'ROUND_IN_PROGRESS', 'NO_ROUND_IN_PROGRESS', 'SESSION_EXPIRED'])(
  '%s reaches its handler without retrying the paid spin', async code => {
    const game = setupSpinControls()
    game.space()
    game.answer({ error: { code, message: 'Refused', retryable: false } })
    await vi.runAllTimersAsync()
    const mismatch = code === 'ROUND_IN_PROGRESS' || code === 'NO_ROUND_IN_PROGRESS'
    // Callback created by AA-103.
    const paths = game.request.mock.calls.map(([url]) => url)
    expect(paths).toEqual(mismatch ? ['/api/spin', '/api/init'] : ['/api/spin'])
    expect(game.presentation.phase).not.toBe('requesting')
    expect(game.paint).not.toHaveBeenCalled()
  },
)

// Created by AA-101. Modified by AA-105.
test('a lost final free spin and a lost acknowledgement each reuse their own ID', async () => {
  const saved = withOneFreeSpinLeft()
  const { request, bodies, session, writes } = dropFirstReply(saved)
  const clock = createMotionClock()
  const panel = Object.assign(new EventTarget(), { disabled: true, hidden: true })
  const game = setupSpinControls(saved, undefined, {
    welcome: vi.fn().mockResolvedValue(undefined),
    transition: { clock, play: vi.fn(), draw: vi.fn(), music: vi.fn(), reels: { selectScene: vi.fn() }, prepare: vi.fn() },
    outro: { button: panel, open: vi.fn(), play: vi.fn(), musicLevel: vi.fn() },
  })
  game.request.mockImplementation(request)

  await vi.advanceTimersByTimeAsync(0)
  clock.advance(450)
  await vi.advanceTimersByTimeAsync(250)
  expect(bodies).toEqual([bodies[0], bodies[0]])
  expect(session.round?.freeSpins?.played).toBe(10)
  expect(panel.hidden).toBe(false)
  clock.advance(5_000)
  await vi.advanceTimersByTimeAsync(250)
  // Callback created by AA-101.
  expect(game.request.mock.calls.map(([url]) => url)).toEqual(['/api/freespin', '/api/freespin', '/api/ack', '/api/ack'])
  expect(bodies).toEqual([bodies[0], bodies[0], bodies[2], bodies[2]])
  expect(JSON.parse(bodies[2]).requestId).not.toBe(JSON.parse(bodies[0]).requestId)
  expect(session.round).toBeNull()
  expect(writes).toEqual([125_250])
  clock.advance(1_800)
  await vi.advanceTimersByTimeAsync(0)
  expect(game.changes).toEqual(['$1,252.50'])
  expect(game.presentation.phase).toBe('idle')
})
