import { setImmediate } from 'node:timers/promises'
import { expect, test, vi } from 'vitest'
import type { Play } from '../../src/client/audio/mixer'
import type { HudView } from '../../src/client/deep-dive/hud'
import { createMotionClock } from '../../src/client/motion/clock'
import { createPresentation, type Phase } from '../../src/client/round/present'
import { createWinCounter } from '../../src/client/wins/counter'
import { featureEntry } from '../fixtures/feature-entry'
import { setupWindow } from '../fixtures/reel-window'
import { playFeatureTurn, startFeature } from '../fixtures/saved-feature'

const twoWilds = [
  'phase presenting',
  'sound multiplier_wisp', 'sprite lure 1',
  'sound multiplier_wisp', 'sprite lure 2',
  'sprite bump', 'meter x2', 'sound multiplier_up_1',
  'sprite bump', 'meter x3', 'sound multiplier_up_2',
  'message $0.50 x3 = $1.50',
  'highlight 0,1,7', 'sound win_medium', 'line 8',
  'phase counting', 'sound countup_loop', 'sound countup_end',
  'message DEEP DIVE · 9 FREE SPINS PENDING',
  'phase featurePending',
] as const

/** Created by AA-110. */
function expectTrace(actual: readonly string[], expected: readonly string[]) {
  for (let i = 0; i < Math.max(actual.length, expected.length); i++) {
    expect(actual[i], `cue ${i + 1}`).toBe(expected[i])
  }
}

/** Created by AA-110. */
async function watchFirstFreeSpin() {
  const session = startFeature('base_trigger_3')
  const clock = createMotionClock()
  const reels = await setupWindow('freeSpins')
  reels.arrange('landscape')
  const trace: string[] = []
  const drawn = new Set<number>()
  const win = { textContent: '' }
  const request = vi.fn()
  const hud = {
    // Callback created by AA-110.
    show: vi.fn<HudView['show']>(({ multiplier }) => { trace.push(`meter ${multiplier}`) }),
    hide: vi.fn(), betweenSpins: vi.fn(),
  }

  // Callback created by AA-110.
  const play: Play = sound => {
    trace.push(`sound ${sound}`)
    return undefined
  }

  /** Created by AA-110. */
  function recordPhase(phase: Phase) {
    trace.push(`phase ${phase}`)
  }

  const entry = featureEntry(clock, play, hud)
  const presenter = createPresentation({
    ...entry.view,
    win, amount: { textContent: '' }, paint: reels.paint,
    message: {
      /** Created by AA-110. */
      set textContent(value: string) { trace.push(`message ${value}`) },
    },
    collect: {
      clock, play, cells: reels.cells, meter: { x: 192, y: 470 }, whenLanded: vi.fn(),
      /** Created by AA-110. */
      draw(frame, slot) {
        // Keep the first visible draw of each orb, independent of how many frames its flight takes.
        if (!frame || drawn.has(slot)) return
        drawn.add(slot)
        trace.push(`sprite lure ${slot + 1}`)
      },
      /** Created by AA-110. */
      bump() { trace.push('sprite bump') },
    },
    /** Created by AA-110. */
    highlight(cells) {
      if (cells.size) trace.push(`highlight ${[...cells].join(',')}`)
      reels.highlights.show(cells)
    },
    /** Created by AA-110. */
    showLines(lines, cells) {
      for (const { line } of lines) trace.push(`line ${line}`)
      return reels.lines.show(clock, lines, cells)
    },
    counter: createWinCounter(clock, play),
  }, structuredClone(session), recordPhase, request)

  await entry.finish()
  clock.advance(450)
  expect(request).toHaveBeenCalledExactlyOnceWith({ roundId: session.round!.id, index: 1 })
  expect(hud.show).toHaveBeenLastCalledWith({ multiplier: 'x1', count: '1/10' })
  expect(win.textContent).toBe('$2.00')
  // Exclude the introduction and start the trace with the settled reels.
  trace.length = 0
  return { session, clock, presenter, trace, win }
}

// Created by AA-110.
test.each([16, 360])('free_two_wilds_win presents both meter steps before paying with %i ms frames', async frameMs => {
  const { session, clock, presenter, trace, win } = await watchFirstFreeSpin()
  const result = playFeatureTurn(session, session.round!.id, 'free_two_wilds_win')
  const done = presenter.present({ ...result, requestId: 'two-wilds' })
  // A 360 ms frame from 720 to 1,080 crosses both steps. Bound the run so a missing cue gets a diff.
  for (let elapsed = 0; elapsed < 5_000 && presenter.phase !== 'featurePending'; elapsed += frameMs) {
    clock.advance(frameMs)
    // Let the presenter start the next animation before advancing again.
    await setImmediate()
  }
  expectTrace(trace, twoWilds)
  await done
  expect(win.textContent).toBe('$3.50')
})

// Created by AA-110.
test('swapping the final meter note and payout reports the first misplaced cue', () => {
  const reversed = [...twoWilds]
  const note = reversed.indexOf('sound multiplier_up_2')
  reversed.splice(note, 2, reversed[note + 1], reversed[note])
  // Callback created by AA-110.
  expect(() => expectTrace(reversed, twoWilds)).toThrow(`cue ${note + 1}:`)
})
