import { expect, test } from 'vitest'
import { renewSave } from './retention'

// Created by AA-137.
test('activity keeps a guest for at least 90 days without a new alarm for every spin', async () => {
  const day = 86_400_000
  const alarms: number[] = []
  const storage = {
    /** Created by AA-137. */
    async getAlarm() { return alarms.at(-1) ?? null },
    /** Created by AA-137. */
    async setAlarm(time: number) { alarms.push(time) },
  }
  await renewSave(storage, 0)
  await renewSave(storage, 1000)
  await renewSave(storage, 2 * day)
  expect(alarms).toEqual([91 * day, 93 * day])
})
