import { expect, test, vi } from 'vitest'
import { initReply } from '../../../tests/fixtures/init'
import { hasPublicFile } from '../../../tests/fixtures/public-file'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import { exampleFinalFreeSpin, exampleSpin } from '../../../tests/fixtures/spin-controls'
import clips from '../data/audio.json' with { type: 'json' }
import strings from '../data/strings.en.json' with { type: 'json' }
import { createMotionClock } from '../motion/clock'
import { createPresentation } from '../round/present'

/** Created by AA-069. */
async function setup(session = initReply) {
  const reels = await setupWindow()
  reels.arrange('landscape')
  const clock = createMotionClock()
  const message = { textContent: '' }
  const win = { textContent: '' }
  const amount = { textContent: '' }
  // Callback created by AA-069.
  const play = vi.fn(() => vi.fn())
  const presentation = createPresentation({
    amount, win, message, paint: reels.paint, highlight: reels.highlights.show,
    // Callback created by AA-069.
    showLines: (lines, winners) => reels.lines.show(clock, lines, winners),
    cycle: { clock, reels, play },
  }, session, vi.fn())

  /** Created by AA-069. */
  async function settle(result: ReturnType<typeof exampleSpin | typeof exampleFinalFreeSpin>) {
    presentation.begin(100)
    const done = presentation.present({ ...result, requestId: 'spin' })
    clock.advance(1200)
    await done
  }

  /** Created by AA-069. */
  function lit() {
    const indices: number[] = []
    for (const [i, sprite] of reels.sprites.entries()) {
      if (sprite.parentRenderLayer === reels.highlights.winners) indices.push(i)
    }
    return indices
  }

  return { presentation, clock, reels, lit, message, win, amount, play, settle }
}

// Created by AA-069.
test('two lines and a Scatter take one turn each, then Spin silences the current tick', async () => {
  const { presentation, clock, reels, lit, message, win, amount, play, settle } = await setup()
  // Combine awards for the display test. A real Scatter trigger goes to featurePending.
  const result = exampleSpin('base_win_medium')
  const { spin } = result
  // Callback created by AA-069.
  spin.lineWins = spin.lineWins.filter(({ line }) => line === 4 || line === 10)
  spin.window[3][2] = 'SC'
  spin.scatterPositions = [[1, 0], [3, 2], [4, 1]]
  spin.scatter = { ...exampleSpin('base_trigger_3').spin.scatter!, positions: spin.scatterPositions }
  spin.win = 350
  result.round.totalWin = spin.win
  result.balance = 125_250
  await settle(result)
  clock.advance(299)
  expect(message.textContent).toBe('YOU WON $3.50')
  expect(play).not.toHaveBeenCalled()

  clock.advance(1)
  expect(message.textContent).toBe('LINE 4 PAYS $0.25')
  expect(lit()).toEqual([0, 6, 12])
  expect(reels.lines.layer.context.instructions).toHaveLength(2)
  expect(play).toHaveBeenCalledExactlyOnceWith('payline_tick')
  clock.advance(1299)
  expect(message.textContent).toBe('LINE 4 PAYS $0.25')
  expect(play).toHaveBeenCalledOnce()

  clock.advance(1)
  expect(message.textContent).toBe('LINE 10 PAYS $1.25')
  expect(lit()).toEqual([3, 5, 7, 11])
  expect(reels.lines.layer.context.instructions).toHaveLength(2)
  expect(play).toHaveBeenCalledTimes(2)

  clock.advance(1300)
  expect(message.textContent).toBe('3 SCATTERS PAY $2.00')
  expect(lit()).toEqual([1, 9, 13])
  expect(reels.lines.layer.context.instructions).toHaveLength(0)
  expect(play).toHaveBeenCalledTimes(3)
  expect(win.textContent).toBe('$3.50')
  expect(amount.textContent).toBe('$1,252.50')

  clock.advance(1300)
  expect(message.textContent).toBe('LINE 4 PAYS $0.25')
  expect(play).toHaveBeenCalledTimes(4)
  const stopTick = play.mock.results[3].value
  expect(stopTick).not.toHaveBeenCalled()
  expect(presentation.begin(100)).toBe(true)
  expect(stopTick).toHaveBeenCalledExactlyOnceWith()
  expect(lit()).toEqual([])
  expect(reels.lines.layer.context.instructions).toHaveLength(0)
  clock.advance(5000)
  expect(play).toHaveBeenCalledTimes(4)
  expect(message.textContent).toBe('GOOD LUCK!')
})

