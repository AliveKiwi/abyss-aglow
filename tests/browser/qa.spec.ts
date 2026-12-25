import { expect, test } from '@playwright/test'
import { withFreshGame } from './game'

// Created by AA-143. Modified by AA-144.
test('the debug drawer runs Epic, retry, replay, history and reset without live requests', async ({ page }) => {
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1100, height: 710 })
  const calls: string[] = []
  // Callback created by AA-143.
  page.on('request', req => {
    if (new URL(req.url()).pathname.startsWith('/api/')) calls.push(req.url())
  })
  // Callback created by AA-143. Modified by AA-144.
  await withFreshGame([], async url => {
    await page.goto(url + '?debug=1')
    const ready = page.locator('#qa-phase')
    await expect(ready).toHaveText('Ready', { timeout: 25_000 })
    await page.locator('#qa-speed').getByText('4×').click()
    await page.getByText('Network simulation').click()
    await page.getByText('Drop reply').click()
    await page.locator('[data-scene="epic"]').click()
    await expect(page.locator('#qa-log')).toContainText('Retry · same receipt', { timeout: 10_000 })
    await expect(page.locator('#big-win-skip')).toBeVisible({ timeout: 30_000 })
    await expect(ready).toHaveText('Ready', { timeout: 25_000 })
    await expect(page.locator('#win-amount')).toHaveText('$139.75')
    await expect(page.locator('#balance-amount')).toHaveText('$1,388.75')
    await page.locator('#qa-replay').click()
    await expect(page.locator('#qa-summary')).toContainText('Replay')
    await expect(page.locator('#balance-amount')).toHaveText('$1,388.75')
    await expect(ready).toHaveText('Ready', { timeout: 25_000 })
    await expect(page.locator('#balance-amount')).toHaveText('$1,388.75')
    await page.locator('#menu').click()
    await page.locator('#read-history').click()
    await expect(page.locator('#history-list button')).toHaveCount(1)
    await page.locator('#history-list button').click()
    await expect(page.locator('#replay')).toBeVisible()
    await page.locator('#menu-close').click()
    await page.locator('#qa-reset').click()
    await expect(page.locator('#balance-amount')).toHaveText('$1,250.00', { timeout: 15_000 })
    expect(calls).toEqual([])
    await page.locator('#qa a').click()
    await expect(page.locator('#spin')).toBeEnabled({ timeout: 15_000 })
    await expect(page.locator('#qa')).toHaveCount(0)
    expect(calls).toEqual([new URL('/api/init', url).href])
  })
})

// Created by AA-144.
test('the compact sandbox resumes a Deep Dive in this tab and settles a max win once', async ({ page }) => {
  test.setTimeout(120_000)
  const api: string[] = []
  // Callback created by AA-144.
  page.on('request', req => {
    if (new URL(req.url()).pathname.startsWith('/api/')) api.push(req.url())
  })
  // Callback created by AA-144.
  await withFreshGame([], async url => {
    await page.goto(url + '?debug=1')
    await page.locator('#qa-speed').getByText('4×').click()
    await page.locator('[data-scene="cap"]').click()
    await expect(page.locator('#qa')).toBeHidden()
    await expect(page.locator('#qa-open')).toBeVisible()
    await expect(page.locator('#qa-summary')).toContainText('1/10', { timeout: 35_000 })
    await page.reload()
    await expect(page.locator('#welcome')).toBeVisible({ timeout: 25_000 })
    await page.locator('#welcome button').click()
    await page.locator('#qa-speed').getByText('4×').click()
    await expect(page.locator('#qa-phase')).toHaveText('Ready', { timeout: 45_000 })
    await expect(page.locator('#balance-amount')).toHaveText('$6,249.00')
    await expect(page.locator('#win-amount')).toHaveText('$5,000.00')
    await expect(page.locator('#qa-log')).toContainText('ack · cap')
    await expect(page.locator('#qa-replay')).toBeEnabled()
    expect(api).toEqual([])
  })
})
