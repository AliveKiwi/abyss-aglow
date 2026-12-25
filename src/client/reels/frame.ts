import type { Container } from 'pixi.js'
import designs from '../data/layout.json' with { type: 'json' }
import type { ReelWindow } from './window'

export type Orientation = 'landscape' | 'portrait'

/** Created by AA-050. */
export function reelLayout(orientation: Orientation) {
  const { reels } = designs[orientation]
  const { cell, columns, rows } = reels
  const [x, y] = reels.windowTopLeft
  const [dx, dy] = reels.frameOffset

  /**
   * Column and row start at zero. Return design pixels from the stage's top left.
   * Created by AA-050.
   */
  function cellCenter(column: number, row: number) {
    return { x: x + (column + 0.5) * cell, y: y + (row + 0.5) * cell }
  }

  return {
    window: { x, y, width: columns * cell, height: rows * cell },
    frame: { x: x + dx, y: y + dy, scale: 'frameScale' in reels ? reels.frameScale : 1 },
    cellCenter,
  }
}

/** Created by AA-050. Modified by AA-051, AA-055, AA-059, AA-068, AA-079, AA-144. */
export async function createReelFrame(background: Container, game: Container, reels: ReelWindow) {
  const { Assets, Sprite } = await import('pixi.js')
  const logo = new Sprite({ label: 'logo', anchor: 0.5 })
  const panel = new Sprite({ label: 'panel', texture: Assets.get('panel') })
  const frame = new Sprite({ label: 'frame', texture: Assets.get('frame') })
  background.addChild(reels.sea)
  // Lift the winning pictures above the paths, reel border and cell glows.
  game.addChild(logo, panel, reels.layer, reels.moving, reels.lines.layer, frame,
    reels.highlights.frames, reels.highlights.winners)
  if (reels.effects) game.addChild(reels.effects.layer)

  /** Created by AA-050. Modified by AA-079. */
  return function arrange(orientation: Orientation) {
    const landscape = orientation === 'landscape'
    const { center, width } = designs[orientation].logo
    const { window: opening, frame: border } = reelLayout(orientation)

    reels.arrangeSea(orientation)
    logo.texture = Assets.get(landscape ? 'wideLogo' : 'stackedLogo')
    logo.position.set(center[0], center[1])
    logo.scale.set(width / logo.texture.width)

    panel.position.set(opening.x, opening.y)
    panel.setSize(opening.width, opening.height)
    frame.position.set(border.x, border.y)
    frame.scale.set(border.scale)
  }
}
