import { devices, expect, test, type Page, type TestInfo } from '@playwright/test'
import { createMoneyFormatter } from '../../src/client/session/money'
import type { InitReply } from '../../src/protocol/init'
import type { SpinReply } from '../../src/protocol/spin'
import { releaseBuild } from '../../tools/package-release'
import { startPackage, unpackPackage } from '../../tools/package-smoke'
import { openAndroidGame } from './android'

test.use({ launchOptions: { args: ['--enable-gpu'] } })

/** Created by AA-126. */
async function play(page: Page, url: string, touch: boolean, info: TestInfo) {
  const problems: string[] = []
  const origin = new URL(url).origin
  // Callback created by AA-126.
  page.on('pageerror', error => problems.push(error.message))
  // Callback created by AA-126.
  page.on('console', message => {
    if (message.type() === 'warning' || message.type() === 'error') problems.push(message.text())
  })
  // Pixi also requests files from workers. Ignore unrelated tabs on a connected phone.
  // Callback created by AA-126.
  page.context().on('response', response => {
    if (new URL(response.url()).origin === origin && !response.ok()) problems.push(response.status() + ' ' + response.url())
  })
  // Callback created by AA-126.
  page.context().on('requestfailed', request => {
    if (new URL(request.url()).origin === origin) problems.push(request.url())
  })
  const init = page.waitForResponse('**/api/init')
  await page.goto(url)
  const session: InitReply = await (await init).json()
  const money = createMoneyFormatter(session.currency)
  // Let the page lay out the preloaded Spin images before Playwright's isolated role lookup.
  // Callback created by AA-126.
  await page.waitForFunction(() => {
    const button = document.querySelector<HTMLButtonElement>('#spin:enabled')
    return button && button.getBoundingClientRect().width > 0
  })
  const spin = page.getByRole('button', { name: 'Spin', exact: true })
  await expect(spin).toBeEnabled({ timeout: 20_000 })
  await expect(page.locator('#practice')).toBeVisible()
  await expect(page.locator('#practice')).toHaveText('Practice · Simulated credits')
  await expect(page.locator('#balance-amount')).toHaveText('$1,250.00')
  await expect(page.locator('#bet-amount')).toHaveText('$1.00')
  await expect(page.locator('canvas')).toBeVisible()
  await expect(page.locator('[data-testid], [id*="force"], [id*="debug"]')).toHaveCount(0)
  const reply = page.waitForResponse('**/api/spin')
  if (touch) await spin.tap()
  else await spin.click()
  const response = await reply
  const body = response.request().postDataJSON()
  expect(Object.keys(body).sort()).toEqual(['lineBet', 'requestId', 'sessionId'])
  const paid: SpinReply = await response.json()
  if ('error' in paid) throw new Error(paid.error.code)
  expect(paid.round.totalBet).toBe(100)
  expect(paid.balance).toBe(124_900 + (paid.round.complete ? paid.round.totalWin : 0))
  const next = paid.round.complete ? spin : page.locator('#feature-intro')
  await expect(next).toBeEnabled({ timeout: 30_000 })
  await expect(page.locator('#balance-amount')).toHaveText(money(paid.balance))
  await expect(page.locator('#win-amount')).toHaveText(money(paid.spin.win))
  await page.waitForLoadState('networkidle')
  await page.screenshot({ path: info.outputPath('package.png') })
  console.log('Paid ' + money(paid.round.totalBet) + ', won ' + money(paid.spin.win) + ', balance ' + money(paid.balance))
  expect(problems).toEqual([])
}

if (process.env.AA_PACKAGE) {
  const archive = process.env.AA_PACKAGE === 'current'
    ? 'releases/abyss-aglow-' + releaseBuild() + '.tar.gz'
    : process.env.AA_PACKAGE

  for (const device of ['Desktop Chrome', 'Pixel 5']) {
    // Created by AA-126.
    test.describe(device, () => {
      const { defaultBrowserType, ...settings } = devices[device]
      test.use(settings)

      // Created by AA-126.
      test('the unpacked practice game plays one unscripted spin', async ({ page }, info) => {
        using copy = unpackPackage(archive)
        await using server = await startPackage(copy.root)
        await play(page, server.origin, settings.hasTouch, info)
      })
    })
  }

  if (process.env.AA_ANDROID === '1') {
    // Created by AA-126.
    test('a USB Android phone plays the unpacked build', async ({}, info) => {
      using copy = unpackPackage(archive)
      await using server = await startPackage(copy.root)
      await using phone = await openAndroidGame(server.origin)
      console.log(phone.device)
      await play(phone.page, phone.url, true, info)
    })
  }
}
