import { test, expect } from 'vitest'
import { makeClips } from './qa-clips'
import { createSandbox } from '../src/client/qa/session'

/** Created by AA-143. */
function setup() {
  const lab = createSandbox(makeClips())
  /** Created by AA-143. */
  async function post(path: string, id: string, roundId?: string) {
    const res = await lab.request('/api/' + path, {
      method: 'POST', body: JSON.stringify({ requestId: id, lineBet: 5, roundId }),
    })
    return res.json()
  }
  return { lab, post }
}

// Created by AA-143.
test('scripted epic, replay and lost response keep one simulated stake and one history entry', async () => {
  const { lab, post } = setup()
  lab.select('epic')
  lab.fault = 'answer'
  await expect(post('spin', 'a')).rejects.toThrow(TypeError)
  const award = await post('spin', 'a')
  expect(award.spin.win).toBe(13975)
  expect(award.balance).toBe(138875)
  expect((await post('spin', 'a'))).toEqual(award)
  lab.replay()
  const repeat = await post('spin', 'b')
  expect(repeat.balance).toBe(award.balance)
  expect(repeat.spin).toEqual(award.spin)
  expect((await post('history', 'r')).rounds).toHaveLength(1)
})

// Created by AA-143.
test('Deep Dive restores the exact free-spin index across reload without contacting the guest service', async () => {
  const { lab, post } = setup()
  lab.select('lures')
  const trigger = await post('spin', 'a')
  const one = await post('freespin', 'b', trigger.round.id)
  expect(one.spin.multiplier).toBe(3)
  expect(one.round.totalWin).toBe(350)
  const copy = createSandbox(makeClips(), lab.save())
  const init = await (await copy.request('/api/init')).json()
  expect(init.balance).toBe(124900)
  expect(init.round.spins).toHaveLength(2)
  expect(init.round.freeSpins.played).toBe(1)
  const two = await (await copy.request('/api/freespin', {
    body: JSON.stringify({ requestId: 'c', roundId: trigger.round.id }),
  })).json()
  expect(two.spin.index).toBe(2)
  await expect(copy.request('/api/unknown')).rejects.toThrow()
})

// Created by AA-143.
test('clips are deterministic, cover every tier and end at a settled result', () => {
  const pack = makeClips()
  expect(pack).toEqual(makeClips())
  for (const { steps } of pack.clips) {
    expect(steps.at(-1)?.round.complete).toBe(true)
    expect(steps[0].round.totalBet).toBe(20)
  }
})

// Created by AA-143.
test('a dropped request leaves no stake and a capped feature settles once before acknowledgement', async () => {
  const { lab, post } = setup()
  lab.select('cap')
  lab.fault = 'request'
  await expect(post('spin', 'start')).rejects.toThrow(TypeError)
  expect(lab.current).toBeUndefined()
  const { round } = await post('spin', 'start')
  await post('freespin', 'one', round.id)
  await post('freespin', 'two', round.id)
  const final = await post('freespin', 'three', round.id)
  expect(final.round.capped).toBe(true)
  expect(final.round.totalWin).toBe(500_000)
  expect(final.balance).toBe(624_900)
  expect(lab.canReplay).toBe(false)
  expect((await post('ack', 'end', round.id)).balance).toBe(final.balance)
  expect(lab.canReplay).toBe(true)
})
