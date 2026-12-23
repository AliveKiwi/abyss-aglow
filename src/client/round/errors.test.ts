import { expect, test, vi } from 'vitest'
import { initReply } from '../../../tests/fixtures/init'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import { exampleSpin, setupSpinControls } from '../../../tests/fixtures/spin-controls'
import { createAutoplay } from '../controls/autoplay'
import { createBetControl } from '../controls/bet'
import { createMotionClock } from '../motion/clock'
import { createReelMotion } from '../reels/start'
import { connectSpin } from './request'

/** Created by AA-102. */
function button() {
  return Object.assign(new EventTarget(), { disabled: false, ariaLabel: '', dataset: {} })
}

/** Created by AA-102. */
async function setup(session = initReply) {
  const clock = createMotionClock()
  const reels = await setupWindow()
  reels.arrange('landscape')
  const motion = createReelMotion(clock, reels)
  const finish = vi.spyOn(motion, 'finish')
  const paint = vi.fn(reels.paint)
  const autoplay = createAutoplay(clock, true)
  const stake = { textContent: '' }
  const plus = button()
  const minus = button()
  const bet = createBetControl({ label: { textContent: '' }, amount: stake, plus, minus }, session)
  const spin = button()
  const amount = { textContent: '' }
  const win = { textContent: '' }
  const message = { textContent: '' }
  let resolve!: (reply: Response) => void
  // Callback created by AA-102.
  const request = vi.fn<typeof fetch>(() => {
    // Callback created by AA-102.
    return new Promise(done => { resolve = done })
  })
  const presentation = connectSpin({
    button: spin, keys: new EventTarget(), amount, win, message, autoplay, motion,
    paint, highlight: reels.highlights.show,
  }, session, bet, request)

  /** Created by AA-102. */
  function tap(atMs: number) {
    const click = new Event('click')
    Object.defineProperty(click, 'timeStamp', { value: atMs })
    spin.dispatchEvent(click)
  }

  /** Created by AA-102. */
  function sent() {
    return JSON.parse(String(request.mock.lastCall![1]?.body))
  }

  /** Created by AA-102. */
  async function settle(result: ReturnType<typeof exampleSpin>) {
    const count = finish.mock.calls.length
    resolve(Response.json({ ...result, requestId: sent().requestId }))
    // Callback created by AA-102.
    await vi.waitFor(() => expect(finish).toHaveBeenCalledTimes(count + 1))
    clock.advance(3_000)
    // Callback created by AA-102.
    await vi.waitFor(() => expect(presentation.phase).toBe('idle'))
  }

  /** Created by AA-102. */
  async function refuse(code: string, balance: number) {
    resolve(Response.json({ balance, error: { code, message: 'Refused', retryable: false } }))
    // Callback created by AA-102.
    await vi.waitFor(() => expect(presentation.phase).toBe('idle'))
  }

  return { spin, plus, minus, stake, amount, win, message, clock, reels, autoplay, request, finish, paint,
    tap, settle, refuse, sent }
}

// Created by AA-102.
test.each([
  { code: 'INSUFFICIENT_FUNDS', balance: 150, shown: '$1.50', stake: '$2.00', afterLoss: '$0.50',
    message: 'Not enough balance for this bet.' },
  { code: 'INVALID_BET', balance: 124_950, shown: '$1,249.50', stake: '$1.00', afterLoss: '$1,248.50',
    message: 'Something went wrong. No bet was taken. Please try again.' },
])('$code restores the last 15 symbols and stops autoplay without settling a new spin', async refusal => {
  const game = await setup()
  const { reels, clock, autoplay, amount, win, stake, spin, request } = game
  game.tap(1_000)
  await game.settle(exampleSpin('base_wild_substitutes'))
  expect(amount.textContent).toBe('$1,249.50')
  expect(win.textContent).toBe('$0.50')
  game.plus.dispatchEvent(new Event('click'))
  expect(stake.textContent).toBe('$2.00')
  autoplay.start(10)
  clock.advance(600)
  expect(autoplay.remaining).toBe(9)
  expect(game.sent().lineBet).toBe(10)
  expect(amount.textContent).toBe('$1,247.50')
  expect(win.textContent).toBe('$0.00')
  for (const strip of reels.strips) expect(strip.layer.visible).toBe(true)
  for (const { sprite } of reels.cells) expect(sprite.visible).toBe(false)

  await game.refuse(refusal.code, refusal.balance)
  clock.advance(5_000)
  for (const strip of reels.strips) expect(strip.layer.visible).toBe(false)
  for (const { sprite } of reels.cells) expect(sprite.visible).toBe(true)
  // Callback created by AA-102.
  expect(reels.cells.map(cell => cell.sprite.texture.label)).toEqual([
    'H3', 'TEN', 'A', 'H3', 'H4',
    'A', 'WD', 'Q', 'K', 'A',
    'H2', 'H4', 'Q', 'K', 'Q',
  ])
  for (const [i, frame] of reels.highlights.frames.children.entries()) {
    expect(frame.visible).toBe([5, 6, 2].includes(i))
  }
  expect(game.finish).toHaveBeenCalledOnce()
  expect(game.paint).toHaveBeenCalledOnce()
  expect(request).toHaveBeenCalledTimes(2)
  expect(autoplay.active).toBe(false)
  expect(autoplay.remaining).toBe(0)
  expect(spin.disabled).toBe(false)
  expect(game.message.textContent).toBe(refusal.message)
  expect(win.textContent).toBe('$0.50')
  expect(amount.textContent).toBe(refusal.shown)
  expect(stake.textContent).toBe(refusal.stake)

  if (refusal.code === 'INSUFFICIENT_FUNDS') {
    game.tap(10_000)
    expect(request).toHaveBeenCalledTimes(2)
    game.minus.dispatchEvent(new Event('click'))
  }
  game.tap(11_000)
  expect(request).toHaveBeenCalledTimes(3)
  expect(game.sent().lineBet).toBe(5)
  await game.settle(exampleSpin('base_no_win', refusal.balance))
  expect(amount.textContent).toBe(refusal.afterLoss)
  expect(win.textContent).toBe('$0.00')
})

// Created by AA-102.
test('a refused first bet can confirm zero and reset to the session’s 40-cent default', async () => {
  const game = await setup({ ...initReply, bet: { ...initReply.bet, defaultLineBetIndex: 1 } })
  game.plus.dispatchEvent(new Event('click'))
  expect(game.stake.textContent).toBe('$0.60')
  game.tap(1_000)
  game.clock.advance(600)
  await game.refuse('INVALID_BET', 0)
  expect(game.amount.textContent).toBe('$0.00')
  expect(game.stake.textContent).toBe('$0.40')
  expect(game.reels.layer.visible).toBe(false)
  expect(game.paint).not.toHaveBeenCalled()
  game.tap(2_000)
  expect(game.request).toHaveBeenCalledOnce()
})

// Created by AA-102.
test.each([-1, 1.5, null, Number.MAX_SAFE_INTEGER + 1])('a malformed balance of %s cannot fund another spin', async balance => {
  const game = setupSpinControls()
  game.space()
  game.answer({ balance, error: { code: 'INSUFFICIENT_FUNDS', message: 'Refused', retryable: false } })
  // Callback created by AA-102.
  await vi.waitFor(() => expect(game.presentation.phase).toBe('blocked'))
  expect(game.changes.at(-1)).toBe('$1,250.00')
  game.space()
  expect(game.request).toHaveBeenCalledOnce()
})
