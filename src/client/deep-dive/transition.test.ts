import { Cache, Container, type Sprite, Texture, TextureSource } from 'pixi.js'
import { expect, onTestFinished, test, vi } from 'vitest'
import { initReply } from '../../../tests/fixtures/init'
import { hasPublicFile } from '../../../tests/fixtures/public-file'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import { exampleSpin } from '../../../tests/fixtures/spin-controls'
import clips from '../data/audio.json' with { type: 'json' }
import { createMotionClock } from '../motion/clock'
import { createReelFrame } from '../reels/frame'
import { createPresentation } from '../round/present'
import { changeScene } from './transition'

/** Created by AA-079. */
async function setup() {
  const reels = await setupWindow()
  const names = ['landscapeBackground', 'portraitBackground', 'freeLandscape', 'freePortrait',
    'wideLogo', 'stackedLogo', 'panel', 'frame']
  for (const label of names) Cache.set(label, new Texture({ label, source: new TextureSource() }))
  const background = new Container()
  const game = new Container()
  // Callback created by AA-079.
  onTestFinished(() => {
    background.destroy({ children: true })
    game.destroy({ children: true })
    for (const label of names) {
      Cache.get<Texture>(label).destroy(true)
      Cache.remove(label)
    }
  })
  const arrange = await createReelFrame(background, game, reels)
  arrange('landscape')
  reels.arrange('landscape')
  const sea = background.getChildByLabel('sea') as Sprite
  const clock = createMotionClock()
  const play = vi.fn()
  const music = vi.fn()
  const draw = vi.fn()
  let loaded!: (ok: boolean) => void
  // Callback created by AA-079.
  const ready = new Promise<boolean>(resolve => { loaded = resolve })
  // Callback created by AA-079.
  const prepare = vi.fn(() => ready)
  const transition = { reels, clock, play, music, draw, prepare }
  const presenter = createPresentation({
    win: { textContent: '' }, amount: { textContent: '' }, message: { textContent: '' },
    paint: reels.paint, highlight: reels.highlights.show,
    trigger: { clock, play, highlights: reels.highlights }, transition,
  }, initReply, vi.fn())
  expect(presenter.begin(100)).toBe(true)
  const done = presenter.present({ ...exampleSpin('base_trigger_3'), requestId: 'last-reel' })
  const preparingDuringTrigger = prepare.mock.calls.length
  clock.advance(2_200)
  await Promise.resolve()

  /** Created by AA-079. */
  function scene() {
    // Callback created by AA-079.
    const top = reels.strips.map(strip => strip.sprites[1].texture.label)
    return [sea.texture.label, reels.set, top, music.mock.lastCall?.[0] ?? 'mus_base_loop']
  }

  /** Created by AA-079. */
  function checkResult() {
    expect(reels.layer.visible).toBe(true)
    for (const strip of reels.strips) expect(strip.layer.visible).toBe(false)
    for (const i of [0, 2, 4]) {
      expect(reels.sprites[i].visible).toBe(true)
      expect(reels.sprites[i].texture.label).toBe('SC')
    }
  }

  return { ready, loaded, clock, play, draw, music, preparingDuringTrigger, done, scene, arrange, checkResult, presenter, transition }
}

const base = ['landscapeBackground', 'base', ['TEN', 'TEN', 'A', 'WD', 'K'], 'mus_base_loop']
const deep = ['freeLandscape', 'freeSpins', ['K', 'Q', 'TEN', 'A', 'WD'], 'mus_freespins_loop']

// Created by AA-079. Modified by AA-108.
test('the last-reel trigger changes sea, five strips and music together under cover at 800 ms', async () => {
  const { ready, loaded, clock, draw, music, scene, checkResult, arrange, done, presenter } = await setup()
  loaded(true)
  await ready
  clock.advance(799)
  expect(scene()).toEqual(base)
  checkResult()
  clock.advance(1)
  expect(scene()).toEqual(deep)
  expect(draw.mock.lastCall?.[0]).toBe(1)
  checkResult()
  expect(presenter.begin(100)).toBe(false)
  arrange('portrait')
  expect(scene()[0]).toBe('freePortrait')
  draw.mockClear()
  clock.reproject()
  expect(draw).toHaveBeenCalledExactlyOnceWith(1, 800 / 1_800)
  expect(music).toHaveBeenCalledOnce()
  clock.advance(999)
  expect(presenter.phase).toBe('presenting')
  clock.advance(1)
  await done
  expect(presenter.phase).toBe('featurePending')
  expect(draw.mock.lastCall?.[0]).toBe(0)
  clock.advance(5_000)
  expect(music).toHaveBeenCalledOnce()
  checkResult()
})

// Created by AA-079.
test('a slow first load leaves the trigger visible and spends none of the dive clock', async () => {
  const { ready, loaded, preparingDuringTrigger, clock, play, scene, checkResult, done, draw, music } = await setup()
  clock.advance(2_000)
  checkResult()
  expect(scene()).toEqual(base)
  expect(draw).not.toHaveBeenCalled()
  expect(play.mock.calls).toEqual([['fs_trigger']])
  expect(preparingDuringTrigger).toBe(1)
  loaded(true)
  await ready
  expect(play).toHaveBeenLastCalledWith('fs_intro_dive')
  clock.advance(799)
  expect(scene()).toEqual(base)
  clock.advance(250)
  expect(scene()).toEqual(deep)
  expect(draw.mock.lastCall?.[0]).toBe(1)
  expect(draw.mock.invocationCallOrder.at(-1)).toBeLessThan(music.mock.invocationCallOrder[0])
  clock.advance(751)
  await done
  expect(music).toHaveBeenCalledOnce()
})

// Created by AA-079.
test('the same scene switch restores all five base strips, the current orientation and the base music', async () => {
  const { ready, loaded, transition, clock, done, scene, arrange, checkResult } = await setup()
  loaded(true)
  await ready
  clock.advance(1_800)
  await done
  expect(scene()).toEqual(deep)
  arrange('portrait')
  changeScene(transition, 'base')
  expect(scene()[0]).toBe('portraitBackground')
  arrange('landscape')
  expect(scene()).toEqual(base)
  checkResult()
})

// Created by AA-079.
test('a failed download leaves the paid result intact with its free spins pending', async () => {
  const { loaded, done, play, scene, presenter, checkResult } = await setup()
  loaded(false)
  await done
  expect(scene()).toEqual(base)
  checkResult()
  expect(play.mock.calls).toEqual([['fs_trigger']])
  expect(presenter.phase).toBe('featurePending')
  expect(presenter.begin(100)).toBe(false)
})

// Created by AA-079.
test('both backgrounds, the water effects, the dive sound and the looping music ship locally', () => {
  for (const file of ['backgrounds/bg_freespins_landscape.webp', 'backgrounds/bg_freespins_portrait.webp',
    'fx/fx_bubble.png', 'fx/fx_glow.png', 'fx/fx_ray.png']) {
    expect.soft(hasPublicFile('/assets/art/' + file), file).toBe(true)
  }
  expect.soft(clips).toMatchObject({
    fs_intro_dive: { loop: false, bus: 'sfx', volume: 0.9 },
    mus_freespins_loop: { loop: true, bus: 'music', volume: 0.6 },
  })
  for (const path of ['music/mus_freespins_loop', 'sfx/fs_intro_dive']) {
    for (const ext of ['ogg', 'm4a']) expect.soft(hasPublicFile('/assets/audio/' + path + '.' + ext), path).toBe(true)
  }
})
