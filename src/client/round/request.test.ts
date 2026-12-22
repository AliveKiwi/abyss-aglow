import { expect, test, vi } from 'vitest'
import { initReply } from '../../../tests/fixtures/init'
import { anglerWin } from '../../../tests/fixtures/paid-spin'
import { hasPublicFile } from '../../../tests/fixtures/public-file'
import type { SpinRequest } from '../../protocol/spin'
import { connectSpin } from './request'

/** Created by AA-053. */
function setup(session = initReply) {
  const button = Object.assign(new EventTarget(), { disabled: true, ariaLabel: '' })
  const keys = new EventTarget()
  const bet = { lineBet: 5, totalBet: 100, setLocked: vi.fn() }
  const message = { textContent: '' }
  const changes: string[] = []
  const amount = {
    /** Created by AA-053. */
    set textContent(value: string) { changes.push(value) },
  }
  const paint = vi.fn()
  const request = vi.fn<typeof fetch>()
  let finish!: (reply: Response) => void
  // Callback created by AA-053.
  request.mockImplementation(() => {
    // Callback created by AA-053.
    return new Promise(resolve => { finish = resolve })
  })
  connectSpin({ button, keys, amount, message, paint }, session, bet, request)

  /** Created by AA-053. */
  function tap(time: number, detail = 1) {
    const click = Object.assign(new Event('click'), { detail })
    Object.defineProperty(click, 'timeStamp', { value: time })
    button.dispatchEvent(click)
  }

  /** Created by AA-053. */
  function space({ repeat = false, ctrlKey = false, target = keys } = {}) {
    const key = new Event('keydown', { cancelable: true })
    Object.defineProperty(key, 'target', { value: target })
    keys.dispatchEvent(Object.assign(key, { code: 'Space', key: ' ', repeat, ctrlKey }))
    return key.defaultPrevented
  }

  /** Created by AA-053. */
  function sent(): SpinRequest {
    return JSON.parse(String(request.mock.lastCall![1]!.body))
  }

  /** Created by AA-053. */
  function answer(reply: unknown) {
    finish(Response.json(reply))
  }

  return { button, bet, changes, message, paint, request, tap, space, sent, answer }
}

// Created by AA-053.
test('two taps and Space while waiting send one selected line bet and show one stake deduction', async () => {
  const { button, bet, changes, paint, request, tap, space, sent, answer } = setup()
  expect(button.ariaLabel).toBe('Spin')
  expect(button.disabled).toBe(false)
  bet.lineBet = 10
  bet.totalBet = 200
  tap(1000)
  tap(1100)
  space()
  tap(2000)

  expect.soft(request).toHaveBeenCalledTimes(1)
  expect(request.mock.calls[0]).toEqual(['/api/spin', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: expect.any(String),
  }])
  expect(sent()).toEqual({ sessionId: 's-1', requestId: expect.stringMatching(/\S/), lineBet: 10 })
  expect(changes).toEqual(['$1,248.00'])
  expect(button.disabled).toBe(true)
  expect(bet.setLocked).toHaveBeenLastCalledWith(true)
  expect(paint).not.toHaveBeenCalled()
  expect(initReply.balance).toBe(125_000)

  answer({
    requestId: sent().requestId, balance: 124_800,
    round: { ...anglerWin.round, id: 'r-1', lineBet: 10, totalBet: 200, totalWin: 0 },
    spin: {
      ...anglerWin.spin, stops: [33, 41, 22, 4, 16], wildPositions: [], lineWins: [], win: 0,
      window: [['Q', 'H3', 'A'], ['J', 'H4', 'Q'], ['Q', 'Q', 'J'], ['K', 'K', 'Q'], ['K', 'K', 'A']],
    },
  })
  // Callback created by AA-053.
  await vi.waitFor(() => expect(button.disabled).toBe(false))
  expect(bet.setLocked).toHaveBeenLastCalledWith(false)
  expect(changes).toEqual(['$1,248.00'])
})

// Created by AA-053.
test('holding Space cannot repeat across the reply, but a new press gets a fresh ID', async () => {
  const { button, changes, paint, request, space, sent, answer } = setup()
  expect(space()).toBe(true)
  expect(space({ repeat: true })).toBe(true)
  expect(request).toHaveBeenCalledTimes(1)
  const first = sent()
  expect(first.lineBet).toBe(5)
  expect(changes).toEqual(['$1,249.00'])
  answer({ ...anglerWin, requestId: first.requestId })
  // Callback created by AA-053.
  await vi.waitFor(() => expect(button.disabled).toBe(false))
  space({ repeat: true })
  expect(request).toHaveBeenCalledTimes(1)
  expect(changes).toEqual(['$1,249.00', '$1,249.50'])
  space()
  expect(request).toHaveBeenCalledTimes(2)
  expect(sent().requestId).not.toBe(first.requestId)
  expect(changes.at(-1)).toBe('$1,248.50')
  expect(paint).toHaveBeenCalledExactlyOnceWith(anglerWin.spin.window)
})

