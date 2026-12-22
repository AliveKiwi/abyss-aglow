import { expect, test } from '@playwright/test'
import { withFreshGame } from './game'

// Created by AA-072.
test('a $1 payout celebrates on a $1 bet and stays quiet on a $2 bet', async ({ page }) => {
  // Callback created by AA-072.
  await page.route('**/api/init', async route => {
    const response = await route.fetch()
    const session = await response.json()
    session.settings.celebrateWinsBelowBet = false
    await route.fulfill({ response, json: session })
  })
  const spins = ['base_win_below_bet', 'base_win_equal_bet', 'base_win_below_bet']
  // Callback created by AA-072.
  await withFreshGame(spins, async url => {
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
    await page.goto(url)
    const spin = page.getByRole('button', { name: 'Spin', exact: true })
    const win = page.getByRole('status', { name: 'WIN' })
    const message = page.locator('#spin-message')
    const balance = page.locator('#balance-amount')
    await expect(spin).toBeEnabled()
    await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))

    /** Created by AA-072. */
    async function land() {
      const response = page.waitForResponse('**/api/spin')
      await spin.click()
      await (await response).finished()
      await page.clock.fastForward(2400)
    }

    await land()
    await expect(spin).toBeEnabled()
    await expect(win).toHaveText('$0.50')
    await expect(balance).toHaveText('$1,249.50')
    await expect(message).toHaveText('')
    await page.clock.fastForward(5_000)
    await expect(message).toHaveText('')

    await land()
    await expect(spin).toBeDisabled()
    await page.clock.fastForward(1_200)
    await expect(page.getByRole('button', { name: 'Skip count' })).toBeEnabled()
    await page.clock.fastForward(900)
    await expect(win).toHaveText('$1.00')
    await expect(balance).toHaveText('$1,249.50')
    await expect(spin).toBeEnabled()
    await page.clock.fastForward(300)
    await expect(message).toHaveText('LINE 8 PAYS $0.50')

    await page.getByRole('button', { name: 'Increase bet' }).click()
    await expect(page.getByRole('status', { name: 'TOTAL BET' })).toHaveText('$2.00')
    await land()
    await expect(spin).toBeEnabled()
    await expect(win).toHaveText('$1.00')
    await expect(balance).toHaveText('$1,248.50')
    await expect(message).toHaveText('')
    await page.clock.fastForward(5_000)
    await expect(message).toHaveText('')
  })
})
