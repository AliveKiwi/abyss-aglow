import { setImmediate } from 'node:timers/promises'
import { expect, test } from 'vitest'
import { twoWilds } from '../fixtures/expected-spins'
import { expectTrace, watchSpin } from '../fixtures/presentation-trace'
import { playFeatureTurn } from '../fixtures/saved-feature'

// Created by AA-110. Modified by AA-111.
test.each([16, 360])('free_two_wilds_win presents both meter steps before paying with %i ms frames', async frameMs => {
  const { session, clock, presenter, trace, win } = await watchSpin('freeSpins')
  // Isolate collection and payout from the reel motion covered by the forced spins.
  trace.length = 0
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
