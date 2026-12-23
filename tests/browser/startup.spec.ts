import { writeFile } from 'node:fs/promises'
import { devices, expect, test } from '@playwright/test'
import { coldFast4G, withFreshGame } from './game'

const phone = 'Pixel 5'
const limitMs = 6_000
test.use(devices[phone])

/** Sample each animation frame using the page's navigation clock. Created by AA-115. */
function firstUsableSpin() {
  const progress = document.querySelector<HTMLProgressElement>('#artwork-progress')
  if (progress?.value === 100 && !performance.getEntriesByName('artwork-ready').length) {
    performance.mark('artwork-ready')
  }

  const spin = document.querySelector<HTMLButtonElement>('#spin:enabled')
  if (!spin?.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return
  const { x, y, width, height } = spin.getBoundingClientRect()
  if (document.elementFromPoint(x + width / 2, y + height / 2) !== spin) return
  const spinMs = performance.now()

  /** Created by AA-115. */
  function received(path: string) {
    const url = new URL(path, location.href).href
    const [file] = performance.getEntriesByName(url, 'resource') as PerformanceResourceTiming[]
    return file?.responseStatus === 200 ? file.responseEnd : null
  }

  return {
    spinMs,
    prerequisitesMs: {
      sessionReply: received('/api/init'),
      spinIcon: received('/assets/art/ui/icons/icon_spin.png'),
      spinFace: received('/assets/art/ui/buttons/btn_spin.png'),
      artworkReady: performance.getEntriesByName('artwork-ready')[0]?.startTime ?? null,
    },
    balance: document.querySelector('#balance-amount')?.textContent,
    stake: document.querySelector('#bet-amount')?.textContent,
  }
}

// Created by AA-115.
test('a cold fast 4G launch makes Spin usable in under six seconds', async ({ page, browser }, info) => {
  const network = await coldFast4G(page)
  const calls: string[] = []
  // Callback created by AA-115.
  page.on('request', request => {
    const path = new URL(request.url()).pathname
    if (path.startsWith('/api/')) calls.push(path)
  })
  // Callback created by AA-115.
  await withFreshGame([], async url => {
    await page.goto(url, { waitUntil: 'commit' })
    const ready = await page.waitForFunction(firstUsableSpin)
    const result = (await ready.jsonValue())!
    const report = {
      device: { emulated: phone, viewport: page.viewportSize(), deviceScaleFactor: devices[phone].deviceScaleFactor },
      browser: `Chromium ${browser.version()}`, cpu: 'Host, unthrottled',
      cache: 'Fresh context, HTTP cache disabled', network,
      start: 'Navigation start', end: 'First frame with an enabled Spin target at its center',
      limitMs, ...result,
    }
    // Preserve the raw times for the strict comparison. Trim floating-point noise only in the report.
    // Callback created by AA-115.
    const json = JSON.stringify(report, (_, value) => typeof value === 'number' ? Number(value.toFixed(3)) : value, 2)
    await writeFile(info.outputPath('startup.json'), json + '\n')
    console.log(`Cold ${phone} on ${network.name}: Spin ready in ${result.spinMs.toFixed(1)} ms`)
    expect(result.spinMs).toBeLessThan(limitMs)
    for (const [name, ms] of Object.entries(result.prerequisitesMs)) {
      expect(ms, name).toBeGreaterThan(0)
      expect(ms, name).toBeLessThanOrEqual(result.spinMs)
    }
    expect(result.balance).toBe('$1,250.00')
    expect(result.stake).toBe('$1.00')
    await expect(page.locator('#stage canvas')).toBeVisible()
    const spin = page.getByRole('button', { name: 'Spin', exact: true })
    await expect(spin).toBeEnabled()
    await spin.tap({ trial: true })
    expect(calls).toEqual(['/api/init'])
  })
})
