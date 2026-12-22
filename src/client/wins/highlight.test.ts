import { Cache, type Sprite } from 'pixi.js'
import { expect, test, vi } from 'vitest'
import { hasPublicFile } from '../../../tests/fixtures/public-file'
import { initReply } from '../../../tests/fixtures/init'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import { exampleSpin, setupSpinControls } from '../../../tests/fixtures/spin-controls'
import { baseArtwork } from '../app/assets'
import { winningCells } from './highlight'

// Created by AA-055.
test('line 16 lights just the two paying Aces and their Wild, then the next loss stays clear', async () => {
  const game = setupSpinControls()
  const wild = exampleSpin('base_wild_substitutes')
  game.tap(1000)
  game.answer({ ...wild, requestId: game.sent().requestId })
  // Callback created by AA-055.
  await vi.waitFor(() => expect(game.win.textContent).toBe('$0.50'))
  expect(game.highlight).toHaveBeenLastCalledWith(new Set([5, 6, 2]))

  game.tap(2000)
  expect(game.highlight).toHaveBeenLastCalledWith(new Set())
  const loss = exampleSpin('base_no_win', wild.balance)
  game.answer({ ...loss, requestId: game.sent().requestId })
  // Callback created by AA-055.
  await vi.waitFor(() => expect(game.presentation.phase).toBe('idle'))
  expect(game.highlight).toHaveBeenLastCalledWith(new Set())
  expect(game.win.textContent).toBe('$0.00')
  expect(game.changes.at(-1)).toBe('$1,248.50')
})

// Created by AA-055.
test('the winning cell frame loads with the base game from its own public site', () => {
  const url = '/assets/art/reels/symbol_win_frame.png'
  expect.soft(hasPublicFile(url)).toBe(true)
  expect(baseArtwork).toHaveProperty('winFrame', url)
})

// Created by AA-055.
test('Pixi raises the original three pictures and centres one glow over each until cleared', async () => {
  const view = await setupWindow()
  view.arrange('landscape')
  const { spin } = exampleSpin('base_wild_substitutes')
  view.paint(spin.window)
  const { winners, frames, show } = view.highlights
  const original = [...view.sprites]
  show(winningCells(spin))
  expect(winners.renderLayerChildren).toHaveLength(3)
  const glows = frames.children as Sprite[]
  // Callback created by AA-055.
  const lit = glows.filter(frame => frame.visible)
  // Callback created by AA-055.
  expect(lit.map(frame => [frame.x, frame.y])).toEqual([[960, 280], [500, 510], [730, 510]])
  for (const [index, sprite] of original.entries()) {
    const won = [2, 5, 6].includes(index)
    expect(sprite.parentRenderLayer === winners).toBe(won)
    expect(view.sprites[index] === sprite).toBe(true)
  }
  for (const frame of lit) {
    expect(frame.texture).toBe(Cache.get('winFrame'))
    expect(frame.blendMode).toBe('add')
    expect(frame.width).toBeCloseTo(290)
    expect(frame.anchor).toMatchObject({ x: 0.5, y: 0.5 })
  }

  view.arrange('portrait')
  expect(lit[2]).toMatchObject({ x: 332, y: 902 })
  expect(lit[2].width).toBeCloseTo(290 * 208 / 230)
  show(new Set())
  expect(winners.renderLayerChildren).toHaveLength(0)
  for (const frame of glows) expect(frame.visible).toBe(false)
  for (const sprite of original) expect(sprite.parentRenderLayer).toBeNull()
})

// Created by AA-055.
test('seven winning lines share ten cells and raise the Wild on reel five only once', async () => {
  const { spin } = exampleSpin('base_win_19_75x')
  const view = await setupWindow()
  view.paint(spin.window)
  const cells = winningCells(spin)
  expect(spin.lineWins).toHaveLength(7)
  expect(cells).toEqual(new Set([2, 3, 5, 6, 7, 8, 9, 10, 11, 14]))
  view.highlights.show(cells)
  const raised = view.highlights.winners.renderLayerChildren
  expect(raised).toHaveLength(10)
  // Callback created by AA-055.
  expect(raised.filter(sprite => sprite === view.sprites[9])).toHaveLength(1)
})

// Created by AA-055.
test('only awarded scatters are framed, including when reopening a saved trigger', () => {
  const miss = exampleSpin('base_tease_12')
  expect(miss.spin.scatterPositions).toHaveLength(2)
  expect(miss.spin.wildPositions).toHaveLength(1)
  expect(winningCells(miss.spin)).toEqual(new Set())
  const { spin, round, balance } = exampleSpin('base_trigger_3')
  const game = setupSpinControls({ ...initReply, balance, round: { ...round, spins: [spin] } })
  expect(game.paint).toHaveBeenCalledExactlyOnceWith(spin.window)
  expect(game.highlight).toHaveBeenLastCalledWith(new Set([0, 2, 4]))
  expect(game.win.textContent).toBe('$2.00')
  expect(game.button.disabled).toBe(true)
})

// Created by AA-055.
test('a refused bet restores the previous highlights and an invalid reel cannot wrap into another row', async () => {
  const game = setupSpinControls()
  const wild = exampleSpin('base_wild_substitutes')
  game.space()
  game.answer({ ...wild, requestId: game.sent().requestId })
  // Callback created by AA-055.
  await vi.waitFor(() => expect(game.presentation.phase).toBe('idle'))
  game.space()
  game.answer({ error: { code: 'INSUFFICIENT_FUNDS', retryable: false, message: 'Refused' } })
  // Callback created by AA-055.
  await vi.waitFor(() => expect(game.presentation.phase).toBe('idle'))
  expect(game.highlight).toHaveBeenLastCalledWith(new Set([5, 6, 2]))
  expect(game.win.textContent).toBe('$0.50')

  game.space()
  const broken = structuredClone(wild)
  broken.spin.lineWins[0].positions[0] = [5, 1]
  game.answer({ ...broken, requestId: game.sent().requestId })
  // Callback created by AA-055.
  await vi.waitFor(() => expect(game.presentation.phase).toBe('blocked'))
  expect(game.paint).toHaveBeenCalledOnce()
  expect(game.highlight).toHaveBeenLastCalledWith(new Set([5, 6, 2]))
})
