import { preference, type Memory } from './preferences'
import { bindButton } from './button'
import strings from '../data/strings.en.json' with { type: 'json' }

type Button = EventTarget & Pick<HTMLButtonElement, 'ariaLabel' | 'ariaPressed' | 'hidden' | 'disabled'>

/** Created by AA-066. Modified by AA-090, AA-094. */
export function createTurbo(button: Button, allowed: boolean, memory?: Memory) {
  button.hidden = !allowed
  button.ariaLabel = strings.ui.turbo
  const choice = preference('turbo', memory)
  button.ariaPressed = String(allowed && choice.active)
  // Callback created by AA-066. Modified by AA-090, AA-094.
  bindButton(button, () => {
    if (allowed) button.ariaPressed = String(choice.toggle())
  })
  return {
    /** Created by AA-066. Modified by AA-094. */
    get active() { return allowed && choice.active },
    /** Created by AA-066. */
    setLocked(locked: boolean) { button.disabled = locked },
  }
}
