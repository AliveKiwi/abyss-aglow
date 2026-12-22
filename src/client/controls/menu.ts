import type { Phase } from '../round/present'
import type { connectInfo } from './info'
import { bindButton } from './button'

type Trigger = EventTarget & Pick<HTMLButtonElement, 'hidden' | 'disabled'>
type Panel = Pick<HTMLDialogElement, 'open' | 'showModal'>

/** Created by AA-091. Modified by AA-093. */
export function createMenu(button: Trigger, panel: Panel, info?: ReturnType<typeof connectInfo>) {
  let idle = false
  /** Created by AA-091. Modified by AA-093. */
  function available() {
    return idle && !panel.open && !info?.open
  }
  // Callback created by AA-091.
  bindButton(button, () => {
    if (available()) panel.showModal()
  })
  return {
    /** Created by AA-091. Modified by AA-093. */
    get open() { return panel.open || !!info?.open },
    /** Created by AA-091. Modified by AA-093. */
    update(phase: Phase) {
      info?.update(phase)
      idle = phase === 'idle'
      button.hidden = !idle
      button.disabled = !available()
    },
  }
}
