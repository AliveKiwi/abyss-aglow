import { expect, test, vi } from 'vitest'
import { featureEntry } from '../../../tests/fixtures/feature-entry'
import { hasPublicFile } from '../../../tests/fixtures/public-file'
import { playFeatureTurn, startFeature } from '../../../tests/fixtures/saved-feature'
import clips from '../data/audio.json' with { type: 'json' }
import { createMotionClock } from '../motion/clock'
import { createPresentation } from '../round/present'
import { createBigWin } from '../wins/big-win'
import { createWinCounter } from '../wins/counter'

/** Created by AA-086. Modified by AA-105. */
async function finalSpin(total: number, scenario = 'free_no_win_no_wild') {
  const session = startFeature('base_trigger_3')
  const saved = session.round!
  for (let turn = 1; turn <= 9; turn++) playFeatureTurn(session, saved.id, 'free_no_win_no_wild')
  // Supply boundary amounts in cents for the closing display. The paid trigger contributed 200.
  session.round!.totalWin = total
  session.round!.freeSpins!.featureWin = total - 200
  const reply = playFeatureTurn(structuredClone(session), saved.id, scenario)
  const clock = createMotionClock()
  const play = vi.fn()
  const button = Object.assign(new EventTarget(), { hidden: true, ariaLabel: '' })
  const bigWin = vi.fn(createBigWin(clock, play, { button, setTitle: vi.fn(), draw: vi.fn(), close: vi.fn() }))
  const outro = { open: vi.fn(), play, musicLevel: vi.fn() }
  const win = { textContent: '' }
  const request = vi.fn()
  const entry = featureEntry(clock, play)
  const presenter = createPresentation({
    amount: { textContent: '' }, win, message: { textContent: '' }, paint: vi.fn(), highlight: vi.fn(),
    ...entry.view,
    counter: createWinCounter(clock, play), bigWin, outro,
  }, session, vi.fn(), request)
  await entry.finish()
  clock.advance(450)
  const done = presenter.present({ ...reply, requestId: 'finish' })
  return { clock, play, win, presenter, request, done, bigWin, outro, button }
}

// Created by AA-086. Modified by AA-105.
test('1,995 cents goes straight to one summary with the actual ten spins played', async () => {
  const game = await finalSpin(1_995)
  await game.done
  expect(game.bigWin).not.toHaveBeenCalled()
  expect(game.outro.open).toHaveBeenCalledExactlyOnceWith('TOTAL WIN', '$19.95', 'IN 10 FREE SPINS')
  expect(game.outro.musicLevel).toHaveBeenCalledWith(0.4)
  expect(game.play).toHaveBeenCalledWith('fs_total_win')
  expect(game.presenter.begin(100)).toBe(false)
})

// Created by AA-086. Modified by AA-105.
test.each([2_000, 2_005])('the 200-cent trigger takes the round to %i cents before the panel opens', async total => {
  const game = await finalSpin(total)
  expect(game.bigWin).toHaveBeenCalledExactlyOnceWith(total, 100, expect.any(Function))
  expect(game.outro.open).not.toHaveBeenCalled()
  game.clock.advance(4_000)
  expect(game.outro.open).not.toHaveBeenCalled()
  game.button.dispatchEvent(new Event('click'))
  await game.done
  expect(game.outro.open).toHaveBeenCalledExactlyOnceWith('TOTAL WIN', total === 2_000 ? '$20.00' : '$20.05', 'IN 10 FREE SPINS')
  expect(game.request).toHaveBeenCalledOnce()
})

// Created by AA-086. Modified by AA-105.
test('a 1,086× last spin finishes its large count before a single round celebration', async () => {
  const game = await finalSpin(200, 'free_largest_screen')
  game.clock.advance(1_599)
  expect(game.bigWin).not.toHaveBeenCalled()
  game.clock.advance(1)
  await Promise.resolve()
  expect(game.bigWin).toHaveBeenCalledExactlyOnceWith(108_800, 100, expect.any(Function))
  expect(game.win.textContent).toBe('$1,088.00')
  game.clock.advance(20_000)
  await game.done
  expect(game.outro.open).toHaveBeenCalledExactlyOnceWith('TOTAL WIN', '$1,088.00', 'IN 10 FREE SPINS')
  // Callback created by AA-086.
  expect(game.play.mock.calls.filter(([id]) => id === 'fs_total_win')).toHaveLength(1)
  expect(game.request).toHaveBeenCalledOnce()
})

// Created by AA-086.
test('the total panel has both local sound formats', () => {
  const sound = clips.fs_total_win
  expect(sound).toMatchObject({ bus: 'sfx', loop: false, volume: 1 })
  for (const ext of ['ogg', 'm4a'] as const) expect(hasPublicFile(sound[ext])).toBe(true)
})
