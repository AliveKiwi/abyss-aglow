import { expect, test, vi } from 'vitest'
import { playFeatureTurn, startFeature } from '../../../tests/fixtures/saved-feature'
import { exampleSpin, setupSpinControls } from '../../../tests/fixtures/spin-controls'
import { createMotionClock } from '../motion/clock'
import { createAutoplay } from './autoplay'

// Let the browser finish reading the response before stepping the game clock.
/** Created by AA-096. */
function flushReply() {
  // Callback created by AA-096.
  return new Promise<void>(resolve => setTimeout(resolve, 0))
}

/** Created by AA-096. */
function setup(allowed = true) {
  const clock = createMotionClock()
  const autoplay = createAutoplay(clock, allowed)
  const play = vi.fn()
  const button = Object.assign(new EventTarget(), { disabled: true, hidden: true })
  const controls = setupSpinControls(undefined, undefined, {
    autoplay,
    trigger: { clock, play, highlights: { show: vi.fn(), scaleWinners: vi.fn() } },
    transition: { clock, play, draw: vi.fn(), music: vi.fn(), reels: { selectScene: vi.fn() },
      prepare: vi.fn().mockResolvedValue(true) },
    outro: { play, button, musicLevel: vi.fn(), open: vi.fn() },
  })

  /** Created by AA-096. */
  async function reply(data: object) {
    controls.answer({ ...data, requestId: controls.sent().requestId })
    await flushReply()
  }

  return { ...controls, autoplay, clock, reply }
}

// Created by AA-096. Modified by AA-098.
test.each([false, true])('a trigger spends one paid start with stop-on-feature %s', async feature => {
  const { autoplay, clock, reply, request, presentation, bet, space } = setup()
  const server = startFeature('base_trigger_3')
  const round = server.round!
  autoplay.start(10, { feature })
  expect(request).toHaveBeenCalledTimes(1)
  expect(autoplay.remaining).toBe(9)
  await reply({ round, spin: round.spins[0], balance: server.balance })
  clock.advance(2200)
  await flushReply()
  clock.advance(1800)
  await Promise.resolve()
  for (let i = 1; i <= 10; i++) {
    clock.advance(450)
    expect(request.mock.lastCall?.[0]).toBe('/api/freespin')
    await reply(playFeatureTurn(server, round.id, 'free_no_win_no_wild'))
    expect(autoplay.remaining).toBe(9)
  }
  clock.advance(5000)
  await Promise.resolve()
  expect(request.mock.lastCall?.[0]).toBe('/api/ack')
  await reply({ balance: server.balance })
  clock.advance(1800)
  await Promise.resolve()
  if (feature) {
    clock.advance(5000)
    expect(request).toHaveBeenCalledTimes(12)
    expect(autoplay.active).toBe(false)
    expect(presentation.phase).toBe('idle')
    return
  }
  for (let paid = 2; paid <= 10; paid++) {
    clock.advance(349)
    space()
    expect(request).toHaveBeenCalledTimes(11 + paid - 1)
    expect(bet.setLocked).toHaveBeenLastCalledWith(true)
    clock.advance(1)
    expect(request.mock.lastCall?.[0]).toBe('/api/spin')
    expect(autoplay.remaining).toBe(10 - paid)
    expect(autoplay.active).toBe(true)
    await reply(exampleSpin('base_no_win'))
  }
  clock.advance(5000)
  expect(request).toHaveBeenCalledTimes(21)
  expect(autoplay.active).toBe(false)
  expect(presentation.phase).toBe('idle')
  expect(bet.setLocked).toHaveBeenLastCalledWith(false)
})

// Created by AA-096.
test('unavailable autoplay cannot start', () => {
  const { autoplay, request } = setup(false)
  autoplay.start(10)
  expect(request).not.toHaveBeenCalled()
})

// Created by AA-097.
test('Stop during a request leaves that turn to finish', async () => {
  const { autoplay, reply, request, clock, bet, changes } = setup()
  autoplay.start(10)
  autoplay.stop()
  expect(autoplay.active).toBe(false)
  expect(bet.setLocked).toHaveBeenLastCalledWith(true)
  await reply(exampleSpin('base_no_win'))
  clock.advance(5000)
  expect(request).toHaveBeenCalledTimes(1)
  expect(changes.at(-1)).toBe('$1,249.00')
  expect(bet.setLocked).toHaveBeenLastCalledWith(false)
})

// Created by AA-097.
test('Stop at 349 ms removes the timer even when another sequence starts', async () => {
  const { autoplay, reply, request, clock, bet } = setup()
  autoplay.start(10)
  await reply(exampleSpin('base_no_win'))
  clock.advance(349)
  autoplay.stop()
  expect(bet.setLocked).toHaveBeenLastCalledWith(false)
  autoplay.start(25)
  await reply(exampleSpin('base_no_win'))
  clock.advance(1)
  expect(request).toHaveBeenCalledTimes(2)
  expect(autoplay.remaining).toBe(24)
})

// Created by AA-097.
test('failure with a paid start scheduled leaves no running count or late request', async () => {
  const { autoplay, reply, request, clock, presentation } = setup()
  autoplay.start(10)
  await reply(exampleSpin('base_no_win'))
  clock.advance(349)
  presentation.fail()
  clock.advance(5000)
  expect(autoplay.active).toBe(false)
  expect(autoplay.remaining).toBe(0)
  expect(request).toHaveBeenCalledTimes(1)
})

// Created by AA-097. Modified by AA-101.
test('an unexpected request error blocks the spin and stops autoplay without retrying', async () => {
  const { autoplay, request, clock, presentation } = setup()
  request.mockRejectedValueOnce(new Error('Unexpected request error'))
  autoplay.start(10)
  await flushReply()
  clock.advance(5000)
  expect(presentation.phase).toBe('blocked')
  expect(autoplay.active).toBe(false)
  expect(request).toHaveBeenCalledTimes(1)
})
