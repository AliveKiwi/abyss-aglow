import { expect, test, type Page, type Route } from '@playwright/test'
import { createSessionStore } from '../../src/server/session/open'
import { completeDive } from '../fixtures/deep-dive'
import { playFeatureTurn, startFeature, withCapPending, withOneFreeSpinLeft } from '../fixtures/saved-feature'
import { trackBalance } from '../fixtures/track-balance'
import { rotate, withFreshGame } from './game'

declare global {
  interface Window { sceneAudio: string[], introLevels: number[] }
}

test.use({ hasTouch: true })

/** Created by AA-078. */
async function watchIntroMusic(page: Page) {
  // Callback created by AA-078.
  await page.addInitScript(() => {
    window.introLevels = []
    const ramp = AudioParam.prototype.linearRampToValueAtTime
    let music: AudioParam | undefined
    /** Created by AA-078. */
    AudioParam.prototype.linearRampToValueAtTime = function (value, time) {
      if (value === 0.4) music = this
      if (this === music) window.introLevels.push(value)
      return ramp.call(this, value, time)
    }
  })
  /** Created by AA-078. */
  return function levels() {
    // Callback created by AA-078.
    return page.evaluate(() => window.introLevels)
  }
}

/** Created by AA-077. Modified by AA-079, AA-082, AA-083, AA-084, AA-085, AA-086, AA-087, AA-088. */
async function watchTrigger(page: Page, includePayout = false) {
  // Follow the real file through decoding. Preloading alone must not count as playing it.
  // Callback created by AA-077. Modified by AA-079, AA-082, AA-083, AA-084, AA-085, AA-086, AA-087, AA-088.
  await page.addInitScript((payout: boolean) => {
    window.sceneAudio = []
    const files = new WeakMap<ArrayBuffer, string>()
    const clips = new WeakMap<AudioBuffer, string>()
    const read = Response.prototype.arrayBuffer
    const decode = AudioContext.prototype.decodeAudioData
    const start = AudioBufferSourceNode.prototype.start
    const stop = AudioBufferSourceNode.prototype.stop
    /** Created by AA-077. Modified by AA-079, AA-082, AA-083, AA-084, AA-085, AA-086, AA-087, AA-088. */
    Response.prototype.arrayBuffer = async function () {
      const bytes = await read.call(this)
      const id = this.url.match(/\/(mus_base_loop|fs_trigger|fs_outro_surface|max_win|fs_total_win|fs_retrigger|fs_intro_dive|mus_freespins_loop|multiplier_wisp|multiplier_up_[1-8])\./)?.[1]
        ?? (payout ? this.url.match(/\/(win_medium|win_large|countup_loop|countup_end|bigwin_start|bigwin_end)\./)?.[1] : undefined)
      if (id) files.set(bytes, id)
      return bytes
    }
    /** Created by AA-077. Modified by AA-079. */
    AudioContext.prototype.decodeAudioData = async function (bytes, ...callbacks) {
      const audio = await decode.call(this, bytes, ...callbacks)
      const id = files.get(bytes)
      if (id) clips.set(audio, id)
      return audio
    }
    /** Created by AA-077. Modified by AA-079. */
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.call(this, ...args)
      const id = this.buffer && clips.get(this.buffer)
      if (id) window.sceneAudio.push(id)
    }
    /** Created by AA-079. */
    AudioBufferSourceNode.prototype.stop = function (...args) {
      stop.call(this, ...args)
      const id = this.buffer && clips.get(this.buffer)
      if (id) window.sceneAudio.push('stop ' + id)
    }
  }, includePayout)
  /** Created by AA-077. Modified by AA-079. */
  return function sounds() {
    // Callback created by AA-077. Modified by AA-079.
    return page.evaluate(() => window.sceneAudio)
  }
}

/** Created by AA-080. */
async function checkHud(page: Page, multiplier: string, counter: string, win: string) {
  await expect(page.getByRole('status', { name: 'LURE MULTIPLIER' })).toHaveText(multiplier)
  await expect(page.getByRole('status', { name: 'FREE SPINS', exact: true })).toHaveText(counter)
  await expect(page.getByRole('status', { name: 'WIN' })).toHaveText(win)
  for (const name of ['Spin', 'Decrease bet', 'Increase bet', 'Turbo']) {
    await expect(page.getByRole('button', { name, exact: true })).toBeDisabled()
  }
  await expect(page.getByRole('button', { name: /autoplay|menu/i })).toHaveCount(0)
  for (const name of ['Sound', 'Info']) {
    await expect(page.getByRole('button', { name, exact: true })).toBeEnabled()
  }
}

/** Created by AA-082. */
async function serveFeature(page: Page, session: ReturnType<typeof startFeature>, scenario: string) {
  let spins = 0
  // Callback created by AA-080.
  page.on('request', request => {
    if (/\/api\/(free)?spin$/.test(request.url())) spins++
  })
  // Callback created by AA-080.
  await page.route('**/api/init', route => route.fulfill({ json: session }))
  // Callback created by AA-081. Modified by AA-082.
  await page.route('**/api/freespin', route => {
    const { requestId, roundId } = route.request().postDataJSON()
    const result = playFeatureTurn(session, roundId, scenario)
    return route.fulfill({ json: { ...result, requestId } })
  })
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
  // Callback created by AA-082.
  return () => spins
}

/** Created by AA-105. */
async function acceptWelcome(page: Page) {
  const panel = page.getByRole('dialog', { name: 'WELCOME BACK' })
  await panel.getByRole('button', { name: 'CONTINUE' }).tap()
  await expect(panel).toBeHidden()
}

