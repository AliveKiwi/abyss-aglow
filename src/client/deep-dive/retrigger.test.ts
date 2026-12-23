import { expect, test, vi } from 'vitest'
import { featureEntry } from '../../../tests/fixtures/feature-entry'
import { hasPublicFile } from '../../../tests/fixtures/public-file'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import { playFeatureTurn, startFeature, withOneFreeSpinLeft } from '../../../tests/fixtures/saved-feature'
import clips from '../data/audio.json' with { type: 'json' }
import { createMotionClock } from '../motion/clock'
import { createPresentation } from '../round/present'
import { createWinCounter } from '../wins/counter'

/** Created by AA-085. Modified by AA-105. */
async function setup(scenario: string, session = withOneFreeSpinLeft()) {
  const result = playFeatureTurn(structuredClone(session), session.round!.id, scenario)
  const reels = await setupWindow('freeSpins')
  reels.arrange('landscape')
  const clock = createMotionClock()
  const play = vi.fn()
  const counter = createWinCounter(clock, play)
  const hud = { show: vi.fn(), hide: vi.fn(), betweenSpins: vi.fn() }
  const request = vi.fn()
  const win = { textContent: '' }
  const message = { textContent: '', classList: { add: vi.fn(), remove: vi.fn() } }
  const entry = featureEntry(clock, play, hud)
  const presenter = createPresentation({
    win, message, amount: { textContent: '$1,249.00' }, counter,
    paint: reels.paint, highlight: reels.highlights.show,
    // Callback created by AA-085.
    showLines: (lines, cells) => reels.lines.show(clock, lines, cells),
    ...entry.view,
    trigger: { clock, play, highlights: reels.highlights },
    collect: {
      clock, play, cells: reels.cells, draw: vi.fn(), meter: { x: 192, y: 470 }, bump: vi.fn(), whenLanded: vi.fn(),
    },
  }, session, vi.fn(), request)

  await entry.finish()
  clock.advance(450)
  if (session.round!.freeSpins!.remaining === 1) expect(message.textContent).toBe('LAST FREE SPIN')
  const done = presenter.present({ ...result, requestId: 'extra-spins' })

  /** Created by AA-085. */
  async function advance(ms: number) {
    clock.advance(ms)
    await Promise.resolve()
  }

  return { advance, result, done, presenter, counter, message, win, hud, play, request, reels }
}

// Created by AA-085.
test.each([
  { scenario: 'free_retrigger', extra: 10, total: 20, win: '$9.50' },
  { scenario: 'free_retrigger_4', extra: 15, total: 25, win: '$33.50' },
  { scenario: 'free_retrigger_5', extra: 25, total: 35, win: '$153.50' },
])('spin ten pays first, announces +$extra once and starts spin eleven at ×3', async ({ scenario, extra, total, win }) => {
  const game = await setup(scenario)
  const { advance, hud, message, request, play, result, reels } = game
  expect(result.spin.freeSpinsAwarded).toBe(extra)
  await advance(1_200)
  await advance(1_599)
  expect(game.presenter.phase).toBe('counting')
  expect(message.classList.add).not.toHaveBeenCalled()
  expect(hud.show).toHaveBeenLastCalledWith({ multiplier: 'x3', count: '10/10' })
  expect(message.textContent).toContain(' x3 = ')
  expect(play).not.toHaveBeenCalledWith('fs_retrigger')

  await advance(1)
  expect(game.win.textContent).toBe(win)
  expect(message.classList.add).toHaveBeenCalledExactlyOnceWith('retrigger')
  expect(message.textContent).toBe(`+${extra} FREE SPINS`)
  expect(hud.show).toHaveBeenLastCalledWith({ multiplier: 'x3', count: `10/${total}` })
  expect(game.presenter.phase).toBe('presenting')
  expect(game.presenter.begin(100)).toBe(false)
  const rest = reels.sprites[0].scale.x
  await advance(699)
  expect(play).not.toHaveBeenCalledWith('fs_retrigger')
  await advance(1)
  expect(play).toHaveBeenLastCalledWith('fs_retrigger')
  for (const [reel, row] of result.spin.scatterPositions) {
    expect(reels.sprites[row * 5 + reel].scale.x).toBeGreaterThan(rest)
  }
  await advance(1_099)
  expect(message.textContent).toBe(`+${extra} FREE SPINS`)
  expect(request).toHaveBeenCalledOnce()
  await advance(1)
  await game.done
  expect(message.classList.remove).toHaveBeenCalledExactlyOnceWith('retrigger')
  expect(message.textContent).toBe(`DEEP DIVE · ${extra} FREE SPINS PENDING`)
  for (const sprite of reels.sprites) expect(sprite.scale.x).toBe(rest)
  await advance(449)
  expect(request).toHaveBeenCalledOnce()
  await advance(1)
  expect(request).toHaveBeenCalledTimes(2)
  expect(request).toHaveBeenLastCalledWith({ roundId: result.round.id, index: 11 })
  expect(hud.show).toHaveBeenLastCalledWith({ multiplier: 'x3', count: `11/${total}` })
  expect(message.textContent).toBe(`FREE SPIN 11 OF ${total}`)
  // Callback created by AA-085.
  expect(play.mock.calls.filter(([id]) => id === 'fs_retrigger')).toHaveLength(1)
  expect(play).not.toHaveBeenCalledWith('fs_trigger')
  expect(play).not.toHaveBeenCalledWith('bigwin_start')
})

