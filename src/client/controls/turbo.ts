import { bindButton } from './button'
import strings from '../data/strings.en.json' with { type: 'json' }

type Button = EventTarget & Pick<HTMLButtonElement, 'ariaLabel' | 'ariaPressed' | 'hidden' | 'disabled'>
type Preferences = {
  getItem(key: string): string | null | undefined
  setItem(key: string, value: string): void
}

const key = 'abyss-aglow.turbo'

/** Created by AA-066. Modified by AA-090. */
export function createTurbo(button: Button, allowed: boolean, memory?: Preferences) {
  button.hidden = !allowed
  button.ariaLabel = strings.ui.turbo
  let active = false
  try {
    active = allowed && (memory ?? localStorage).getItem(key) === 'true'
  } catch {
    // Browser storage can be unavailable in a restricted tab.
  }
  button.ariaPressed = String(active)
  // Callback created by AA-066. Modified by AA-090.
  bindButton(button, () => {
    if (!allowed) return
    active = !active
    button.ariaPressed = String(active)
    try {
      (memory ?? localStorage).setItem(key, String(active))
    } catch {
      // The selection still works for this session.
    }
  })
  return {
    /** Created by AA-066. */
    get active() { return active },
    /** Created by AA-066. */
    setLocked(locked: boolean) { button.disabled = locked },
  }
}
