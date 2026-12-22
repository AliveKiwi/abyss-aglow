import type { Phase } from '../round/present'
import { bindButton } from './button'

type Trigger = EventTarget & Pick<HTMLButtonElement, 'hidden' | 'disabled'>
type Panel = Pick<HTMLDialogElement, 'open' | 'showModal'>

/** Created by AA-091. */
export function createMenu(button: Trigger, panel: Panel) {
  let idle = false
  /** Created by AA-091. */
  function available() {
    return idle && !panel.open
  }
  // Callback created by AA-091.
  bindButton(button, () => {
    if (available()) panel.showModal()
  })
  return {
    /** Created by AA-091. */
    get open() { return panel.open },
    /** Created by AA-091. */
    update(phase: Phase) {
      idle = phase === 'idle'
      button.hidden = !idle
      button.disabled = !available()
    },
  }
}