// Created by AA-080. Modified by AA-081, AA-082, AA-088, AA-105.
test('a saved x123 fits both layouts with live Sound and Info and no paid input', async ({ page }) => {
  const session = withOneFreeSpinLeft()
  session.round!.freeSpins!.multiplier = 123
  const sounds = await watchTrigger(page)
  const spins = await serveFeature(page, session, 'free_no_win_no_wild')
  // Callback created by AA-080. Modified by AA-081, AA-082, AA-088, AA-105.
  await withFreshGame([], async url => {
    await page.goto(url)
    await acceptWelcome(page)
    await checkHud(page, 'x123', '9/10', '$3.50')
    const info = page.getByRole('button', { name: 'Info' })
    const rules = page.getByRole('dialog')
    await info.tap()
    await expect(rules).toContainText('The Lure Multiplier starts at x1')
    await page.clock.fastForward(1_000)
    await expect(rules).toBeVisible()
    expect(spins()).toBe(0)
    await rules.getByRole('button', { name: 'CLOSE' }).click()
    await expect(rules).toBeHidden()
    await page.clock.runFor(32)
    await expect(page).toHaveScreenshot('hud-saved-landscape.png')
    await rotate(page, 540, 960)
    await checkHud(page, 'x123', '9/10', '$3.50')
    await expect(page).toHaveScreenshot('hud-saved-portrait.png')
    const sound = page.getByRole('button', { name: 'Sound' })
    await sound.tap()
    await expect(sound).toHaveAttribute('aria-pressed', 'false')
    await expect.poll(sounds).toEqual(['mus_freespins_loop'])
    await sound.press('Space')
    await expect(sound).toHaveAttribute('aria-pressed', 'true')
    await info.press('Enter')
    await expect(rules).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(rules).toBeHidden()
    await page.touchscreen.tap(492, 734)
    await page.touchscreen.tap(270, 855)
    await page.keyboard.press('Space')
    await expect(page.getByRole('status', { name: 'TOTAL BET' })).toHaveText('$1.00')
    await checkHud(page, 'x123', '9/10', '$3.50')
    expect(await sounds()).toEqual(['mus_freespins_loop'])
    expect(spins()).toBe(0)
    const final = page.waitForResponse('**/api/freespin')
    await page.clock.fastForward(450)
    await (await final).finished()
    await expect(page.locator('#spin-message')).toHaveText('LAST FREE SPIN')
    await expect(page.locator('#free-spins-count')).toHaveText('10/10')
    await expect(page.getByRole('button', { name: 'STOP' })).toBeEnabled()
    await page.keyboard.press('Space')
    await page.clock.fastForward(400)
    await expect(page.locator('#spin-message')).toHaveText('YOU WON $3.50')
    await page.clock.fastForward(4_980)
    await expect(page.locator('#feature-outro')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Spin', exact: true })).toBeDisabled()
    expect(spins()).toBe(1)
  })
})

const resumedAudio = ['mus_base_loop', 'fs_intro_dive', 'stop mus_base_loop', 'mus_freespins_loop']

/** Created by AA-104. Modified by AA-105. */
async function continueFromTrigger(page: Page, sounds: () => Promise<string[]>) {
  await acceptWelcome(page)
  await expect(page.locator('#feature-intro')).toBeVisible()
  await expect.poll(sounds).toEqual(['mus_base_loop'])
  await page.clock.fastForward(4_000)
  await expect.poll(sounds).toEqual(['mus_base_loop', 'fs_intro_dive'])
  await page.clock.fastForward(1_800)
  await expect.poll(sounds).toEqual(resumedAudio)
}

for (const orientation of ['landscape', 'portrait']) {
  // Created by AA-082. Modified by AA-083, AA-104.
  test(`a losing Wild sends its lure to the ${orientation} meter before the next spin`, async ({ page }, info) => {
    const session = startFeature('base_trigger_4')
    const sounds = await watchTrigger(page)
    const spins = await serveFeature(page, session, 'free_wild_no_win')
    // Callback created by AA-082. Modified by AA-083, AA-104.
    await withFreshGame([], async url => {
      if (orientation === 'portrait') await page.setViewportSize({ width: 540, height: 960 })
      await page.goto(url)
      await continueFromTrigger(page, sounds)
      await checkHud(page, 'x1', '0/15', '$10.00')
      await page.keyboard.press('Tab')
      await page.clock.runFor(32)
      const first = page.waitForResponse('**/api/freespin')
      await page.clock.fastForward(450)
      await (await first).finished()
      await expect.poll(sounds).toEqual(resumedAudio)
      await page.clock.fastForward(2_400)
      await expect(page.getByRole('button', { name: 'Spin', exact: true })).toBeDisabled()
      await page.clock.fastForward(288)
      expect(await sounds()).toEqual(resumedAudio)
      await page.clock.fastForward(32)
      await expect.poll(sounds).toEqual([...resumedAudio, 'multiplier_wisp'])
      await page.screenshot({ path: info.outputPath('release.jpg'), quality: 92 })
      await page.clock.fastForward(220)
      await expect(page.locator('#lure-multiplier')).toHaveText('x1')
      await expect(page.locator('#win-amount')).toHaveText('$10.00')
      await expect(page).toHaveScreenshot(`lure-${orientation}.png`)
      await page.clock.fastForward(240)
      await page.screenshot({ path: info.outputPath('arrival.jpg'), quality: 92 })
      await page.clock.fastForward(144)
      await checkHud(page, 'x2', '1/15', '$10.00')
      await expect(page.locator('#balance-amount')).toHaveText('$1,249.00')
      await expect.poll(sounds).toEqual([...resumedAudio, 'multiplier_wisp', 'multiplier_up_1'])
      expect(spins()).toBe(1)
    })
  })
}

// Created by AA-083. Modified by AA-104.
test('five Anglers keep distinct flights, meter steps and sounds through a turn', async ({ page }) => {
  const sounds = await watchTrigger(page)
  const spins = await serveFeature(page, startFeature('base_trigger_4'), 'free_five_wilds_line')
  // Callback created by AA-083. Modified by AA-104.
  await withFreshGame([], async url => {
    await page.goto(url)
    await continueFromTrigger(page, sounds)
    await checkHud(page, 'x1', '0/15', '$10.00')
    await page.keyboard.press('Tab')
    await page.clock.runFor(32)
    const first = page.waitForResponse('**/api/freespin')
    await page.clock.fastForward(450)
    await (await first).finished()
    await expect.poll(sounds).toEqual(resumedAudio)
    await page.clock.fastForward(2_600)
    await expect(page.getByRole('button', { name: 'Spin', exact: true })).toBeDisabled()
    await page.clock.fastForward(672)
    const wisp = 'multiplier_wisp'
    await expect.poll(sounds).toEqual([...resumedAudio, wisp, wisp, wisp])
    await expect(page).toHaveScreenshot('lures-five-landscape.png')
    // Turning takes another 160 ms. At 832 ms the first bump has started but the digit is still ×1.
    await rotate(page, 540, 960)
    const meter = page.locator('#lure-multiplier')
    await expect(meter).toHaveText('x1')
    for (let step = 1; step <= 5; step++) {
      await page.clock.fastForward(step === 1 ? 64 : 160)
      await expect(meter).toHaveText('x' + (step + 1))
      await expect(page.locator('#win-amount')).toHaveText('$10.00')
      // Text alone cannot catch an incoming orb obscuring a step on the canvas.
      await expect(page).toHaveScreenshot(`lures-meter-portrait-x${step + 1}.png`, {
        clip: { x: 42, y: 167, width: 146, height: 115 },
      })
    }
    await expect.poll(sounds).toEqual([
      ...resumedAudio, wisp, wisp, wisp, wisp, 'multiplier_up_1', wisp,
      'multiplier_up_2', 'multiplier_up_3', 'multiplier_up_4', 'multiplier_up_5',
    ])
    await page.clock.fastForward(500)
    await expect(meter).toHaveText('x6')
    await expect(page.locator('#free-spins-count')).toHaveText('1/15')
    expect(spins()).toBe(1)
  })
})

for (const { scenario, wilds, equation, tier, duration, halfway, total } of [
  { scenario: 'free_two_wilds_win', wilds: 2, equation: '$0.50 x3 = $1.50', tier: 'win_medium',
    duration: 900, halfway: '$2.75', total: '$3.50' },
  { scenario: 'free_three_wilds', wilds: 3, equation: '$0.25 x4 = $1.00', tier: 'win_medium',
    duration: 900, halfway: '$2.50', total: '$3.00' },
  { scenario: 'free_largest_screen', wilds: 5, equation: '$181.00 x6 = $1,086.00', tier: 'win_large',
    duration: 1_600, halfway: '$545.00', total: '$1,088.00' },
]) {
  // Created by AA-084. Modified by AA-104.
  test(`${scenario} shows the final multiplier before paying into the existing WIN`, async ({ page }) => {
    const sounds = await watchTrigger(page, true)
    const spins = await serveFeature(page, startFeature('base_trigger_3'), scenario)
    // Callback created by AA-084. Modified by AA-104.
    await withFreshGame([], async url => {
      await page.goto(url)
      await continueFromTrigger(page, sounds)
      await checkHud(page, 'x1', '0/10', '$2.00')
      await page.keyboard.press('Tab')
      await page.clock.runFor(32)
      const first = page.waitForResponse('**/api/freespin')
      await page.clock.fastForward(450)
      await (await first).finished()
      await expect.poll(sounds).toEqual(resumedAudio)
      await page.clock.fastForward(2_600)
      await expect(page.getByRole('button', { name: 'Spin', exact: true })).toBeDisabled()
      const meter = page.locator('#lure-multiplier')
      const win = page.locator('#win-amount')
      const message = page.locator('#spin-message')
      // Turn the phone with both orbs in flight. Stop a frame before the last number changes.
      const lastChange = 880 + (wilds - 1) * 160
      if (wilds === 2) {
        await page.clock.fastForward(512)
        await rotate(page, 540, 960)
        await page.clock.fastForward(lastChange - 672 - 16)
      } else await page.clock.fastForward(lastChange - 16)
      await expect(meter).toHaveText('x' + wilds)
      await expect(message).toHaveText('FREE SPIN 1 OF 10')
      await expect(win).toHaveText('$2.00')
      expect(await sounds()).not.toContain(tier)
      await page.clock.fastForward(32)
      await expect(meter).toHaveText('x' + (wilds + 1))
      await expect(message).toHaveText(equation)
      await expect.poll(sounds).toContain(tier)
      const played = await sounds()
      expect(played.indexOf('multiplier_up_' + wilds)).toBe(played.indexOf(tier) - 1)
      await page.clock.fastForward(320)
      if (wilds === 2) await expect(page).toHaveScreenshot('payout-two-portrait.png')
      if (wilds === 5) await expect(page).toHaveScreenshot('payout-largest-landscape.png')
      await page.clock.fastForward(880)
      const skip = page.getByRole('button', { name: 'Skip count' })
      await expect(skip).toBeEnabled()
      await expect(win).toHaveText('$2.00')
      await page.clock.fastForward(duration / 2)
      await expect(win).toHaveText(halfway)
      await expect(message).toHaveText(equation)
      if (wilds === 3) await skip.tap()
      else await page.clock.fastForward(duration / 2)
      await checkHud(page, 'x' + (wilds + 1), '1/10', total)
      await expect.poll(sounds).toContain('countup_end')
      expect(await sounds()).not.toContain('bigwin_start')
      await expect(page.locator('#balance-amount')).toHaveText('$1,249.00')
      expect(spins()).toBe(1)
    })
  })
}

for (const { scenario, extra, total, win } of [
  { scenario: 'free_retrigger', extra: 10, total: 20, win: '$9.50' },
  { scenario: 'free_retrigger_4', extra: 15, total: 25, win: '$33.50' },
  { scenario: 'free_retrigger_5', extra: 25, total: 35, win: '$153.50' },
]) {
  // Created by AA-085. Modified by AA-105.
  test(`+${extra} retrigger on spin ten pays first and keeps ×3 through a turn`, async ({ page }) => {
    const sounds = await watchTrigger(page, true)
    const spins = await serveFeature(page, withOneFreeSpinLeft(), scenario)
    // Callback created by AA-085. Modified by AA-105.
    await withFreshGame([], async url => {
      await page.goto(url)
      await acceptWelcome(page)
      await checkHud(page, 'x3', '9/10', '$3.50')
      const message = page.locator('#spin-message')
      const meter = page.locator('#lure-multiplier')
      const count = page.locator('#free-spins-count')
      await page.keyboard.press('Tab')
      await page.clock.runFor(32)
      const last = page.waitForResponse('**/api/freespin')
      await page.clock.fastForward(450)
      await (await last).finished()
      await expect(message).toHaveText('LAST FREE SPIN')
      await expect(page.getByRole('button', { name: 'STOP' })).toBeEnabled()
      await page.clock.fastForward(7_000)
      await expect(message).toContainText(' x3 = ')
      await page.clock.fastForward(1_200)
      await page.clock.fastForward(800)
      await expect(count).toHaveText('10/10')
      await expect(meter).toHaveText('x3')
      await expect(message).toContainText(' x3 = ')
      if (extra === 15) await page.getByRole('button', { name: 'Skip count' }).tap()
      else await page.clock.fastForward(800)
      await expect(page.locator('#win-amount')).toHaveText(win)
      await expect(message).toHaveText(`+${extra} FREE SPINS`)
      await expect(count).toHaveText(`10/${total}`)
      await expect(page.getByRole('button', { name: 'Spin', exact: true })).toBeDisabled()
      await expect.poll(sounds).toContain('countup_end')

      await page.clock.fastForward(680)
      expect(await sounds()).not.toContain('fs_retrigger')
      await page.clock.fastForward(40)
      await expect.poll(sounds).toContain('fs_retrigger')
      if (extra === 10) await expect(page).toHaveScreenshot('retrigger-ten-landscape.png')
      await rotate(page, 540, 960)
      if (extra === 25) await expect(page).toHaveScreenshot('retrigger-twenty-five-portrait.png')
      await page.keyboard.press('Space')
      await page.clock.fastForward(900)
      await expect(message).toHaveText(`+${extra} FREE SPINS`)
      await expect(meter).toHaveText('x3')
      await page.clock.fastForward(40)
      await checkHud(page, 'x3', `10/${total}`, win)
      await expect(message).toHaveText(`DEEP DIVE · ${extra} FREE SPINS PENDING`)
      const played = await sounds()
      // Callback created by AA-085.
      expect(played.filter(id => id === 'fs_retrigger')).toHaveLength(1)
      expect(played.indexOf('fs_retrigger')).toBeGreaterThan(played.indexOf('countup_end'))
      expect(played).not.toContain('fs_trigger')
      expect(played).not.toContain('bigwin_start')
      await page.clock.fastForward(420)
      expect(spins()).toBe(1)
      const next = page.waitForResponse('**/api/freespin')
      await page.clock.fastForward(50)
      await (await next).finished()
      expect(spins()).toBe(2)
      await expect(message).toHaveText(`FREE SPIN 11 OF ${total}`)
      await expect(count).toHaveText(`11/${total}`)
      await expect(meter).toHaveText('x3')
      await expect(page.locator('#balance-amount')).toHaveText('$1,249.00')
    })
  })
}

// Created by AA-104.
test('reloading a $2 trigger waits for Welcome Back and takes the first free spin without a second stake', async ({ page }, info) => {
  const sessions = createSessionStore()
  const player = sessions.open('practice-a')
  const writes = trackBalance(player)
  const sounds = await watchTrigger(page)
  const paths: string[] = []
  // Callback created by AA-104.
  page.on('request', request => {
    const path = new URL(request.url()).pathname
    if (path.startsWith('/api/')) paths.push(path)
  })
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  // Callback created by AA-104.
  await withFreshGame(['base_trigger_3', 'free_no_win_no_wild'], async url => {
    await page.goto(url)
    const spin = page.locator('#spin')
    const balance = page.locator('#balance-amount')
    const welcome = page.getByRole('dialog', { name: 'WELCOME BACK' })
    const intro = page.locator('#feature-intro')
    await expect(spin).toBeEnabled()
    await expect(welcome).toBeHidden()
    await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
    await page.locator('#bet-plus').click()
    const paid = page.waitForResponse('**/api/spin')
    await spin.click()
    const saved = await (await paid).json()
    expect(saved.round.freeSpins).toMatchObject({ played: 0, awarded: 10 })
    expect(writes).toEqual([124_800])

    // Reload after the server saved the trigger but before its first animation finished.
    await page.reload()
    await expect(welcome).toBeVisible()
    await expect(welcome).toContainText('Your free spins continue where you left off.')
    await expect(balance).toHaveText('$1,248.00')
    await expect(page.locator('#bet-amount')).toHaveText('$2.00')
    await expect(page.locator('#win-amount')).toHaveText('$4.00')
    await expect(spin).toBeDisabled()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Space')
    await page.clock.fastForward(60_000)
    await page.clock.runFor(32)
    await expect(welcome).toBeVisible()
    await expect(intro).toBeHidden()
    await expect(page.locator('#feature-readouts')).toBeHidden()
    await page.screenshot({ path: info.outputPath('welcome.jpg'), quality: 90 })
    await rotate(page, 667, 375)
    const proceed = welcome.getByRole('button', { name: 'CONTINUE' })
    // Fractional CSS pixels can give a fully visible button a ratio just below 1.
    await expect(proceed).toBeInViewport({ ratio: 0.999 })
    await page.screenshot({ path: info.outputPath('welcome-small.jpg'), quality: 90 })
    await rotate(page, 540, 960)
    await expect(welcome).toBeVisible()
    await page.screenshot({ path: info.outputPath('welcome-portrait.jpg'), quality: 90 })
    expect(paths).toEqual(['/api/init', '/api/spin', '/api/init'])

    await proceed.tap()
    await expect(welcome).toBeHidden()
    await expect(intro).toBeVisible()
    await expect(intro).toHaveAccessibleName('Deep Dive Free Spins · 10 FREE SPINS AWARDED · CONTINUE')
    await expect.poll(sounds).toEqual(['mus_base_loop'])
    await page.clock.fastForward(1_200)
    await page.clock.runFor(32)
    await page.screenshot({ path: info.outputPath('invitation.jpg'), quality: 90 })
    await intro.tap()
    await expect.poll(sounds).toEqual(['mus_base_loop', 'fs_intro_dive'])
    await page.clock.fastForward(1_800)
    await checkHud(page, 'x1', '0/10', '$4.00')
    await expect.poll(sounds).toEqual(resumedAudio)
    expect(player.round?.freeSpins?.played).toBe(0)
    const first = page.waitForResponse('**/api/freespin')
    await page.clock.fastForward(450)
    const reply = await (await first).json()
    expect(reply.round.id).toBe(saved.round.id)
    expect(reply.spin.index).toBe(1)
    expect(paths).toEqual(['/api/init', '/api/spin', '/api/init', '/api/freespin'])
    expect(writes).toEqual([124_800])
    await expect(balance).toHaveText('$1,248.00')
  }, sessions)
})

for (const { interruption, scenario, multiplier, total } of [
  { interruption: 'mid-spin', scenario: 'free_three_wilds', multiplier: 'x4', total: '$3.00' },
  { interruption: 'mid-collect', scenario: 'free_two_wilds_win', multiplier: 'x3', total: '$3.50' },
]) {
  // Created by AA-105.
  test(`resuming after a ${interruption} reload keeps the settled result until Continue`, async ({ page }, info) => {
    const sessions = createSessionStore()
    const player = sessions.open('practice-a')
    const trigger = startFeature('base_trigger_3')
    player.balance = trigger.balance
    player.round = trigger.round
    const roundId = player.round!.id
    const writes = trackBalance(player)
    const sounds = await watchTrigger(page, true)
    const paths: string[] = []
    // Callback created by AA-105.
    page.on('request', request => {
      const path = new URL(request.url()).pathname
      if (path.startsWith('/api/')) paths.push(path)
    })
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
    await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
    // Callback created by AA-105.
    await withFreshGame([scenario, 'free_no_win_no_wild'], async url => {
      await page.goto(url)
      await continueFromTrigger(page, sounds)
      const first = page.waitForResponse('**/api/freespin')
      await page.clock.fastForward(450)
      const settled = await (await first).json()
      expect(settled.spin.index).toBe(1)
      expect(player.round?.spins.at(-1)).toEqual(settled.spin)
      const meter = page.locator('#lure-multiplier')
      const win = page.locator('#win-amount')
      if (interruption === 'mid-collect') {
        await page.clock.fastForward(2_600)
        await page.clock.fastForward(512)
        await rotate(page, 540, 960)
        await page.clock.fastForward(272)
        await expect(meter).toHaveText('x2')
        await expect.poll(sounds).toEqual([
          ...resumedAudio, 'multiplier_wisp', 'multiplier_wisp', 'multiplier_up_1',
        ])
      } else {
        await page.clock.runFor(416)
        await expect(page.getByRole('button', { name: 'STOP' })).toBeEnabled()
        await expect(meter).toHaveText('x1')
      }
      await expect(win).toHaveText('$2.00')
      await page.screenshot({ path: info.outputPath('interrupted.jpg'), quality: 90 })

      await page.reload()
      const welcome = page.getByRole('dialog', { name: 'WELCOME BACK' })
      await expect(welcome).toBeVisible()
      await page.clock.fastForward(60_000)
      await page.clock.runFor(32)
      await expect(welcome).toBeVisible()
      await expect(page.locator('#feature-intro')).toBeHidden()
      await expect(page.locator('#free-spins-count')).toHaveText('1/10')
      await expect(meter).toHaveText(multiplier)
      await expect(win).toHaveText(total)
      await expect(page.locator('#balance-amount')).toHaveText('$1,249.00')
      await expect(page.locator('#spin')).toBeDisabled()
      await page.screenshot({ path: info.outputPath('welcome.jpg'), quality: 90 })
      expect(paths).toEqual(['/api/init', '/api/freespin', '/api/init'])

      await acceptWelcome(page)
      await expect.poll(sounds).toEqual(['mus_freespins_loop'])
      await page.clock.runFor(32)
      await checkHud(page, multiplier, '1/10', total)
      await page.screenshot({ path: info.outputPath('settled.jpg'), quality: 90 })
      // Leave a full frame on either side of the delay. The motion clock tests pin 449/450 ms.
      await page.clock.fastForward(368)
      expect(player.round?.freeSpins?.played).toBe(1)
      const second = page.waitForResponse('**/api/freespin')
      await page.clock.fastForward(96)
      const response = await second
      expect(response.request().postDataJSON().roundId).toBe(roundId)
      const reply = await response.json()
      expect(reply.spin.index).toBe(2)
      expect(reply.round.totalWin).toBe(settled.round.totalWin)
      expect(reply.round.freeSpins.multiplier).toBe(settled.round.freeSpins.multiplier)
      expect(paths).toEqual(['/api/init', '/api/freespin', '/api/init', '/api/freespin'])
      expect(writes).toEqual([])
    }, sessions)
  })
}

for (const { id, count, win, award, portrait } of [
  { id: 'base_trigger_3', count: 3, win: '$2.00', award: 10, portrait: false },
  { id: 'base_trigger_3_early', count: 3, win: '$2.00', award: 10, portrait: true },
  { id: 'base_trigger_4', count: 4, win: '$10.00', award: 15, portrait: true },
  { id: 'base_trigger_5', count: 5, win: '$50.00', award: 25, portrait: false },
]) {
  // Created by AA-077. Modified by AA-078, AA-079, AA-080, AA-081, AA-084.
  test(`${id} plays one trigger and dives after awarding ${award} spins with paid controls locked`, async ({ page }, info) => {
    const sounds = await watchTrigger(page)
    const trigger = ['mus_base_loop', 'fs_trigger']
    const dive = [...trigger, 'fs_intro_dive']
    const deep = [...dive, 'stop mus_base_loop', 'mus_freespins_loop']
    const lastReel = id === 'base_trigger_3'
    // Hold just one file at a time. Either file on its own must keep the dive waiting.
    const slow = lastReel ? 'bg_freespins_landscape.webp' : id === 'base_trigger_3_early' ? 'mus_freespins_loop.ogg' : null
    let held: Route | undefined
    if (slow) {
      // Callback created by AA-079.
      await page.route('**/' + slow, route => { held = route })
    }
    const levels = await watchIntroMusic(page)
    if (portrait) await page.setViewportSize({ width: 540, height: 960 })
    let requests = 0
    let freeRequests = 0
    // Callback created by AA-077. Modified by AA-081.
    page.on('request', request => {
      if (request.url().endsWith('/api/spin')) requests++
      if (request.url().endsWith('/api/freespin')) freeRequests++
    })
    // Callback created by AA-077. Modified by AA-078, AA-079, AA-080, AA-081, AA-084.
    await withFreshGame([id, 'free_no_win_no_wild', 'free_tease'], async url => {
      await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
      await page.goto(url)
      const spin = page.getByRole('button', { name: 'Spin', exact: true })
      const message = page.locator('#spin-message')
      const intro = page.getByRole('button', { name: `Deep Dive Free Spins · ${award} FREE SPINS AWARDED · CONTINUE` })
      await expect(spin).toBeEnabled()
      await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
      const audio = page.waitForResponse(new URL('/assets/audio/sfx/fs_trigger.ogg', url).href)
      const result = page.waitForResponse('**/api/spin')
      await spin.click()
      await (await result).finished()
      expect((await audio).ok()).toBe(true)
      await expect.poll(sounds).toEqual(['mus_base_loop'])
      // Even three early Scatters must wait for the last two reels.
      await page.clock.fastForward(2_400)
      await expect(message).toHaveText('GOOD LUCK!')
      await page.clock.fastForward(4_600)
      await page.clock.fastForward(1_200)
      const pay = `${count} SCATTERS PAY ${win}`
      await expect(message).toHaveText(pay)
      await expect(page.getByRole('status', { name: 'WIN' })).toHaveText(win)
      for (const name of ['Spin', 'Decrease bet', 'Increase bet', 'Turbo']) {
        await expect(page.getByRole('button', { name, exact: true })).toBeDisabled()
      }
      await page.keyboard.press('Space')
      await page.clock.fastForward(650)
      expect(await sounds()).toEqual(['mus_base_loop'])
      await page.clock.fastForward(50)
      await expect.poll(sounds).toEqual(trigger)
      await page.screenshot({ path: info.outputPath('pulse.jpg'), quality: 90 })
      await page.clock.fastForward(1_450)
      await expect(message).toHaveText(pay)
      await expect(intro).toBeHidden()
      await page.clock.fastForward(50)
      await expect(intro).toBeVisible()
      await expect(intro).toBeDisabled()
      await expect.poll(levels).toEqual([0.4])
      await page.clock.fastForward(1_100)
      await page.touchscreen.tap(270, 420)
      await page.clock.fastForward(100)
      await expect(intro).toBeEnabled()
      await expect(spin).toBeDisabled()
      // The button's accessible name and the gold digits on the canvas must agree.
      if (id !== 'base_trigger_3_early') {
        const clip = portrait
          ? { x: 40, y: 290, width: 460, height: 300 }
          : { x: 208, y: 90, width: 544, height: 360 }
        await expect(page).toHaveScreenshot(`intro-${award}.png`, { clip })
      }
      await page.screenshot({ path: info.outputPath('intro.jpg'), quality: 90 })
      if (count === 4) {
        await rotate(page, 960, 540)
        await expect(intro).toBeEnabled()
        await page.touchscreen.tap(480, 270)
      } else if (count === 3 && !portrait) {
        await intro.press('Enter')
      } else {
        await page.clock.fastForward(2_750)
        await expect(intro).toBeVisible()
        await page.clock.fastForward(50)
      }
      await expect(intro).toBeHidden()
      await expect.poll(levels).toEqual([0.4, 1])
      if (slow) {
        // Callback created by AA-079.
        await expect.poll(() => Boolean(held)).toBe(true)
        await page.clock.fastForward(2_000)
        expect(await sounds()).toEqual(trigger)
        await expect(message).toBeEmpty()
        if (lastReel) await expect(page).toHaveScreenshot('dive-waiting.png')
        await held!.continue()
      }
      await expect.poll(sounds).toEqual(dive)
      await page.clock.fastForward(400)
      await page.screenshot({ path: info.outputPath('diving.jpg'), quality: 90 })
      await page.clock.fastForward(350)
      expect(await sounds()).toEqual(dive)
      await expect(page.getByRole('status', { name: 'LURE MULTIPLIER' })).toBeHidden()
      await page.clock.fastForward(50)
      await expect.poll(sounds).toEqual(deep)
      if (lastReel) await expect(page).toHaveScreenshot('dive-covered.png')
      await expect(message).toBeEmpty()
      await page.clock.fastForward(1_000)
      await expect(message).toHaveText(`DEEP DIVE · ${award} FREE SPINS PENDING`)
      await page.clock.fastForward(32)
      await page.screenshot({ path: info.outputPath('pending.jpg'), quality: 90 })
      await checkHud(page, 'x1', '0/' + award, win)
      if (lastReel || count === 4) {
        if (count === 4) await expect(page).toHaveScreenshot('hud-trigger-landscape.png')
        await rotate(page, 540, 960)
        await checkHud(page, 'x1', '0/' + award, win)
        if (count === 4) await expect(page).toHaveScreenshot('hud-trigger-portrait.png')
      }
      await page.keyboard.press('Space')
      expect(freeRequests).toBe(0)
      const first = page.waitForResponse('**/api/freespin')
      await page.clock.fastForward(450)
      const blank = await (await first).json()
      expect(blank.spin.type).toBe('free')
      expect(blank.spin.win).toBe(0)
      expect(blank.round.id).toBe((await (await result).json()).round.id)
      await expect(message).toHaveText(`FREE SPIN 1 OF ${award}`)
      await expect(page.locator('#free-spins-count')).toHaveText('1/' + award)
      await expect(page.getByRole('button', { name: 'STOP' })).toBeEnabled()
      await page.clock.fastForward(2_400)
      await checkHud(page, 'x1', '1/' + award, win)
      expect(freeRequests).toBe(1)
      if (count === 4) {
        const second = page.waitForResponse('**/api/freespin')
        await page.clock.fastForward(450)
        const tease = await (await second).json()
        expect(tease.spin.scatterPositions).toHaveLength(2)
        await expect(message).toHaveText('FREE SPIN 2 OF 15')
        await page.clock.fastForward(2_400)
        await expect(page.getByRole('button', { name: 'STOP' })).toBeEnabled()
        await page.screenshot({ path: info.outputPath('free-tease.jpg'), quality: 90 })
        await page.clock.fastForward(3_000)
        await expect(spin).toBeDisabled()
        await page.clock.fastForward(1_200)
        await expect(page.getByRole('button', { name: 'Skip count' })).toBeEnabled()
        await expect(message).toHaveText('$2.75 x1 = $2.75')
        await expect(page.locator('#win-amount')).toHaveText('$10.00')
        await page.clock.fastForward(900)
        await checkHud(page, 'x1', '2/15', '$12.75')
        expect(freeRequests).toBe(2)
      }
      expect(await levels()).toEqual([0.4, 1])
      await expect(spin).toBeDisabled()
      await expect(page.locator('#balance-amount')).toHaveText('$1,249.00')
      expect(await sounds()).toEqual(deep)
      expect(requests).toBe(1)
    })
  })
}

for (const format of ['ogg', 'm4a']) {
  // Created by AA-086. Modified by AA-105.
  test(`one round celebration precedes the total panel with ${format} audio`, async ({ page }) => {
    const session = startFeature('base_trigger_3')
    for (let turn = 1; turn <= 9; turn++) playFeatureTurn(session, session.round!.id, 'free_no_win_no_wild')
    const sounds = await watchTrigger(page, true)
    const spins = await serveFeature(page, session, 'free_largest_screen')
    // Callback created by AA-086.
    if (format === 'm4a') await page.route('**/fs_total_win.ogg', route => route.fulfill({ status: 404 }))
    // Callback created by AA-086. Modified by AA-105.
    await withFreshGame([], async url => {
      await page.goto(url)
      const clip = page.waitForResponse(new URL('/assets/audio/sfx/fs_total_win.' + format, url).href)
      await acceptWelcome(page)
      await checkHud(page, 'x1', '9/10', '$2.00')
      expect((await clip).ok()).toBe(true)
      const last = page.waitForResponse('**/api/freespin')
      await page.clock.fastForward(450)
      await (await last).finished()
      await expect(page.getByRole('button', { name: 'STOP' })).toBeEnabled()
      await page.clock.fastForward(2_600)
      await page.clock.fastForward(1_536)
      await expect(page.locator('#spin-message')).toHaveText('$181.00 x6 = $1,086.00')
      await page.clock.fastForward(1_200)
      await page.clock.fastForward(1_600)
      const summary = page.locator('#feature-outro')
      await expect(page.locator('#big-win-skip')).toBeVisible()
      await expect(summary).toBeHidden()
      await page.clock.fastForward(300)
      await expect.poll(sounds).toContain('bigwin_start')
      await expect(page.locator('#win-amount')).toHaveText('$1,088.00')
      await page.clock.fastForward(12_700)
      await expect.poll(sounds).toContain('bigwin_end')
      await expect(summary).toBeHidden()
      await page.clock.fastForward(3_300)
      await expect(summary).toBeVisible()
      await expect(page.locator('#outro-title')).toHaveText('TOTAL WIN')
      await expect(page.locator('#outro-amount')).toHaveText('$1,088.00')
      await expect(page.locator('#outro-caption')).toHaveText('IN 10 FREE SPINS')
      await expect.poll(sounds).toContain('fs_total_win')
      // Callback created by AA-086.
      expect((await sounds()).filter(id => ['bigwin_start', 'bigwin_end', 'fs_total_win'].includes(id)))
        .toEqual(['bigwin_start', 'bigwin_end', 'fs_total_win'])
      await page.clock.runFor(32)
      if (format === 'ogg') await expect(page).toHaveScreenshot('outro-total-landscape.png')
      await rotate(page, 540, 960)
      if (format === 'm4a') await expect(page).toHaveScreenshot('outro-total-portrait.png')
      await expect(page.locator('#outro-amount')).toHaveText('$1,088.00')
      await expect(page.locator('#spin')).toBeDisabled()
      expect(spins()).toBe(1)
    })
  })
}

for (const { round, scenario, count, format } of [
  { round: 4, scenario: 'free_five_wilds_line', count: 3, format: 'ogg' },
  { round: 5, scenario: 'free_retrigger_5', count: 7, format: 'm4a' },
] as const) {
  // Created by AA-087. Modified by AA-105.
  test(`capped round ${round} holds EPIC once before the summary`, async ({ page }) => {
    const sounds = await watchTrigger(page, true)
    const spins = await serveFeature(page, withCapPending(round), scenario)
    // Callback created by AA-087.
    if (format === 'm4a') await page.route('**/max_win.ogg', route => route.fulfill({ status: 404 }))
    // Callback created by AA-087. Modified by AA-105.
    await withFreshGame([], async url => {
      await page.goto(url)
      const clip = page.waitForResponse(new URL('/assets/audio/sfx/max_win.' + format, url).href)
      await acceptWelcome(page)
      await expect(page.locator('#free-spins-count')).toHaveText((count - 1) + '/10')
      expect((await clip).ok()).toBe(true)
      const last = page.waitForResponse('**/api/freespin')
      await page.clock.fastForward(450)
      await (await last).finished()
      await expect(page.getByRole('button', { name: 'STOP' })).toBeEnabled()
      await page.clock.fastForward(7_000)
      if (round === 4) await page.clock.fastForward(1_536)
      const message = page.locator('#spin-message')
      const summary = page.locator('#feature-outro')
      await expect(message).toHaveText('MAXIMUM WIN REACHED')
      await expect(page.locator('#lure-multiplier')).toHaveText(round === 4 ? 'x16' : 'x15')
      await page.clock.fastForward(1_200)
      await page.clock.fastForward(1_600)
      await expect(page.locator('#win-amount')).toHaveText('$5,000.00')
      await expect.poll(sounds).toContain('max_win')
      await expect(page.locator('#big-win-skip')).toBeHidden()
      await page.clock.fastForward(1_000)
      if (round === 5) await expect(page).toHaveScreenshot('maximum-epic.png')
      await page.clock.fastForward(1_980)
      await expect(summary).toBeHidden()
      await expect(message).toHaveText('MAXIMUM WIN REACHED')
      await page.clock.fastForward(40)
      await expect(summary).toBeVisible()
      await expect(page.locator('#outro-amount')).toHaveText('$5,000.00')
      await expect(page.locator('#outro-caption')).toHaveText(`IN ${count} FREE SPINS`)
      await expect.poll(sounds).toContain('fs_total_win')
      // Callback created by AA-087.
      expect((await sounds()).filter(id => ['fs_retrigger', 'max_win', 'bigwin_start', 'fs_total_win'].includes(id)))
        .toEqual(['max_win', 'fs_total_win'])
      expect(spins()).toBe(1)
    })
  })
}

for (const format of ['ogg', 'm4a']) {
  // Created by AA-088. Modified by AA-105.
  test(`the ${format} surface waits for one acknowledgement before returning to paid play`, async ({ page }) => {
    const session = withOneFreeSpinLeft()
    const roundId = session.round!.id
    const sounds = await watchTrigger(page)
    const spins = await serveFeature(page, session, 'free_no_win_no_wild')
    const replies: Route[] = []
    // Callback created by AA-088.
    await page.route('**/api/ack', route => { replies.push(route) })
    // Callback created by AA-088.
    if (format === 'm4a') await page.route('**/fs_outro_surface.ogg', route => route.fulfill({ status: 404 }))
    // Callback created by AA-088. Modified by AA-105.
    await withFreshGame([], async url => {
      await page.goto(url)
      const clip = page.waitForResponse(new URL('/assets/audio/sfx/fs_outro_surface.' + format, url).href)
      await acceptWelcome(page)
      await checkHud(page, 'x3', '9/10', '$3.50')
      expect((await clip).ok()).toBe(true)
      await expect.poll(sounds).toContain('mus_freespins_loop')
      const last = page.waitForResponse('**/api/freespin')
      await page.clock.fastForward(450)
      await (await last).finished()
      await expect(page.getByRole('button', { name: 'STOP' })).toBeEnabled()
      await page.clock.fastForward(2_600)
      const summary = page.locator('#feature-outro')
      const spin = page.getByRole('button', { name: 'Spin', exact: true })
      const balance = page.locator('#balance-amount')
      await expect(summary).toBeVisible()
      await expect.poll(sounds).toContain('fs_total_win')
      if (format === 'ogg') {
        await page.clock.fastForward(1_480)
        await page.touchscreen.tap(480, 270)
        await expect(summary).toBeDisabled()
        expect(replies).toHaveLength(0)
        await page.clock.fastForward(40)
        await expect(page.locator('#outro-continue')).toBeVisible()
        await expect(page).toHaveScreenshot('outro-continue.png')
        await summary.tap()
      } else {
        await page.clock.fastForward(4_980)
        await expect(summary).toBeEnabled()
        expect(replies).toHaveLength(0)
        await page.clock.fastForward(40)
      }
      await expect(summary).toBeHidden()
      // Callback created by AA-088.
      await expect.poll(() => replies.length).toBe(1)
      const body = replies[0].request().postDataJSON()
      expect(body).toEqual({ sessionId: session.sessionId, requestId: expect.any(String), roundId })
      await page.clock.fastForward(6_000)
      await page.keyboard.press('Space')
      await expect(spin).toBeDisabled()
      await expect(balance).toHaveText('$1,249.00')
      expect(await sounds()).toEqual(['mus_freespins_loop', 'fs_total_win', 'stop fs_total_win'])
      expect(session.balance).toBe(125_250)
      await replies[0].fulfill({ json: { requestId: body.requestId, balance: session.balance } })
      await expect.poll(sounds).toContain('fs_outro_surface')
      await page.clock.fastForward(780)
      await expect(page.locator('#feature-readouts')).toBeVisible()
      await page.clock.fastForward(40)
      await expect(page.locator('#feature-readouts')).toBeHidden()
      await expect.poll(sounds).toContain('mus_base_loop')
      await expect(balance).toHaveText('$1,249.00')
      await expect(spin).toBeDisabled()
      await page.clock.fastForward(1_000)
      await expect(balance).toHaveText('$1,252.50')
      await expect(spin).toBeEnabled()
      await page.clock.fastForward(6_000)
      expect((await sounds()).slice(3)).toEqual([
        'fs_outro_surface', 'stop mus_freespins_loop', 'mus_base_loop', 'stop fs_outro_surface',
      ])
      expect(spins()).toBe(1)
      expect(replies).toHaveLength(1)
    })
  })
}

type DiveReading = { meter: string, count: string, win: string, message: string, balance: string }

/** Created by AA-089. */
async function readDive(page: Page): Promise<DiveReading> {
  // Read all five values on the same paused frame.
  // Callback created by AA-089.
  return page.evaluate(() => ({
    meter: document.getElementById('lure-multiplier')!.textContent!,
    count: document.getElementById('free-spins-count')!.textContent!,
    win: document.getElementById('win-amount')!.textContent!,
    message: document.getElementById('spin-message')!.textContent!,
    balance: document.getElementById('balance-amount')!.textContent!,
  }))
}

// Created by AA-089.
test('a complete Deep Dive carries the meter through the retrigger and pays once', async ({ page }, info) => {
  test.setTimeout(90_000)
  const sounds = await watchTrigger(page)
  const calls: string[] = []
  // Callback created by AA-089.
  page.on('request', request => {
    const turn = request.url().match(/\/api\/(spin|freespin|ack)$/)
    if (turn) calls.push(turn[1])
  })
  const history: (DiveReading & { step: string })[] = []

  /** Created by AA-089. */
  async function observe(step: string, meter: string, count: string, win: string, message: string) {
    const actual = await readDive(page)
    history.push({ step, ...actual })
    expect(actual, step).toEqual({ meter, count, win, message, balance: '$1,249.00' })
  }

  /** Created by AA-089. */
  async function play(url: string) {
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
    await page.goto(url)
    const spin = page.getByRole('button', { name: 'Spin', exact: true })
    const balance = page.locator('#balance-amount')
    const message = page.locator('#spin-message')
    const panel = page.locator('#feature-outro')
    await expect(spin).toBeEnabled()
    await expect(balance).toHaveText('$1,250.00')
    await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
    const trigger = page.waitForResponse('**/api/spin')
    await spin.click()
    const paid = await (await trigger).json()
    expect(paid.spin).toMatchObject({ type: 'base', win: 200, freeSpinsAwarded: 10 })
    await page.clock.fastForward(7_000)
    await page.clock.fastForward(1_200)
    await expect(message).toHaveText('3 SCATTERS PAY $2.00')
    await page.clock.fastForward(2_200)
    const intro = page.locator('#feature-intro')
    await expect(intro).toHaveAccessibleName(/10 FREE SPINS AWARDED/)
    await page.clock.fastForward(1_200)
    await intro.press('Enter')
    await expect.poll(sounds).toContain('fs_intro_dive')
    await page.clock.fastForward(1_800)
    await observe('initial award', 'x1', '0/10', '$2.00', 'DEEP DIVE · 10 FREE SPINS PENDING')

    /** Created by AA-089. */
    async function freeSpin(index: number) {
      const turn = page.waitForResponse('**/api/freespin')
      await page.clock.fastForward(450)
      const reply = await (await turn).json()
      expect(reply, 'free spin ' + index).toMatchObject({ spin: { index, type: 'free' }, round: { id: paid.round.id } })
      await expect(page.getByRole('button', { name: 'STOP' })).toBeEnabled()
      await page.clock.fastForward(7_000)
      await expect(spin, 'settled spin ' + index).toBeDisabled()
      return reply
    }

    await freeSpin(1)
    await page.clock.fastForward(896)
    await observe('spin 1, losing Wild', 'x2', '1/10', '$2.00', 'DEEP DIVE · 9 FREE SPINS PENDING')

    await freeSpin(2)
    // The first meter change is at 880 ms. Take a frame after it, then follow the 160 ms stagger.
    await page.clock.fastForward(896)
    await observe('spin 2, first Wild', 'x3', '2/10', '$2.00', 'FREE SPIN 2 OF 10')
    await expect(page).toHaveScreenshot('dive-first-wild.png')
    await page.clock.fastForward(160)
    await observe('spin 2, second Wild', 'x4', '2/10', '$2.00', '$0.50 x4 = $2.00')
    await expect(page).toHaveScreenshot('dive-meter-ready.png')
    await page.clock.fastForward(1_200)
    await page.clock.fastForward(900)
    await observe('spin 2, paid line', 'x4', '2/10', '$4.00', 'DEEP DIVE · 8 FREE SPINS PENDING')
    await expect(page).toHaveScreenshot('dive-win-counted.png')

    await freeSpin(3)
    await observe('spin 3, Scatters', 'x4', '3/10', '$4.00', '$2.00 x4 = $8.00')
    await page.clock.fastForward(1_200)
    await page.clock.fastForward(1_600)
    await observe('spin 3, retrigger', 'x4', '3/20', '$12.00', '+10 FREE SPINS')
    await page.clock.fastForward(1_800)
    for (let index = 4; index < 20; index++) {
      await freeSpin(index)
      const left = index === 19 ? '1 FREE SPIN' : (20 - index) + ' FREE SPINS'
      await observe('blank spin ' + index, 'x4', index + '/20', '$12.00', 'DEEP DIVE · ' + left + ' PENDING')
    }

    const last = await freeSpin(20)
    expect(last).toMatchObject({ round: { totalWin: 1_500, complete: true }, spin: { win: 300 } })
    await page.clock.fastForward(896)
    await observe('spin 20, first Wild', 'x5', '20/20', '$12.00', 'LAST FREE SPIN')
    await page.clock.fastForward(160)
    await observe('spin 20, second Wild', 'x6', '20/20', '$12.00', '$0.50 x6 = $3.00')
    await page.clock.fastForward(1_200)
    await page.clock.fastForward(900)
    await observe('spin 20, paid line', 'x6', '20/20', '$15.00', 'YOU WON $15.00')
    await expect(panel).toBeVisible()
    await expect(page.locator('#outro-amount')).toHaveText('$15.00')
    await expect(page.locator('#outro-caption')).toHaveText('IN 20 FREE SPINS')
    await expect(balance).toHaveText('$1,249.00')
    await expect(spin).toBeDisabled()
    const ack = page.waitForResponse('**/api/ack')
    await page.clock.fastForward(1_520)
    await panel.tap()
    const confirmation = await (await ack).json()
    expect(confirmation.balance).toBe(126_400)
    expect(confirmation.balance).toBe(last.balance)
    await expect.poll(sounds).toContain('fs_outro_surface')
    await page.clock.fastForward(1_800)
    const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
    await expect(balance).toHaveText(dollars.format(confirmation.balance / 100))
    await expect(page.locator('#feature-readouts')).toBeHidden()
    await expect(spin).toBeEnabled()
    const next = page.waitForResponse('**/api/spin')
    await spin.click()
    expect(await (await next).json()).toMatchObject({ spin: { type: 'base', win: 0 }, balance: 126_300 })
    await page.clock.fastForward(7_000)
    await expect(balance).toHaveText('$1,263.00')
    await expect(page.locator('#win-amount')).toHaveText('$0.00')
    await expect(spin).toBeEnabled()
    expect(calls).toEqual(['spin', ...Array<string>(20).fill('freespin'), 'ack', 'spin'])
  }

  try {
    await withFreshGame(completeDive, play)
  } finally {
    await info.attach('Deep Dive screens', { body: JSON.stringify(history, null, 2), contentType: 'application/json' })
  }
})
