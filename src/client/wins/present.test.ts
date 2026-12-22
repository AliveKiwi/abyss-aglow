import { expect, test, vi } from 'vitest'
import { initReply } from '../../../tests/fixtures/init'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import { exampleSpin } from '../../../tests/fixtures/spin-controls'
import { createMotionClock } from '../motion/clock'
import { createPresentation } from '../round/present'
import { createWinCounter } from './counter'

/** Created by AA-072. */
async function setup(celebrateWinsBelowBet: boolean) {
  const session = { ...initReply, settings: { ...initReply.settings, celebrateWinsBelowBet } }
  const reels = await setupWindow()
  reels.arrange('landscape')
  const clock = createMotionClock()
  const play = vi.fn()
  const win = { textContent: '' }
  const amount = { textContent: '' }
  const message = { textContent: '' }
  const paint = vi.fn(reels.paint)
  const showLines = vi.spyOn(reels.lines, 'show')
  const presenter = createPresentation({
    win, amount, message, paint, highlight: reels.highlights.show,
    // Callback created by AA-072.
    showLines: (lines, cells) => reels.lines.show(clock, lines, cells),
    counter: createWinCounter(clock, play), cycle: { clock, reels, play },
  }, session, vi.fn())
  return { presenter, clock, play, win, amount, message, paint, showLines, reels }
}

// Created by AA-072.
test('a quiet half-bet payout shows only the returned amount with no delayed effects', async () => {
  const { presenter, clock, play, win, amount, message, paint, showLines, reels } = await setup(false)
  const result = exampleSpin('base_win_below_bet')
  expect(result.spin.win).toBe(50)
  expect(presenter.begin(result.round.totalBet)).toBe(true)
  const done = presenter.present({ ...result, requestId: 'quiet' })
  expect(paint).toHaveBeenCalledExactlyOnceWith(result.spin.window)
  expect(showLines).not.toHaveBeenCalled()
  expect(play).not.toHaveBeenCalled()
  expect(reels.highlights.winners.renderLayerChildren).toHaveLength(0)
  expect(win.textContent).toBe('$0.50')
  expect(amount.textContent).toBe('$1,249.50')
  expect(message.textContent).toBe('')
  expect(presenter.phase).toBe('idle')
  await done
  clock.advance(5_000)
  expect(play).not.toHaveBeenCalled()
  expect(message.textContent).toBe('')
  expect(reels.lines.layer.context.instructions).toHaveLength(0)
})

// Created by AA-072.
test('a rejected next spin restores the quiet payout without bringing back frames', async () => {
  const { presenter, win, amount, reels, play, clock } = await setup(false)
  presenter.begin(100)
  await presenter.present({ ...exampleSpin('base_win_below_bet'), requestId: 'quiet' })
  expect(presenter.begin(100)).toBe(true)
  expect(win.textContent).toBe('$0.00')
  expect(amount.textContent).toBe('$1,248.50')
  await presenter.present({ error: { code: 'INVALID_BET', message: 'Invalid bet', retryable: false } })
  clock.advance(5_000)
  expect(win.textContent).toBe('$0.50')
  expect(amount.textContent).toBe('$1,249.50')
  expect(reels.highlights.winners.renderLayerChildren).toHaveLength(0)
  expect(play).not.toHaveBeenCalled()
})

// Created by AA-072.
test.each([
  { id: 'base_win_below_bet', enabled: true, tier: 'small', ms: 400, win: '$0.50', first: 12 },
  { id: 'base_win_equal_bet', enabled: false, tier: 'medium', ms: 900, win: '$1.00', first: 8 },
])('$id celebrates with the switch set to $enabled', async ({ id, enabled, tier, ms, win, first }) => {
  const game = await setup(enabled)
  const result = exampleSpin(id)
  game.presenter.begin(result.round.totalBet)
  const done = game.presenter.present({ ...result, requestId: id })
  expect(game.showLines).toHaveBeenCalledOnce()
  expect(game.reels.highlights.winners.renderLayerChildren.length).toBeGreaterThan(0)
  expect(game.play).toHaveBeenCalledExactlyOnceWith(`win_${tier}`)
  game.clock.advance(1_200)
  await Promise.resolve()
  expect(game.presenter.phase).toBe('counting')
  game.clock.advance(ms)
  await done
  expect(game.win.textContent).toBe(win)
  expect(game.message.textContent).toBe(`YOU WON ${win}`)
  expect(game.presenter.phase).toBe('idle')
  game.clock.advance(300)
  expect(game.message.textContent).toBe(`LINE ${first} PAYS $0.50`)
  expect(game.play.mock.calls).toEqual([[`win_${tier}`], ['countup_loop'], ['countup_end'], ['payline_tick']])
})
