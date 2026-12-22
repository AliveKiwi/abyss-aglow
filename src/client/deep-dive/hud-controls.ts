import strings from '../data/strings.en.json' with { type: 'json' }
import type { HudView } from './hud'

/** Created by AA-080. Modified by AA-081, AA-090, AA-093, AA-094. */
export function createHudControls(root: HTMLElement): HudView {
  const readouts = root.querySelector<HTMLElement>('#feature-readouts')!
  const meter = root.querySelector<HTMLOutputElement>('#lure-multiplier')!
  const counter = root.querySelector<HTMLOutputElement>('#free-spins-count')!
  const rules = root.querySelector<HTMLDialogElement>('#feature-info')!
  meter.ariaLabel = strings.ui.lureMultiplier
  counter.ariaLabel = strings.ui.freeSpins
  /** Created by AA-080. Modified by AA-093, AA-094. */
  function betweenSpins(available: boolean) {
    if (!available) rules.close()
  }

  return {
    betweenSpins,
    /** Created by AA-081. */
    infoOpen() { return rules.open },
    /** Created by AA-080. */
    show({ multiplier, count }) {
      meter.value = multiplier
      counter.value = count
      readouts.hidden = false
    },
    /** Created by AA-080. */
    hide() {
      readouts.hidden = true
      betweenSpins(false)
    },
  }
}
