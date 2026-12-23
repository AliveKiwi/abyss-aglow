import { setImmediate } from 'node:timers/promises'
import { expect, test } from 'vitest'
import { expectedSpins } from '../fixtures/expected-spins'
import { expectTrace, watchSpin } from '../fixtures/presentation-trace'
import qa from '../fixtures/qa-forcing.json' with { type: 'json' }
import { playFeatureTurn } from '../fixtures/saved-feature'
import { exampleSpin } from '../fixtures/spin-controls'

// Created by AA-111.
test('every named spin has exactly one expectation', () => {
  // Callback created by AA-111.
  const ids = qa.scenarios.map(scenario => scenario.id)
  expect(Object.keys(expectedSpins).sort()).toEqual(ids.sort())
  expect(ids).toHaveLength(24)
})

// Created by AA-111.
test.each(qa.scenarios)('$id shows the expected cues and amounts', async scenario => {
  const { id, reelSet, stops } = scenario
  const expected = expectedSpins[id]
  expect(expected, `Missing presentation for ${id}`).toBeDefined()
  const free = reelSet === 'freeSpins'
  const { session, clock, presenter, trace, win, amount, motion, cells, request } = await watchSpin(reelSet)
  const result = free
    ? playFeatureTurn(session, session.round!.id, id)
    : exampleSpin(id)
  expect(result.spin.stops).toEqual(stops)
  // The QA table uses credits. The server returns cents at five cents per line.
  expect(result.spin.win).toBe(scenario.expect.win * 5)
  expect(result.spin.lineWins).toHaveLength(scenario.expect.lines)
  expect(result.spin.scatterPositions).toHaveLength(scenario.expect.scatters)
  expect(result.spin.wildPositions).toHaveLength(scenario.expect.wilds)
  expect(result.spin.freeSpinsAwarded).toBe(scenario.expect.freeSpinsAwarded)
  if (free) expect(result.spin).toMatchObject({ type: 'free', index: 1, multiplierBefore: 1 })

  /** Created by AA-111. */
  async function presentSpin() {
    motion.start()
    await motion.finish(result.spin)
    motion.cancel()
    await presenter.present({ ...result, requestId: id })
  }

  const done = presentSpin()
  // Keep a stalled spin finite so the trace can point to the first missing cue.
  for (let ms = 0; ms < 20_000 && presenter.phase !== 'featurePending' && presenter.phase !== 'idle'; ms += 40) {
    clock.advance(40)
    await setImmediate()
  }
  if (presenter.phase === 'idle') {
    // Give every paid line one turn in the cycle. Big wins and losses should stay quiet.
    clock.advance(300)
    for (let i = 1; i < scenario.expect.lines; i++) clock.advance(1_300)
  }
  expectTrace(trace, expected.cues)
  await done
  expect(win.textContent).toBe(expected.win)
  expect(amount.textContent).toBe(expected.balance)
  for (const { sprite, reel, row } of cells) {
    expect(sprite.visible).toBe(true)
    expect(sprite.texture.label, `symbol [${reel}, ${row}]`).toBe(result.spin.window[reel][row])
  }
  if (presenter.phase === 'featurePending') {
    expect(request).not.toHaveBeenCalled()
    clock.advance(450)
    expect(request).toHaveBeenCalledExactlyOnceWith({ roundId: result.round.id, index: free ? 2 : 1 })
  }
})
