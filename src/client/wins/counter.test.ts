import { expect, test, vi } from 'vitest'
import { initReply } from '../../../tests/fixtures/init'
import { hasPublicFile } from '../../../tests/fixtures/public-file'
import { exampleSpin } from '../../../tests/fixtures/spin-controls'
import type { Play } from '../audio/mixer'
import clips from '../data/audio.json' with { type: 'json' }
import presentation from '../data/presentation.json' with { type: 'json' }
import { createMotionClock } from '../motion/clock'
import { createPresentation } from '../round/present'
import { createWinCounter } from './counter'

/** Created by AA-071. */
function tier(name: string) {
  // Callback created by AA-071.
  return presentation.win.tiers.find(({ id }) => id === name)!
}

// Created by AA-071.
test('skip shows the last cent once and the old clock cannot finish the next count', async () => {
  const clock = createMotionClock()
  const sounds: string[] = []
  // Callback created by AA-071.
  const play: Play = id => {
    sounds.push(id)
    // Callback created by AA-071.
    if (id === 'countup_loop') return () => { sounds.push('stop') }
  }
  const counter = createWinCounter(clock, play)
  const show = vi.fn()
  const finished = vi.fn()
  const first = counter.count(1_975, tier('large'), show).then(finished)
  expect(show).toHaveBeenLastCalledWith(0)
  clock.advance(800)
  expect(show).toHaveBeenLastCalledWith(987)
  expect(sounds).toEqual(['countup_loop'])
  expect(finished).not.toHaveBeenCalled()
  counter.skip()
  counter.skip()
  expect(show.mock.calls).toEqual([[0], [987], [1_975]])
  expect(sounds).toEqual(['countup_loop', 'stop', 'countup_end'])

  const second = counter.count(275, tier('medium'), show).then(finished)
  await first
  expect(finished).toHaveBeenCalledOnce()
  clock.advance(800)
  expect(show).toHaveBeenLastCalledWith(244)
  expect(sounds).toEqual(['countup_loop', 'stop', 'countup_end', 'countup_loop'])
  clock.advance(100)
  await second
  counter.skip()
  clock.advance(2_000)
  expect(show.mock.calls).toEqual([[0], [987], [1_975], [0], [244], [275]])
  expect(finished).toHaveBeenCalledTimes(2)
  expect(sounds).toEqual(['countup_loop', 'stop', 'countup_end', 'countup_loop', 'stop', 'countup_end'])
})

// Created by AA-071.
test.each([
  ['small', 400, 50, 49],
  ['medium', 900, 275, 274],
  ['large', 1_600, 1_975, 1_973],
])('%s counts for %i ms before showing exactly %i cents', async (name, duration, amount, before) => {
  const clock = createMotionClock()
  const play = vi.fn()
  const counter = createWinCounter(clock, play)
  const show = vi.fn()
  counter.announce(tier(name))
  const done = counter.count(amount, tier(name), show)
  clock.advance(duration - 1)
  expect(show).toHaveBeenLastCalledWith(before)
  expect(play.mock.calls).toEqual([[`win_${name}`], ['countup_loop']])
  clock.advance(1)
  await done
  expect(show).toHaveBeenLastCalledWith(amount)
  expect(play.mock.calls).toEqual([[`win_${name}`], ['countup_loop'], ['countup_end']])
})

// Created by AA-071.
test('a replacement stops the previous loop before starting and a late frame finishes once', async () => {
  const clock = createMotionClock()
  let loops = 0
  let endings = 0
  // Callback created by AA-071.
  const counter = createWinCounter(clock, id => {
    if (id === 'countup_end') endings++
    if (id !== 'countup_loop') return
    expect(loops).toBe(0)
    loops++
    // Callback created by AA-071.
    return () => { loops-- }
  })
  const show = vi.fn()
  const first = counter.count(1_975, tier('large'), show)
  clock.advance(800)
  const next = counter.count(50, tier('small'), show)
  expect(loops).toBe(1)
  expect(endings).toBe(1)
  clock.advance(5_000)
  await Promise.all([first, next])
  expect(show.mock.calls).toEqual([[0], [987], [1_975], [0], [50]])
  expect(loops).toBe(0)
  expect(endings).toBe(2)
})

// Created by AA-071.
test('a one-cent win stays at zero until the end without rewriting every frame', async () => {
  const clock = createMotionClock()
  const counter = createWinCounter(clock, vi.fn())
  const show = vi.fn()
  const done = counter.count(1, tier('small'), show)
  clock.advance(100)
  clock.advance(299)
  expect(show.mock.calls).toEqual([[0]])
  clock.advance(1)
  await done
  expect(show.mock.calls).toEqual([[0], [1]])
})

// Created by AA-071.
test.each(['base_no_win', 'base_win_20x', 'base_trigger_3'])('%s skips the ordinary counter', async id => {
  const play = vi.fn()
  const clock = createMotionClock()
  const presenter = createPresentation({
    amount: { textContent: '' }, win: { textContent: '' }, message: { textContent: '' },
    paint: vi.fn(), highlight: vi.fn(), showLines: vi.fn(), counter: createWinCounter(clock, play),
  }, initReply, vi.fn())
  presenter.begin(100)
  await presenter.present({ ...exampleSpin(id), requestId: id })
  clock.advance(5_000)
  expect(play).not.toHaveBeenCalled()
})

// Created by AA-071.
test('the counter ships its skip icon, tier cues, loop and end sound', () => {
  expect(clips.countup_loop).toMatchObject({ bus: 'sfx', loop: true, volume: 0.5 })
  expect(clips.countup_end).toMatchObject({ bus: 'sfx', loop: false, volume: 0.8 })
  expect(hasPublicFile('/assets/art/ui/icons/icon_skip.png')).toBe(true)
  expect(clips.win_small).toMatchObject({ bus: 'sfx', loop: false, volume: 0.7 })
  expect(clips.win_medium).toMatchObject({ bus: 'sfx', loop: false, volume: 0.8 })
  expect(clips.win_large).toMatchObject({ bus: 'sfx', loop: false, volume: 0.9 })
  for (const id of ['win_small', 'win_medium', 'win_large', 'countup_loop', 'countup_end'] as const) {
    for (const format of ['ogg', 'm4a'] as const) {
      expect(clips[id][format]).toBe(`/assets/audio/sfx/${id}.${format}`)
      expect(hasPublicFile(clips[id][format])).toBe(true)
    }
  }
})
