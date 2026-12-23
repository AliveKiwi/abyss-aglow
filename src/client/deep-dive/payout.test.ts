import { expect, test, vi } from 'vitest'
import { featureEntry } from '../../../tests/fixtures/feature-entry'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import { playFeatureTurn, startFeature } from '../../../tests/fixtures/saved-feature'
import { createMotionClock } from '../motion/clock'
import { createPresentation } from '../round/present'
import { createWinCounter } from '../wins/counter'

/** Created by AA-084. Modified by AA-104. */
async function setup(scenario: string, previous: string[] = []) {
  const session = startFeature('base_trigger_3')
  const id = session.round!.id
  for (const turn of previous) playFeatureTurn(session, id, turn)
  const result = playFeatureTurn(structuredClone(session), id, scenario)
  const clock = createMotionClock()
  const reels = await setupWindow('freeSpins')
  reels.arrange('landscape')
  const play = vi.fn()
  const hud = { show: vi.fn(), hide: vi.fn(), betweenSpins: vi.fn() }
  const win = { textContent: '' }
  const message = { textContent: '' }
  const amount = { textContent: '$1,249.00' }
  const counter = createWinCounter(clock, play)
  const showLines = vi.spyOn(reels.lines, 'show')
  const bigWin = vi.fn()
  const request = vi.fn()
  const entry = featureEntry(clock, play, hud)
  const presenter = createPresentation({
    win, message, amount, paint: reels.paint, highlight: reels.highlights.show, counter, bigWin,
    // Callback created by AA-084.
    showLines: (lines, cells) => reels.lines.show(clock, lines, cells),
    ...entry.view,
    collect: {
      clock, play, cells: reels.cells, draw: vi.fn(), meter: { x: 192, y: 470 }, bump: vi.fn(), whenLanded: vi.fn(),
    },
  }, session, vi.fn(), request)
  await entry.finish()
  clock.advance(450)
  expect(request).toHaveBeenCalledOnce()
  // Start at the end of all landing motions. The server already knows the result.
  const done = presenter.present({ ...result, requestId: 'free-payout' })

  /** Created by AA-084. */
  async function advance(ms: number) {
    clock.advance(ms)
    await Promise.resolve()
  }

  return { advance, result, done, play, counter, hud, showLines, bigWin, request, presenter, win, message, amount }
}

// Created by AA-084.
test('line 8 waits for ×3, then 150 credited cents take WIN from 200 to 350', async () => {
  const game = await setup('free_two_wilds_win')
  const { advance, hud, message, win, play, showLines, request, presenter } = game
  expect(game.result.spin).toMatchObject({ win: 150, multiplier: 3, lineWins: [{ line: 8, pay: 10 }] })
  await advance(1_039)
  expect(hud.show).toHaveBeenLastCalledWith({ multiplier: 'x2', count: '1/10' })
  expect(win.textContent).toBe('$2.00')
  expect(message.textContent).toBe('FREE SPIN 1 OF 10')
  expect(showLines).not.toHaveBeenCalled()
  expect(play).not.toHaveBeenCalledWith('win_medium')
  await advance(1)
  expect(hud.show).toHaveBeenLastCalledWith({ multiplier: 'x3', count: '1/10' })
  expect(message.textContent).toBe('$0.50 x3 = $1.50')
  expect(showLines).toHaveBeenCalledOnce()
  expect(hud.show.mock.invocationCallOrder.at(-1)).toBeLessThan(showLines.mock.invocationCallOrder[0])
  expect(play).toHaveBeenCalledWith('win_medium')
  await advance(1_199)
  expect(play).not.toHaveBeenCalledWith('countup_loop')
  await advance(1)
  expect(presenter.phase).toBe('counting')
  expect(win.textContent).toBe('$2.00')
  await advance(450)
  expect(win.textContent).toBe('$2.75')
  expect(message.textContent).toBe('$0.50 x3 = $1.50')
  await advance(449)
  expect(win.textContent).toBe('$3.49')
  await advance(1)
  await game.done
  expect(win.textContent).toBe('$3.50')
  expect(game.amount.textContent).toBe('$1,249.00')
  expect(presenter.phase).toBe('featurePending')
  await advance(449)
  expect(request).toHaveBeenCalledOnce()
  await advance(1)
  expect(request).toHaveBeenCalledTimes(2)
})

