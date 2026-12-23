import { expect, test } from '@playwright/test'
import { createSessionStore } from '../../src/server/session/open'
import { withCapPending, withOneFreeSpinLeft } from '../fixtures/saved-feature'
import { trackBalance } from '../fixtures/track-balance'
import { withFreshGame } from './game'

test.use({ hasTouch: true })

for (const { ending, scenario, total, balance, cents, played, multiplier } of [
  { ending: 'ordinary', scenario: 'free_no_win_no_wild', total: '$3.50', balance: '$1,252.50',
    cents: 125_250, played: 10, multiplier: 'x3' },
  { ending: 'large', scenario: 'free_largest_screen', total: '$1,088.00', balance: '$2,337.00',
    cents: 233_700, played: 10, multiplier: 'x6' },
  { ending: 'capped', scenario: 'free_five_wilds_line', total: '$5,000.00', balance: '$6,249.00',
    cents: 624_900, played: 3, multiplier: 'x16' },
]) {
  // Created by AA-106.
  test(`recovering the ${ending} last spin and its outro credits once and returns to idle`, async ({ page }, info) => {
    test.setTimeout(60_000)
    const sessions = createSessionStore()
    const player = sessions.open('practice-a')
    const saved = ending === 'capped' ? withCapPending(4)
      : withOneFreeSpinLeft(ending === 'large' ? 'free_no_win_no_wild' : undefined)
    player.balance = saved.balance
    player.round = saved.round
    const roundId = player.round!.id
    const writes = trackBalance(player)
    const paths: string[] = []
    // Callback created by AA-106.
    page.on('request', request => {
      const path = new URL(request.url()).pathname
      if (path.startsWith('/api/')) paths.push(path)
    })
    if (ending === 'capped') await page.setViewportSize({ width: 540, height: 960 })
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
    await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
    // Callback created by AA-106.
    await withFreshGame([scenario], async url => {
      await page.goto(url)
      const welcome = page.getByRole('dialog', { name: 'WELCOME BACK' })
      const spin = page.locator('#spin')
      const amount = page.locator('#balance-amount')
      const summary = page.locator('#feature-outro')
      const skip = page.locator('#big-win-skip')
      await welcome.getByRole('button', { name: 'CONTINUE' }).tap()
      const last = page.waitForResponse('**/api/freespin')
      await page.clock.fastForward(450)
      const result = await (await last).json()
      expect(result.round).toMatchObject({ id: roundId, complete: true, acknowledged: false })
      expect(writes).toEqual([cents])
      await page.clock.runFor(416)
      await expect(spin).toHaveAccessibleName('STOP')
      await expect(amount).toHaveText('$1,249.00')
      await page.screenshot({ path: info.outputPath('moving.jpg'), quality: 90 })

      // First interrupt the moving reels. Then interrupt the total before it can be dismissed.
      for (const interruption of ['reels', 'outro']) {
        const init = page.waitForResponse('**/api/init')
        await page.reload()
        const loaded = await (await init).json()
        expect(loaded.balance).toBe(cents)
        expect(loaded.round.id).toBe(roundId)
        expect(loaded.round.spins.at(-1)).toEqual(result.spin)
        await expect(amount).toHaveText(balance)
        await expect(page.locator('#win-amount')).toHaveText(total)
        await expect(page.locator('#free-spins-count')).toHaveText(played + '/10')
        await expect(page.locator('#lure-multiplier')).toHaveText(multiplier)
        await expect(welcome).toBeHidden()
        await expect(spin).toBeDisabled()
        if (ending === 'large') {
          await expect(skip).toBeVisible()
          await expect(summary).toBeHidden()
          await skip.tap()
          await page.clock.runFor(32)
          await page.screenshot({ path: info.outputPath(interruption + '-epic.jpg'), quality: 90 })
          await skip.tap()
        } else if (ending === 'capped') {
          await expect(page.locator('#spin-message')).toHaveText('MAXIMUM WIN REACHED')
          await expect(page.locator('#game')).toHaveAttribute('style', /--control-opacity:/)
          await expect(skip).toBeHidden()
          await page.clock.fastForward(1_000)
          await page.screenshot({ path: info.outputPath(interruption + '-epic.jpg'), quality: 90 })
          await expect(summary).toBeHidden()
          await page.clock.fastForward(2_050)
        }
        await expect(summary).toBeVisible()
        await expect(page.locator('#outro-title')).toHaveText('TOTAL WIN')
        await expect(page.locator('#outro-amount')).toHaveText(total)
        await expect(page.locator('#outro-caption')).toHaveText(`IN ${played} FREE SPINS`)
        await page.clock.fastForward(1_600)
        await expect(summary).toBeEnabled()
        await expect(amount).toHaveText(balance)
        await page.screenshot({ path: info.outputPath(interruption + '-total.jpg'), quality: 90 })
        expect(player.round?.id).toBe(roundId)
        expect(writes).toEqual([cents])
      }
      expect(paths).toEqual(['/api/init', '/api/freespin', '/api/init', '/api/init'])
      const receipt = page.waitForResponse('**/api/ack')
      await summary.tap()
      const ack = await receipt
      expect(ack.request().postDataJSON()).toEqual({
        sessionId: player.sessionId, roundId, requestId: expect.any(String),
      })
      expect((await ack.json()).balance).toBe(cents)
      await page.clock.fastForward(1_850)
      await expect(spin).toBeEnabled()
      await expect(amount).toHaveText(balance)
      await expect(summary).toBeHidden()
      expect(player.round).toBeNull()
      const next = page.waitForResponse('**/api/init')
      await page.reload()
      expect(await (await next).json()).toMatchObject({ balance: cents, round: null })
      await expect(spin).toBeEnabled()
      await page.clock.fastForward(10_000)
      await expect(amount).toHaveText(balance)
      await expect(welcome).toBeHidden()
      await expect(summary).toBeHidden()
      await expect(page.locator('#win-amount')).toHaveText('$0.00')
      expect(paths).toEqual(['/api/init', '/api/freespin', '/api/init', '/api/init', '/api/ack', '/api/init'])
      expect(writes).toEqual([cents])
    }, sessions)
  })
}
