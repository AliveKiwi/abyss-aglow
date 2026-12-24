import { expect, test } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createMoneyFormatter } from '../../src/client/session/money'
import motion from '../../src/client/data/motion.json' with { type: 'json' }
import qa from '../fixtures/qa-forcing.json' with { type: 'json' }
import { watchTrigger } from './audio'
import { withFreshGame } from './game'

const folder = process.env.AA_REVIEW_DIR
const layouts = { landscape: { width: 960, height: 540 }, portrait: { width: 540, height: 960 } }
test.describe.configure({ mode: 'parallel' })
test.use({ hasTouch: true, launchOptions: { args: ['--enable-gpu'] } })

if (folder) for (const [layout, viewport] of Object.entries(layouts)) {
  for (const { id, expect: result, reelSet } of qa.scenarios) {
    // Created by AA-139.
    test(layout + ' ' + id, async ({ page }) => {
      test.setTimeout(90_000)
      const free = reelSet === 'freeSpins'
      const turns = free ? ['base_trigger_3', id, 'free_no_win_no_wild'] : [id]
      const sounds = await watchTrigger(page, 'all')
      const issues: string[] = []
      // Callback created by AA-139.
      page.on('pageerror', error => issues.push(error.name))
      // Callback created by AA-139.
      page.on('console', message => {
        if (message.type() === 'error') issues.push('console error')
      })
      // Callback created by AA-139.
      page.on('response', response => {
        if (response.status() >= 400) issues.push(new URL(response.url()).pathname)
      })
      // Callback created by AA-139.
      await withFreshGame(turns, async url => {
        await page.setViewportSize(viewport)
        await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
        const initial = page.waitForResponse('**/api/init')
        await page.goto(url)
        const money = createMoneyFormatter((await (await initial).json()).currency)
        const spin = page.locator('#spin')
        const intro = page.locator('#feature-intro')
        const win = page.locator('#win-amount')
        await expect(spin).toBeEnabled({ timeout: 30_000 })
        await expect(page.locator('#balance-amount')).toHaveText('$1,250.00')
        await expect(page.locator('#bet-amount')).toHaveText('$1.00')
        // Let the real first gesture unlock audio before advancing the animation clock.
        await page.keyboard.press('Tab')
        await expect.poll(sounds, { timeout: 15_000 }).toContain('mus_base_loop')
        await page.waitForLoadState('networkidle')
        await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
        const start = page.waitForResponse('**/api/spin')
        await spin.tap()
        let reply = await (await start).json()
        await expect(page.getByRole('button', { name: 'STOP', exact: true })).toBeEnabled()
        await page.clock.fastForward(7000)
        if (free) {
          for (const step of [1200, 2200, 1200]) await page.clock.fastForward(step)
          for (let index = 0; index < 18 && !(await intro.isEnabled()); index++) await page.clock.fastForward(500)
          await expect(intro).toBeEnabled()
          const next = page.waitForResponse('**/api/freespin')
          await intro.press('Enter')
          await expect.poll(sounds).toContain('fs_intro_dive')
          await page.clock.fastForward(1800)
          await page.clock.fastForward(450)
          reply = await (await next).json()
          await expect(page.getByRole('button', { name: 'STOP', exact: true })).toBeEnabled()
          await page.clock.fastForward(7000)
        }
        const prize = Math.round(result.winInTotalBets * 100)
        const total = prize + (free ? 200 : 0)
        expect(reply.spin.win).toBe(prize)
        expect(reply.spin.lineWins.length).toBe(result.lines)
        expect(reply.spin.freeSpinsAwarded).toBe(result.freeSpinsAwarded)
        expect(reply.round.totalWin).toBe(total)
        const expected = money(total)
        const meter = page.locator('#lure-multiplier')
        const counter = page.locator('#free-spins-count')
        const triggered = !free && result.freeSpinsAwarded > 0
        for (let index = 0; index < 150; index++) {
          const featureReady = !free || (await meter.textContent() === 'x' + reply.spin.multiplier
            && await counter.textContent() === '1/' + (10 + result.freeSpinsAwarded))
          const baseReady = free || (triggered ? await intro.isVisible() : await spin.isEnabled())
          if (featureReady && baseReady && await win.textContent() === expected) break
          await page.clock.fastForward(400)
        }
        await expect(win).toHaveText(expected)
        if (free) {
          // The Scatter banner appears before its audio cue.
          if (result.freeSpinsAwarded) {
            await page.clock.fastForward(motion.sym_scatter.trigger.cues.trigger_hit + 16)
            await expect.poll(sounds).toContain('fs_retrigger')
          }
          await expect(meter).toHaveText('x' + reply.spin.multiplier)
          await expect(counter).toHaveText('1/' + (10 + result.freeSpinsAwarded))
        } else if (triggered) {
          await page.clock.fastForward(1200)
          await expect(intro).toHaveAccessibleName(new RegExp(result.freeSpinsAwarded + ' FREE SPINS AWARDED'))
        } else await expect(spin).toBeEnabled()
        const balance = money(124_900 + (reply.round.complete ? total : 0))
        await expect(page.locator('#balance-amount')).toHaveText(balance)
        await expect(page.locator('canvas')).toBeVisible()
        await expect(page.locator('canvas')).toHaveAttribute('width', String(viewport.width))
        const directory = join(folder, layout)
        mkdirSync(directory, { recursive: true })
        await page.screenshot({ path: join(directory, id + '.jpg'), quality: 90 })
        const cues = await sounds()
        // Each reel uses the first Scatter or Wild sound in place of the plain stop.
        let pitch = 0
        const expectedStops: string[] = []
        for (const [index, column] of reply.spin.window.entries()) {
          // Callback created by AA-139.
          const special = column.find((symbol: string) => symbol === 'SC' || symbol === 'WD')
          expectedStops.push(special === 'SC' ? 'scatter_land_' + ++pitch
            : special === 'WD' ? 'wild_land' : 'reel_stop_' + (index + 1))
        }
        // Callback created by AA-139.
        expect(cues.filter(cue => /^(reel_stop_|wild_land|scatter_land_)/.test(cue)).slice(-5)).toEqual(expectedStops)
        if (free) expect(cues).toContain('mus_freespins_loop')
        if (result.freeSpinsAwarded > 0) expect(cues).toContain(free ? 'fs_retrigger' : 'fs_trigger')
        expect(issues).toEqual([])
        const record = { id, layout, viewport, balance, win: expected, lines: result.lines,
          multiplier: reply.spin.multiplier, extra: result.freeSpinsAwarded, cues,
          message: await page.locator('#spin-message').textContent() }
        writeFileSync(join(directory, id + '.json'), JSON.stringify(record, null, 2) + '\n')
      })
    })
  }
}
