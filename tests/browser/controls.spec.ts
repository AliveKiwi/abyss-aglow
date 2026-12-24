import { expect, test } from '@playwright/test'
import math from '../../src/game-data/abyss-aglow.math.json' with { type: 'json' }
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

// Created by AA-093.
test('both orientations can read all rules, swipe and reopen with the new bet', async ({ page }) => {
  // Callback created by AA-093.
  await withFreshGame([], async url => {
    let calls = 0
    // Callback created by AA-093.
    page.on('request', request => {
      if (request.url().endsWith('/api/spin')) calls++
    })
    await page.goto(url)
    const rules = page.locator('#feature-info')
    const wild = rules.locator('tbody tr').first().locator('td').nth(1)
    for (const [width, height] of [[960, 540], [540, 960]]) {
      await page.setViewportSize({ width, height })
      await page.locator('#info').click()
      await expect(wild).toHaveText('$0.50')
      const box = (await rules.locator('section').boundingBox())!
      await page.mouse.move(box.x + 155, box.y + 30)
      await page.mouse.down()
      await page.mouse.move(box.x + 70, box.y + 30)
      await page.mouse.up()
      await expect(rules.locator('.paths > div')).toHaveCount(20)
      await expect(rules.locator('.paths b')).toHaveCount(100)
      for (const phrase of ['HOW TO PLAY', 'LINE WINS', 'except SCATTER', 'Lure Multiplier', '5,000', '96.06%']) {
        await rules.locator('.next').click()
        await expect(rules).toContainText(phrase)
      }
      await page.keyboard.press('Escape')
      await page.locator('#bet-plus').click()
      await page.locator('#menu').click()
      await page.locator('#read-rules').click()
      await expect(wild).toHaveText('$1.00')
      await rules.locator('form button').click()
      await page.locator('#bet-minus').click()
    }
    expect(calls).toBe(0)
    await expect(page.locator('#balance-amount')).toHaveText('$1,250.00')
  })
})

// Created by AA-125.
test('the displayed paytable matches every award at three bets', async ({ page }) => {
  const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
  const rates: Record<string, Record<number, number>> = { ...math.paytable, [math.scatter.symbol]: math.scatter.pays }
  // Callback created by AA-125.
  await withFreshGame([], async url => {
    await page.goto(url)
    await expect(page.locator('#spin')).toBeEnabled()
    const { defaultLineBetIndex, lineBetLevels, lines } = math.bet
    let current = defaultLineBetIndex
    for (const index of [0, defaultLineBetIndex, lineBetLevels.length - 1]) {
      while (current !== index) {
        await page.locator(current < index ? '#bet-plus' : '#bet-minus').click()
        current += Math.sign(index - current)
      }
      const lineBet = lineBetLevels[index]
      await expect(page.locator('#bet-amount')).toHaveText(dollars.format(lineBet * lines / 100))
      await page.locator('#info').click()
      const rows = page.locator('#feature-info tbody tr')
      await expect(rows).toHaveCount(math.symbols.length)
      for (const [i, { id, name }] of math.symbols.entries()) {
        const row = rows.nth(i)
        await expect(row.locator('img')).toHaveAttribute('alt', name)
        const unit = id === math.scatter.symbol ? lineBet * lines : lineBet
        const amounts = []
        for (const count of [2, 3, 4, 5]) {
          const rate = rates[id][count]
          amounts.push(rate === undefined ? '–' : dollars.format(rate * unit / 100))
        }
        await expect(row.locator('td:not(:first-child)')).toHaveText(amounts)
      }
      await page.keyboard.press('Escape')
    }
  })
})

// Created by AA-094.
test('sound, music and Turbo persist independently after reload', async ({ page }) => {
  // Callback created by AA-094.
  await withFreshGame([], async url => {
    await page.goto(url)
    await page.locator('#turbo').click()
    await page.locator('#menu').click()
    await page.locator('#menu-music').click()
    await expect(page.locator('#menu-sound')).toHaveAttribute('aria-pressed', 'true')
    await page.locator('#menu-sound').click()
    await page.reload()
    await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'false')
    await expect(page.locator('#turbo')).toHaveAttribute('aria-pressed', 'true')
    await page.locator('#sound').click()
    await page.locator('#menu').click()
    await expect(page.locator('#menu-sound')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('#menu-music')).toHaveAttribute('aria-pressed', 'false')
  })
})

// Created by AA-096.
test('autoplay offers four counts and locks the stake through the first paid wait', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  // Callback created by AA-096.
  await withFreshGame(['base_no_win', 'base_no_win'], async url => {
    await page.goto(url)
    const auto = page.locator('#autoplay')
    await expect(auto).toBeEnabled()
    await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
    await auto.click()
    await expect(page.locator('#auto-choices button')).toHaveText(['10', '25', '50', '100'])
    const first = page.waitForResponse('**/api/spin')
    await page.getByRole('button', { name: '10', exact: true }).click()
    await (await first).finished()
    await expect(auto).toHaveText('9')
    await page.clock.fastForward(2400)
    await page.clock.fastForward(336)
    await expect(auto).toHaveText('9')
    await expect(page.locator('#bet-plus')).toBeDisabled()
    const second = page.waitForResponse('**/api/spin')
    await page.clock.fastForward(32)
    await (await second).finished()
    await expect(auto).toHaveText('8')
    await expect(page.locator('#balance-amount')).toHaveText('$1,248.00')
  })
})

// Created by AA-097.
test('Stop during the paid wait leaves Menu open beyond the old deadline', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  // Callback created by AA-097.
  await withFreshGame(['base_no_win'], async url => {
    let requests = 0
    // Callback created by AA-097.
    page.on('request', request => {
      if (request.url().endsWith('/api/spin')) requests++
    })
    await page.goto(url)
    const auto = page.locator('#autoplay')
    await expect(auto).toBeEnabled()
    await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
    await auto.click()
    const result = page.waitForResponse('**/api/spin')
    await page.getByRole('button', { name: '10', exact: true }).click()
    await (await result).finished()
    await page.clock.fastForward(2400)
    await page.clock.fastForward(320)
    await page.getByRole('button', { name: 'STOP AUTOPLAY' }).click()
    await expect(auto).toHaveText('')
    await page.locator('#menu').click()
    await page.clock.fastForward(5000)
    await expect(page.locator('#options')).toBeVisible()
    await expect(page.locator('#balance-amount')).toHaveText('$1,249.00')
    expect(requests).toBe(1)
  })
})

// Created by AA-098.
test('a balance limit stops after the confirmed loss and rejects invalid cents', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  // Callback created by AA-098.
  await withFreshGame(['base_no_win'], async url => {
    await page.goto(url)
    const auto = page.locator('#autoplay')
    await expect(auto).toBeEnabled()
    await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
    await auto.click()
    const field = page.locator('#limit-balance')
    const ten = page.getByRole('button', { name: '10', exact: true })
    await field.fill('1249.001')
    await ten.click()
    await expect(field).toBeVisible()
    await field.fill('1249.01')
    const result = page.waitForResponse('**/api/spin')
    await ten.click()
    await (await result).finished()
    await page.clock.fastForward(2400)
    await page.clock.fastForward(5000)
    await expect(auto).toHaveText('')
    await expect(page.locator('#balance-amount')).toHaveText('$1,249.00')
    await expect(page.locator('#spin')).toBeEnabled()
  })
})
