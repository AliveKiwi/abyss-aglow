import { bindButton } from '../controls/button'
import { preference } from '../controls/preferences'
import strings from '../data/strings.en.json' with { type: 'json' }

/** Created by AA-095. */
export function motionChoice(os: { matches: boolean }, choice: { active: boolean }) {
  return {
    /** Created by AA-095. */
    get active() { return os.matches || choice.active },
  }
}

/** Created by AA-095. */
export function connectReduced(button: HTMLButtonElement) {
  const choice = preference('reduced')
  const os = matchMedia('(prefers-reduced-motion: reduce)')
  const reduced = motionChoice(os, choice)
  button.textContent = strings.ui.reduced

  /** Created by AA-095. */
  function refresh() {
    button.disabled = os.matches
    button.ariaPressed = String(reduced.active)
  }
  // Callback created by AA-095.
  bindButton(button, () => {
    choice.toggle()
    refresh()
  })
  os.addEventListener('change', refresh)
  refresh()
  return reduced
}
