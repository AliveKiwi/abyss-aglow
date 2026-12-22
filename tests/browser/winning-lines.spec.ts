import { expect, test } from '@playwright/test'
import { withFreshGame } from './game'

// Created by AA-068.
test('seven winning lines stay behind the winners when the phone turns', async ({ page }) => {
  // Callback created by AA-068.
  await withFreshGame(['base_win_medium', 'base_no_win'], async url => {
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
    await page.goto(url)
    const spin = page.getByRole('button', { name: 'Spin', exact: true })
    const win = page.getByRole('status', { name: 'WIN' })
    await expect(spin).toBeEnabled()
    await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))

    /** Created by AA-068. */
    async function land() {
      const response = page.waitForResponse('**/api/spin')
      await spin.click()
      await (await response).finished()
      // Cross the last bounce at 2290 ms in a single frame.
      await page.clock.fastForward(2400)
    }

    /** Created by AA-068. */
    async function rotate(width: number, height: number) {
      // Chromium delivers resize on its own schedule. Pixi then uses the next animation frame.
      // Callback created by AA-068.
      const resized = page.evaluate(() => {
        // Callback created by AA-068.
        return new Promise<Event>(resolve => window.addEventListener('resize', resolve, { once: true }))
      })
      await page.setViewportSize({ width, height })
      await resized
      await page.clock.runFor(160)
      await expect(page.locator('canvas')).toHaveAttribute('width', String(width))
    }

    await land()
    await expect(spin).toBeDisabled()
    await page.clock.fastForward(400)
    // Both clips include the frame at half the design size.
    await expect(page).toHaveScreenshot('seven-lines-landscape.png', {
      clip: { x: 172, y: 62, width: 616, height: 386 },
    })

    await page.keyboard.press('Space')
    await rotate(540, 960)
    await page.clock.fastForward(100)
    await expect(spin).toBeDisabled()
    await expect(page).toHaveScreenshot('seven-lines-portrait.png', {
      clip: { x: 0, y: 277, width: 540, height: 348 },
    })

    await page.clock.fastForward(600)
    await expect(spin).toBeEnabled()
    await expect(win).toHaveText('$2.75')
    await expect(page.locator('#balance-amount')).toHaveText('$1,251.75')

    await rotate(960, 540)
    await land()
    await page.clock.fastForward(32)
    await expect(spin).toBeEnabled()
    await expect(win).toHaveText('$0.00')
    await expect(page).toHaveScreenshot('loss.png', { clip: { x: 192, y: 82, width: 576, height: 346 } })
  })
})
