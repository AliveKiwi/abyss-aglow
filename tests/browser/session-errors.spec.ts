import { expect, test, type Page } from '@playwright/test'
import { acknowledge } from '../../src/server/rounds/acknowledge'
import { playFreeSpin } from '../../src/server/rounds/free'
import { createSessionStore } from '../../src/server/session/open'
import { freeDraw } from '../fixtures/free-spin'
import { withOneFreeSpinLeft } from '../fixtures/saved-feature'
import { trackBalance } from '../fixtures/track-balance'
import { withFreshGame } from './game'

/** Created by AA-103. */
function watchRequests(page: Page) {
  const paths: string[] = []
  // Callback created by AA-103.
  page.on('request', request => {
    const path = new URL(request.url()).pathname
    if (path.startsWith('/api/')) paths.push(path)
  })
  return paths
}

// Created by AA-103. Modified by AA-105.
test('an out-of-date tab finds the saved dive and then learns it ended without placing a bet', async ({ page }, info) => {
  const sessions = createSessionStore()
  const player = sessions.open('practice-a')
  const paths = watchRequests(page)
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  // Callback created by AA-103. Modified by AA-105.
  await withFreshGame([], async url => {
    await page.goto(url)
    const spin = page.locator('#spin')
    const balance = page.locator('#balance-amount')
    const bet = page.locator('#bet-amount')
    await expect(spin).toBeEnabled()
    await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
    await page.locator('#bet-plus').click()
    await expect(bet).toHaveText('$2.00')

    // Another tab spent $1 and played nine free spins on this same session.
    const saved = withOneFreeSpinLeft()
    player.balance = saved.balance
    player.round = saved.round
    const writes = trackBalance(player)
    await page.locator('#autoplay').click()
    await page.getByRole('button', { name: '10', exact: true }).click()
    await expect(page.locator('#free-spins-count')).toHaveText('9/10')
    await expect(page.locator('#lure-multiplier')).toHaveText('x3')
    await expect(page.locator('#win-amount')).toHaveText('$3.50')
    await expect(balance).toHaveText('$1,249.00')
    await expect(bet).toHaveText('$1.00')
    await expect(spin).toBeDisabled()
    const welcome = page.getByRole('dialog', { name: 'WELCOME BACK' })
    await expect(welcome).toBeVisible()
    await page.keyboard.press('Space')
    await page.clock.fastForward(10_000)
    await welcome.getByRole('button', { name: 'CONTINUE' }).click()
    await page.clock.runFor(32)
    expect(paths).toEqual(['/api/init', '/api/spin', '/api/init'])
    expect(writes).toEqual([])
    await page.screenshot({ path: info.outputPath('saved-dive.jpg'), quality: 88 })

    // The other tab finishes and dismisses the summary before our next free spin.
    const roundId = player.round!.id
    playFreeSpin(player, roundId, freeDraw('free_no_win_no_wild'))
    acknowledge(player, roundId)
    await page.clock.fastForward(450)
    await expect(spin).toBeEnabled()
    await expect(page.locator('#feature-readouts')).toBeHidden()
    await expect(balance).toHaveText('$1,252.50')
    await page.clock.fastForward(10_000)
    expect(paths).toEqual(['/api/init', '/api/spin', '/api/init', '/api/freespin', '/api/init'])
    expect(writes).toEqual([125_250])
  }, sessions)
})

// Created by AA-103.
test('expiry while reading history closes the menu and blocks paid play', async ({ page }) => {
  const paths = watchRequests(page)
  // Callback created by AA-103.
  await page.route('**/api/history', route => {
    return route.continue({ postData: JSON.stringify({ sessionId: 'expired' }) })
  })
  // Callback created by AA-103.
  await withFreshGame([], async url => {
    await page.goto(url)
    await page.locator('#menu').click()
    await page.locator('#read-history').click()
    await expect(page.locator('#spin-message')).toHaveText('Your session has ended. Please reload the game.')
    await expect(page.locator('#options')).toBeHidden()
    await expect(page.locator('#spin')).toBeDisabled()
    await page.keyboard.press('Space')
    expect(paths).toEqual(['/api/init', '/api/history'])
  })
})

// Created by AA-103.
test('only a player reload reopens an expired session', async ({ page }, info) => {
  const sessions = createSessionStore()
  const writes = trackBalance(sessions.open('practice-a'))
  const paths = watchRequests(page)
  // Callback created by AA-103.
  await page.route('**/api/spin', route => {
    const payload = { ...route.request().postDataJSON(), sessionId: 'expired' }
    return route.continue({ postData: JSON.stringify(payload) })
  }, { times: 1 })
  // Callback created by AA-103.
  await withFreshGame([], async url => {
    await page.goto(url)
    const spin = page.locator('#spin')
    await spin.click()
    await expect(page.locator('#spin-message')).toHaveText('Your session has ended. Please reload the game.')
    await expect(spin).toBeDisabled()
    await expect(page.locator('#autoplay')).toBeDisabled()
    await expect(page.locator('#bet-plus')).toBeDisabled()
    await page.keyboard.press('Space')
    await page.screenshot({ path: info.outputPath('expired.jpg'), quality: 88 })
    expect(paths).toEqual(['/api/init', '/api/spin'])
    await page.reload()
    await expect(spin).toBeEnabled()
    await expect(page.locator('#balance-amount')).toHaveText('$1,250.00')
    expect(paths).toEqual(['/api/init', '/api/spin', '/api/init'])
    expect(writes).toEqual([])
  }, sessions)
})