// Created by AA-085.
test('a Wild raises the meter before payment and skipping the count opens one full banner', async () => {
  const { advance, done, counter, message, hud, win, play, reels, result } = await setup('free_retrigger_wild')
  await advance(880)
  expect(hud.show).toHaveBeenLastCalledWith({ multiplier: 'x4', count: '10/10' })
  expect(message.textContent).toBe('$2.50 x4 = $10.00')
  await advance(1_200)
  counter.skip()
  counter.skip()
  await Promise.resolve()
  expect(win.textContent).toBe('$13.50')
  expect(hud.show).toHaveBeenLastCalledWith({ multiplier: 'x4', count: '10/20' })
  expect(message.textContent).toBe('+10 FREE SPINS')
  await advance(1_799)
  expect(reels.highlights.winners.renderLayerChildren).toHaveLength(result.spin.scatterPositions.length)
  expect(message.textContent).toBe('+10 FREE SPINS')
  await advance(1)
  await done
  // Callback created by AA-085.
  expect(play.mock.calls.filter(([id]) => id === 'fs_retrigger')).toHaveLength(1)
  expect(message.classList.add).toHaveBeenCalledExactlyOnceWith('retrigger')
  expect(message.classList.remove).toHaveBeenCalledExactlyOnceWith('retrigger')
})

// Created by AA-085.
test('five visible Scatters with zero awarded at the cap give no banner, cue or next spin', async () => {
  const session = startFeature('base_trigger_3')
  // Round 5 builds ×15 over six turns before the five Scatters hit the limit.
  for (let turn = 1; turn <= 6; turn++) {
    playFeatureTurn(session, session.round!.id, turn <= 4 ? 'free_wild_no_win' : 'free_five_wilds_line')
  }
  const game = await setup('free_retrigger_5', session)
  const { advance, done, message, play, result, request, presenter } = game
  expect(result.spin).toMatchObject({ capReached: true, freeSpinsAwarded: 0, scatter: { count: 5 } })
  await advance(1_200)
  await advance(1_600)
  await done
  await advance(5_000)
  expect(presenter.phase).toBe('featureComplete')
  expect(message.textContent).toBe('MAXIMUM WIN REACHED')
  expect(message.classList.add).not.toHaveBeenCalled()
  expect(play).not.toHaveBeenCalledWith('fs_retrigger')
  expect(request).toHaveBeenCalledOnce()
})

// Created by AA-085.
test('the retrigger has its own one-shot sound in both browser formats', () => {
  const clip = clips.fs_retrigger
  expect(clip).toMatchObject({ bus: 'sfx', loop: false, volume: 1 })
  for (const format of ['ogg', 'm4a'] as const) {
    expect(clip[format]).toBe(`/assets/audio/sfx/fs_retrigger.${format}`)
    expect(hasPublicFile(clip[format])).toBe(true)
  }
})
