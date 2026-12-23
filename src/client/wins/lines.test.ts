import { expect, test, vi } from 'vitest'
import { initReply } from '../../../tests/fixtures/init'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import { exampleSpin } from '../../../tests/fixtures/spin-controls'
import { createMotionClock } from '../motion/clock'
import { createReelMotion } from '../reels/start'
import type { ReelWindow } from '../reels/window'
import { createPresentation } from '../round/present'
import { winningCells } from './highlight'

/** Created by AA-068. */
async function setup() {
  const view = await setupWindow()
  view.arrange('landscape')
  const clock = createMotionClock()
  const win = { textContent: '' }
  const presentation = createPresentation({
    amount: { textContent: '' }, message: { textContent: '' }, win,
    paint: view.paint, highlight: view.highlights.show,
    // Callback created by AA-068.
    showLines: (lines, winners) => view.lines.show(clock, lines, winners),
  }, initReply, vi.fn())

  /** Created by AA-068. */
  function play(scenario: string) {
    expect(presentation.begin(100)).toBe(true)
    return presentation.present({ ...exampleSpin(scenario), requestId: scenario })
  }

  return { view, clock, presentation, win, play }
}

/** Created by AA-068. */
function strokes(view: ReelWindow) {
  // Callback created by AA-068.
  return view.lines.layer.context.instructions.map(stroke => {
    if (stroke.action !== 'stroke') throw new Error('Expected a stroke')
    const path = stroke.data.path.instructions.at(-1)!
    expect(path.action).toBe('poly')
    const [points, closed] = path.data
    expect(closed).toBe(false)
    return { style: stroke.data.style, points: points as number[] }
  })
}

/** Created by AA-068. */
function centres(points: number[], columns: number[]) {
  const result: number[] = []
  for (let i = 0; i < points.length; i += 2) {
    if (columns.includes(points[i])) result.push(points[i], points[i + 1])
  }
  return result
}

// Created by AA-068.
test('seven outlined paths cross the grid but only the seven paying pictures stay bright', async () => {
  const { view, clock, play } = await setup()
  const done = play('base_win_medium')
  clock.advance(200)
  const winners = new Set([0, 3, 5, 6, 7, 11, 12])
  expect(view.highlights.winners.renderLayerChildren).toHaveLength(winners.size)
  for (const [index, sprite] of view.sprites.entries()) {
    expect(sprite.parentRenderLayer === view.highlights.winners).toBe(winners.has(index))
  }

  // Each row lists the line colour and the heights of its five centres, in design pixels.
  const paths = [
    [0xff4d5a, 510, 510, 510, 510, 510], // 1
    [0x7dff5a, 280, 510, 740, 510, 280], // 4
    [0x3da5ff, 510, 740, 740, 740, 510], // 7
    [0xc653ff, 510, 740, 510, 280, 510], // 10
    [0xff7a59, 280, 510, 510, 510, 280], // 12
    [0x8f9bff, 510, 510, 740, 510, 510], // 17
    [0xffffff, 280, 740, 740, 740, 280], // 20
  ]
  const drawn = strokes(view)
  expect(drawn).toHaveLength(14)
  for (const [index, [color, a, b, c, d, e]] of paths.entries()) {
    const [outline, line] = drawn.slice(index * 2, index * 2 + 2)
    expect(outline.style).toMatchObject({ color: 0x0a1230, width: 10 })
    expect(line.style).toMatchObject({ color, width: 6 })
    expect(outline.points).toEqual(line.points)
    expect(centres(line.points, [500, 730, 960, 1190, 1420]))
      .toEqual([500, a, 730, b, 960, c, 1190, d, 1420, e])
  }
  for (const [index, sprite] of view.sprites.entries()) {
    expect(sprite.tint).toBe(winners.has(index) ? 0xffffff : 0x5a6480)
  }
  clock.advance(1000)
  await done
})