// Created by AA-069.
test('a late frame shows just the current award and the next turn stays on time', async () => {
  const { clock, reels, lit, message, play, settle, presentation, win } = await setup()
  await settle(exampleSpin('base_win_medium'))
  expect(play).not.toHaveBeenCalled()
  clock.advance(300 + 3 * 1300 + 240)
  expect(play).toHaveBeenCalledOnce()
  expect(message.textContent).toBe('LINE 10 PAYS $1.25')
  expect(lit()).toEqual([3, 5, 7, 11])
  const [idle, queen] = [reels.sprites[0], reels.sprites[5]]
  expect(queen.scale.x).toBeGreaterThan(idle.scale.x)
  expect(idle.tint).toBe(0x5a6480)
  reels.arrange('portrait')
  clock.advance(1059)
  expect(message.textContent).toBe('LINE 10 PAYS $1.25')
  clock.advance(1)
  expect(message.textContent).toBe('LINE 12 PAYS $0.25')
  expect(lit()).toEqual([0, 6, 7])
  expect(play).toHaveBeenCalledTimes(2)
  expect(win.textContent).toBe('$2.75')
  clock.advance(200)
  expect(queen.scale.x).toBeLessThan(idle.scale.x)
  expect(presentation.begin(100)).toBe(true)
  for (const sprite of reels.sprites) {
    expect(sprite.tint).toBe(0xffffff)
    expect(sprite.scale.x).toBe(queen.scale.x)
  }
})

// Created by AA-069.
test('Spin during the 300 ms wait prevents even the first tick', async () => {
  const { clock, presentation, message, play, lit, settle } = await setup()
  await settle(exampleSpin('base_win_medium'))
  clock.advance(299)
  expect(presentation.begin(100)).toBe(true)
  clock.advance(5000)
  expect(lit()).toEqual([])
  expect(message.textContent).toBe('GOOD LUCK!')
  expect(play).not.toHaveBeenCalled()
})

// Created by AA-070.
test('a 19.75× spin still explains each line while WIN keeps the full amount', async () => {
  const { clock, message, play, settle, win } = await setup()
  await settle(exampleSpin('base_win_19_75x'))
  clock.advance(300)
  expect(message.textContent).toBe('LINE 1 PAYS $3.75')
  expect(play).toHaveBeenCalledExactlyOnceWith('payline_tick')
  clock.advance(1300)
  expect(message.textContent).toBe('LINE 5 PAYS $3.75')
  expect(win.textContent).toBe('$19.75')
})

// Created by AA-069.
test.each(['base_no_win', 'base_trigger_3', 'base_win_20x'])('%s skips the paid line cycle', async id => {
  const { clock, message, play, settle } = await setup()
  await settle(exampleSpin(id))
  const original = message.textContent
  clock.advance(5000)
  expect(play).not.toHaveBeenCalled()
  expect(message.textContent).toBe(original)
})

// Created by AA-069.
test('even a winning final free spin cannot start a paid cycle', async () => {
  const last = exampleFinalFreeSpin()
  expect(last.round.complete).toBe(true)
  expect(last.spin.win).toBeGreaterThan(0)
  const { clock, play, settle } = await setup()
  await settle(last)
  clock.advance(5000)
  expect(play).not.toHaveBeenCalled()
})

// Created by AA-069.
test('a refused stake leaves the confirmed frames and the error in place', async () => {
  const { presentation, clock, play, lit, message, settle } = await setup()
  await settle(exampleSpin('base_win_medium'))
  clock.advance(350)
  expect(presentation.begin(200_000)).toBe(false)
  clock.advance(1300)
  expect(lit()).toEqual([0, 3, 5, 6, 7, 11, 12])
  expect(play).toHaveBeenCalledOnce()
  expect(message.textContent).toBe(strings.errors.insufficientFunds)
})

// Created by AA-069.
test('a single line repeats in the session currency without using raw credits', async () => {
  const currency = { ...initReply.currency, code: 'EUR', symbol: '€', symbolBefore: false }
  const { clock, message, play, settle } = await setup({ ...initReply, currency })
  await settle(exampleSpin('base_wild_substitutes'))
  clock.advance(300)
  expect(message.textContent).toBe('LINE 16 PAYS 0.50€')
  clock.advance(1300)
  expect(play).toHaveBeenCalledTimes(2)
})

// Created by AA-069.
test('the single payline tick ships in both formats at its supplied level', () => {
  const tick = clips.payline_tick
  expect(tick).toMatchObject({ bus: 'sfx', loop: false, volume: 0.5 })
  for (const format of ['ogg', 'm4a'] as const) {
    expect(tick[format]).toBe(`/assets/audio/sfx/payline_tick.${format}`)
    expect(hasPublicFile(tick[format])).toBe(true)
  }
})
