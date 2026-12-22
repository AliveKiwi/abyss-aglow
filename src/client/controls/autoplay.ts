import { bindButton } from './button'
import strings from '../data/strings.en.json' with { type: 'json' }
import timings from '../data/presentation.json' with { type: 'json' }
import type { createMotionClock } from '../motion/clock'
import type { Phase } from '../round/present'

/** Created by AA-096. */
export function createAutoplay(clock: ReturnType<typeof createMotionClock>, allowed: boolean, root?: HTMLElement) {
  let pay: (() => boolean) | undefined
  let remaining = 0
  let active = false
  let idle = false
  const button = root?.querySelector<HTMLButtonElement>('#autoplay')
  const dialog = root?.querySelector<HTMLDialogElement>('#auto-panel')
  if (allowed && button && dialog) {
    dialog.querySelector('h2')!.textContent = strings.panels.autoplayTitle
    dialog.querySelector('form button')!.textContent = strings.ui.close
    for (const count of timings.autoplay.options) {
      const choice = document.createElement('button')
      choice.textContent = String(count)
      // Callback created by AA-096.
      bindButton(choice, () => {
        if (!dialog.open) return
        dialog.close()
        start(count)
      })
      dialog.querySelector('section')!.append(choice)
    }
    // Callback created by AA-096.
    bindButton(button, () => {
      if (idle && !active) dialog.showModal()
    })
  }

  /** Created by AA-096. */
  function next() {
    remaining--
    if (!pay?.()) active = false
  }

  /** Created by AA-096. */
  function start(count: number) {
    if (!allowed || active || !idle || !timings.autoplay.options.includes(count)) return
    active = true
    remaining = count
    next()
  }

  /** Created by AA-096. */
  function settled() {
    if (!active || !remaining) {
      active = false
      return
    }
    let elapsed = 0
    // Callback created by AA-096.
    const detach = clock.onFrame(delta => {
      elapsed += delta
      if (elapsed < timings.autoplay.delayBetweenSpins) return
      detach()
      next()
    })
  }

  return {
    start, settled,
    /** Created by AA-096. */
    connect(begin: () => boolean) { pay = begin },
    /** Created by AA-096. */
    update(phase: Phase) {
      idle = phase === 'idle'
      if (!button) return
      const inFeature = phase === 'featurePending' || phase === 'featureComplete'
        || !root?.querySelector<HTMLElement>('#feature-readouts')?.hidden
      button.hidden = !allowed || !!inFeature
      button.disabled = !allowed || !idle || active
      button.ariaLabel = strings.ui.autoplay
      button.textContent = active ? strings.ui.autoplaySpinsLeft.replace('{count}', String(remaining)) : ''
    },
    /** Created by AA-096. */
    get open() { return !!dialog?.open },
    /** Created by AA-096. */
    get active() { return active },
    /** Created by AA-096. */
    get remaining() { return remaining },
  }
}
