import { expect, test, type Page } from '@playwright/test'
import { createSessionStore } from '../../src/server/session/open'
import { startFeature } from '../fixtures/saved-feature'
import { trackBalance } from '../fixtures/track-balance'
import { watchTrigger } from './audio'
import { rotate, withFreshGame } from './game'

test.use({ hasTouch: true })

/** Created by AA-108. */
async function watchRound(page: Page) {
  const sessions = createSessionStore()
  const player = sessions.open('practice-a')
  const paths: string[] = []
  // Callback created by AA-108.
  page.on('request', request => {
    const path = new URL(request.url()).pathname
    if (path.startsWith('/api/')) paths.push(path)
  })
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
  const sounds = await watchTrigger(page, true)
  return { sessions, player, paths, sounds }
}

/** Created by AA-108. */
async function checkControls(page: Page, feature = false) {
  for (const id of ['sound', 'bet-minus', 'bet-plus', 'turbo', feature ? 'info' : 'autoplay', 'spin']) {
    await expect(page.locator('#' + id)).toBeInViewport({ ratio: 0.999 })
  }
}

// Created by AA-108.
test('turning during reel stops and the coin shower preserves one $53 result', async ({ page }, info) => {
  const { sessions, player, paths, sounds } = await watchRound(page)
  const writes = trackBalance(player)
  // Callback created by AA-108.
  await withFreshGame(['base_mega_win'], async url => {
    await page.goto(url)
    const spin = page.locator('#spin')
    const win = page.locator('#win-amount')
    const message = page.locator('#spin-message')
    const overlay = page.locator('#big-win-skip')
    const reply = page.waitForResponse('**/api/spin')
    await spin.tap()
    const result = await (await reply).json()
    expect(result.round.id).toBeTruthy()
    expect(result.spin).toMatchObject({ stops: [3, 14, 3, 43, 4], win: 5_300 })
    const canvas = await page.locator('canvas').elementHandle()

    // Compare each first frame with an uninterrupted portrait run at the same time.
    // The second reel hit at 1,200 ms. Its Wild is 224 ms into a 450 ms pulse.
    await page.clock.fastForward(1_408)
    await rotate(page, 540, 960, 'first')
    await expect(spin).toHaveAccessibleName('STOP')
    await checkControls(page)
    await page.screenshot({ path: info.outputPath('stops.jpg'), quality: 90 })
    await expect.soft(page).toHaveScreenshot('rotate-stop.png', {
      clip: { x: 110, y: 395, width: 208, height: 112 },
    })
    await rotate(page, 960, 540, 'first')
    await page.clock.fastForward(960)
    await page.clock.fastForward(1_200)
    await expect(message).toHaveText('BIG WIN')

    // At 800 ms the count is one fifth of the way to the $50 threshold.
    await page.clock.fastForward(784)
    await rotate(page, 540, 960, 'first')
    await expect(overlay).toBeInViewport({ ratio: 0.999 })
    await expect(win).toHaveText('$10.00')
    await page.screenshot({ path: info.outputPath('coins.jpg'), quality: 90 })
    await expect.soft(page).toHaveScreenshot('rotate-coins.png', {
      clip: { x: 0, y: 0, width: 540, height: 170 },
    })
    await page.clock.fastForward(3_184)
    await expect(message).toHaveText('BIG WIN')
    await rotate(page, 960, 540, 'first')
    await expect(message).toHaveText('MEGA WIN')
    await expect(win).toHaveText('$50.00')
    await page.clock.fastForward(300)
    await expect.poll(sounds).toContain('bigwin_tier_up')
    await page.clock.fastForward(3_700)
    // Callback created by AA-108.
    expect((await sounds()).filter(id => id === 'bigwin_tier_up')).toHaveLength(1)
    await expect(win).toHaveText('$53.00')
    await page.screenshot({ path: info.outputPath('mega.jpg'), quality: 90 })
    await overlay.tap()
    await expect(overlay).toBeHidden()
    await checkControls(page)
    await expect(spin).toBeEnabled()
    await expect(page.locator('#menu')).toBeInViewport({ ratio: 0.999 })
    await expect(page.locator('#info')).toBeInViewport({ ratio: 0.999 })
    await expect(page.locator('#balance-amount')).toHaveText('$1,302.00')
    // Callback created by AA-108.
    expect(await canvas.evaluate(node => node === document.querySelector('canvas'))).toBe(true)
    expect(paths).toEqual(['/api/init', '/api/spin'])
    expect([...player.replies.values()]).toEqual([result])
    expect(writes).toEqual([130_200])
  }, sessions)
})

