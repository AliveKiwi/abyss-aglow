import { expect, test } from 'vitest'
import { setupSpinControls } from '../../../tests/fixtures/spin-controls'
import { createMenu } from './menu'

// Created by AA-091.
test('an open panel takes both inputs, closing restores idle, moving reels reject Menu', () => {
  const button = Object.assign(new EventTarget(), { disabled: true, hidden: false })
  const panel = Object.assign(new EventTarget(), {
    open: false,
    /** Created by AA-091. */
    showModal() { this.open = true },
    /** Created by AA-091. */
    close() { this.open = false }
  })
  const menu = createMenu(button, panel)
  const { space, tap, request, changes } = setupSpinControls(undefined, undefined, { menu })
  button.dispatchEvent(new Event('click'))
  expect(panel.open).toBe(true)
  space()
  tap(1000)
  expect(request).not.toHaveBeenCalled()
  expect(changes).toEqual([])
  panel.close()
  tap(1500)
  expect(request).toHaveBeenCalledTimes(1)
  expect(changes).toEqual(['$1,249.00'])
  button.dispatchEvent(new Event('click'))
  expect(panel.open).toBe(false)
})
