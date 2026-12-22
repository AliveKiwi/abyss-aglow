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

// Created by AA-074.
test.each([
  { id: 'base_epic_120x', cents: 12_000, final: '$120.00', titles: ['big', 'mega', 'epic'] },
  { id: 'base_mega_win', cents: 5_300, final: '$53.00', titles: ['big', 'mega'] },
])('$id changes title once per threshold and holds the final amount', async ({ id, cents, final, titles }) => {
  const clock = createMotionClock()
  const fadeMusic = vi.fn()
  // Callback created by AA-074.
  const play = vi.fn((id: string) => id === 'mus_bigwin_loop' ? fadeMusic : undefined)
  const setTitle = vi.fn()
  const close = vi.fn()
  const draw = vi.fn()
  const win = { textContent: '' }
  const message = { textContent: '' }
  const presenter = createPresentation({
    win, message, amount: { textContent: '' }, paint: vi.fn(), highlight: vi.fn(),
    bigWin: createBigWin(clock, play, { setTitle, draw, close }),
  }, initReply, vi.fn())
  const result = exampleSpin(id)
  expect(result.spin.win).toBe(cents)
  expect(presenter.begin(result.round.totalBet)).toBe(true)
  const done = presenter.present({ ...result, requestId: id })
  expect(message.textContent).toBe('BIG WIN')
  clock.advance(3_999)
  expect(win.textContent).toBe('$49.98')
  clock.advance(1)
  expect(win.textContent).toBe('$50.00')
  expect(message.textContent).toBe('MEGA WIN')
  clock.advance(299)
  expect(play).not.toHaveBeenCalledWith('bigwin_tier_up')
  clock.advance(1)
  expect(play).toHaveBeenLastCalledWith('bigwin_tier_up')
  clock.advance(1_700)
  expect(win.textContent).toBe(cents === 12_000 ? '$75.00' : '$51.50')
  clock.advance(2_000)
  if (cents === 12_000) {
    expect(win.textContent).toBe('$100.00')
    expect(message.textContent).toBe('EPIC WIN')
    clock.advance(2_500)
    expect(win.textContent).toBe('$110.00')
    clock.advance(2_500)
  }
  expect(win.textContent).toBe(final)
  // Callback created by AA-074.
  expect(setTitle.mock.calls.map(([title]) => title)).toEqual(titles)
  expect(play.mock.calls).toEqual([
    ['mus_bigwin_loop', 600], ['bigwin_start'],
    ...Array(titles.length - 1).fill(['bigwin_tier_up']), ['bigwin_end'],
  ])
  clock.advance(1_799)
  expect(fadeMusic).not.toHaveBeenCalled()
  expect(win.textContent).toBe(final)
  expect(message.textContent).toBe(cents === 12_000 ? 'EPIC WIN' : 'MEGA WIN')
  expect(presenter.begin(100)).toBe(false)
  clock.advance(1)
  expect(fadeMusic).toHaveBeenCalledExactlyOnceWith(450)
  clock.advance(450)
  await done
  expect(close).toHaveBeenCalledOnce()
  expect(presenter.phase).toBe('idle')
  expect(message.textContent).toBe(`YOU WON ${final}`)
})

// Created by AA-074.
test('one frame crossing both changes keeps each cue and uses the time left in EPIC', async () => {
  const clock = createMotionClock()
  const setTitle = vi.fn()
  const play = vi.fn()
  const show = vi.fn(createMoneyFormatter(initReply.currency))
  const bigWin = createBigWin(clock, play, { setTitle, draw: vi.fn(), close: vi.fn() })
  const done = bigWin(12_000, 100, show)
  clock.advance(8_299)
  expect(setTitle.mock.calls).toEqual([['big', 0], ['mega', 4_000], ['epic', 8_000]])
  expect(show).toHaveBeenLastCalledWith(10_119, 'epic')
  expect(play.mock.calls).toEqual([['mus_bigwin_loop', 600], ['bigwin_start'], ['bigwin_tier_up']])
  clock.advance(1)
  expect(play).toHaveBeenCalledTimes(4)
  expect(play).toHaveBeenLastCalledWith('bigwin_tier_up')
  clock.advance(6_950)
  await done
  expect(show).toHaveBeenLastCalledWith(12_000, 'epic')
  expect(play).toHaveBeenCalledTimes(5)
  expect(play).toHaveBeenLastCalledWith('bigwin_end')
})

