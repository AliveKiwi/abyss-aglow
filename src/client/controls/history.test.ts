import { assert, expect, test, vi } from 'vitest'
import { initReply } from '../../../tests/fixtures/init'
import { recordedHistory } from '../../../tests/fixtures/recorded-dive'
import { playFeatureTurn, startFeature } from '../../../tests/fixtures/saved-feature'
import { createMotionClock } from '../motion/clock'
import { loadHistory, playReplay } from './history'

// Created by AA-100.
test('a recorded retrigger plays 21 windows and ends at $15 without a spin or acknowledgement', async () => {
  const { session, selection, read } = await recordedHistory()
  const before = structuredClone(session)
  // Callback created by AA-100.
  const request = vi.fn<typeof fetch>(async (url, options) => {
    expect(url).toBe('/api/history')
    return Response.json(read(JSON.parse(String(options?.body))))
  })
  const list = await loadHistory({ sessionId: session.sessionId }, request)
  assert('rounds' in list)
  expect(list.rounds).toEqual([{ id: selection.roundId, totalBet: 100, totalWin: 1500 }])
  const record = await loadHistory(selection, request)
  assert('steps' in record)
  const clock = createMotionClock()
  const win = { textContent: '' }
  const message = { textContent: '' }
  const view = { win, message, paint: vi.fn(), highlight: vi.fn(), describe: vi.fn(), done: vi.fn() }
  const play = vi.fn()
  const live = { ...initReply, balance: session.balance, bet: { ...initReply.bet, defaultLineBetIndex: 5 } }
  const replay = playReplay(clock, record.steps, live, view, play)
  expect(win.textContent).toBe('$2.00')
  for (let i = 0; i < 100; i++) clock.advance(1000)
  expect(view.paint).toHaveBeenCalledTimes(21)
  expect(view.paint).toHaveBeenNthCalledWith(4, record.steps[3].spin.window)
  expect(play).toHaveBeenCalledWith('fs_retrigger')
  expect(view.done).toHaveBeenCalledTimes(1)
  expect(win.textContent).toBe('$15.00')
  replay.close()
  clock.advance(5000)
  expect(request.mock.calls.map(
    // Callback created by AA-100.
    call => call[0])).toEqual(['/api/history', '/api/history'])
  expect(session).toEqual(before)
  expect(live.balance).toBe(126400)
  expect(live.bet.defaultLineBetIndex).toBe(5)
})

// Created by AA-100.
test('five Wilds raise the meter in order before the win and closing removes the clock callback', () => {
  const server = startFeature('base_trigger_3')
  const round = server.round!
  const first = { round, spin: round.spins[0] }
  const wilds = playFeatureTurn(server, round.id, 'free_five_wilds_line')
  const next = playFeatureTurn(server, round.id, 'free_no_win_no_wild')
  const clock = createMotionClock()
  const win = { textContent: '' }
  const view = { win, message: { textContent: '' }, paint: vi.fn(), highlight: vi.fn(), describe: vi.fn(), done: vi.fn() }
  const replay = playReplay(clock, [first, wilds, next], initReply, view, vi.fn())
  clock.advance(1000)
  for (let multiplier = 2; multiplier <= 6; multiplier++) {
    expect(win.textContent).toBe('$2.00')
    clock.advance(160)
    expect(view.describe.mock.lastCall?.[1]).toBe(multiplier)
  }
  expect(win.textContent).toBe('$1,080.50')
  replay.close()
  clock.advance(5000)
  expect(view.paint).toHaveBeenCalledTimes(2)
  expect(view.done).not.toHaveBeenCalled()
})

// Created by AA-100.
test('a missing, incomplete or out-of-order recording cannot start playback', async () => {
  const { selection, read } = await recordedHistory()
  const result = read(selection)
  assert(result && 'steps' in result)
  const { steps } = result
  for (const invalid of [[], steps.slice(0, -1), [steps[0], ...steps.slice(2)]]) {
    // Callback created by AA-100.
    const request = async () => Response.json({ steps: invalid })
    await expect(loadHistory(selection, request)).rejects.toThrow(/Missing completed round|Invalid replay sequence/)
  }
})
