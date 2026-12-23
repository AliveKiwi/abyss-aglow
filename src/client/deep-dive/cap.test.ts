import { expect, test, vi } from 'vitest'
import { featureEntry } from '../../../tests/fixtures/feature-entry'
import { hasPublicFile } from '../../../tests/fixtures/public-file'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import { playFeatureTurn, withCapPending } from '../../../tests/fixtures/saved-feature'
import vectors from '../../../tests/fixtures/test-vectors.json' with { type: 'json' }
import clips from '../data/audio.json' with { type: 'json' }
import { createMotionClock } from '../motion/clock'
import { createPresentation } from '../round/present'
import { createWinCounter } from '../wins/counter'

// Created by AA-087. Modified by AA-105, AA-114.
test.each([
  { round: 4, scenario: 'free_five_wilds_line', previous: '$3,058.50', count: 3, multiplier: 'x16' },
  { round: 5, scenario: 'free_retrigger_5', previous: '$4,495.75', count: 7, multiplier: 'x15' },
] as const)('round $round pays only the credit and holds one EPIC before the summary', async ({
  round, scenario, previous, count, multiplier,
}) => {
  const session = withCapPending(round)
  const reply = playFeatureTurn(structuredClone(session), session.round!.id, scenario)
  const vector = vectors.rounds[round - 1]
  expect(reply.spin.stops).toEqual(vector.freeSpinStops.at(-1))
  expect(reply.spin).toMatchObject({ capReached: true, freeSpinsAwarded: 0, win: vector.expect.spins.at(-1)!.win * 5 })
  const clock = createMotionClock()
  const reels = await setupWindow('freeSpins')
  reels.arrange('landscape')
  const play = vi.fn()
  const request = vi.fn()
  const bigWin = vi.fn()
  const hud = { show: vi.fn(), hide: vi.fn(), betweenSpins: vi.fn() }
  const layer = { setTitle: vi.fn(), draw: vi.fn(), close: vi.fn() }
  const load = vi.fn().mockResolvedValue(layer)
  const outro = { open: vi.fn(), play, musicLevel: vi.fn(), maximum: { clock, load } }
  const win = { textContent: '' }
  const messages: string[] = []
  const message = {
    /** Created by AA-087. */
    set textContent(value: string) { messages.push(value) },
  }
  const entry = featureEntry(clock, play, hud)
  const presenter = createPresentation({
    win, message, amount: { textContent: '' }, paint: reels.paint, highlight: reels.highlights.show,
    ...entry.view,
    trigger: { clock, play, highlights: reels.highlights },
    collect: {
      clock, play, cells: reels.cells, draw: vi.fn(), meter: { x: 192, y: 470 }, bump: vi.fn(), whenLanded: vi.fn(),
    },
    // Callback created by AA-087.
    showLines: (lines, cells) => reels.lines.show(clock, lines, cells),
    counter: createWinCounter(clock, play), bigWin, outro,
  }, session, vi.fn(), request)
  await entry.finish()
  clock.advance(450)
  const done = presenter.present({ ...reply, requestId: 'cap' })
  if (round === 4) {
    clock.advance(1_519)
    expect(messages.at(-1)).toBe('FREE SPIN 3 OF 10')
    clock.advance(1)
    await Promise.resolve()
    await Promise.resolve()
  }
  expect(hud.show).toHaveBeenLastCalledWith({ count: count + '/10', multiplier })
  expect(messages.at(-1)).toBe('MAXIMUM WIN REACHED')
  expect(reels.highlights.winners.renderLayerChildren.length).toBeGreaterThanOrEqual(5)
  expect(win.textContent).toBe(previous)
  expect(load).not.toHaveBeenCalled()
  clock.advance(1_200)
  await Promise.resolve()
  clock.advance(1_599)
  expect(play).not.toHaveBeenCalledWith('max_win')
  clock.advance(1)
  await Promise.resolve()
  await Promise.resolve()
  expect(win.textContent).toBe('$5,000.00')
  expect(play).toHaveBeenCalledWith('max_win')
  expect(load).toHaveBeenCalledOnce()
  expect(layer.setTitle).toHaveBeenCalledExactlyOnceWith('epic', 0)
  expect(layer.draw).toHaveBeenLastCalledWith('$5,000.00', 0, 1)
  clock.advance(2_999)
  expect(outro.open).not.toHaveBeenCalled()
  expect(layer.close).not.toHaveBeenCalled()
  clock.advance(1)
  await done
  expect(layer.close).toHaveBeenCalledOnce()
  expect(outro.open).toHaveBeenCalledExactlyOnceWith('TOTAL WIN', '$5,000.00', `IN ${count} FREE SPINS`)
  clock.advance(5_000)
  expect(messages.join(' ')).not.toMatch(/=|\+\d+ FREE SPINS/)
  // Callback created by AA-087.
  expect(play.mock.calls.filter(([id]) => ['fs_retrigger', 'max_win', 'fs_total_win'].includes(id)))
    .toEqual([['max_win'], ['fs_total_win']])
  expect(bigWin).not.toHaveBeenCalled()
  expect(request).toHaveBeenCalledOnce()
  expect(presenter.begin(100)).toBe(false)
})

// Created by AA-087.
test('the maximum sound is a local one-shot in both formats', () => {
  expect(clips.max_win).toMatchObject({ bus: 'sfx', loop: false, volume: 1 })
  for (const ext of ['ogg', 'm4a'] as const) expect(hasPublicFile(clips.max_win[ext])).toBe(true)
})
