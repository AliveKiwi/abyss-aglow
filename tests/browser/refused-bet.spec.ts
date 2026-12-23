import { expect, test } from '@playwright/test'
import { createSessionStore } from '../../src/server/session/open'
import { withFreshGame } from './game'

const clip = { x: 192, y: 82, width: 576, height: 346 }

for (const code of ['INSUFFICIENT_FUNDS', 'INVALID_BET']) {
  // Created by AA-102.
  test(`${code} stops on the last Angler win and ends autoplay`, async ({ page }, info) => {
    const sessions = createSessionStore()
    const player = sessions.open('practice-a')
    const invalid = code === 'INVALID_BET'
    const bets: number[] = []
    // Callback created by AA-102.
    page.on('request', request => {
      if (request.url().endsWith('/api/spin')) bets.push(request.postDataJSON().lineBet)
    })
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
    // Callback created by AA-102.
    await withFreshGame(['base_wild_substitutes'], async url => {
      await page.goto(url)
      const spin = page.locator('#spin')
      const balance = page.locator('#balance-amount')
      const win = page.locator('#win-amount')
      const bet = page.locator('#bet-amount')
      const auto = page.locator('#autoplay')
      await expect(spin).toBeEnabled()
      await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
      const first = page.waitForResponse('**/api/spin')
      await spin.click()
      await (await first).finished()
      for (const ms of [2400, 1200, 400, 32]) await page.clock.fastForward(ms)
      await expect(win).toHaveText('$0.50')
      await expect(balance).toHaveText('$1,249.50')
      await expect(page).toHaveScreenshot('wild.png', { clip })
      await page.locator('#bet-plus').click()
      await expect(bet).toHaveText('$2.00')

      // Hold the second request so the five moving strips cover the previous win.
      let release!: () => void
      // Callback created by AA-102.
      const held = new Promise<void>(resolve => { release = resolve })
      // Callback created by AA-102.
      await page.route('**/api/spin', async route => {
        await held
        // The normal selector cannot send an unsupported six-cent line bet.
        const payload = route.request().postDataJSON()
        if (invalid) payload.lineBet = 6
        else player.balance = 150
        await route.continue({ postData: JSON.stringify(payload) })
      }, { times: 1 })
      const refused = page.waitForResponse('**/api/spin')
      try {
        await auto.click()
        await page.getByRole('button', { name: '10', exact: true }).click()
        await page.clock.fastForward(600)
        await expect(spin).toHaveAttribute('data-action', 'stop')
        await expect(auto).toHaveText('9')
        await expect(balance).toHaveText('$1,247.50')
        await expect(win).toHaveText('$0.00')
      } finally {
        release()
      }
      expect((await (await refused).json()).error.code).toBe(code)
      await expect(spin).toHaveAttribute('data-action', 'spin')
      await page.clock.fastForward(5_000)
      await expect(page).toHaveScreenshot('wild.png', { clip })
      await expect(win).toHaveText('$0.50')
      await expect(auto).toHaveText('')
      await expect(spin).toBeEnabled()
      await expect(page.locator('#spin-message')).toHaveText(invalid
        ? 'Something went wrong. No bet was taken. Please try again.'
        : 'Not enough balance for this bet.')
      expect(bets).toEqual([5, 10])
      expect(player.balance).toBe(invalid ? 124_950 : 150)
      await expect(balance).toHaveText(invalid ? '$1,249.50' : '$1.50')
      await expect(bet).toHaveText(invalid ? '$1.00' : '$2.00')
      await page.screenshot({ path: info.outputPath(code + '.jpg'), quality: 88 })
    }, sessions)
  })
}
