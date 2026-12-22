import type { Sprite } from 'pixi.js'
import type { Play, Stop } from '../audio/mixer'
import motions from '../data/motion.json' with { type: 'json' }
import presentation from '../data/presentation.json' with { type: 'json' }
import type { Landing } from './stop'
import type { ReelWindow } from './window'

/** Created by AA-065. */
export function createAnticipation(view: ReelWindow, play?: Play) {
  let fade: Stop | undefined
  const scatters = new Map<Sprite, number>()

  /** Created by AA-065. */
  function show(reel: number, plan: Landing[], age: number) {
    const { glow } = view
    if (!glow.visible) {
      view.glowAt(reel)
      glow.visible = true
      fade = play?.('reel_anticipation')
      for (let i = 0; i < reel; i++) {
        const row = plan[i].column.indexOf('SC')
        if (row < 0) continue
        const scatter = view.strips[i].sprites[row + 1]
        scatters.set(scatter, scatter.alpha)
      }
    }
    glow.alpha = 0.75 + 0.25 * Math.cos(age * 2 * Math.PI / presentation.reels.anticipation.glowPulse)
    const pulse = Math.cos(age * 2 * Math.PI / motions.sym_scatter.anticipation.durationMs)
    for (const [sprite, alpha] of scatters) sprite.alpha = alpha * (0.85 + 0.15 * pulse)
  }

  /** Created by AA-065. */
  function end() {
    fade?.(30)
    fade = undefined
    view.glow.visible = false
    for (const [sprite, alpha] of scatters) sprite.alpha = alpha
    scatters.clear()
  }

  return { show, end }
}
