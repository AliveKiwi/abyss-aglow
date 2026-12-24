const day = 86_400_000
interface Alarm {
  getAlarm(): Promise<number | null>
  setAlarm(time: number): Promise<void>
}

/** At most one alarm update per day. Created by AA-137. */
export async function renewSave(storage: Alarm, now: number) {
  const due = await storage.getAlarm()
  if (due === null || due < now + 90 * day) await storage.setAlarm(now + 91 * day)
}