// Created by AA-117.
test('a full win builds its paths behind the moving reels and reveals the same strokes after landing', async () => {
  const { view, clock } = await setup()
  const motion = createReelMotion(clock, view)
  const { spin } = exampleSpin('base_all_cells_win')
  const build = vi.fn()
  view.lines.onPrepared(build)
  motion.start()
  const landed = motion.finish(spin)
  const layer = view.lines.layer
  expect(layer.visible).toBe(false)
  expect(strokes(view)).toHaveLength(0)
  clock.advance(69)
  expect(strokes(view)).toHaveLength(0)
  clock.advance(1)
  expect(strokes(view)).toHaveLength(0)
  clock.advance(16)
  expect(strokes(view)).toHaveLength(2)
  for (let frame = 1; frame < 12; frame++) clock.advance(16)
  expect(build).not.toHaveBeenCalled()
  clock.advance(238)
  expect(strokes(view)).toHaveLength(24)
  expect(build).toHaveBeenCalledOnce()
  expect(layer.visible).toBe(false)
  const first = layer.context.instructions[0]
  clock.advance(1_790)
  await landed
  motion.cancel()
  view.paint(spin.window)
  const done = view.lines.show(clock, spin.lineWins, winningCells(spin))
  expect(layer.visible).toBe(true)
  expect(layer.context.instructions[0]).toBe(first)
  expect(build).toHaveBeenCalledOnce()
  clock.advance(1_200)
  await done
  expect(strokes(view)).toHaveLength(0)
})

// Created by AA-117.
test('a bad line fails in the request before it can interrupt a reel tick', async () => {
  const { view, clock } = await setup()
  const motion = createReelMotion(clock, view)
  const { spin } = exampleSpin('base_all_cells_win')
  spin.lineWins[0].line = 21
  motion.start()
  // Callback created by AA-117.
  expect(() => motion.finish(spin)).toThrow('payline')
  motion.cancel()
  expect(strokes(view)).toHaveLength(0)
})

// Created by AA-117.
test('a turn during preparation redraws hidden paths and a fast stop finishes the new layout', async () => {
  const { view, clock } = await setup()
  const { spin } = exampleSpin('base_all_cells_win')
  view.lines.prepare(spin.lineWins)
  view.lines.prepareNext()
  view.lines.prepareNext()
  expect(strokes(view)).toHaveLength(2)
  view.arrange('portrait')
  expect(view.lines.layer.visible).toBe(false)
  view.lines.prepareNext()
  const done = view.lines.show(clock, spin.lineWins, winningCells(spin))
  expect(strokes(view)).toHaveLength(24)
  expect(centres(strokes(view)[1].points, [124, 332, 540, 748, 956]))
    .toEqual([124, 902, 332, 902, 540, 902, 748, 902, 956, 902])
  clock.advance(1_200)
  await done
})

// Created by AA-117.
test('all twelve outlined lines share the sprite batch while the original fifteen winners pulse', async () => {
  const { view, clock, play } = await setup()
  const originals = [...view.sprites]
  const scale = originals[0].scale.x
  const done = play('base_all_cells_win')
  clock.advance(700)
  expect(strokes(view)).toHaveLength(24)
  expect(view.lines.layer.context.batchMode).toBe('batch')
  for (const sprite of originals) {
    expect(sprite.parentRenderLayer).toBe(view.highlights.winners)
    expect(sprite.scale.x).toBeCloseTo(scale * 1.09)
  }
  clock.advance(500)
  await done
  expect(strokes(view)).toHaveLength(0)
  for (const sprite of originals) expect(sprite.scale.x).toBe(scale)
})

// Created by AA-068.
test('the group lasts 1200 ms on the motion clock and the next loss has no hold or tint', async () => {
  const { view, clock, presentation, win, play } = await setup()
  const done = play('base_win_medium')
  clock.advance(1199)
  expect(presentation.phase).toBe('presenting')
  expect(presentation.begin(100)).toBe(false)
  expect(view.lines.layer.context.instructions).toHaveLength(14)
  clock.advance(1)
  await done
  expect(presentation.phase).toBe('idle')
  expect(win.textContent).toBe('$2.75')
  expect(view.lines.layer.context.instructions).toHaveLength(0)
  for (const sprite of view.sprites) expect(sprite.tint).toBe(0xffffff)

  await play('base_no_win')
  expect(presentation.phase).toBe('idle')
  expect(win.textContent).toBe('$0.00')
  expect(view.lines.layer.context.instructions).toHaveLength(0)
  expect(view.highlights.winners.renderLayerChildren).toHaveLength(0)
  for (const sprite of view.sprites) expect(sprite.tint).toBe(0xffffff)
})

// Created by AA-068.
test('lines 1 and 17 share two Queens without hiding either colour between them', async () => {
  const { view, clock, play } = await setup()
  const done = play('base_win_medium')
  const drawn = strokes(view)
  const first = drawn[1].points
  const seventeenth = drawn[11].points
  // The first segment runs from (500, 510) to (730, 510).
  expect(first[2]).toBeLessThan(730)
  expect(first[2]).toBe(seventeenth[2])
  expect(Math.abs(first[3] - seventeenth[3])).toBeGreaterThanOrEqual(10)
  clock.advance(1200)
  await done
})

