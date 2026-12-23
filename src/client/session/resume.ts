import type { SavedRound } from '../../protocol/round'
import strings from '../data/strings.en.json' with { type: 'json' }

/** Created by AA-104. */
export function resumeRoute(round: SavedRound | null) {
  if (!round) return { stage: 'idle', scene: 'base' } as const
  if (!round.complete && round.freeSpins?.played === 0) {
    return { stage: 'trigger', scene: 'base', round } as const
  }
  return { stage: round.complete ? 'outro' : 'freeSpins', scene: 'freeSpins', round } as const
}

/** Created by AA-104. */
export function createWelcome(panel: HTMLDialogElement) {
  panel.querySelector('h2')!.textContent = strings.panels.resumeTitle
  panel.querySelector('p')!.textContent = strings.panels.resumeBody
  const button = panel.querySelector('button')!
  button.textContent = strings.ui.continue
  // Callback created by AA-104.
  panel.addEventListener('cancel', event => event.preventDefault())

  /** Created by AA-104. */
  return function welcome() {
    panel.showModal()
    // Callback created by AA-104.
    return new Promise<void>(resolve => {
      // Callback created by AA-104.
      button.addEventListener('click', () => {
        panel.close()
        resolve()
      }, { once: true })
    })
  }
}
