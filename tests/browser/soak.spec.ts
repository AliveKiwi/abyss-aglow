import { writeFile } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import { expect, test } from '@playwright/test'
import { createSqliteSessionStore } from '../../src/server/storage/sqlite'
import { createGameServer } from '../../src/server/http/server'
import { openAndroidGame } from './android'
import { withFreshGame, withPreview } from './game'
import { rateTurns, settledTurns, watchFrames, watchGame } from './soak-frames'
import { captureHeap, heapComposition, runSoak, warmBatch } from './soak-run'
import { checkSettlement, heapTrend, readLedger, startBatch } from './soak'

test.use({ launchOptions: { args: ['--enable-gpu'] } })

/** Observe the request inside the page, before the network has a chance to answer. Created by AA-118. */
function watchRequests() {
  const send = window.fetch
  // Callback created by AA-118.
  window.fetch = (url, options) => {
    if (url === '/api/spin') document.dispatchEvent(new Event('paid-request'))
    if (url === '/api/freespin') document.dispatchEvent(new Event('free-request'))
    return send(url, options)
  }
}

// Created by AA-118.
test('ten paid rounds finish even when one starts ten free spins', async ({ page }) => {
  using db = new DatabaseSync(':memory:')
  const sessions = createSqliteSessionStore(db)
  const draws = ['base_trigger_3', ...Array(10).fill('free_no_win_no_wild'), ...Array(9).fill('base_no_win')]
  // Callback created by AA-118.
  await withFreshGame(draws, async url => {
    // This short check advances time. The ten measured Android batches use real time.
    await page.clock.install()
    await page.addInitScript(watchGame)
    await page.addInitScript(watchRequests)
    await page.goto(url)
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/assets/art/ui/icons/icon_spin.png')
    await expect(page.locator('#autoplay')).toBeEnabled()
    // Callback created by AA-118.
    const freeRequests = await page.evaluateHandle(() => {
      const { ticker } = window.renderApp
      const duringFrame: boolean[] = []
      let drawing = false
      // Callback created by AA-118.
      ticker.add(() => { drawing = true }, undefined, 50)
      // Callback created by AA-118.
      ticker.add(() => { drawing = false }, undefined, -50)
      // Callback created by AA-118.
      document.addEventListener('free-request', () => duringFrame.push(drawing))
      return duringFrame
    })
    await startBatch(page, 10)
    const ready = page.locator('#spin[data-action="spin"]:enabled')
    for (let i = 0; i < 160 && !await ready.count(); i++) {
      await page.clock.fastForward(5_000)
    }
    await expect(ready).toBeVisible()
    const book = readLedger(db)
    expect(book).toMatchObject({ paid: 10, free: 10, settled: 10, balance: 124_200 })
    const display = await page.locator('#balance-amount').innerText()
    expect(checkSettlement(book, 10, display)).toEqual([])
    expect(checkSettlement(book, 20, display)).toContain('paid count')
    expect(checkSettlement(book, 10, '$1,242.01')).toContain('browser balance')
    expect(checkSettlement({ ...book, open: true }, 10, display)).toContain('unsettled round')
    expect(await freeRequests.jsonValue()).toEqual(Array(10).fill(false))
    // The first paid round and ten free rows are a complete warm-up group.
    expect(readLedger(db, 11)).toMatchObject({ paid: 9, free: 0, settled: 9, balance: 124_200 })
  }, sessions)
})

// Created by AA-118.
test('warm-up preserves the wallet and returns to real frames before measured play', async ({ page }) => {
  using db = new DatabaseSync(':memory:')
  // Callback created by AA-118.
  await withFreshGame(Array(11).fill('base_no_win'), async url => {
    await page.addInitScript(watchGame)
    await page.goto(url)
    await expect(page.locator('#autoplay')).toBeEnabled()
    await page.evaluate(watchFrames, false)
    const warm = await warmBatch(page, db, 10)
    expect(warm).toMatchObject({ paid: 10, settled: 10, free: 0, display: '$1,240.00' })
    // Callback created by AA-118.
    expect(await page.evaluate(() => window.renderApp.ticker.started)).toBe(true)
    await page.locator('#spin').click()
    const turns = JSON.parse(await page.evaluate(settledTurns))
    await expect(page.locator('#spin[data-action="spin"]')).toBeEnabled({ timeout: 10_000 })
    await expect(page.locator('#balance-amount')).toHaveText('$1,239.00')
    const book = readLedger(db, warm.paid + warm.free)
    expect(book).toMatchObject({ paid: 1, free: 0, settled: 1, balance: 123_900 })
    expect(turns).toHaveLength(1)
    expect(turns[0].spin.length).toBeGreaterThan(1)
    expect(Math.max(...turns[0].spin)).toBeLessThan(5_000)
  }, createSqliteSessionStore(db))
})