// Created by AA-108.
test('skipping on a small upright screen still closes on $53 after the turn back', async ({ page }) => {
  const { sessions, player, paths, sounds } = await watchRound(page)
  const writes = trackBalance(player)
  await page.setViewportSize({ width: 667, height: 375 })
  // Callback created by AA-108.
  await withFreshGame(['base_mega_win'], async url => {
    await page.goto(url)
    const reply = page.waitForResponse('**/api/spin')
    await page.locator('#spin').tap()
    const result = await (await reply).json()
    await page.clock.fastForward(2_400)
    await page.clock.fastForward(1_200)
    await expect(page.locator('#spin-message')).toHaveText('BIG WIN')
    await page.clock.fastForward(784)
    await rotate(page, 375, 667, 'first')
    const overlay = page.locator('#big-win-skip')
    await expect(overlay).toHaveAccessibleName('Skip count')
    await overlay.tap()
    await expect(page.locator('#win-amount')).toHaveText('$53.00')
    await rotate(page, 667, 375, 'first')
    await expect(overlay).toHaveAccessibleName('CLOSE')
    await overlay.tap()
    await expect(page.locator('#spin-message')).toHaveText('YOU WON $53.00')
    await expect(page.locator('#balance-amount')).toHaveText('$1,302.00')
    await checkControls(page)
    expect(await sounds()).not.toContain('bigwin_tier_up')
    expect(paths).toEqual(['/api/init', '/api/spin'])
    expect([...player.replies.values()]).toEqual([result])
    expect(writes).toEqual([130_200])
  }, sessions)
})

// Created by AA-108.
test('both lures keep their place and pay once after turning out and back', async ({ page }, info) => {
  const { sessions, player, paths, sounds } = await watchRound(page)
  const trigger = startFeature('base_trigger_3')
  player.balance = trigger.balance
  player.round = trigger.round
  const roundId = player.round!.id
  const writes = trackBalance(player)
  // Callback created by AA-108.
  await withFreshGame(['free_two_wilds_win'], async url => {
    await page.goto(url)
    await page.getByRole('button', { name: 'CONTINUE' }).tap()
    await expect(page.locator('#feature-intro')).toBeVisible()
    await page.clock.fastForward(4_000)
    await expect.poll(sounds).toContain('fs_intro_dive')
    await page.clock.fastForward(1_800)
    await expect(page.locator('#free-spins-count')).toHaveText('0/10')
    const reply = page.waitForResponse('**/api/freespin')
    await page.clock.fastForward(450)
    const result = await (await reply).json()
    expect(result.round).toMatchObject({ id: roundId, totalWin: 350 })
    expect(result.spin).toMatchObject({ index: 1, wildPositions: [[1, 0], [3, 0]], win: 150 })
    const meter = page.locator('#lure-multiplier')
    const win = page.locator('#win-amount')
    await page.clock.fastForward(2_600)
    // The first lure has flown 240 ms at 540 ms. The second has flown just 80 ms.
    await page.clock.fastForward(524)
    await rotate(page, 540, 960, 'first')
    await expect(meter).toHaveText('x1')
    await checkControls(page, true)
    await page.screenshot({ path: info.outputPath('flight.jpg'), quality: 90 })
    await expect.soft(page).toHaveScreenshot('rotate-lures.png', {
      clip: { x: 110, y: 194, width: 335, height: 156 },
    })
    await page.clock.fastForward(324)
    await expect(meter).toHaveText('x1')
    await rotate(page, 960, 540, 'first')
    await expect(meter).toHaveText('x2')
    await page.clock.fastForward(144)
    await expect(meter).toHaveText('x2')
    await expect(win).toHaveText('$2.00')
    await page.clock.fastForward(16)
    await expect(meter).toHaveText('x3')
    await expect(page.locator('#spin-message')).toHaveText('$0.50 x3 = $1.50')
    await page.clock.fastForward(1_200)
    await page.clock.fastForward(900)
    await expect(win).toHaveText('$3.50')
    await checkControls(page, true)
    // Callback created by AA-108.
    expect((await sounds()).filter(id => id.startsWith('multiplier_'))).toEqual([
      'multiplier_wisp', 'multiplier_wisp', 'multiplier_up_1', 'multiplier_up_2',
    ])
    await expect(page.locator('#free-spins-count')).toHaveText('1/10')
    await expect(page.locator('#balance-amount')).toHaveText('$1,249.00')
    await page.screenshot({ path: info.outputPath('paid.jpg'), quality: 90 })
    expect(paths).toEqual(['/api/init', '/api/freespin'])
    expect(player.round?.id).toBe(roundId)
    expect(player.round?.spins.at(-1)).toEqual(result.spin)
    expect(writes).toEqual([])
  }, sessions)
})
