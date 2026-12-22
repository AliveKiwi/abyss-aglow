import { Cache, Container, type Sprite, Texture, TextureSource } from 'pixi.js'
import { expect, onTestFinished, test } from 'vitest'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import { createReelFrame, reelLayout } from './frame'

// Created by AA-050.
test('the landscape window holds five by three 230-pixel cells', () => {
  const layout = reelLayout('landscape')
  expect(layout.window).toEqual({ x: 385, y: 165, width: 1150, height: 690 })
  expect(layout.frame).toEqual({ x: 345, y: 125, scale: 1 })
})

// Created by AA-050.
test('the portrait window holds five by three 208-pixel cells', () => {
  const layout = reelLayout('portrait')
  expect(layout.window).toEqual({ x: 20, y: 590, width: 1040, height: 624 })
  expect(layout.frame).toEqual({ x: -16, y: 554, scale: 0.9043 })
})

// Created by AA-050.
test('landscape cells 1 and 15 sit half a cell inside opposite corners', () => {
  const { cellCenter } = reelLayout('landscape')
  expect(cellCenter(0, 0)).toEqual({ x: 500, y: 280 })
  expect(cellCenter(4, 2)).toEqual({ x: 1420, y: 740 })
})

// Created by AA-050.
test('portrait cells 1 and 15 use the smaller squares after turning the phone', () => {
  const { cellCenter } = reelLayout('portrait')
  expect(cellCenter(0, 0)).toEqual({ x: 124, y: 694 })
  expect(cellCenter(4, 2)).toEqual({ x: 956, y: 1110 })
})

/** Created by AA-050. */
function cacheArtwork() {
  const sizes = {
    landscapeBackground: [1920, 1080], portraitBackground: [1080, 1920],
    wideLogo: [1200, 191], stackedLogo: [800, 457],
    panel: [1150, 690], frame: [1230, 770],
  }
  for (const [name, [width, height]] of Object.entries(sizes)) {
    Cache.set(name, new Texture({ source: new TextureSource({ width, height }) }))
  }
  // Callback created by AA-050.
  onTestFinished(() => {
    for (const name of Object.keys(sizes)) {
      Cache.get<Texture>(name).destroy(true)
      Cache.remove(name)
    }
  })
}

// Created by AA-050. Modified by AA-051, AA-055, AA-059, AA-068.
test('rotating switches the sea and logo and keeps the panel behind the same frame', async () => {
  cacheArtwork()
  const background = new Container()
  const game = new Container()
  const reels = await setupWindow()
  const { layer: symbols, highlights } = reels
  const arrange = await createReelFrame(background, game, reels)
  arrange('landscape')
  const sea = background.getChildByLabel('sea') as Sprite
  const logo = game.getChildByLabel('logo') as Sprite
  const panel = game.getChildByLabel('panel') as Sprite
  const frame = game.getChildByLabel('frame') as Sprite
  expect(sea.texture).toBe(Cache.get('landscapeBackground'))
  expect(logo.texture).toBe(Cache.get('wideLogo'))
  expect(logo.anchor).toMatchObject({ x: 0.5, y: 0.5 })
  expect(logo).toMatchObject({ x: 960, y: 78, width: 600, height: 95.5 })
  expect(panel.texture).toBe(Cache.get('panel'))
  expect(panel).toMatchObject({ x: 385, y: 165, width: 1150, height: 690 })
  expect(frame.texture).toBe(Cache.get('frame'))
  expect(frame).toMatchObject({ x: 345, y: 125, width: 1230, height: 770 })
  expect(game.getChildIndex(panel)).toBeLessThan(game.getChildIndex(symbols))
  expect(game.getChildIndex(symbols)).toBeLessThan(game.getChildIndex(reels.lines.layer))
  expect(game.getChildIndex(reels.lines.layer)).toBeLessThan(game.getChildIndex(frame))
  expect(game.getChildIndex(frame)).toBeLessThan(game.getChildIndex(highlights.frames))
  expect(game.getChildIndex(highlights.frames)).toBeLessThan(game.getChildIndex(highlights.winners))

  arrange('portrait')
  expect(sea.texture).toBe(Cache.get('portraitBackground'))
  expect(logo.texture).toBe(Cache.get('stackedLogo'))
  expect(logo).toMatchObject({ x: 540, y: 200, width: 520 })
  expect(logo.height).toBeCloseTo(297.05)
  expect(panel).toMatchObject({ x: 20, y: 590, width: 1040, height: 624 })
  expect(frame).toMatchObject({ x: -16, y: 554 })
  expect(frame.scale).toMatchObject({ x: 0.9043, y: 0.9043 })
  expect(game.getChildIndex(panel)).toBeLessThan(game.getChildIndex(frame))

  arrange('landscape')
  expect(background.children).toHaveLength(1)
  expect(game.children).toHaveLength(8)
  expect(game.getChildIndex(reels.moving)).toBeLessThan(game.getChildIndex(frame))
  expect(logo).toMatchObject({ width: 600, height: 95.5 })
  expect(frame.scale).toMatchObject({ x: 1, y: 1 })
  background.destroy({ children: true })
  game.destroy({ children: true })
})