// Created by AA-118.
test('separate startup allocations from growth after warm-up', () => {
  const flat = [1, 4, 8, 8.02, 7.99, 8, 8.01, 8, 7.99, 8.01]
  const growing = [1, 4, 8, 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7]
  // Callback created by AA-118.
  const bytes = (mb: number) => Math.round(mb * 1_000_000)
  expect(heapTrend(flat.map(bytes)).stable).toBe(true)
  expect(heapTrend(growing.map(bytes)).stable).toBe(false)
  expect(heapTrend(flat.slice(0, 9).map(bytes)).stable).toBe(false)
  expect(heapTrend(Array(10).fill(0)).stable).toBe(false)
  expect(heapTrend([1, 4, 8, 8.01, 8.02, 8.03, 8.04, 8.05, 8.06, 8.07].map(bytes)).stable).toBe(false)
  expect(heapTrend([...flat.slice(0, 9), 9].map(bytes)).stable).toBe(false)
})

// Created by AA-118.
test('a missed frame names its free spin and round, even with a quick median', () => {
  const batch = rateTurns([{ spin: [16, 16], win: [] }, { spin: [16, 16], win: [16, 40, 16] }],
    [{ roundId: 'feature', spinIndex: 0 }, { roundId: 'feature', spinIndex: 1 }])
  expect(batch.win?.below30).toBe(1)
  expect(batch.misses).toMatchObject([
    { roundId: 'feature', spinIndex: 1, phase: 'win', frames: [2], gapsMs: [40] },
  ])
  // Callback created by AA-118.
  expect(() => rateTurns([], [{ roundId: 'feature', spinIndex: 0 }])).toThrow('0 turns for 1 saved')
})

// Created by AA-118.
test('the next Autoplay round keeps locked controls intact while updating the stake and Stop', async ({ page }) => {
  await page.addInitScript(watchGame)
  await page.addInitScript(watchRequests)
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  // Callback created by AA-118.
  await withFreshGame(['base_no_win', 'base_no_win'], async url => {
    await page.goto(url)
    await expect(page.locator('#autoplay')).toBeEnabled()
    await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
    const first = page.waitForResponse('**/api/spin')
    await startBatch(page, 10)
    await (await first).finished()
    await page.clock.fastForward(2_400)
    await page.clock.fastForward(336)
    await page.evaluate(watchFrames, false)
    // Callback created by AA-118.
    const changed = await page.evaluateHandle(() => {
      const ids: string[] = []
      // The next paid request should leave the first spinning frame free to draw.
      const { ticker, stage } = window.renderApp
      const strip = stage.getChildByLabel('moving', true)!.children[0]
      let rendered = false
      // Callback created by AA-118.
      ticker.add(() => { if (strip.visible) rendered = true }, undefined, -50)
      // Callback created by AA-118.
      document.addEventListener('paid-request', () => { ids.push(rendered ? 'draw then fetch' : 'fetch before drawing') })
      // Callback created by AA-118.
      const observer = new MutationObserver(mutations => {
        for (const change of mutations) ids.push((change.target as HTMLElement).id)
      })
      observer.observe(document.getElementById('win-amount')!, { childList: true })
      for (const name of ['bet-minus', 'bet-plus', 'info', 'menu', 'turbo']) {
        observer.observe(document.getElementById(name)!, { attributes: true })
      }
      return ids
    })
    const next = page.waitForResponse('**/api/spin')
    await page.clock.fastForward(32)
    await (await next).finished()
    await expect(page.locator('#balance-amount')).toHaveText('$1,248.00')
    await expect(page.locator('#autoplay')).toHaveText('8')
    await expect(page.locator('#spin[data-action="stop"]')).toBeEnabled()
    await expect(page.locator('#bet-plus')).toBeDisabled()
    expect(await changed.jsonValue()).toEqual(['draw then fetch'])
    // Callback created by AA-118.
    expect(await page.evaluate(() => window.takeTurns())).toHaveLength(1)
    // Callback created by AA-118.
    expect(await page.evaluate(() => window.takeTurns())).toEqual([])
  })
})