// Created by AA-084.
test('three Wilds finish before the line and Skip lands on the round total once', async () => {
  const game = await setup('free_three_wilds')
  await game.advance(1_199)
  expect(game.showLines).not.toHaveBeenCalled()
  expect(game.win.textContent).toBe('$2.00')
  await game.advance(1)
  expect(game.hud.show).toHaveBeenLastCalledWith({ multiplier: 'x4', count: '1/10' })
  expect(game.message.textContent).toBe('$0.25 x4 = $1.00')
  await game.advance(1_200)
  await game.advance(450)
  expect(game.win.textContent).toBe('$2.50')
  game.counter.skip()
  game.counter.skip()
  await game.done
  expect(game.win.textContent).toBe('$3.00')
  // Callback created by AA-084.
  expect(game.play.mock.calls.filter(([id]) => id === 'countup_end')).toHaveLength(1)
  expect(game.request).toHaveBeenCalledOnce()
})

// Created by AA-084.
test('a Scatter award uses the existing ×3 without a new lure and adds only this spin', async () => {
  const game = await setup('free_retrigger', ['free_two_wilds_win'])
  expect(game.result.spin.lineWins).toHaveLength(0)
  expect(game.result.spin.scatter?.pay).toBe(40)
  expect(game.play).not.toHaveBeenCalledWith('multiplier_wisp')
  await game.advance(1_200)
  await game.advance(800)
  expect(game.win.textContent).toBe('$6.50')
  expect(game.message.textContent).toBe('$2.00 x3 = $6.00')
  await game.advance(800)
  await game.done
  expect(game.win.textContent).toBe('$9.50')
})

// Created by AA-084.
test('eight lines at 1,086 times the stake use one large count and no Big Win', async () => {
  const { advance, done, hud, win, result, message, play, showLines, bigWin } = await setup('free_largest_screen')
  expect(result.spin.win).toBe(108_600)
  expect(result.spin.lineWins).toHaveLength(8)
  await advance(1_519)
  expect(showLines).not.toHaveBeenCalled()
  await advance(1)
  expect(hud.show).toHaveBeenLastCalledWith({ multiplier: 'x6', count: '1/10' })
  expect(message.textContent).toBe('$181.00 x6 = $1,086.00')
  expect(showLines).toHaveBeenCalledOnce()
  expect(play).toHaveBeenCalledWith('win_large')
  await advance(1_200)
  await advance(800)
  expect(win.textContent).toBe('$545.00')
  await advance(800)
  await done
  expect(win.textContent).toBe('$1,088.00')
  expect(bigWin).not.toHaveBeenCalled()
  expect(play).not.toHaveBeenCalledWith('bigwin_start')
})

// Created by AA-084.
test('a capped screen still highlights its wins but counts only the credit that fits', async () => {
  const five = 'free_five_wilds_line'
  const { advance, done, win, message, result, hud, showLines, presenter, request, bigWin } = await setup(five, [five, five])
  expect(result.spin).toMatchObject({ capReached: true, uncappedWin: 287_600, win: 194_225 })
  expect(result.round.totalWin).toBe(500_000)
  await advance(1_520)
  expect(hud.show).toHaveBeenLastCalledWith({ multiplier: 'x16', count: '3/10' })
  expect(message.textContent).toBe('MAXIMUM WIN REACHED')
  expect(showLines).toHaveBeenCalledOnce()
  await advance(1_200)
  expect(win.textContent).toBe('$3,057.75')
  await advance(800)
  expect(win.textContent).toBe('$4,028.87')
  await advance(800)
  await done
  expect(win.textContent).toBe('$5,000.00')
  expect(message.textContent).toBe('MAXIMUM WIN REACHED')
  expect(presenter.phase).toBe('featureComplete')
  await advance(5_000)
  expect(request).toHaveBeenCalledOnce()
  expect(bigWin).not.toHaveBeenCalled()
})

// Created by AA-084.
test('two lines with no new Wild use the current ×1 and the credited sum', async () => {
  const { advance, done, message, win, result, request } = await setup('free_tease')
  expect(result.spin.lineWins).toHaveLength(2)
  expect(message.textContent).toBe('$2.75 x1 = $2.75')
  await advance(1_200)
  await advance(450)
  expect(win.textContent).toBe('$3.37')
  await advance(450)
  await done
  expect(win.textContent).toBe('$4.75')
  expect(request).toHaveBeenCalledOnce()
})
