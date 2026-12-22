import { expect, test, vi } from 'vitest'
import { initReply } from '../../../tests/fixtures/init'
import { hasPublicFile } from '../../../tests/fixtures/public-file'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import { exampleSpin } from '../../../tests/fixtures/spin-controls'
import clips from '../data/audio.json' with { type: 'json' }
import { createMotionClock } from '../motion/clock'
import { createPresentation } from '../round/present'

/** Created by AA-077. */
async function setup(id: string) {
  const reels = await setupWindow()
  reels.arrange('landscape')
  const clock = createMotionClock()
  const play = vi.fn()
  const invite = vi.fn()
  const win = { textContent: '' }
  const amount = { textContent: '' }
  const message = { textContent: '' }
  const presenter = createPresentation({
    win, amount, message, paint: reels.paint, highlight: reels.highlights.show,
    // Callback created by AA-077.
    showLines: (lines, cells) => reels.lines.show(clock, lines, cells),
    trigger: { clock, play, highlights: reels.highlights },
  // Callback created by AA-077.
  }, initReply, phase => {
    if (phase === 'featurePending') invite(message.textContent)
  })
  expect(presenter.begin(100)).toBe(true)
  const done = presenter.present({ ...exampleSpin(id), requestId: id })
  return { clock, reels, presenter, play, invite, win, amount, message, done }
}

// Created by AA-077.
test.each([
  { id: 'base_trigger_3', cells: [0, 2, 4], award: 10, total: '$2.00' },
  { id: 'base_trigger_3_early', cells: [0, 6, 12], award: 10, total: '$2.00' },
  { id: 'base_trigger_with_lines', cells: [3, 12, 14], award: 10, total: '$2.75', pay: '$2.00' },
  { id: 'base_trigger_4', cells: [0, 2, 3, 9], award: 15, total: '$10.00' },
  { id: 'base_trigger_5', cells: [0, 3, 6, 9, 12], award: 25, total: '$50.00' },
])('$id pulses only the Scatters after the paid result and invites once', async ({ id, cells, award, total, pay = total }) => {
  const { clock, reels, presenter, play, invite, win, amount, message, done } = await setup(id)
  const rest = reels.sprites[1].scale.x
  clock.advance(1_199)
  expect(win.textContent).toBe('$0.00')
  expect(play).not.toHaveBeenCalled()
  expect(invite).not.toHaveBeenCalled()
  clock.advance(1)
  await Promise.resolve()
  expect(win.textContent).toBe(total)
  expect(amount.textContent).toBe('$1,249.00')
  expect(invite).not.toHaveBeenCalled()
  expect(message.textContent).toBe(`${cells.length} SCATTERS PAY ${pay}`)
  expect(presenter.begin(100)).toBe(false)

  clock.advance(699)
  expect(play).not.toHaveBeenCalled()
  clock.advance(1)
  expect(play).toHaveBeenCalledExactlyOnceWith('fs_trigger')
  const peak = reels.sprites[cells[0]].scale.x
  expect(peak).toBeGreaterThan(rest)
  for (const [index, sprite] of reels.sprites.entries()) {
    expect(sprite.scale.x).toBe(cells.includes(index) ? peak : rest)
  }

  clock.advance(1_000)
  for (const cell of cells) expect(reels.sprites[cell].scale.x).toBeGreaterThan(rest)
  clock.advance(100)
  for (const sprite of reels.sprites) expect(sprite.scale.x).toBe(rest)
  expect(reels.highlights.frames.alpha).toBe(1)
  clock.advance(399)
  await Promise.resolve()
  expect(invite).not.toHaveBeenCalled()
  expect(presenter.begin(100)).toBe(false)
  clock.advance(1)
  await done
  clock.advance(5_000)
  expect(invite).toHaveBeenCalledExactlyOnceWith(`DEEP DIVE · ${award} FREE SPINS PENDING`)
  expect(play).toHaveBeenCalledExactlyOnceWith('fs_trigger')
  expect(presenter.begin(100)).toBe(false)
})

// Created by AA-077.
test('a late frame crosses the cue once and rotation preserves the whole pulse', async () => {
  const { clock, reels, play, invite, done } = await setup('base_trigger_3')
  clock.advance(1_200)
  await Promise.resolve()
  clock.advance(350)
  const [first, idle] = reels.sprites
  const ratio = first.scale.x / idle.scale.x
  expect(ratio).toBeGreaterThan(1)
  reels.arrange('portrait')
  for (const cell of [0, 2, 4]) expect(reels.sprites[cell].scale.x / idle.scale.x).toBeCloseTo(ratio)
  clock.advance(1_800) // 2,150 ms includes 350 ms of the hold.
  await Promise.resolve()
  expect(play).toHaveBeenCalledExactlyOnceWith('fs_trigger')
  expect(invite).not.toHaveBeenCalled()
  for (const sprite of reels.sprites) expect(sprite.scale.x).toBe(idle.scale.x)
  clock.advance(50)
  await done
  expect(invite).toHaveBeenCalledOnce()
  expect(play).toHaveBeenCalledOnce()
})

// Created by AA-077.
test('two Scatters leave the next paid spin available without a delayed cue', async () => {
  const { clock, presenter, play, invite, done } = await setup('base_tease_12')
  await done
  clock.advance(5_000)
  expect(play).not.toHaveBeenCalled()
  expect(invite).not.toHaveBeenCalled()
  expect(presenter.begin(100)).toBe(true)
})

// Created by AA-077.
test('the trigger ships as a single sound in both browser formats', () => {
  const clip = clips.fs_trigger
  expect(clip).toMatchObject({ bus: 'sfx', loop: false, volume: 1 })
  for (const format of ['ogg', 'm4a'] as const) {
    expect(clip[format]).toBe(`/assets/audio/sfx/fs_trigger.${format}`)
    expect(hasPublicFile(clip[format])).toBe(true)
  }
})
