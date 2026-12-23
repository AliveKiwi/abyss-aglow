import { expect, test, vi } from 'vitest'
import { featureEntry } from '../../../tests/fixtures/feature-entry'
import { exampleSpin, setupSpinControls, withOneFreeSpinLeft } from '../../../tests/fixtures/spin-controls'
import { createMotionClock } from '../motion/clock'

// Created by AA-054.
test.each([
  ['base_no_win', '$0.00', '$1,249.00', ''],
  ['base_wild_substitutes', '$0.50', '$1,249.50', 'YOU WON $0.50'],
  ['base_trigger_3', '$2.00', '$1,249.00', 'DEEP DIVE · 10 FREE SPINS PENDING'],
])('%s shows the returned symbols, win and spendable balance', async (scenario, win, balance, message) => {
  const game = setupSpinControls()
  const result = exampleSpin(scenario)
  expect(game.presentation.phase).toBe('idle')
  expect(game.win.textContent).toBe('$0.00')
  game.tap(1000)
  expect(game.presentation.phase).toBe('requesting')
  game.answer({ ...result, requestId: game.sent().requestId })
  // Callback created by AA-054.
  await vi.waitFor(() => expect(game.paint).toHaveBeenCalledExactlyOnceWith(result.spin.window))
  expect(game.changes.at(-1)).toBe(balance)
  expect.soft(game.win.textContent).toBe(win)
  expect(game.message.textContent).toBe(message)
  expect(game.button.disabled).toBe(!result.round.complete)
  expect(game.bet.setLocked).toHaveBeenLastCalledWith(!result.round.complete)
  expect(game.presentation.phase).toBe(result.round.complete ? 'idle' : 'featurePending')
})

// Created by AA-054.
test('a trigger rejects another tap and Space even after the double-tap window', async () => {
  const game = setupSpinControls()
  game.tap(1000)
  game.answer({ ...exampleSpin('base_trigger_3'), requestId: game.sent().requestId })
  // Callback created by AA-054.
  await vi.waitFor(() => expect(game.paint).toHaveBeenCalledOnce())
  game.tap(2000)
  game.space()
  expect(game.request).toHaveBeenCalledTimes(1)
  expect(game.changes).toEqual(['$1,249.00'])
  expect(game.win.textContent).toBe('$2.00')
})

// Created by AA-054.
test('Space during painting cannot buy another spin, then a loss clears the previous win', async () => {
  const game = setupSpinControls()
  let duringPaint: [string, boolean] | undefined
  // Callback created by AA-054.
  game.paint.mockImplementationOnce(() => {
    duringPaint = [game.presentation.phase, game.button.disabled]
    game.space()
  })
  game.tap(1000)
  game.answer({ ...exampleSpin('base_wild_substitutes'), requestId: game.sent().requestId })
  // Callback created by AA-054.
  await vi.waitFor(() => expect(game.win.textContent).toBe('$0.50'))
  expect(duringPaint).toEqual(['presenting', true])
  expect(game.request).toHaveBeenCalledTimes(1)
  game.space()
  expect(game.win.textContent).toBe('$0.00')
  game.answer({ ...exampleSpin('base_no_win', 124_950), requestId: game.sent().requestId })
  // Callback created by AA-054.
  await vi.waitFor(() => expect(game.presentation.phase).toBe('idle'))
  expect(game.changes.at(-1)).toBe('$1,248.50')
  expect(game.win.textContent).toBe('$0.00')
  expect(game.message.textContent).toBe('')
})

// Created by AA-054.
test('the reply can correct a stale starting balance without changing what this spin won', async () => {
  const game = setupSpinControls()
  game.tap(1000)
  game.answer({ ...exampleSpin('base_wild_substitutes', 124_000), requestId: game.sent().requestId })
  // Callback created by AA-054.
  await vi.waitFor(() => expect(game.presentation.phase).toBe('idle'))
  expect(game.changes).toEqual(['$1,249.00', '$1,239.50'])
  expect(game.win.textContent).toBe('$0.50')
  game.space()
  expect(game.changes.at(-1)).toBe('$1,238.50')
})

// Created by AA-054. Modified by AA-105.
test('reloading a feature shows its running total and remaining count and keeps the paid controls locked', async () => {
  const entry = featureEntry(createMotionClock(), vi.fn())
  const game = setupSpinControls(withOneFreeSpinLeft(), undefined, entry.view)
  await entry.finish()
  expect(game.presentation.phase).toBe('featurePending')
  expect(game.win.textContent).toBe('$3.50')
  expect(game.message.textContent).toBe('DEEP DIVE · 1 FREE SPIN PENDING')
  expect(game.button.disabled).toBe(true)
  expect(game.bet.setLocked).toHaveBeenLastCalledWith(true)
  game.space()
  expect(game.request).not.toHaveBeenCalled()
})

// Created by AA-054.
test('a trigger without a free spin count cannot replace the window or return to idle', async () => {
  const game = setupSpinControls()
  const result = exampleSpin('base_trigger_3')
  game.tap(1000)
  game.answer({ ...result, requestId: game.sent().requestId, round: { ...result.round, freeSpins: null } })
  // Callback created by AA-054.
  await vi.waitFor(() => expect(game.presentation.phase).toBe('blocked'))
  expect(game.paint).not.toHaveBeenCalled()
  expect(game.win.textContent).toBe('$0.00')
  expect(game.button.disabled).toBe(true)
})

// Created by AA-054.
test('an invalid win cannot replace a confirmed result or unlock Spin', async () => {
  const game = setupSpinControls()
  const result = exampleSpin('base_wild_substitutes')
  game.tap(1000)
  game.answer({ ...result, requestId: game.sent().requestId })
  // Callback created by AA-054.
  await vi.waitFor(() => expect(game.win.textContent).toBe('$0.50'))
  game.space()
  game.answer({ ...result, requestId: game.sent().requestId, spin: { ...result.spin, win: -1 } })
  // Callback created by AA-054.
  await vi.waitFor(() => expect(game.message.textContent).toContain('Spin unconfirmed'))
  expect(game.presentation.phase).toBe('blocked')
  expect(game.paint).toHaveBeenCalledOnce()
  expect(game.win.textContent).toBe('$0.50')
  expect(game.changes.at(-1)).toBe('$1,249.50')
  expect(game.button.disabled).toBe(true)
})
