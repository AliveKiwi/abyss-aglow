import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test'
import motion from '../../src/client/data/motion.json' with { type: 'json' }
import timing from '../../src/client/data/presentation.json' with { type: 'json' }
import type { InitReply } from '../../src/protocol/init'
import type { SpinReply } from '../../src/protocol/spin'
import { createSessionStore } from '../../src/server/session/open'
import { completeDive } from '../fixtures/deep-dive'
import { trackBalance } from '../fixtures/track-balance'
import { withFreshGame } from './game'

const viewport = { width: 960, height: 540 }
test.use({ viewport })

// Spin 0 is the paid trigger. Spin 20 has two distinct places to interrupt.
const checkpoints = [
  { name: 'trigger', spin: 0, phase: 'scatters', win: '$2.00' },
  { name: 'mid-spin', spin: 1, phase: 'rolling', meter: 'x1', win: '$2.00' },
  { name: 'mid-collect', spin: 2, phase: 'collecting', meter: 'x3', win: '$2.00' },
  { name: 'last spin', spin: 20, phase: 'rolling', meter: 'x4', win: '$12.00' },
  { name: 'outro', spin: 20, phase: 'summary', meter: 'x6', win: '$15.00' },
] as const
type Checkpoint = typeof checkpoints[number]
type Result = Extract<SpinReply, { spin: unknown }>

