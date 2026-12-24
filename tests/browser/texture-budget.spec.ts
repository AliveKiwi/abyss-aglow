import { writeFile } from 'node:fs/promises'
import { devices, expect, test } from '@playwright/test'
import { baseArtwork, symbolArt } from '../../src/client/app/assets'
import math from '../../src/game-data/abyss-aglow.math.json' with { type: 'json' }
import { phoneTextureLimit, readTexture, textureBudget, type TextureChange } from '../../tools/texture-budget'
import { watchTrigger } from './audio'
import { withFreshGame } from './game'
import { watchGame } from './soak-frames'

const phone = 'Pixel 5'
test.use(devices[phone])

declare global {
  interface Window {
    textureChanges: TextureChange[]
    unsupportedTextures: string[]
  }
}

/** Observe Pixi's RGBA8 allocations without retaining the textures themselves. Created by AA-116. */
function watchUploads() {
  const ids = new WeakMap<WebGLTexture, string>()
  let next = 0
  window.textureChanges = []
  window.unsupportedTextures = []
  const proto = WebGL2RenderingContext.prototype
  proto.texImage2D = new Proxy(proto.texImage2D, {
    /** Created by AA-116. */
    apply(upload, gl: WebGL2RenderingContext, args) {
      const value = Reflect.apply(upload, gl, args)
      const texture = gl.getParameter(gl.TEXTURE_BINDING_2D)
      const [target, level, format] = args
      const type = args.length === 6 ? args[4] : args[7]
      if (!texture || target !== gl.TEXTURE_2D || level !== 0 ||
          (format !== gl.RGBA && format !== gl.RGBA8) || type !== gl.UNSIGNED_BYTE) {
        window.unsupportedTextures.push(`texImage2D target ${target}, level ${level}, format ${format}, type ${type}`)
        return value
      }
      const id = ids.get(texture) ?? String(++next)
      ids.set(texture, id)
      // WebGL accepts either a source image or explicit storage dimensions.
      const [width, height] = args.length === 6 ? [args[5].width, args[5].height] : [args[3], args[4]]
      window.textureChanges.push({ id, width, height })
      return value
    },
  })
  proto.deleteTexture = new Proxy(proto.deleteTexture, {
    /** Created by AA-116. */
    apply(remove, gl, args) {
      const id = ids.get(args[0])
      if (id) window.textureChanges.push({ id, released: true })
      return Reflect.apply(remove, gl, args)
    },
  })
  // Fail visibly if the renderer starts allocating other storage or additional mip levels.
  for (const name of ['texStorage2D', 'generateMipmap', 'compressedTexImage2D', 'texImage3D', 'texStorage3D'] as const) {
    Reflect.set(proto, name, new Proxy(proto[name], {
      /** Created by AA-116. */
      apply(method, gl, args) {
        window.unsupportedTextures.push(name)
        return Reflect.apply(method, gl, args)
      },
    }))
  }
}

// Created by AA-118.
test('a Turbo spin after a quiet minute reuses symbols, anticipation glow and win frames', async ({ page }) => {
  await page.addInitScript(watchUploads)
  await page.addInitScript(watchGame)
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
  // Callback created by AA-118.
  await withFreshGame(['base_tease_34'], async url => {
    await page.goto(url)
    const spin = page.locator('#spin')
    await expect(spin).toBeEnabled()
    await page.locator('#turbo').tap()
    await page.clock.fastForward(90_000)
    // Simulate the resource sweep that runs between spins in a long session.
    // Callback created by AA-118.
    await page.evaluate(() => {
      window.renderApp.renderer.gc.run()
      window.textureChanges.length = 0
    })
    const paid = page.waitForResponse('**/api/spin')
    await spin.tap()
    await (await paid).finished()
    // The fourth stop at 650 ms starts the hold on reel five.
    await page.clock.runFor(800)
    // Callback created by AA-118.
    expect(await page.evaluate(() =>
      window.renderApp.stage.getChildByLabel('anticipationGlow', true)!.visible)).toBe(true)
    await page.clock.fastForward(1_900)
    await page.clock.runFor(64)
    // Callback created by AA-118.
    const result = await page.evaluate(() => ({
      // Callback created by AA-118.
      lit: window.renderApp.stage.getChildByLabel('winFrames', true)!.children.some(cell => cell.visible),
      changes: window.textureChanges, unsupported: window.unsupportedTextures,
    }))
    expect(result.lit).toBe(true)
    expect(result.unsupported).toEqual([])
    // Pixi also allocates a one-pixel texture. Only the larger images are game artwork.
    // Callback created by AA-118.
    expect(result.changes.filter(change => 'width' in change && change.width > 1)).toEqual([])
  })
})

