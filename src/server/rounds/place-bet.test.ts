import { expect, test, vi } from 'vitest'
import { createSessionStore } from '../session/open'
import { placeBet } from './place-bet'

test.each([
  { balance: 125_000, lineBet: 6, code: 'INVALID_BET' },
  { balance: 99, lineBet: 6, code: 'INVALID_BET' },
  { balance: 99, lineBet: 5, code: 'INSUFFICIENT_FUNDS' },
])('$lineBet per line with $balance available returns $code', ({ balance, lineBet, code }) => {
  const session = { balance }
  const draw = vi.fn(() => 0)

  const result = placeBet(session, lineBet, draw)

  expect(result).toStrictEqual({
    error: { code, message: expect.stringMatching(/\S/), retryable: false },
  })
  expect(session.balance).toBe(balance)
  expect(draw).not.toHaveBeenCalled()
})

test('an exact stake leaves zero and draws all five paid reels', () => {
  const session = { balance: 100 }
  const draw = vi.fn((maxExclusive: number) => maxExclusive - 1)

  const result = placeBet(session, 5, draw)

  expect(result).toStrictEqual({
    balance: 0,
    totalBet: 100,
    stops: [49, 49, 49, 49, 49],
  })
  expect(session.balance).toBe(0)
  expect(draw).toHaveBeenCalledTimes(5)
})

test('a second bet checks the remaining balance before drawing again', () => {
  const sessions = createSessionStore()
  const session = sessions.open('token-a')
  session.balance = 299
  const draw = vi.fn(() => 0)

  expect(placeBet(session, 10, draw)).toMatchObject({ totalBet: 200, balance: 99 })
  expect(draw).toHaveBeenCalledTimes(5)

  expect(placeBet(session, 5, draw)).toMatchObject({ error: { code: 'INSUFFICIENT_FUNDS' } })
  expect(sessions.open('token-a').balance).toBe(99)
  expect(draw).toHaveBeenCalledTimes(5)
})

test('a draw failure leaves the stake untouched and preserves the original error', () => {
  const session = { balance: 100 }
  const draw = () => { throw new RangeError('Draw failed') }

  expect(() => placeBet(session, 5, draw)).toThrow('Draw failed')
  expect(session.balance).toBe(100)
})
