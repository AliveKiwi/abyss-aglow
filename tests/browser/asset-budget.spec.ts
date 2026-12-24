import { writeFile } from 'node:fs/promises'
import { expect, type Request, type Route } from '@playwright/test'
import { baseArtwork } from '../../src/client/app/assets'
import { checkStartup, startupLimit } from '../../tools/asset-budget'
import { test } from './assets'
import { watchTrigger } from './audio'
import { withFreshGame } from './game'

// Created by AA-114.
test('a cold launch stays under 6 MB and leaves feature files for play', async ({ page }, info) => {
  // Pixi also fetches textures in workers. The page's own resource timings miss them.
  const requests: Request[] = []
  // Callback created by AA-114.
  page.context().on('request', request => {
    if (/^https?:/.test(request.url())) requests.push(request)
  })
  // Callback created by AA-114.
  await withFreshGame([], async url => {
    await page.goto(url)
    await expect(page.locator('#spin')).toBeEnabled()
    // Include nonblocking downloads already started by the time Spin becomes usable.
    await page.waitForLoadState('networkidle')
    const initialCount = requests.length
    // A harmless key unlocks sound without spending a stake.
    const baseMusic = page.waitForResponse('**/mus_base_loop.*')
    await page.keyboard.press('Shift')
    await (await baseMusic).finished()
    await page.waitForLoadState('networkidle')
    // Callback created by AA-114.
    const responses = await Promise.all(requests.map(async request => {
      const response = await request.response()
      expect(response?.ok(), request.url()).toBe(true)
      await response!.finished()
      return { name: new URL(request.url()).pathname, encodedBodySize: (await request.sizes()).responseBodySize }
    }))
    await writeFile(info.outputPath('startup.json'), JSON.stringify({ initialCount, responses }, null, 2))
    // Callback created by AA-114.
    const names = responses.map(response => response.name)
    expect(names.slice(0, initialCount)).toEqual(expect.arrayContaining([
      '/', '/api/init', ...Object.values(baseArtwork),
    ]))
    expect(names).not.toContain('/api/spin')
    const cold = checkStartup(responses.slice(0, initialCount))
    const withAudio = checkStartup(responses)
    console.log(`Cold launch used ${cold} bytes in ${initialCount} requests. With sound, ${withAudio} bytes in ${responses.length} requests.`)
    expect(withAudio).toBeLessThan(startupLimit)
  })
})

// Created by AA-114.
test('a bonus on spin one waits for the award title and the last lure texture', async ({ page }) => {
  const sounds = await watchTrigger(page)
  let title: Route | undefined
  let orb: Route | undefined
  let freeSpins = 0
  // Callback created by AA-114.
  await page.route('**/title_free_spins.png', route => { title = route })
  // Callback created by AA-114.
  await page.route('**/fx_lure_orb.png', route => { orb = route })
  // Callback created by AA-114.
  page.on('request', request => {
    if (request.url().endsWith('/api/freespin')) freeSpins++
  })
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
  // Callback created by AA-114.
  await withFreshGame(['base_trigger_3', 'free_no_win_no_wild'], async url => {
    await page.goto(url)
    const spin = page.locator('#spin')
    const intro = page.locator('#feature-intro')
    await expect(spin).toBeEnabled()
    expect(title).toBeUndefined()
    expect(orb).toBeUndefined()
    const paid = page.waitForResponse('**/api/spin')
    await spin.click()
    await (await paid).finished()
    await page.clock.fastForward(7_000)
    await page.clock.fastForward(1_200)
    await page.clock.fastForward(2_200)
    // Callback created by AA-114.
    await expect.poll(() => Boolean(title && orb)).toBe(true)
    await page.clock.fastForward(5_000)
    await expect(intro).toBeHidden()
    await expect(spin).toBeDisabled()
    await expect(page.locator('#win-amount')).toHaveText('$2.00')
    await title!.continue()
    await expect(intro).toBeVisible()
    await expect(intro).toBeDisabled()
    await page.clock.fastForward(1_200)
    await intro.click()
    await page.clock.fastForward(5_000)
    expect(await sounds()).not.toContain('fs_intro_dive')
    expect(freeSpins).toBe(0)
    await expect(spin).toBeDisabled()
    await orb!.continue()
    await expect.poll(sounds).toContain('fs_intro_dive')
    await page.clock.fastForward(1_800)
    await expect.poll(sounds).toContain('mus_freespins_loop')
    const first = page.waitForResponse('**/api/freespin')
    await page.clock.fastForward(450)
    await (await first).finished()
    await expect(page.locator('#free-spins-count')).toHaveText('1/10')
    expect(freeSpins).toBe(1)
  })
})
