import presentation from '../data/presentation.json' with { type: 'json' }
import type { createMotionClock } from '../motion/clock'

export type PanelButton = EventTarget & Pick<HTMLButtonElement, 'hidden' | 'disabled'>

/** Created by AA-078. Modified by AA-088. */
export function waitForDismissal(
  clock: ReturnType<typeof createMotionClock>, button: PanelButton, panel: 'intro' | 'outro',
  draw?: (elapsed: number) => void, close?: () => void,
) {
  const { panelMinTime, autoContinueAfter } = presentation.freeSpins[panel]
  button.disabled = true
  button.hidden = false
  let elapsed = 0
  draw?.(elapsed)
  // Callback created by AA-078. Modified by AA-088.
  return new Promise<void>(resolve => {
    // Callback created by AA-078. Modified by AA-088.
    const detach = clock.onFrame(delta => {
      elapsed += delta
      if (elapsed >= autoContinueAfter) return dismiss()
      if (button.disabled && elapsed >= panelMinTime) {
        button.disabled = false
        button.addEventListener('click', dismiss)
      }
      draw?.(elapsed)
    })

    /** Created by AA-078. Modified by AA-088. */
    function dismiss() {
      detach()
      button.removeEventListener('click', dismiss)
      button.disabled = true
      button.hidden = true
      close?.()
      resolve()
    }
  })
}
