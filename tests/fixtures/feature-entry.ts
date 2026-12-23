import { setImmediate } from 'node:timers/promises'
import { vi } from 'vitest'
import type { Play } from '../../src/client/audio/mixer'
import type { HudView } from '../../src/client/deep-dive/hud'
import type { createMotionClock } from '../../src/client/motion/clock'

/** Created by AA-104. */
export function featureEntry(clock: ReturnType<typeof createMotionClock>, play: Play, hud: HudView) {
  const welcome = vi.fn().mockResolvedValue(undefined)
  const intro = {
    button: Object.assign(new EventTarget(), { disabled: true, hidden: true, ariaLabel: '' }),
    open: vi.fn().mockResolvedValue(undefined), draw: vi.fn(), close: vi.fn(), musicLevel: vi.fn(),
  }
  const transition = {
    clock, play, hud, music: vi.fn(), prepare: vi.fn().mockResolvedValue(true),
    draw: vi.fn(), reels: { selectScene: vi.fn() },
  }

  // Start the existing free-spin checks at the end of the dive, before the 450 ms delay.
  /** Created by AA-104. */
  async function finish() {
    if (!welcome.mock.calls.length) return
    await setImmediate()
    clock.advance(4_000)
    await setImmediate()
    clock.advance(1_800)
    await setImmediate()
  }

  return { view: { welcome, intro, transition }, finish }
}
