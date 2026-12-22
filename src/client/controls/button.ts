import ui from '../data/ui.json' with { type: 'json' }

type Button = EventTarget & Pick<HTMLButtonElement, 'disabled'> & Partial<Pick<HTMLButtonElement, 'dataset'>>

/** Created by AA-090. */
export function targetSize(diameter: number) {
  return Math.max(ui.minimumTarget, diameter)
}

/** Created by AA-090. */
export function bindButton(button: Button, act: (event: Event) => void) {
  // Callback created by AA-090.
  button.addEventListener('pointerdown', () => {
    if (!button.disabled && button.dataset) button.dataset.pressed = 'true'
  })
  /** Created by AA-090. */
  function release() {
    if (button.dataset) delete button.dataset.pressed
  }
  for (const event of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) {
    button.addEventListener(event, release)
  }
  // Callback created by AA-090.
  button.addEventListener('click', event => {
    if (!button.disabled) act(event)
  })
}