// Created by AA-053.
test('even an immediate reply cannot turn the second tap into another stake', async () => {
  const { button, request, tap, sent, answer, changes } = setup()
  tap(1000)
  answer({ ...anglerWin, requestId: sent().requestId })
  // Callback created by AA-053.
  await vi.waitFor(() => expect(button.disabled).toBe(false))
  tap(1120)
  tap(1450, 2)
  expect(request).toHaveBeenCalledTimes(1)
  expect(changes).toEqual(['$1,249.00', '$1,249.50'])
  tap(2000)
  expect(request).toHaveBeenCalledTimes(2)
})

// Created by AA-053.
test('a keyboard shortcut containing Space does not place a bet', () => {
  const { space, request, changes } = setup()
  expect(space({ ctrlKey: true })).toBe(false)
  expect(request).not.toHaveBeenCalled()
  expect(changes).toEqual([])
})

// Created by AA-053.
test('focused Spin suppresses the native Space click without stealing Space from the bet buttons', () => {
  const { button, space, request } = setup()
  expect(space({ ctrlKey: true, target: button })).toBe(true)
  expect(space({ target: new EventTarget() })).toBe(false)
  expect(request).not.toHaveBeenCalled()
})

// Created by AA-053.
test('a saved round blocks both inputs without previewing a second stake', () => {
  const { button, request, tap, space, changes } = setup({
    ...initReply,
    round: {
      ...anglerWin.round, id: 'r-1', complete: false, acknowledged: false, spins: [],
      freeSpins: { awarded: 10, played: 0, remaining: 10, multiplier: 1, featureWin: 0 },
    },
  })
  expect(button.disabled).toBe(true)
  tap(1000)
  space()
  expect(request).not.toHaveBeenCalled()
  expect(changes).toEqual([])
})

// Created by AA-053.
test('a stake above the balance cannot produce a negative preview', () => {
  const { tap, message, request, changes } = setup({ ...initReply, balance: 99 })
  tap(1000)
  expect(request).not.toHaveBeenCalled()
  expect(changes).toEqual([])
  expect(message.textContent).toBe('Not enough balance for this bet.')
})

// Created by AA-053.
test('a refused second bet restores the last confirmed amount and keeps its symbols', async () => {
  const { button, tap, paint, answer, sent, changes, message } = setup()
  tap(1000)
  answer({ ...anglerWin, requestId: sent().requestId })
  // Callback created by AA-053.
  await vi.waitFor(() => expect(button.disabled).toBe(false))
  tap(2000)
  answer({ error: { code: 'INSUFFICIENT_FUNDS', retryable: false, message: 'Refused' } })
  // Callback created by AA-053.
  await vi.waitFor(() => expect(message.textContent).toBe('Not enough balance for this bet.'))
  expect(changes.slice(-2)).toEqual(['$1,248.50', '$1,249.50'])
  expect(paint).toHaveBeenCalledExactlyOnceWith(anglerWin.spin.window)
  expect(button.disabled).toBe(false)
})

// Created by AA-053.
test.each(['lost', 'wrong ID', 'missing balance'])('a %s reply cannot replace the screen or start a new bet', async problem => {
  const { button, tap, space, paint, answer, request, sent, changes, message } = setup()
  if (problem === 'lost') request.mockRejectedValueOnce(new Error('offline'))
  tap(1000)
  if (problem === 'wrong ID') answer({ ...anglerWin, requestId: 'other' })
  if (problem === 'missing balance') answer({ ...anglerWin, requestId: sent().requestId, balance: undefined })
  // Callback created by AA-053.
  await vi.waitFor(() => expect(message.textContent).toContain('Spin unconfirmed'))
  expect(changes).toEqual(['$1,249.00', '$1,250.00'])
  expect(paint).not.toHaveBeenCalled()
  expect(button.disabled).toBe(true)
  tap(2000)
  space()
  expect(request).toHaveBeenCalledTimes(1)
})

// Created by AA-053.
test('the site includes the Spin icon and normal, pressed and disabled faces', () => {
  for (const file of [
    'icons/icon_spin', 'buttons/btn_spin', 'buttons/btn_spin_pressed', 'buttons/btn_spin_disabled',
  ]) {
    expect(hasPublicFile(`/assets/art/ui/${file}.png`), file).toBe(true)
  }
})
