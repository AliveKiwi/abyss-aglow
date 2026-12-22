import { expect, test } from '@playwright/test'
import { withFreshGame } from './game'

// Created by AA-090.
test('only the picture shrinks and cancelling a bet press restores it', async ({ page }) => {
  // Callback created by AA-090.
  await withFreshGame([], async url => {
    await page.goto(url)
    const minus = page.locator('#bet-minus')
    await expect(page.locator('#spin')).toBeEnabled()
    // Callback created by AA-090.
    const face = () => minus.evaluate(
      // Callback created by AA-090.
      button => {
        const style = getComputedStyle(button, '::before')
        return [style.backgroundImage, style.transform, button.getBoundingClientRect().width]
      })
    for (const [width, height, size] of [[960, 540, 38], [540, 960, 42]]) {
      await page.setViewportSize({ width, height })
      // Callback created by AA-090.
      await expect.poll(async () => (await face())[2]).toBe(size)
      const normal = await face()
      await minus.dispatchEvent('pointerdown')
      expect(await face()).toEqual([expect.stringContaining('btn_round_pressed.png'), expect.stringContaining('0.96'), size])
      await minus.dispatchEvent('pointercancel')
      expect(await face()).toEqual(normal)
      await expect(page.locator('#bet-amount')).toHaveText('$1.00')
    }
  })
})

// Created by AA-091.
test('Menu owns Space and the area above Spin until closed', async ({ page }) => {
  // Callback created by AA-091.
  await withFreshGame(['base_no_win'], async url => {
    let spins = 0
    // Callback created by AA-091.
    page.on('request', request => {
      if (request.url().endsWith('/api/spin')) spins++
    })
    await page.goto(url)
    const menu = page.locator('#menu')
    const panel = page.locator('#options')
    await menu.click()
    await expect(panel).toBeVisible()
    await page.keyboard.press('Space')
    await page.mouse.click(881, 476)
    await expect(panel).toBeVisible()
    await expect(page.locator('#balance-amount')).toHaveText('$1,250.00')
    expect(spins).toBe(0)
    await page.locator('#menu-close').click()
    await page.locator('#spin').click()
    await expect(menu).toBeHidden()
    await menu.dispatchEvent('click')
    await expect(panel).toBeHidden()
    await expect(menu).toBeEnabled()
    expect(spins).toBe(1)
    await expect(page.locator('#balance-amount')).toHaveText('$1,249.00')
  })
})
