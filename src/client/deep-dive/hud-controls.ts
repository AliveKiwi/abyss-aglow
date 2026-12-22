import { bindButton } from '../controls/button'
import strings from '../data/strings.en.json' with { type: 'json' }
import type { HudView } from './hud'

/** Created by AA-080. Modified by AA-081, AA-090, AA-093. */
export function createHudControls(root: HTMLElement, setMuted: (muted: boolean) => void): HudView {
  const readouts = root.querySelector<HTMLElement>('#feature-readouts')!
  const meter = root.querySelector<HTMLOutputElement>('#lure-multiplier')!
  const counter = root.querySelector<HTMLOutputElement>('#free-spins-count')!
  const sound = root.querySelector<HTMLButtonElement>('#sound')!
  const rules = root.querySelector<HTMLDialogElement>('#feature-info')!
  meter.ariaLabel = strings.ui.lureMultiplier
  counter.ariaLabel = strings.ui.freeSpins
  sound.ariaLabel = strings.ui.sound
  sound.ariaPressed = 'true'
  // Callback created by AA-080.
  bindButton(sound, () => {
    const muted = sound.ariaPressed === 'true'
    setMuted(muted)
    sound.ariaPressed = String(!muted)
  })

  /** Created by AA-080. Modified by AA-093. */
  function betweenSpins(available: boolean) {
    sound.hidden = readouts.hidden
    sound.disabled = !available || Boolean(readouts.hidden)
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
