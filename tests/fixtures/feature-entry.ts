import { setImmediate } from 'node:timers/promises'
import { vi } from 'vitest'
import type { Play } from '../../src/client/audio/mixer'
import type { HudView } from '../../src/client/deep-dive/hud'
import type { createMotionClock } from '../../src/client/motion/clock'

/** Created by AA-104. Modified by AA-105. */
export function featureEntry(clock: ReturnType<typeof createMotionClock>, play: Play, hud?: HudView) {
  const welcome = vi.fn().mockResolvedValue(undefined)
  const intro = {
    button: Object.assign(new EventTarget(), { disabled: true, hidden: true, ariaLabel: '' }),
    open: vi.fn().mockResolvedValue(undefined), draw: vi.fn(), close: vi.fn(), musicLevel: vi.fn(),
  }
  const transition = {
    clock, play, hud, music: vi.fn(), prepare: vi.fn().mockResolvedValue(true),
    draw: vi.fn(), reels: { selectScene: vi.fn() },
  }

  // Return just before the 450 ms delay. Only a trigger has an intro and dive to finish.
  /** Created by AA-104. Modified by AA-105. */
  async function finish() {
    if (!welcome.mock.calls.length) return
    await setImmediate()
    if (!intro.open.mock.calls.length) return
    clock.advance(4_000)
    await setImmediate()
    clock.advance(1_800)
    await setImmediate()
  }

  return { view: { welcome, intro, transition }, finish }
}
