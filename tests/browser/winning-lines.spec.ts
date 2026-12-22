import { expect, test } from '@playwright/test'
import { withFreshGame } from './game'

// Created by AA-068. Modified by AA-069, AA-071.
test('seven winning lines stay behind the winners when the phone turns', async ({ page }) => {
  // Callback created by AA-068. Modified by AA-069, AA-071.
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
    await page.clock.fastForward(450)
    await expect(win).toHaveText('$1.37')
    await expect(page.getByRole('button', { name: 'Increase bet' })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Turbo' })).toBeDisabled()
    await page.getByRole('button', { name: 'Skip count' }).click()
    await expect(spin).toBeEnabled()
    await expect(win).toHaveText('$2.75')
    await expect(page.locator('#balance-amount')).toHaveText('$1,251.75')
    const message = page.locator('#spin-message')
    await expect(message).toHaveText('YOU WON $2.75')
    await page.clock.fastForward(400)
    await expect(message).toHaveText('LINE 1 PAYS $0.25')
    await page.clock.fastForward(1300)
    await expect(message).toHaveText('LINE 4 PAYS $0.25')

    await rotate(960, 540)
    for (const line of [7, 10, 12, 17, 20, 1]) {
      await page.clock.fastForward(1300)
      const amount = line === 10 ? '$1.25' : '$0.25'
      await expect(message).toHaveText(`LINE ${line} PAYS ${amount}`)
      if (line === 10) {
        await expect(page).toHaveScreenshot('line-10.png', {
          clip: { x: 172, y: 62, width: 616, height: 406 },
        })
      }
    }
    await expect(win).toHaveText('$2.75')
    await expect(page.locator('#balance-amount')).toHaveText('$1,251.75')
    await land()
    await page.clock.fastForward(1500)
    await expect(message).toHaveText('')
    await expect(spin).toBeEnabled()
    await expect(win).toHaveText('$0.00')
    await expect(page).toHaveScreenshot('loss.png', { clip: { x: 192, y: 82, width: 576, height: 346 } })
  })
})
