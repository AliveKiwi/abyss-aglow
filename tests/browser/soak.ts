import type { DatabaseSync } from 'node:sqlite'
import { expect, type Page } from '@playwright/test'
import { createMoneyFormatter } from '../../src/client/session/money'

const money = createMoneyFormatter({ code: 'USD', symbol: '$', minorUnits: 2, symbolBefore: true })

/** Created by AA-118. */
export async function startBatch(page: Page, count: number) {
  await page.locator('#autoplay').click()
  await expect(page.locator('#limit-feature')).not.toBeChecked()
  await expect(page.locator('#limit-win')).toHaveValue('')
  await expect(page.locator('#limit-balance')).toHaveValue('')
  await page.getByRole('button', { name: String(count), exact: true }).click()
}

/** Created by AA-118. */
export function readLedger(db: DatabaseSync, afterRow = 0) {
  // The soak has one isolated session. A paid spin starts at index zero.
  const { balance, round } = db.prepare('SELECT balance, round FROM sessions').get()!
  const counts = db.prepare(`
    SELECT count(*) FILTER (WHERE spinIndex = 0) AS paid,
           count(*) FILTER (WHERE spinIndex > 0) AS free,
           count(*) FILTER (WHERE json_extract(round, '$.complete') = 1) AS settled
    FROM round_log WHERE rowid > ?
  `).get(afterRow)!
  const last = db.prepare('SELECT roundId FROM round_log ORDER BY rowid DESC LIMIT 1').get()
  return {
    paid: Number(counts.paid), free: Number(counts.free), settled: Number(counts.settled),
    balance: Number(balance), open: round !== null, roundId: String(last?.roundId ?? 'before spin'),
  }
}

/** Created by AA-118. */
export function checkSettlement(book: ReturnType<typeof readLedger>, expected: number, display: string) {
  const errors: string[] = []
  if (book.paid !== expected) errors.push('paid count')
  if (book.open || book.settled !== expected) errors.push('unsettled round')
  if (display !== money(book.balance)) errors.push('browser balance')
  return errors
}

/** Compare two groups of four post-collection samples after two warm-up batches. Created by AA-118. */
export function heapTrend(samples: number[]) {
  if (samples.length !== 10) return { stable: false }
  for (const bytes of samples) if (!Number.isSafeInteger(bytes) || bytes <= 0) return { stable: false }
  /** Created by AA-118. */
  function middleFour(start: number) {
    // Callback created by AA-118.
    const sorted = samples.slice(start, start + 4).sort((a, b) => a - b)
    return (sorted[1] + sorted[2]) / 2
  }
  const early = middleFour(2)
  const late = middleFour(6)
  const limit = early * 1.02
  let rising = true
  for (let i = 3; i < samples.length; i++) if (samples[i] <= samples[i - 1]) rising = false
  return { early, late, limit, rising, stable: !rising && late <= limit && samples[9] <= limit }
}
