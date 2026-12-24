import { writeFile } from 'node:fs/promises'
import type { DatabaseSync } from 'node:sqlite'
import { expect, type CDPSession, type Page, type TestInfo } from '@playwright/test'
import { checkSettlement, heapTrend, readLedger, startBatch } from './soak'
import { rateTurns, settledTurns, watchFrames, watchGame } from './soak-frames'

type Device = { page: Page, device: string, url: string }
type Batch = ReturnType<typeof readLedger> & ReturnType<typeof rateTurns> & {
  batch: number, display: string, heapBytes: number, elapsedMs: number
  snapshotBytes?: Record<string, number>
}

type Snapshot = {
  snapshot: { meta: { node_fields: string[], node_types: (string[] | string)[] } }
  nodes: number[]
}

/** Sum each node's own size once. Compiled code stays in the raw heap check. Created by AA-118. */
export function heapComposition({ snapshot, nodes }: Snapshot) {
  const { node_fields: fields, node_types: types } = snapshot.meta
  const type = fields.indexOf('type')
  const size = fields.indexOf('self_size')
  const names = types[type]
  if (type < 0 || size < 0 || !Array.isArray(names)) throw new Error('Unknown heap format')
  const totals: Record<string, number> = {}
  for (let offset = 0; offset < nodes.length; offset += fields.length) {
    const name = names[nodes[offset + type]]
    totals[name] = (totals[name] ?? 0) + nodes[offset + size]
  }
  return totals
}

/** Inspect only the temporary game tab between batches. Never write the raw heap to disk. Created by AA-118. */
export async function captureHeap(cdp: CDPSession) {
  let data = ''
  /** Created by AA-118. */
  function receive({ chunk }: { chunk: string }) { data += chunk }
  cdp.on('HeapProfiler.addHeapSnapshotChunk', receive)
  try {
    await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false })
    return heapComposition(JSON.parse(data))
  } finally {
    cdp.off('HeapProfiler.addHeapSnapshotChunk', receive)
  }
}

/** Exercise the real requests and feature assets before the timed run. Created by AA-118. */
export async function warmBatch(page: Page, db: DatabaseSync, count: number) {
  // Callback created by AA-118.
  await page.evaluate(() => window.renderApp.stop())
  try {
    await startBatch(page, count)
    // Callback created by AA-118.
    const display = await page.evaluate(async () => {
      const { ticker } = window.renderApp
      const spin = document.querySelector('#spin')!
      const deadline = performance.now() + 120_000
      while (!spin.matches('[data-action="spin"]:enabled')) {
        if (document.hidden || performance.now() > deadline) throw new Error('Interrupted warm-up')
        ticker.update(ticker.lastTime + 5_000)
        // Yield to the network between simulated pictures. Callback created by AA-118.
        await new Promise(resolve => setTimeout(resolve, 1))
      }
      window.takeTurns()
      return document.querySelector<HTMLElement>('#balance-amount')!.innerText
    })
    return { ...readLedger(db), display }
  } finally {
    // Pixi resets its last timestamp to the browser clock on start. Callback created by AA-118.
    await page.evaluate(() => window.renderApp.start())
  }
}

