import { expect } from '@playwright/test'
import { createSessionStore } from '../../src/server/session/open'
import { trackBalance } from '../fixtures/track-balance'
import { test } from './assets'
import { withFreshGame } from './game'

for (const lost of [1, 4]) {
  const failure = lost === 1 ? 'the first reply' : 'all four replies during autoplay'
  // Created by AA-101.
  test(`one stake reaches the server when Chromium loses ${failure}`, async ({ page }, info) => {
    const sessions = createSessionStore()
    const writes = trackBalance(sessions.open('practice-a'))
    const bodies: string[] = []
    // Callback created by AA-101.
    await page.route('**/api/spin', async route => {
      bodies.push(route.request().postData()!)
      // Let the service finish the spin before breaking the connection to the browser.
      const response = await route.fetch()
      if (bodies.length <= lost) await route.abort('connectionreset')
      else await route.fulfill({ response })
    })
    // Callback created by AA-101.
    await withFreshGame(['base_no_win'], async url => {
      await page.goto(url)
      const spin = page.getByRole('button', { name: 'Spin', exact: true })
      const balance = page.locator('#balance-amount')
      await expect(balance).toHaveText('$1,250.00')
      if (lost === 1) {
        await spin.click()
        await expect(spin).toBeEnabled()
        await expect(page.locator('#win-amount')).toHaveText('$0.00')
        expect(bodies).toHaveLength(2)
      } else {
        const autoplay = page.locator('#autoplay')
        await autoplay.click()
        await page.getByRole('button', { name: '10', exact: true }).click()
        await expect(page.getByText('Spin unconfirmed. Reload to check your balance.')).toBeVisible()
        await expect(autoplay).toHaveText('')
        await expect(autoplay).toBeDisabled()
        await expect(spin).toBeDisabled()
        await expect(balance).toHaveText('$1,250.00')
        await page.keyboard.press('Space')
        await page.screenshot({ path: info.outputPath('blocked.jpg'), quality: 88 })
        expect(bodies).toHaveLength(4)
        await page.reload()
        await expect(spin).toBeEnabled()
      }
      await expect(balance).toHaveText('$1,249.00')
      expect(new Set(bodies).size).toBe(1)
      expect(writes).toEqual([124_900])
    }, sessions)
  })
}
