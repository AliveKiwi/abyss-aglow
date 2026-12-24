import { expect, test, type Page } from '@playwright/test'
import { createMoneyFormatter } from '../../src/client/session/money'
import type { InitReply } from '../../src/protocol/init'
import type { SpinReply } from '../../src/protocol/spin'
import { watchTrigger } from './audio'

const origin = process.env.AA_HOSTED_URL
const bridge = 'https://127.0.0.1:19135'

/** Created by AA-136. */
async function openGame(page: Page, site: string) {
  const init = page.waitForResponse(site + '/api/init', { timeout: 60_000 })
  await page.goto(site, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  const response = await init
  expect(response.status(), 'startup /api/init').toBe(200)
  const session: InitReply = await response.json()
  expect(session.balance).toBe(125_000)
  await expect(page.locator('#spin')).toBeEnabled({ timeout: 90_000 })
  await expect(page.locator('#practice')).toHaveText('Practice · Simulated credits')
  await expect(page.locator('#practice')).toBeVisible()
  await expect(page.locator('#balance-amount')).toHaveText('$1,250.00')
  await expect(page.locator('#bet-amount')).toHaveText('$1.00')
  await expect(page.locator('canvas')).toBeVisible()
  await expect(page.locator('[data-testid], [id*="force"], [id*="debug"]')).toHaveCount(0)
  return createMoneyFormatter(session.currency)
}

/** Created by AA-136. */
function observe(page: Page, problems: string[]) {
  // Callback created by AA-136.
  page.on('pageerror', error => problems.push(error.name))
  // Callback created by AA-136.
  page.on('console', message => {
    if (message.type() === 'error') problems.push('console error')
  })
  // Callback created by AA-136.
  page.context().on('response', response => {
    const url = new URL(response.url())
    if (url.protocol === 'http:' || (url.origin === origin && !response.ok() && response.status() !== 304)) {
      problems.push(response.status() + ' ' + url.pathname)
    }
  })
  // Callback created by AA-136.
  page.context().on('requestfailed', request => {
    const url = new URL(request.url())
    if (url.origin === origin) problems.push('failed ' + url.pathname)
  })
}

/** Created by AA-136. */
async function history(page: Page, prize?: string) {
  await page.locator('#menu').click()
  const result = page.waitForResponse('**/api/history')
  await page.locator('#read-history').click()
  const reply = await (await result).json()
  expect(reply.rounds?.length).toBe(prize === undefined ? 0 : 1)
  const list = page.locator('#history-list')
  await expect(list).toHaveText(prize === undefined ? 'No completed rounds yet.' : 'Round 1 · TOTAL BET $1.00 · WIN ' + prize)
  await page.locator('#menu-close').click()
  return reply.rounds[0]
}

/** Created by AA-136. */
async function play(page: Page) {
  const response = page.waitForResponse('**/api/spin')
  await page.locator('#spin').click()
  const paid: SpinReply = await (await response).json()
  if ('error' in paid) throw new Error(paid.error.code)
  expect(paid.round.totalBet).toBe(100)
  let last = paid
  if (!last.round.complete) {
    const intro = page.locator('#feature-intro')
    await expect(intro).toBeEnabled({ timeout: 30_000 })
    let upcoming = page.waitForResponse('**/api/freespin', { timeout: 60_000 })
    await intro.click()
    while (!last.round.complete) {
      const turn: SpinReply = await (await upcoming).json()
      if ('error' in turn) throw new Error(turn.error.code)
      expect(turn.round.id === paid.round.id).toBe(true)
      last = turn
      if (!last.round.complete) upcoming = page.waitForResponse('**/api/freespin', { timeout: 60_000 })
    }
    const outro = page.locator('#feature-outro')
    await expect(outro).toBeEnabled({ timeout: 60_000 })
    const ack = page.waitForResponse('**/api/ack')
    await outro.click()
    expect((await (await ack).json()).balance).toBe(last.balance)
  }
  await expect(page.locator('#spin')).toBeEnabled({ timeout: 60_000 })
  expect(last.balance).toBe(124_900 + last.round.totalWin)
  return last
}

if (origin !== undefined) {
  if (!origin.startsWith('https://') || URL.parse(origin)?.origin !== origin) {
    throw new Error('Set AA_HOSTED_URL to a nonempty HTTPS origin without credentials or a path')
  }
  test.use({ launchOptions: { args: ['--enable-gpu'] }, ignoreHTTPSErrors: origin === bridge })
  // Created by AA-136.
  test('one paid round belongs to just one browser after reload', async ({ browser, page }, info) => {
    test.setTimeout(360_000)
    const other = await browser.newPage({
      viewport: { width: 540, height: 960 }, ignoreHTTPSErrors: origin === bridge,
    })
    const problems: string[] = []
    try {
      observe(page, problems)
      observe(other, problems)
      const sounds = await watchTrigger(page)
      const money = await openGame(page, origin)
      await openGame(other, origin)
      await page.bringToFront()
      const { round, balance } = await play(page)
      await expect.poll(sounds).toContain('mus_base_loop')
      await expect(page.locator('#balance-amount')).toHaveText(money(balance))
      await page.screenshot({ path: info.outputPath('settled.png') })
      const result = await history(page, money(round.totalWin))
      expect(result.id === round.id).toBe(true)
      expect(result.totalWin).toBe(round.totalWin)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(page.locator('#spin')).toBeEnabled({ timeout: 90_000 })
      await expect(page.locator('#balance-amount')).toHaveText(money(balance))
      expect((await history(page, money(round.totalWin))).id === round.id).toBe(true)
      await other.bringToFront()
      await expect(other.locator('#balance-amount')).toHaveText('$1,250.00')
      await history(other)
      await other.setViewportSize({ width: 960, height: 540 })
      await expect(other.locator('#spin')).toBeEnabled()
      await expect(other.locator('#balance-amount')).toHaveText('$1,250.00')
      await other.screenshot({ path: info.outputPath('idle.png') })
      expect(problems).toEqual([])
      console.log('Paid $1.00, prize ' + money(round.totalWin) + ', restored ' + money(balance) + ', second guest $1,250.00')
    } finally {
      await other.close()
    }
  })
}