/** Only the dedicated command runs the real-time phone soak. Created by AA-118. */
export async function runSoak({ page, device, url }: Device, db: DatabaseSync, info: TestInfo) {
  const started = Date.now()
  const cdp = await page.context().newCDPSession(page)
  const events: { roundId: string, type: string, text: string }[] = []
  const batches: Batch[] = []
  const warmup: (Awaited<ReturnType<typeof warmBatch>> & { heapBytes: number })[] = []
  const heap: number[] = []
  const failures: string[] = []
  const snapshot = db.prepare('SELECT roundId FROM round_log ORDER BY rowid DESC LIMIT 1')
  /** Created by AA-118. */
  function record(type: string, text: string) {
    const roundId = String(snapshot.get()?.roundId ?? 'before spin')
    events.push({ roundId, type, text })
    if (type === 'error' || type === 'pageerror') failures.push(`${roundId} ${text}`)
  }
  // Callback created by AA-118.
  page.on('console', message => {
    const path = message.location().url
    record(message.type(), path ? new URL(path, url).pathname + ' ' + message.text() : message.text())
  })
  // Callback created by AA-118.
  page.on('pageerror', error => record('pageerror', error.message))

  const browser = page.context().browser()!
  const report = {
    device, browser: browser.version(), started: new Date(started).toISOString(),
    turbo: true, optionalStops: false, batchSize: 100, targetBatches: 10,
    warmup, batches, events, failures,
  }
  /** Save even a failed batch, before an assertion or cleanup can close the phone tab. Created by AA-118. */
  async function save() {
    const summary = { ...report, elapsedMs: Date.now() - started, heap: heapTrend(heap) }
    // Callback created by AA-118.
    const json = JSON.stringify(summary, (_, v) => typeof v === 'number' ? Number(v.toFixed(3)) : v, 2)
    await writeFile(info.outputPath('soak.json'), json + '\n')
  }

  try {
    await page.addInitScript(watchGame)
    await page.goto(url)
    const turbo = page.locator('#turbo')
    await expect(turbo).toBeVisible({ timeout: 30_000 })
    const graphics = await page.evaluate(watchFrames, true)
    Object.assign(report, { graphics, openingCents: readLedger(db).balance })
    console.log(device, graphics)
    // Mute through the game's own control. The mixer and audio still run.
    const sound = page.locator('#sound')
    if (await sound.getAttribute('aria-pressed') === 'true') await sound.click()
    if (await turbo.getAttribute('aria-pressed') !== 'true') await turbo.click()
    await expect(turbo).toHaveAttribute('aria-pressed', 'true')
    await expect(sound).toHaveAttribute('aria-pressed', 'false')

    // In the feature diagnostic code was still compiling after 1,000 starts.
    // Keep the same session and random draws throughout. Report pre-roll separately.
    for (let group = 1; group <= 12; group++) {
      const book = await warmBatch(page, db, 100)
      const problems = checkSettlement(book, group * 100, book.display)
      if (problems.length) throw new Error('Warm-up ' + problems.join(', '))
      await cdp.send('HeapProfiler.collectGarbage')
      const { usedSize } = await cdp.send('Runtime.getHeapUsage')
      warmup.push({ ...book, heapBytes: usedSize })
      console.log('Warm-up', book.paid, 'paid', book.free, 'free', book.display, usedSize, 'bytes')
      await save()
    }
    const measuredAfter = Number(db.prepare('SELECT max(rowid) AS end FROM round_log').get()!.end)
    const last = warmup.at(-1)!
    expect(measuredAfter).toBe(last.paid + last.free)
    Object.assign(report, { measuredOpeningCents: last.balance, warmupMs: Date.now() - started })
    // Preserve the starting balance even if Chrome closes during the first timed batch.
    await save()
    const keys = db.prepare('SELECT roundId, spinIndex FROM round_log WHERE rowid > ? ORDER BY rowid')
    let previous = measuredAfter
    for (let batch = 1; batch <= 10; batch++) {
      await startBatch(page, 100)
      const turns = JSON.parse(await page.evaluate(settledTurns))
      const book = readLedger(db, measuredAfter)
      const display = await page.locator('#balance-amount').innerText()
      const problems = checkSettlement(book, batch * 100, display)
      // Callback created by AA-118.
      const records = keys.all(previous).map(row => ({
        roundId: String(row.roundId), spinIndex: Number(row.spinIndex),
      }))
      previous += records.length
      const rates = rateTurns(turns, records)
      // Collect between batches, never while timing a spin or the winning symbols.
      await cdp.send('HeapProfiler.collectGarbage')
      const { usedSize } = await cdp.send('Runtime.getHeapUsage')
      heap.push(usedSize)
      batches.push({ batch, ...book, display, heapBytes: usedSize, elapsedMs: Date.now() - started, ...rates })
      if (batch === 3 || batch === 10) batches.at(-1)!.snapshotBytes = await captureHeap(cdp)
      console.log(batch, book.paid, 'paid', book.free, 'free', display, usedSize, 'bytes',
        rates.misses.length, 'turns or wins outside frame limits')
      if (rates.misses.length) failures.push(`Batch ${batch} frame timing. First round ${rates.misses[0].roundId}`)
      if (problems.length) throw new Error(problems.join(', '))
      await save()
    }
    if (!heapTrend(heap).stable) failures.push(`Heap growth by round ${readLedger(db).roundId}`)
  } catch (error) {
    record('error', String(error))
  } finally {
    await save()
  }
  expect(failures, device).toEqual([])
}
