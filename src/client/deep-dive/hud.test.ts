import { expect, test, vi } from 'vitest'
import { initReply } from '../../../tests/fixtures/init'
import { hasPublicFile, readPublicText } from '../../../tests/fixtures/public-file'
import { exampleSpin, withOneFreeSpinLeft } from '../../../tests/fixtures/spin-controls'
import { fitLayout } from '../app/layout'
import { createMotionClock } from '../motion/clock'
import { createPresentation } from '../round/present'
import { createHudLayer } from './hud-view'
import { changeScene } from './transition'

/** Created by AA-080. Modified by AA-105. */
function setup(session = initReply) {
  const clock = createMotionClock()
  const play = vi.fn()
  const win = { textContent: '' }
  const hud = { show: vi.fn(), hide: vi.fn(), betweenSpins: vi.fn() }
  const transition = {
    clock, play, reels: { selectScene: vi.fn() }, music: vi.fn(), draw: vi.fn(),
    prepare: vi.fn().mockResolvedValue(true), hud,
  }
  const presenter = createPresentation({
    win, amount: { textContent: '' }, message: { textContent: '' },
    paint: vi.fn(), highlight: vi.fn(), transition, welcome: vi.fn().mockResolvedValue(undefined),
    trigger: { clock, play, highlights: { show: vi.fn(), scaleWinners: vi.fn() } },
  }, session, vi.fn())
  return { clock, win, hud, transition, presenter }
}

// Created by AA-080.
test('the paid Angler leaves the meter at x1 with all 15 free spins still to play', async () => {
  const { clock, win, hud, presenter } = setup()
  const reply = exampleSpin('base_trigger_4')
  expect(reply.spin.wildPositions).toHaveLength(1)
  expect(presenter.begin(100)).toBe(true)
  const done = presenter.present({ ...reply, requestId: 'four-scatters' })
  clock.advance(2_200)
  await Promise.resolve()
  await Promise.resolve()
  clock.advance(799)
  expect(hud.show).not.toHaveBeenCalled()
  expect(win.textContent).toBe('$10.00')
  clock.advance(1)
  expect(hud.show).toHaveBeenCalledExactlyOnceWith({ multiplier: 'x1', count: '0/15' })
  expect(hud.betweenSpins).toHaveBeenLastCalledWith(false)
  clock.advance(1_000)
  await done
  expect(hud.betweenSpins).toHaveBeenLastCalledWith(true)
  expect(presenter.begin(100)).toBe(false)
  expect(win.textContent).toBe('$10.00')
})

// Created by AA-080. Modified by AA-105.
test('a saved x123 shows nine played out of ten and keeps the whole round win', async () => {
  const session = withOneFreeSpinLeft()
  // A three-digit layout example. Keep the saved count and money intact.
  session.round!.freeSpins!.multiplier = 123
  const { win, hud, transition, presenter } = setup(session)
  expect(hud.show).toHaveBeenCalledExactlyOnceWith({ multiplier: 'x123', count: '9/10' })
  expect(transition.reels.selectScene).toHaveBeenCalledExactlyOnceWith('freeSpins')
  expect(transition.play).not.toHaveBeenCalled()
  expect(hud.betweenSpins).toHaveBeenLastCalledWith(false)
  await Promise.resolve()
  expect(hud.betweenSpins).toHaveBeenLastCalledWith(true)
  expect(presenter.begin(100)).toBe(false)
  expect(win.textContent).toBe('$3.50')
  changeScene(transition, 'base')
  expect(hud.hide).toHaveBeenCalledOnce()
})

// Created by AA-080. Modified by AA-083.
test('the same live digits fit x123, rotate with their artwork and return to full size for x1', async () => {
  const { Assets, BitmapFont, BitmapText, Cache, Sprite, Texture, TextureSource, bitmapFontTextParser } = await import('pixi.js')
  const fontUrl = '/assets/art/fonts/abyss_aqua.fnt'
  const data = bitmapFontTextParser.parse(readPublicText(fontUrl))
  // Use the shipped character widths. Blank textures stand in for pixels in this canvas-free test.
  const page = new Texture({ source: new TextureSource({ width: 1024, height: 512 }) })
  const font = new BitmapFont({ data, textures: [page] })
  const plateUrl = '/assets/art/ui/panels/plate_counter.png'
  const meterUrl = '/assets/art/props/lure_meter.png'
  const plate = new Texture({ source: new TextureSource({ width: 680, height: 340 }) })
  Cache.set(plateUrl, plate)
  Cache.set(meterUrl, Texture.WHITE)
  Cache.set([fontUrl, 'abyss_aqua-bitmap'], font)
  const load = vi.spyOn(Assets, 'load').mockResolvedValue({})
  const { clock, hud } = setup()
  const display = await createHudLayer(clock, hud)
  try {
    await display.load()
    display.arrange(fitLayout(960, 540))
    display.view.show({ multiplier: 'x123', count: '9/10' })
    const meter = display.layer.getChildByLabel('lureMeter')!
    const counter = display.layer.getChildByLabel('spinCounter')!
    const dial = meter.getChildByLabel('dial')!
    const number = dial.getChildByLabel('multiplier')!
    const count = counter.getChildByLabel('count')!
    const frame = counter.getChildByLabel('plate')!
    expect(number).toBeInstanceOf(BitmapText)
    expect(count).toBeInstanceOf(BitmapText)
    expect(frame).toBeInstanceOf(Sprite)
    expect(number.width).toBeCloseTo(148)
    expect(count.width).toBeLessThanOrEqual(218)
    expect(frame.width * 584 / 680).toBeCloseTo(300)
    expect(frame.height * 244 / 340).toBeCloseTo(150)
    // The next incoming orb must pass behind the new digit during overlapping bumps.
    expect(number.parentRenderLayer).not.toBeNull()
    expect(display.layer.getChildIndex(number.parentRenderLayer!)).toBeGreaterThan(
      display.layer.getChildIndex(display.lures))
    display.bump(0)
    clock.advance(100)
    expect(dial.scale.x).toBeCloseTo(1.12)
    clock.advance(60)
    expect(dial.scale.x).toBeGreaterThan(1)
    display.bump(0)
    clock.advance(100)
    expect(dial.scale.x).toBeCloseTo(1.12)
    display.arrange(fitLayout(540, 960))
    expect(dial.scale.x).toBeCloseTo(0.78 * 1.12)
    clock.advance(400)
    expect(dial.scale.x).toBe(0.78)
    display.view.show({ multiplier: 'x1', count: '0/15' })
    expect(number).toMatchObject({ text: 'x1' })
    expect(number.scale.x).toBe(1)
    expect(count).toMatchObject({ text: '0/15' })
  } finally {
    display.view.hide()
    display.layer.destroy({ children: true })
    load.mockRestore()
    for (const url of [plateUrl, meterUrl, fontUrl]) Cache.remove(url)
    font.destroy()
    plate.destroy(true)
  }
})

// Created by AA-080.
test('the meter, plate, aqua font and feature controls ship with the game', () => {
  for (const file of ['props/lure_meter.png', 'ui/panels/plate_counter.png',
    'fonts/abyss_aqua.fnt', 'fonts/abyss_aqua.png', 'ui/icons/icon_sound_on.png',
    'ui/icons/icon_sound_off.png', 'ui/icons/icon_info.png']) {
    expect.soft(hasPublicFile('/assets/art/' + file), file).toBe(true)
  }
  expect(readPublicText('/assets/art/fonts/abyss_aqua.fnt')).toContain('file="abyss_aqua.png"')
})
