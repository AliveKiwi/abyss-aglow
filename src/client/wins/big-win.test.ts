import { expect, test, vi } from 'vitest'
import { initReply } from '../../../tests/fixtures/init'
import { hasPublicFile } from '../../../tests/fixtures/public-file'
import { exampleSpin } from '../../../tests/fixtures/spin-controls'
import clips from '../data/audio.json' with { type: 'json' }
import { createMotionClock } from '../motion/clock'
import { createPresentation } from '../round/present'
import { createMoneyFormatter } from '../session/money'
import { createBigWin } from './big-win'
import { createWinCounter } from './counter'

// Created by AA-073.
test('19.75× counts normally and exactly 20× opens one Big Win after the lines', async () => {
  const clock = createMotionClock()
  const play = vi.fn()
  const win = { textContent: '' }
  const amount = { textContent: '' }
  const bigWin = vi.fn()
  const presenter = createPresentation({
    win, amount, message: { textContent: '' }, paint: vi.fn(), highlight: vi.fn(),
    showLines: vi.fn(), counter: createWinCounter(clock, play), bigWin,
  }, initReply, vi.fn())

  const below = exampleSpin('base_win_19_75x')
  expect(presenter.begin(100)).toBe(true)
  const first = presenter.present({ ...below, requestId: 'below' })
  await Promise.resolve()
  expect(presenter.phase).toBe('counting')
  clock.advance(1_600)
  await first
  expect(win.textContent).toBe('$19.75')
  expect(amount.textContent).toBe('$1,268.75')
  expect(bigWin).not.toHaveBeenCalled()

  const exact = exampleSpin('base_win_20x', below.balance)
  expect(presenter.begin(100)).toBe(true)
  const second = presenter.present({ ...exact, requestId: 'exact' })
  expect(bigWin).not.toHaveBeenCalled()
  await second
  expect(bigWin).toHaveBeenCalledExactlyOnceWith(2_000, expect.any(Function))
  expect(amount.textContent).toBe('$1,287.75')
  expect(play.mock.calls).toEqual([['win_large'], ['countup_loop'], ['countup_end']])
})

// Created by AA-073.
test('the title hits at 260 ms, counts once, holds the exact total and clears', async () => {
  const clock = createMotionClock()
  const fadeMusic = vi.fn()
  // Callback created by AA-073.
  const play = vi.fn((id: string) => id === 'mus_bigwin_loop' ? fadeMusic : undefined)
  const draw = vi.fn()
  const close = vi.fn()
  const bigWin = createBigWin(clock, play, { draw, close })
  const show = vi.fn(createMoneyFormatter(initReply.currency))
  const done = bigWin(2_000, show)
  expect(draw).toHaveBeenLastCalledWith('$0.00', 0, 0)
  clock.advance(259)
  expect(play.mock.calls).toEqual([['mus_bigwin_loop', 600]])
  clock.advance(1)
  expect(play).toHaveBeenLastCalledWith('bigwin_start')
  clock.advance(1_740)
  expect(draw).toHaveBeenLastCalledWith('$10.00', 2_000, 1)
  clock.advance(2_000)
  expect(draw).toHaveBeenLastCalledWith('$20.00', 4_000, 1)
  expect(play.mock.calls).toEqual([['mus_bigwin_loop', 600], ['bigwin_start'], ['bigwin_end']])
  clock.advance(1_799)
  expect(fadeMusic).not.toHaveBeenCalled()
  clock.advance(1)
  expect(fadeMusic).toHaveBeenCalledExactlyOnceWith(450)
  clock.advance(225)
  expect(draw).toHaveBeenLastCalledWith('$20.00', 6_025, 0.5)
  clock.advance(224)
  expect(close).not.toHaveBeenCalled()
  clock.advance(1)
  await done
  expect(close).toHaveBeenCalledOnce()
  clock.advance(10_000)
  expect(play).toHaveBeenCalledTimes(3)
  expect(close).toHaveBeenCalledOnce()
  expect(show).toHaveBeenLastCalledWith(2_000)
})

// Created by AA-073.
test('a late frame can cross the count, hold and exit without leaving a second clock running', async () => {
  const clock = createMotionClock()
  const close = vi.fn()
  const fadeMusic = vi.fn()
  // Callback created by AA-073.
  const play = vi.fn((id: string) => id === 'mus_bigwin_loop' ? fadeMusic : undefined)
  const show = vi.fn(createMoneyFormatter(initReply.currency))
  const bigWin = createBigWin(clock, play, { draw: vi.fn(), close })
  const done = bigWin(2_025, show)
  clock.advance(7_000)
  await done
  clock.advance(7_000)
  expect(show.mock.calls).toEqual([[0], [2_025]])
  expect(fadeMusic).toHaveBeenCalledExactlyOnceWith(0)
  expect(close).toHaveBeenCalledOnce()
  expect(play.mock.calls).toEqual([['mus_bigwin_loop', 600], ['bigwin_start'], ['bigwin_end']])
})

// Created by AA-073.
test('the title, rays, gold font and celebration sounds ship with the game', () => {
  for (const path of ['lettering/title_big_win.png', 'fx/fx_sunburst.png', 'fonts/abyss_gold.fnt', 'fonts/abyss_gold.png']) {
    expect.soft(hasPublicFile('/assets/art/' + path), path).toBe(true)
  }
  for (const id of ['bigwin_start', 'bigwin_end', 'mus_bigwin_loop'] as const) {
    const music = id === 'mus_bigwin_loop'
    expect(clips[id]).toMatchObject({
      bus: music ? 'music' : 'sfx', loop: music, volume: music ? 0.7 : 1,
    })
    for (const format of ['ogg', 'm4a'] as const) {
      const url = `/assets/audio/${music ? 'music' : 'sfx'}/${id}.${format}`
      expect(clips[id][format]).toBe(url)
      expect.soft(hasPublicFile(url), url).toBe(true)
    }
  }
})
