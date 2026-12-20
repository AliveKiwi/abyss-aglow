import { assert, expect, test, vi } from 'vitest'
import qa from '../../../tests/fixtures/qa-forcing.json' with { type: 'json' }
import { createSessionStore } from '../session/open'
import { playPaidSpin } from './paid'

function scriptedDraw(id: string) {
  const scenario = qa.scenarios.find(example => example.id === id)
  if (!scenario || scenario.reelSet !== 'base') throw new Error(`Missing base scenario: ${id}`)
  let reel = 0
  return vi.fn(() => scenario.stops[reel++])
}

test('a clean loss costs exactly one 100-cent stake', () => {
  const session = { balance: 125_000 }
  const draw = scriptedDraw('base_no_win')

  const reply = playPaidSpin(session, 5, draw)

  expect(reply).toMatchObject({
    balance: 124_900,
    round: { lineBet: 5, totalBet: 100, totalWin: 0, complete: true },
    spin: { stops: [33, 41, 22, 4, 16], lineWins: [], scatter: null, win: 0 },
  })
  expect(session.balance).toBe(124_900)
  expect(draw).toHaveBeenCalledTimes(5)
})

test('the Angler on line 16 pays 10 credits as 50 cents into the session', () => {
  const sessions = createSessionStore()
  const session = sessions.open('token-a')
  const draw = scriptedDraw('base_wild_substitutes')

  const reply = playPaidSpin(session, 5, draw)

  expect(reply).toStrictEqual({
    balance: 124_950,
    round: {
      id: expect.stringMatching(/\S/),
      lineBet: 5,
      totalBet: 100,
      complete: true,
      acknowledged: true,
      totalWin: 50,
      capped: false,
      freeSpins: null,
    },
    spin: {
      type: 'base',
      stops: [34, 14, 21, 35, 36],
      window: [
        ['H3', 'A', 'H2'], ['TEN', 'WD', 'H4'], ['A', 'Q', 'Q'],
        ['H3', 'K', 'K'], ['H4', 'A', 'Q'],
      ],
      wildPositions: [[1, 1]],
      scatterPositions: [],
      multiplier: 1,
      lineWins: [{
        line: 16, symbol: 'A', count: 3,
        positions: [[0, 1], [1, 1], [2, 0]],
        pay: 10, amount: 50,
      }],
      scatter: null,
      win: 50,
      freeSpinsAwarded: 0,
    },
  })
  expect(sessions.open('token-a').balance).toBe(124_950)
  expect(draw).toHaveBeenCalledTimes(5)
})

test('seven lines at 10 cents per credit pay their combined 550 cents once', () => {
  const session = { balance: 125_000 }
  const reply = playPaidSpin(session, 10, scriptedDraw('base_win_medium'))

  expect(reply).toMatchObject({
    balance: 125_350,
    round: { lineBet: 10, totalBet: 200, totalWin: 550 },
    spin: {
      win: 550,
      lineWins: [
        { line: 1, pay: 5, amount: 50 },
        { line: 4, pay: 5, amount: 50 },
        { line: 7, pay: 5, amount: 50 },
        { line: 10, pay: 25, amount: 250 },
        { line: 12, pay: 5, amount: 50 },
        { line: 17, pay: 5, amount: 50 },
        { line: 20, pay: 5, amount: 50 },
      ],
    },
  })
  expect(session.balance).toBe(125_350)
})

test.each([
  { balance: 125_000, lineBet: 6, code: 'INVALID_BET' },
  { balance: 99, lineBet: 5, code: 'INSUFFICIENT_FUNDS' },
])('$code stops play without drawing or changing the balance', ({ balance, lineBet, code }) => {
  const session = { balance }
  const draw = scriptedDraw('base_wild_substitutes')

  expect(playPaidSpin(session, lineBet, draw)).toMatchObject({ error: { code, retryable: false } })
  expect(draw).not.toHaveBeenCalled()
  expect(session.balance).toBe(balance)
})

test('a spin the rules cannot score leaves the balance untouched', () => {
  const session = { balance: 125_000 }

  expect(() => playPaidSpin(session, 5, () => 50)).toThrow('Invalid reel stop')
  expect(session.balance).toBe(125_000)
})

test.each([
  { id: 'base_trigger_3', positions: [[0, 0], [2, 0], [4, 0]] },
  { id: 'base_trigger_3_early', positions: [[0, 0], [1, 1], [2, 2]] },
])('$id keeps 200 cents in the round and starts 10 free spins', ({ id, positions }) => {
  const sessions = createSessionStore()
  const session = sessions.open('token-a')
  const reply = playPaidSpin(session, 5, scriptedDraw(id))
  assert(!('error' in reply), 'Expected a triggering spin')

  expect(reply).toMatchObject({
    balance: 124_900,
    spin: {
      scatter: { count: 3, positions, payTotalBets: 2, pay: 40, amount: 200 },
      win: 200,
      freeSpinsAwarded: 10,
    },
    round: {
      id: expect.stringMatching(/\S/),
      lineBet: 5,
      totalBet: 100,
      totalWin: 200,
      complete: false,
      acknowledged: false,
      capped: false,
      freeSpins: { awarded: 10, played: 0, remaining: 10, multiplier: 1, featureWin: 0 },
    },
  })
  const reopened = sessions.open('token-a')
  expect(reopened.balance).toBe(124_900)
  expect(reopened.round).toStrictEqual({ ...reply.round, spins: [reply.spin] })
})

test('an open round blocks a second stake before drawing or replacing the trigger', () => {
  const sessions = createSessionStore()
  playPaidSpin(sessions.open('token-a'), 5, scriptedDraw('base_trigger_3'))
  const session = sessions.open('token-a')
  const saved = structuredClone(session.round)
  const draw = scriptedDraw('base_no_win')

  const reply = playPaidSpin(session, 5, draw)

  expect(reply).toStrictEqual({
    error: { code: 'ROUND_IN_PROGRESS', message: expect.stringMatching(/\S/), retryable: false },
  })
  expect(draw).not.toHaveBeenCalled()
  expect(session.balance).toBe(124_900)
  expect(session.round).toStrictEqual(saved)
})

test('editing the spin reply cannot change the saved trigger or free-spin counter', () => {
  const session = createSessionStore().open('token-a')
  const reply = playPaidSpin(session, 5, scriptedDraw('base_trigger_3'))
  assert(!('error' in reply) && reply.round.freeSpins)

  reply.round.freeSpins.remaining = 0
  reply.spin.window[0][0] = 'A'

  expect(session.round?.freeSpins?.remaining).toBe(10)
  expect(session.round?.spins[0].window).toEqual([
    ['SC', 'H3', 'H2'], ['H2', 'A', 'K'], ['SC', 'H3', 'H4'],
    ['A', 'H3', 'A'], ['SC', 'H4', 'A'],
  ])
})

test('four scatters keep the chosen stake and all 15 spins even at zero balance', () => {
  const session = createSessionStore().open('token-a')
  session.balance = 200
  playPaidSpin(session, 10, scriptedDraw('base_trigger_4'))

  expect(session.balance).toBe(0)
  expect(session.round).toMatchObject({
    lineBet: 10,
    totalBet: 200,
    totalWin: 2_000,
    freeSpins: { awarded: 15, remaining: 15, played: 0, multiplier: 1, featureWin: 0 },
  })
  expect(playPaidSpin(session, 5)).toMatchObject({ error: { code: 'ROUND_IN_PROGRESS' } })
})