// Created by AA-118.
test('the opaque sea covers the screen and only HTML controls handle pointer events', async ({ page }) => {
  // Callback created by AA-118.
  await withFreshGame(['base_no_win'], async url => {
    await page.addInitScript(watchGame)
    await page.goto(url)
    await expect(page.locator('#spin')).toBeEnabled()
    // Callback created by AA-118.
    const settings = await page.evaluate(() => {
      const { renderer, canvas } = window.renderApp
      const { move, click, globalMove, wheel } = renderer.events.features
      return { alpha: canvas.getContext('webgl2')!.getContextAttributes()!.alpha, move, click, globalMove, wheel }
    })
    expect(settings).toEqual({ alpha: false, move: false, click: false, globalMove: false, wheel: false })
    await page.locator('#spin').click()
    await expect(page.locator('#balance-amount')).toHaveText('$1,249.00')
  })
})

// Created by AA-118.
test('a diagnostic separates compiled code from objects without changing the heap limit', () => {
  const snapshot = {
    snapshot: { meta: { node_fields: ['type', 'name', 'self_size'], node_types: [['code', 'object', 'native']] } },
    nodes: [0, 9, 40, 1, 3, 100, 0, 2, 20, 2, 3, 400],
  }
  expect(heapComposition(snapshot)).toEqual({ code: 60, object: 100, native: 400 })
})

// Exercise repeated bonuses without tying up a phone. The simulated clock cannot verify fps.
if (process.env.AA_SOAK === 'desktop') {
  test.use({ viewport: { width: 392, height: 753 } })

  // Created by AA-118.
  test('desktop heap after 1,200 warm-up and 1,000 more scripted paid spins', async ({ page }, info) => {
    test.setTimeout(240_000)
    using db = new DatabaseSync(':memory:')
    const draws: string[] = []
    for (let group = 1; group <= 22; group++) {
      // Five $20 wins keep the wallet funded through warm-up. Then use the original $78 loss per batch.
      const wins = group <= 12 ? 5 : 1
      draws.push('base_trigger_3', ...Array(10).fill('free_no_win_no_wild'),
        ...Array(wins).fill('base_win_20x'), ...Array(99 - wins).fill('base_no_win'))
    }
    // Callback created by AA-118.
    await withFreshGame(draws, async url => {
      const cdp = await page.context().newCDPSession(page)
      await page.addInitScript(watchGame)
      await page.goto(url)
      await expect(page.locator('#autoplay')).toBeEnabled()
      const graphics = await page.evaluate(watchFrames, false)
      for (const [name, desired] of [['sound', 'false'], ['turbo', 'true']]) {
        const button = page.locator('#' + name)
        if (await button.getAttribute('aria-pressed') !== desired) await button.click()
        await expect(button).toHaveAttribute('aria-pressed', desired)
      }
      const samples = []
      let after = 0
      for (let group = 1; group <= 22; group++) {
        const total = await warmBatch(page, db, 100)
        const sample = readLedger(db, after)
        const batch = group <= 12 ? group : group - 12
        expect(checkSettlement(sample, batch * 100, total.display)).toEqual([])
        expect(sample.free).toBe(batch * 10)
        expect(sample.balance).toBe(group <= 12 ? 125_000 + batch * 200 : 127_400 - batch * 7_800)
        await cdp.send('HeapProfiler.collectGarbage')
        const { usedSize } = await cdp.send('Runtime.getHeapUsage')
        const counters = await cdp.send('Memory.getDOMCounters')
        const snapshotBytes = group > 12 && (batch === 3 || batch === 10) ? await captureHeap(cdp) : undefined
        samples.push({ ...sample, display: total.display, heapBytes: usedSize, ...counters, snapshotBytes })
        if (group === 12) after = total.paid + total.free
      }
      const batches = samples.slice(12)
      // Callback created by AA-118.
      const heap = heapTrend(batches.map(sample => sample.heapBytes))
      const report = { browser: page.context().browser()!.version(), graphics, warmup: samples.slice(0, 12), batches, heap }
      await writeFile(info.outputPath('desktop.json'), JSON.stringify(report, null, 2) + '\n')
      console.log('Accelerated desktop heap', heap)
      expect(heap.stable).toBe(true)
    }, createSqliteSessionStore(db))
  })
}

// The real phone runs are saved in docs/walkthroughs/measurements/AA-118.json.
if (process.env.AA_SOAK === 'android') {
  // Created by AA-118.
  test('Android Autoplay settles 1,000 paid spins in one tab', async ({}, info) => {
    test.setTimeout(100 * 60_000)
    using db = new DatabaseSync(':memory:')
    await using api = createGameServer(createSqliteSessionStore(db))
    // Callback created by AA-118.
    await withPreview(api, async url => {
      await using phone = await openAndroidGame(url)
      await runSoak(phone, db, info)
    })
  })
}
