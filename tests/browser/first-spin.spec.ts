import { expect, type Page } from '@playwright/test'
import { test } from './assets'
import { withFreshGame } from './game'

// The 1920 × 1080 stage is shown at half size. Include only the five reels.
const clip = { x: 192, y: 82, width: 576, height: 346 }

/** Created by AA-056. Modified by AA-067, AA-069, AA-071. */
async function playPair(page: Page, queueStop = false) {
  const spin = page.getByRole('button', { name: 'Spin', exact: true })
  const stop = page.getByRole('button', { name: 'STOP', exact: true })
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
    await expect(stop).toBeEnabled()
    await expect(page.getByRole('button', { name: 'Turbo' })).toBeDisabled()
    if (queueStop) {
      await stop.click()
      await expect(stop).toBeDisabled()
    }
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

  // Keep the short total message and its settled picture still for both checks.
  // Callback created by AA-069.
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(new Date(now + 1000))
  const answer = page.waitForResponse('**/api/spin')
  await spin.press('Space')
  await (await answer).finished()
  await page.clock.fastForward(2400)
  await expect(spin).toBeDisabled()
  await page.clock.fastForward(1200)
  await page.clock.fastForward(200)
  await expect(win).toHaveText('$0.25')
  const skip = page.getByRole('button', { name: 'Skip count' })
  await expect(skip).toBeEnabled()
  if (queueStop) {
    await skip.press('Space')
  } else {
    // A press that started on Skip must never buy a spin on release.
    await skip.hover()
    await page.mouse.down()
    await page.clock.fastForward(200)
    await expect(spin).toBeEnabled()
    await page.mouse.up()
  }
  await page.clock.fastForward(32)
  await expect(win).toHaveText('$0.50')
  await expect(balance).toHaveText('$1,248.50')
  await expect(stake).toHaveText('$1.00')
  await expect(page.getByText('YOU WON $0.50', { exact: true })).toBeVisible()
  await expect(spin).toBeEnabled()
  await expect(page).toHaveScreenshot('wild.png', { clip })
  await page.clock.fastForward(300)
  await expect(page.locator('#spin-message')).toHaveText('LINE 16 PAYS $0.50')
  await page.clock.resume()
}

// Created by AA-056. Modified by AA-067, AA-069.
test('a loss and an Angler win repeat from a fresh balance after reload', async ({ page }) => {
  await page.clock.install()
  let requests = 0
  // Callback created by AA-067.
  page.on('request', request => {
    if (new URL(request.url()).pathname === '/api/spin') requests++
  })
  // Callback created by AA-056. Modified by AA-067.
  await withFreshGame(['base_no_win', 'base_wild_substitutes'], async url => {
    await page.goto(url)
    await playPair(page)
    await page.reload()
    await playPair(page, true)
    expect(requests).toBe(4)
  })
})