// Created by AA-116. Modified by AA-118.
test('portrait retains the reels through a Deep Dive and EPIC win below 128 MB', async ({ page, browser }, info) => {
  const images = new Set<string>()
  // Measure the same art two ways. Each counter retains its own live IDs through all three scenes.
  const decoded = textureBudget()
  const webgl = textureBudget()
  const scenes: Awaited<ReturnType<typeof capture>>[] = []
  await page.addInitScript(watchUploads)
  // Callback created by AA-116.
  page.context().on('response', response => {
    const path = new URL(response.url()).pathname
    if (response.ok() && /\.(png|webp)$/.test(path)) images.add(path)
  })
  const sounds = await watchTrigger(page)
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))

  /** Created by AA-116. */
  async function capture(name: string, witness: string) {
    await page.clock.runFor(32)
    await page.screenshot({ path: info.outputPath(name + '.png'), scale: 'css' })
    // Callback created by AA-116.
    const { changes, unsupported } = await page.evaluate(() => ({
      changes: window.textureChanges.splice(0), unsupported: window.unsupportedTextures,
    }))
    expect(unsupported).toEqual([])
    // An empty trace must never pass as a zero-byte scene. Check one known upload in each phase.
    expect(images.has(witness), witness).toBe(true)
    const { width, height } = readTexture(witness)
    expect(changes).toContainEqual(expect.objectContaining({ width, height }))
    const gpu = webgl(name, changes)
    const paths = [...images].sort()
    images.clear()
    const files = decoded(name, paths.map(readTexture))
    console.log(`${name}: ${files.count} images, ${files.bytes} decoded bytes, ${gpu.peakBytes} peak WebGL bytes`)
    return { name, files, gpu, paths, changes }
  }

  const spins = ['base_tease_12', 'base_trigger_3', ...Array<string>(9).fill('free_no_win_no_wild'), 'free_largest_screen']
  // Callback created by AA-116. Modified by AA-118.
  await withFreshGame(spins, async url => {
    await page.goto(url)
    const spin = page.locator('#spin')
    const intro = page.locator('#feature-intro')

    /** Created by AA-116. */
    async function paidSpin() {
      const paid = page.waitForResponse('**/api/spin')
      await spin.tap()
      await (await paid).finished()
      await page.clock.fastForward(600)
      await page.clock.fastForward(7_000)
      await page.clock.fastForward(1_200)
    }

    await expect(spin).toBeEnabled()
    // The first frame of a spin must not have to upload the symbols it just picked.
    const { width, height } = readTexture(symbolArt(math.symbols[0].asset))
    // Callback created by AA-118.
    const uploads = await page.evaluate(() => window.textureChanges)
    // Callback created by AA-118.
    const symbols = uploads.filter(t => 'width' in t && t.width === width && t.height === height)
    expect(symbols).toHaveLength(2 * math.symbols.length)
    await paidSpin()
    await expect(spin).toBeEnabled()
    expect([...images]).toEqual(expect.arrayContaining(Object.values(baseArtwork)))
    scenes.push(await capture('base', baseArtwork.portraitBackground))

    await paidSpin()
    await page.clock.fastForward(2_200)
    await expect(intro).toBeVisible()
    await page.clock.fastForward(1_200)
    await intro.tap()
    await expect.poll(sounds).toContain('fs_intro_dive')
    await page.clock.fastForward(900)
    await page.clock.fastForward(900)
    await expect.poll(sounds).toContain('mus_freespins_loop')
    for (let turn = 1; turn <= 10; turn++) {
      const reply = page.waitForResponse('**/api/freespin')
      await page.clock.fastForward(450)
      await (await reply).finished()
      await page.clock.fastForward(2_600)
    }
    await page.clock.fastForward(1_536)
    await expect(page.locator('#lure-multiplier')).toHaveText('x6')
    await expect(page.locator('#free-spins-count')).toHaveText('10/10')
    await expect(page.locator('#spin-message')).toHaveText('$181.00 x6 = $1,086.00')
    scenes.push(await capture('dive', '/assets/art/backgrounds/bg_freespins_portrait.webp'))

    await page.clock.fastForward(1_200)
    await page.clock.fastForward(1_600)
    await expect(page.locator('#big-win-skip')).toBeVisible()
    for (const step of [1_000, 4_000, 4_000, 4_300]) await page.clock.fastForward(step)
    await expect(page.locator('#win-amount')).toHaveText('$1,088.00')
    scenes.push(await capture('bigWin', '/assets/animation/coin_spin.png'))
  })

  const report = {
    device: { emulated: phone, viewport: page.viewportSize(), deviceScaleFactor: devices[phone].deviceScaleFactor },
    browser: `Chromium ${browser.version()}`, format: 'RGBA8', limitBytes: phoneTextureLimit,
    // Callback created by AA-116.
    peakWebGLBytes: Math.max(...scenes.map(scene => scene.gpu.peakBytes)),
    scenes,
  }
  await writeFile(info.outputPath('textures.json'), JSON.stringify(report, null, 2) + '\n')
})