// Created by AA-068.
test('turning upright during the fade moves line 10 and its winners without restarting the hold', async () => {
  const { view, clock, play } = await setup()
  const done = play('base_win_medium')
  clock.advance(60)
  view.arrange('portrait')
  const drawn = strokes(view)
  expect(drawn).toHaveLength(14)
  expect(centres(drawn[7].points, [124, 332, 540, 748, 956]))
    .toEqual([124, 902, 332, 1110, 540, 902, 748, 694, 956, 902])
  expect(view.sprites[11].parentRenderLayer === view.highlights.winners).toBe(true)
  expect(view.lines.layer.alpha).toBeCloseTo(0.5)
  clock.advance(60)
  expect(view.lines.layer.alpha).toBe(1)
  expect(view.sprites[9].tint).not.toBe(0xffffff)
  expect(view.sprites[9].tint).not.toBe(0x5a6480)
  clock.advance(80)
  expect(view.sprites[9].tint).toBe(0x5a6480)
  clock.advance(1000)
  expect(strokes(view)).toHaveLength(0)
  await done
})

// Created by AA-068.
test('the last Scatter remains dim when its landing pulse finishes 310 ms into the win', async () => {
  const { view, clock, play } = await setup()
  const motion = createReelMotion(clock, view)
  motion.start()
  const settled = motion.finish(exampleSpin('base_win_medium').spin)
  clock.advance(2290)
  await settled
  motion.cancel()
  const done = play('base_win_medium')
  clock.advance(200)
  expect(view.sprites[9].tint).toBe(0x5a6480)
  clock.advance(110)
  expect(view.sprites[9].tint).toBe(0x5a6480)
  clock.advance(890)
  await done
})

// Created by AA-068.
test('a replacement window clears the old paths and its clock cannot erase a later win', async () => {
  const { view, clock } = await setup()
  const { spin } = exampleSpin('base_win_medium')
  view.paint(spin.window)
  const old = view.lines.show(clock, spin.lineWins, winningCells(spin))
  clock.advance(400)
  const next = exampleSpin('base_wild_substitutes').spin
  view.paint(next.window)
  expect(strokes(view)).toHaveLength(0)
  for (const sprite of view.sprites) expect(sprite.tint).toBe(0xffffff)
  const current = view.lines.show(clock, next.lineWins, winningCells(next))
  clock.advance(800)
  expect(strokes(view)).toHaveLength(2)
  clock.advance(400)
  await Promise.all([old, current])
  expect(strokes(view)).toHaveLength(0)
})

// Created by AA-068.
test('a scatter award lights three cells without drawing a payline between them', async () => {
  const { view, clock, presentation, play } = await setup()
  const done = play('base_trigger_3')
  clock.advance(200)
  expect(strokes(view)).toHaveLength(0)
  for (const [index, sprite] of view.sprites.entries()) {
    expect(sprite.tint).toBe([0, 2, 4].includes(index) ? 0xffffff : 0x5a6480)
  }
  clock.advance(1000)
  await done
  expect(presentation.phase).toBe('featurePending')
})

// Created by AA-068.
test('a shared Queen pulses once with its frame and returns to the new cell size after rotation', async () => {
  const { view, clock, play } = await setup()
  const done = play('base_win_medium')
  const queen = view.sprites[5]
  const idle = view.sprites[1]
  clock.advance(250)
  expect(view.highlights.frames.alpha).toBeCloseTo(0.6)
  clock.advance(450)
  expect(queen.scale.x).toBeCloseTo(idle.scale.x * 1.09)
  view.arrange('portrait')
  expect(queen.scale.x).toBeCloseTo(idle.scale.x * 1.09)
  clock.advance(500)
  await done
  expect(queen.scale.x).toBe(idle.scale.x)
  expect(view.highlights.frames.alpha).toBe(1)
})

// Created by AA-068.
test('an unknown line number cannot replace the previous pictures with an undrawable win', async () => {
  const { presentation, view } = await setup()
  const result = exampleSpin('base_win_medium')
  result.spin.lineWins[0].line = 21
  presentation.begin(100)
  await expect(presentation.present({ ...result, requestId: 'bad-line' })).rejects.toThrow('payline')
  expect(view.layer.visible).toBe(false)
  expect(strokes(view)).toHaveLength(0)
})
