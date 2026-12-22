import { expect, test, type Page } from '@playwright/test'
import { withFreshGame } from './game'

// The 1920 × 1080 stage is shown at half size. Include only the five reels.
const clip = { x: 192, y: 82, width: 576, height: 346 }

/** Created by AA-056. */
async function playPair(page: Page) {
  const spin = page.getByRole('button', { name: 'Spin', exact: true })
  const stake = page.getByRole('status', { name: 'TOTAL BET' })
  const balance = page.locator('#balance-amount')
  const win = page.getByRole('status', { name: 'WIN' })
  await expect(spin).toBeVisible()
  await expect(spin).toBeEnabled()
  await expect(stake).toBeVisible()
  await expect(stake).toHaveText('$1.00')
  await expect(balance).toBeVisible()
  await expect(balance).toHaveText('$1,250.00')
  await expect(win).toBeVisible()
  await expect(win).toHaveText('$0.00')

  // Pause one real request so we can see the stake deduction even on a fast machine.
  let resume!: () => void
  // Callback created by AA-056.
  const waiting = new Promise<void>(resolve => { resume = resolve })
  // Callback created by AA-056.
  await page.route('**/api/spin', async route => {
    await waiting
    await route.continue()
  }, { times: 1 })
  try {
    await spin.click()
    await expect(spin).toBeDisabled()
    await expect(balance).toHaveText('$1,249.00')
    await expect(page.getByRole('button', { name: 'Increase bet' })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Decrease bet' })).toBeDisabled()
  } finally {
    resume()
  }
  await expect(spin).toBeEnabled()
  await expect(balance).toHaveText('$1,249.00')
  await expect(win).toHaveText('$0.00')
  await expect(page).toHaveScreenshot('loss.png', { clip })

  await spin.press('Space')
  await expect(win).toHaveText('$0.50')
  await expect(balance).toHaveText('$1,248.50')
  await expect(stake).toHaveText('$1.00')
  await expect(page.getByText('YOU WON $0.50', { exact: true })).toBeVisible()
  await expect(spin).toBeEnabled()
  await expect(page).toHaveScreenshot('wild.png', { clip })
}

// Created by AA-056.
test('a loss and an Angler win repeat from a fresh balance after reload', async ({ page }) => {
  // Callback created by AA-056.
  await withFreshGame(['base_no_win', 'base_wild_substitutes'], async url => {
    await page.goto(url)
    await playPair(page)
    await page.reload()
    await playPair(page)
  })
})
