import type { Sprite } from 'pixi.js'
import math from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import type { PaidSpin } from '../../protocol/round'
import layout from '../data/layout.json' with { type: 'json' }
import motion from '../data/motion.json' with { type: 'json' }
import type { Orientation } from '../reels/frame'

/** Created by AA-055. Modified by AA-068. */
export function winningCells(spin: Pick<PaidSpin, 'lineWins' | 'scatter'>) {
  const { reels, rows } = math.grid
  const cells = new Set<number>()
  for (const { line } of spin.lineWins) {
    if (!Number.isInteger(line) || !math.paylines[line - 1]) throw new Error('Unknown winning payline')
  }
  const awards = spin.scatter ? [...spin.lineWins, spin.scatter] : spin.lineWins
  for (const award of awards) {
    for (const [reel, row] of award.positions) {
      if (!Number.isInteger(reel) || reel < 0 || reel >= reels
        || !Number.isInteger(row) || row < 0 || row >= rows) {
        throw new Error('Winning position outside the reel window')
      }
      // The server sends [reel, row]. The reel view draws one row at a time.
      cells.add(row * reels + reel)
    }
  }
  return cells
}

/** Created by AA-055. Modified by AA-068, AA-077. */
export async function createHighlights(cells: readonly { sprite: Sprite }[]) {
  const { Assets, Container, RenderLayer, Sprite } = await import('pixi.js')
  const winners = new RenderLayer()
  winners.label = 'winners'
  const frames = new Container({ label: 'winFrames' })
  const texture = Assets.get('winFrame')
  // Callback created by AA-055.
  const glows = cells.map(() => frames.addChild(
    new Sprite({ texture, anchor: 0.5, blendMode: 'add', visible: false }),
  ))

  let baseScale = 1
  let pulseScale = 1

  /** Created by AA-077. */
  function scaleWinners(scale: number) {
    pulseScale = scale
    for (const sprite of winners.renderLayerChildren) sprite.scale.set(baseScale * scale)
  }

  /** Created by AA-068. Modified by AA-077. */
  function pulse(elapsedMs: number) {
    // All symbols share the same win cycle. The gold frames pulse twice per second.
    const period = motion.sym_wild.win.durationMs
    const wave = Math.sin(Math.PI * (elapsedMs % period) / period)
    frames.alpha = 0.8 + 0.2 * Math.cos(2 * Math.PI * elapsedMs / 500)
    scaleWinners(1 + 0.09 * wave)
  }

  /** Created by AA-055. Modified by AA-068, AA-077. */
  function arrange(orientation: Orientation, symbolScale: number) {
    baseScale = symbolScale
    scaleWinners(pulseScale)
    // The 2x frame includes a 30-pixel glow beyond each edge of a landscape cell.
    const scale = layout[orientation].reels.cell / layout.landscape.reels.cell / 2
    for (const [index, glow] of glows.entries()) {
      glow.position.copyFrom(cells[index].sprite.position)
      glow.scale.set(scale)
    }
  }

  /** Created by AA-055. */
  function show(indices: ReadonlySet<number>) {
    winners.detachAll()
    for (const [index, glow] of glows.entries()) {
      glow.visible = indices.has(index)
      if (glow.visible) winners.attach(cells[index].sprite)
    }
  }

  return { winners, frames, arrange, show, pulse, scaleWinners }
}
