import { expect, test } from '@playwright/test'
import { preview } from 'vite'
import { createGameServer } from '../../src/server/http/server'
import { listenForTest } from '../../src/server/http/test-listener'
import { baseStops } from '../fixtures/base-stops'

// Created by AA-130.
test('only the guest who triggered Deep Dive sees Welcome Back on reload', async ({ browser, page }) => {
  const stops = baseStops('base_trigger_3')
  let reel = 0
  // Callback created by AA-130.
  await using api = createGameServer(undefined, () => stops[reel++], 'hosted')
  const target = await listenForTest(api)
  const site = await preview({
    mode: 'test',
    server: { proxy: { '^/api/': { target } } },
    preview: { host: '127.0.0.1', port: 0 },
  })
  const other = await browser.newPage()
  try {
    const url = site.resolvedUrls!.local[0]
    await page.goto(url)
    const balance = page.locator('#balance-amount')
    await expect(balance).toHaveText('$1,250.00')
    const paid = page.waitForResponse('**/api/spin')
    await page.getByRole('button', { name: 'Spin', exact: true }).click()
    await paid
    await expect(balance).toHaveText('$1,249.00')

    await other.goto(url)
    await expect(other.locator('#balance-amount')).toHaveText('$1,250.00')
    await expect(other.getByRole('button', { name: 'Spin', exact: true })).toBeEnabled()
    await page.reload()
    await expect(page.getByRole('dialog', { name: 'WELCOME BACK' })).toBeVisible()
    await expect(balance).toHaveText('$1,249.00')
    // Callback created by AA-130.
    expect(await page.evaluate(() => document.cookie)).not.toContain('__Host-abyss-guest')

    await page.context().clearCookies()
    await page.reload()
    await expect(balance).toHaveText('$1,250.00')
    await expect(page.getByRole('button', { name: 'Spin', exact: true })).toBeEnabled()
  } finally {
    await other.close()
    await site.close()
  }
})