// Created by AA-074.
test.each([
  { cents: 5_000, bet: 100, title: 'mega', duration: 4_000 },
  { cents: 10_000, bet: 100, title: 'epic', duration: 8_000 },
  { cents: 12_000, bet: 200, title: 'mega', duration: 8_000 },
  { cents: 12_000, bet: 300, title: 'big', duration: 4_000 },
])('$cents cents on $bet cents holds $title as soon as the count finishes', async ({ cents, bet, title, duration }) => {
  const clock = createMotionClock()
  const close = vi.fn()
  const show = vi.fn(createMoneyFormatter(initReply.currency))
  const bigWin = createBigWin(clock, vi.fn(), { setTitle: vi.fn(), draw: vi.fn(), close })
  const done = bigWin(cents, bet, show)
  clock.advance(duration)
  expect(show).toHaveBeenLastCalledWith(cents, title)
  clock.advance(1_800 + 449)
  expect(close).not.toHaveBeenCalled()
  clock.advance(1)
  expect(close).toHaveBeenCalledOnce()
  await done
})

// Created by AA-074.
test('both title upgrades and the change cue ship with the game', () => {
  for (const title of ['mega', 'epic']) {
    expect.soft(hasPublicFile(`/assets/art/lettering/title_${title}_win.png`)).toBe(true)
  }
  expect(clips.bigwin_tier_up).toMatchObject({
    bus: 'sfx', loop: false, volume: 1,
    ogg: '/assets/audio/sfx/bigwin_tier_up.ogg', m4a: '/assets/audio/sfx/bigwin_tier_up.m4a',
  })
  for (const format of ['ogg', 'm4a'] as const) expect(hasPublicFile(clips.bigwin_tier_up[format])).toBe(true)
})

// Created by AA-073. Modified by AA-074.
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
  expect(bigWin).toHaveBeenCalledExactlyOnceWith(2_000, 100, expect.any(Function))
  expect(amount.textContent).toBe('$1,287.75')
  expect(play.mock.calls).toEqual([['win_large'], ['countup_loop'], ['countup_end']])
})

// Created by AA-073. Modified by AA-074.
test('the title hits at 260 ms, counts once, holds the exact total and clears', async () => {
  const clock = createMotionClock()
  const fadeMusic = vi.fn()
  // Callback created by AA-073.
  const play = vi.fn((id: string) => id === 'mus_bigwin_loop' ? fadeMusic : undefined)
  const draw = vi.fn()
  const close = vi.fn()
  const bigWin = createBigWin(clock, play, { setTitle: vi.fn(), draw, close })
  const show = vi.fn(createMoneyFormatter(initReply.currency))
  const done = bigWin(2_000, 100, show)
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
  expect(show).toHaveBeenLastCalledWith(2_000, 'big')
})

// Created by AA-073. Modified by AA-074.
test('a late frame can cross the count, hold and exit without leaving a second clock running', async () => {
  const clock = createMotionClock()
  const close = vi.fn()
  const fadeMusic = vi.fn()
  // Callback created by AA-073.
  const play = vi.fn((id: string) => id === 'mus_bigwin_loop' ? fadeMusic : undefined)
  const show = vi.fn(createMoneyFormatter(initReply.currency))
  const bigWin = createBigWin(clock, play, { setTitle: vi.fn(), draw: vi.fn(), close })
  const done = bigWin(2_025, 100, show)
  clock.advance(7_000)
  await done
  clock.advance(7_000)
  expect(show.mock.calls).toEqual([[0, 'big'], [2_025, 'big']])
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