/** Created by AA-109. */
async function runDive(page: Page, info: TestInfo, checkpoint?: Checkpoint) {
  const sessions = createSessionStore()
  const player = sessions.open('practice-a')
  const writes = trackBalance(player)
  const requests: string[] = []
  // Callback created by AA-109.
  page.on('request', request => {
    const path = new URL(request.url()).pathname
    if (path.startsWith('/api/')) requests.push(path)
  })
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
  const spin = page.locator('#spin')
  const message = page.locator('#spin-message')
  const meter = page.locator('#lure-multiplier')
  const count = page.locator('#free-spins-count')
  const win = page.locator('#win-amount')
  const balance = page.locator('#balance-amount')
  const summary = page.locator('#feature-outro')
  const welcome = page.getByRole('dialog', { name: 'WELCOME BACK' })
  const spins: Result['spin'][] = []

  /** Created by AA-109. */
  async function reach(target: Locator, frameMs = 2_500) {
    // One virtual frame per check. A slow response or a Scatter hold can take extra frames.
    // Callback created by AA-109.
    await expect.poll(async () => {
      if (await target.isVisible()) return true
      await page.clock.fastForward(frameMs)
      return false
    }, { message: 'Waiting for ' + target, intervals: [0] }).toBe(true)
  }

  /** Created by AA-109. */
  async function reopen(point: Checkpoint, last: Result) {
    expect(spins).toHaveLength(point.spin + 1)
    if (point.phase === 'rolling') {
      await page.clock.fastForward(timing.reels.normal.firstStopAt / 2)
      await expect(page.getByRole('button', { name: 'STOP' })).toBeEnabled()
    } else if (point.phase === 'collecting') {
      await reach(page.locator('#spin:disabled'))
      // Sample more often than the 160 ms gap between the two meter changes.
      await reach(meter.filter({ hasText: point.meter }), 100)
      await expect(message).toHaveText('FREE SPIN 2 OF 10')
    } else if (point.phase === 'summary') {
      await reach(summary)
      await expect(summary).toBeDisabled()
      await expect(page.locator('#outro-amount')).toHaveText(point.win)
    }
    await expect(win).toHaveText(point.win)
    await expect(balance).toHaveText('$1,249.00')
    if ('meter' in point) await expect(meter).toHaveText(point.meter)
    await page.screenshot({ path: info.outputPath('before.jpg'), quality: 90 })
    const init = page.waitForResponse('**/api/init')
    await page.reload()
    const saved: InitReply = await (await init).json()
    expect(saved.round, point.name + ' must restore the saved round').not.toBeNull()
    expect(saved.sessionId).toBe(player.sessionId)
    expect(saved.round).toEqual({ ...last.round, spins })
    expect(saved.balance).toBe(last.balance)
    if (last.round.complete) {
      await expect(summary).toBeVisible()
      await expect(welcome).toBeHidden()
    } else {
      await expect(welcome).toBeVisible()
    }
    await expect(spin).toBeDisabled()
    await expect(balance).toHaveText(last.round.complete ? '$1,264.00' : '$1,249.00')
    await expect(win).toHaveText('$' + (last.round.totalWin / 100).toFixed(2))
    const feature = last.round.freeSpins!
    if (feature.played) {
      await expect(count).toHaveText(feature.played + '/' + feature.awarded)
      await expect(meter).toHaveText('x' + feature.multiplier)
    } else await expect(page.locator('#feature-readouts')).toBeHidden()
    await page.clock.fastForward(motion.lure_meter.appear.durationMs)
    await page.screenshot({ path: info.outputPath('restored.jpg'), quality: 90 })
    if (!last.round.complete) await welcome.getByRole('button', { name: 'CONTINUE' }).click()
  }

  /** Created by AA-109. */
  async function finish(roundId: string) {
    await reach(page.locator('#feature-outro:enabled'), 500)
    await expect(page.locator('#outro-caption')).toHaveText('IN 20 FREE SPINS')
    await expect(count).toHaveText('20/20')
    const multiplier = await meter.innerText()
    const total = await page.locator('#outro-amount').innerText()
    await expect(win).toHaveText(total)
    const ack = page.waitForResponse('**/api/ack')
    await summary.click()
    const receipt = await ack
    expect(receipt.request().postDataJSON().roundId).toBe(roundId)
    expect((await receipt.json()).balance).toBe(126_400)
    await reach(page.locator('#spin:enabled'))
    await expect(page.locator('#feature-readouts')).toBeHidden()
    await expect(win).toHaveText(total)
    expect(player.round).toBeNull()
    expect(writes).toEqual([124_900, 126_400])
    const expected = ['/api/init', '/api/spin', ...Array<string>(20).fill('/api/freespin'), '/api/ack']
    if (checkpoint) expected.splice(2 + checkpoint.spin, 0, '/api/init')
    expect(requests).toEqual(expected)

    // Let Pixi paint the settled symbols after the overlay and highlights have gone.
    await page.clock.fastForward(16)
    await page.screenshot({ path: info.outputPath(checkpoint ? 'finished.jpg' : 'clean.jpg'), quality: 90 })
    return {
      window: spins.at(-1)!.window, meter: multiplier, total, balance: await balance.innerText(),
      // Inside the five reels at half the landscape design size.
      reels: await page.screenshot({ clip: { x: 193, y: 83, width: 574, height: 344 } }),
    }
  }

  // Callback created by AA-109.
  return withFreshGame(completeDive, async url => {
    await page.goto(url)
    await expect(balance).toHaveText('$1,250.00')
    const trigger = page.waitForResponse('**/api/spin')
    await spin.click()
    const paid: Result = await (await trigger).json()
    expect(paid.spin).toMatchObject({ type: 'base', win: 200, freeSpinsAwarded: 10 })
    spins.push(paid.spin)
    await reach(message.filter({ hasText: '3 SCATTERS PAY $2.00' }))
    if (checkpoint?.phase === 'scatters') await reopen(checkpoint, paid)
    const intro = page.locator('#feature-intro:enabled')
    await reach(intro, 600)
    await expect(intro).toHaveAccessibleName(/10 FREE SPINS AWARDED/)
    await intro.click()
    const pending = message.filter({ hasText: /PENDING$/ })
    await reach(pending)
    await expect(count).toHaveText('0/10')

    for (let index = 1; index <= 20; index++) {
      const turn = page.waitForResponse('**/api/freespin')
      await page.clock.fastForward(timing.freeSpins.spinStartDelay)
      const reply: Result = await (await turn).json()
      expect(reply).toMatchObject({ round: { id: paid.round.id }, spin: { type: 'free', index } })
      spins.push(reply.spin)
      await expect(spin).toHaveAccessibleName('STOP')
      if (checkpoint?.spin === index) await reopen(checkpoint, reply)
      if (index === 3) await reach(message.filter({ hasText: '+10 FREE SPINS' }))
      if (index < 20) await reach(pending)
    }

    return finish(paid.round.id)
  }, sessions)
}

let clean: Awaited<ReturnType<typeof runDive>>

// Created by AA-109.
test.beforeAll(async ({ browser }, info) => {
  const page = await browser.newPage({ viewport })
  try {
    clean = await runDive(page, info)
    // Each inner array is one reel, from top to bottom.
    expect(clean.window).toEqual([
      ['A', 'TEN', 'SC'], ['WD', 'TEN', 'Q'], ['J', 'A', 'H4'], ['WD', 'K', 'TEN'], ['H2', 'J', 'A'],
    ])
    expect(clean.meter).toBe('x6')
    expect(clean.total).toBe('$15.00')
    expect(clean.balance).toBe('$1,264.00')
  } finally {
    await page.close()
  }
})

for (const point of checkpoints) {
  // Created by AA-109.
  test(point.name + ' reload matches the uninterrupted Deep Dive', async ({ page }, info) => {
    const ending = await runDive(page, info, point)
    expect(ending.window).toEqual(clean.window)
    expect(ending.meter).toBe(clean.meter)
    expect(ending.total).toBe(clean.total)
    expect(ending.balance).toBe(clean.balance)
    expect(ending.reels.equals(clean.reels), 'the 15 displayed symbols after the surface').toBe(true)
  })
}
