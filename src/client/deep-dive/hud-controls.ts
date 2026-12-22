import { bindButton } from '../controls/button'
import strings from '../data/strings.en.json' with { type: 'json' }
import type { HudView } from './hud'

/** Created by AA-080. Modified by AA-081, AA-090. */
export function createHudControls(root: HTMLElement, setMuted: (muted: boolean) => void): HudView {
  const readouts = root.querySelector<HTMLElement>('#feature-readouts')!
  const meter = root.querySelector<HTMLOutputElement>('#lure-multiplier')!
  const counter = root.querySelector<HTMLOutputElement>('#free-spins-count')!
  const sound = root.querySelector<HTMLButtonElement>('#sound')!
  const info = root.querySelector<HTMLButtonElement>('#info')!
  const rules = root.querySelector<HTMLDialogElement>('#feature-info')!
  meter.ariaLabel = strings.ui.lureMultiplier
  counter.ariaLabel = strings.ui.freeSpins
  sound.ariaLabel = strings.ui.sound
  sound.ariaPressed = 'true'
  info.ariaLabel = strings.ui.info
  const feature = strings.rules.pages[3]
  rules.querySelector('h2')!.textContent = feature.heading
  for (const line of feature.body) {
    const item = document.createElement('li')
    item.textContent = line
    rules.querySelector('ul')!.append(item)
  }
  rules.querySelector('button')!.textContent = strings.ui.close

  // Callback created by AA-080.
  bindButton(sound, () => {
    const muted = sound.ariaPressed === 'true'
    setMuted(muted)
    sound.ariaPressed = String(!muted)
  })
  // Callback created by AA-080.
  bindButton(info, () => rules.showModal())

  /** Created by AA-080. */
  function betweenSpins(available: boolean) {
    for (const button of [sound, info]) {
      button.hidden = readouts.hidden
      button.disabled = !available || Boolean(readouts.hidden)
    }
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
