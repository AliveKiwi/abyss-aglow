import { expect, test, vi } from 'vitest'
import layout from '../data/layout.json' with { type: 'json' }
import { bindButton, targetSize } from './button'

/** Created by AA-090. */
function setup() {
  const button = Object.assign(new EventTarget(), { disabled: false, dataset: {} as DOMStringMap })
  const act = vi.fn()
  bindButton(button, act)
  return { button, act }
}

// Created by AA-090.
test('a disabled button rejects even a dispatched click', () => {
  const { button, act } = setup()
  button.disabled = true
  button.dispatchEvent(new Event('pointerdown'))
  button.dispatchEvent(new Event('click'))
  expect(button.dataset.pressed).toBeUndefined()
  expect(act).not.toHaveBeenCalled()
})

// Created by AA-090.
test('cancel restores the face without acting and the next click works once', () => {
  const { button, act } = setup()
  button.dispatchEvent(new Event('pointerdown'))
  expect(button.dataset.pressed).toBe('true')
  button.dispatchEvent(new Event('pointercancel'))
  expect(button.dataset.pressed).toBeUndefined()
  expect(act).not.toHaveBeenCalled()
  button.dispatchEvent(new Event('click'))
  expect(act).toHaveBeenCalledTimes(1)
})

// Created by AA-090.
test('the smallest target keeps its full design diameter on each stage', () => {
  expect(targetSize(layout.landscape.buttons.betMinus.diameter)).toBe(76)
  expect(targetSize(layout.portrait.buttons.betMinus.diameter)).toBe(84)
  expect(targetSize(60)).toBe(76)
})
