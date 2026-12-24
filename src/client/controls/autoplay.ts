import type { InitReply } from '../../protocol/init'
import { connectLimits, reachedLimit, type Limits } from './limits'
import { bindButton } from './button'
import strings from '../data/strings.en.json' with { type: 'json' }
import timings from '../data/presentation.json' with { type: 'json' }
import type { createMotionClock } from '../motion/clock'
import type { Phase } from '../round/present'

/** Created by AA-096. Modified by AA-097, AA-098, AA-118. */
export function createAutoplay(
  clock: ReturnType<typeof createMotionClock>, allowed: boolean,
  controls?: { root: HTMLElement, currency: InitReply['currency'] },
) {
  const root = controls?.root
  let pay: (() => boolean) | undefined
  let cancelWait: (() => void) | undefined
  let refresh: (() => void) | undefined
  let remaining = 0
  let limits: Limits = {}
  let stopAfterFeature = false
  let active = false
  let idle = false
  const button = root?.querySelector<HTMLButtonElement>('#autoplay')
  const dialog = root?.querySelector<HTMLDialogElement>('#auto-panel')
  if (allowed && button && dialog && controls) {
    const readLimits = connectLimits(dialog, controls.currency)
    dialog.querySelector('h2')!.textContent = strings.panels.autoplayTitle
    dialog.querySelector('form button')!.textContent = strings.ui.close
    for (const count of timings.autoplay.options) {
      const choice = document.createElement('button')
      choice.textContent = String(count)
      // Callback created by AA-096. Modified by AA-098.
      bindButton(choice, () => {
        if (!dialog.open) return
        const selected = readLimits()
        if (!selected) return
        dialog.close()
        start(count, selected)
      })
      dialog.querySelector('section')!.append(choice)
    }
    // Callback created by AA-096. Modified by AA-097.
    bindButton(button, () => {
      if (active) stop()
      else if (idle) dialog.showModal()
    })
  }

  /** Created by AA-097. */
  function stop() {
    cancelWait?.()
    cancelWait = undefined
    active = false
    remaining = 0
    refresh?.()
  }

  /** Created by AA-096. Modified by AA-097. */
  function next() {
    remaining--
    if (!pay?.()) stop()
  }

  /** Created by AA-096. Modified by AA-098. */
  function start(count: number, selected: Limits = {}) {
    if (!allowed || active || !idle || !timings.autoplay.options.includes(count)) return
    limits = { ...selected }
    stopAfterFeature = false
    active = true
    remaining = count
    next()
  }

  /** Created by AA-096. Modified by AA-097, AA-098. */
  function settled(totalWin: number, balance: number) {
    if (!active) return
    if (!remaining || stopAfterFeature || reachedLimit(limits, totalWin, balance)) return stop()
    let elapsed = 0
    // Callback created by AA-096. Modified by AA-097.
    const detach = clock.onFrame(delta => {
      elapsed += delta
      if (elapsed < timings.autoplay.delayBetweenSpins) return
      detach()
      cancelWait = undefined
      next()
    })
    cancelWait = detach
  }

  return {
    start, settled, stop,
    /** Created by AA-096. Modified by AA-097. */
    connect(begin: () => boolean, stopped: () => void) {
      pay = begin
      refresh = stopped
    },
    /** Created by AA-096. Modified by AA-097, AA-098, AA-118. */
    update(phase: Phase) {
      idle = phase === 'idle'
      if (active && limits.feature && phase === 'featurePending') stopAfterFeature = true
      if (!button) return
      const inFeature = phase === 'featurePending' || phase === 'featureComplete'
        || !root?.querySelector<HTMLElement>('#feature-readouts')?.hidden
      button.hidden = !allowed || !!inFeature
      button.disabled = !allowed || (!idle && !active)
      const label = active ? `${strings.ui.stop} ${strings.ui.autoplay}` : strings.ui.autoplay
      const stopLabel = active ? strings.ui.stop : ''
      const count = active ? strings.ui.autoplaySpinsLeft.replace('{count}', String(remaining)) : ''
      if (button.ariaLabel !== label) button.ariaLabel = label
      if (button.dataset.stop !== stopLabel) button.dataset.stop = stopLabel
      if (button.textContent !== count) button.textContent = count
    },
    /** Created by AA-096. */
    get open() { return !!dialog?.open },
    /** Created by AA-096. */
    get active() { return active },
    /** Created by AA-096. */
    get remaining() { return remaining },
  }
}
