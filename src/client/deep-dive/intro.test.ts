import { expect, test, vi } from 'vitest'
import { initReply } from '../../../tests/fixtures/init'
import { hasPublicFile } from '../../../tests/fixtures/public-file'
import { exampleSpin } from '../../../tests/fixtures/spin-controls'
import { createMotionClock } from '../motion/clock'
import { createPresentation } from '../round/present'

/** Created by AA-078. */
function setup(reply: ReturnType<typeof exampleSpin>) {
  const clock = createMotionClock()
  const button = Object.assign(new EventTarget(), { hidden: true, disabled: true, ariaLabel: '' })
  const intro = {
    button, open: vi.fn(), draw: vi.fn(), close: vi.fn(), musicLevel: vi.fn(),
  }
  const highlights = { show: vi.fn(), scaleWinners: vi.fn() }
  const win = { textContent: '' }
  const lock = vi.fn()
  const presenter = createPresentation({
    win, amount: { textContent: '' }, message: { textContent: '' },
    paint: vi.fn(), highlight: highlights.show, trigger: { clock, play: vi.fn(), highlights }, intro,
  }, initReply, lock)
  expect(presenter.begin(reply.round.totalBet)).toBe(true)
  const done = presenter.present({ ...reply, requestId: 'feature-intro' })

  /** Created by AA-078. */
  async function finishTrigger() {
    clock.advance(2_199)
    await Promise.resolve()
    expect(intro.open).not.toHaveBeenCalled()
    clock.advance(1)
    // Wait for the panel to finish opening before stepping its clock.
    await Promise.resolve()
    expect(intro.open).toHaveBeenCalledOnce()
    await Promise.resolve()
  }

  /** Created by AA-078. */
  function tap() {
    button.dispatchEvent(new Event('click'))
  }

  return { clock, intro, button, win, lock, presenter, done, finishTrigger, tap }
}

// Created by AA-078.
test.each([
  { id: 'base_trigger_3', award: '10', payout: '$2.00' },
  { id: 'base_trigger_4', award: '15', payout: '$10.00' },
  { id: 'base_trigger_5', award: '25', payout: '$50.00' },
])('$id announces $award spins and waits four seconds from opening', async ({ id, award, payout }) => {
  const { clock, intro, button, win, presenter, done, finishTrigger, tap } = setup(exampleSpin(id))
  await finishTrigger()
  expect(intro.open).toHaveBeenCalledExactlyOnceWith(award, 'FREE SPINS AWARDED')
  expect(win.textContent).toBe(payout)
  expect(button.hidden).toBe(false)
  expect(button.ariaLabel).toContain(`${award} FREE SPINS AWARDED`)
  expect(intro.musicLevel).toHaveBeenCalledExactlyOnceWith(0.4)
  clock.advance(3_999)
  expect(intro.close).not.toHaveBeenCalled()
  expect(presenter.begin(100)).toBe(false)
  clock.advance(1)
  expect(intro.close).toHaveBeenCalledOnce()
  await done
  tap()
  clock.advance(5_000)
  expect(intro.close).toHaveBeenCalledOnce()
  expect(intro.musicLevel.mock.calls).toEqual([[0.4], [1]])
  expect(button.hidden).toBe(true)
  expect(presenter.phase).toBe('featurePending')
  expect(presenter.begin(100)).toBe(false)
})

// Created by AA-078.
test('a tap at 1199 ms is forgotten and a fresh tap at 1200 ms cancels automatic exit', async () => {
  const { clock, intro, button, done, finishTrigger, tap, lock } = setup(exampleSpin('base_trigger_4'))
  await finishTrigger()
  clock.advance(1_199)
  tap()
  expect(intro.close).not.toHaveBeenCalled()
  expect(button.disabled).toBe(true)
  clock.advance(1)
  expect(button.disabled).toBe(false)
  expect(intro.close).not.toHaveBeenCalled()
  tap()
  expect(intro.close).toHaveBeenCalledOnce()
  await done
  expect(button.disabled).toBe(true)
  const frames = intro.draw.mock.calls.length
  tap()
  clock.advance(2_800)
  expect(intro.draw).toHaveBeenCalledTimes(frames)
  expect(intro.close).toHaveBeenCalledOnce()
  expect(intro.musicLevel.mock.calls).toEqual([[0.4], [1]])
  expect(lock.mock.calls).toEqual([['idle'], ['requesting'], ['presenting'], ['featurePending']])
})

// Created by AA-078.
test('the server award wins even if a different number is expected from the same pictures', async () => {
  const reply = exampleSpin('base_trigger_4')
  // Deliberately change the award in the reply to catch a client-side lookup by Scatter count.
  reply.spin.freeSpinsAwarded = 25
  reply.round.freeSpins!.awarded = 25
  reply.round.freeSpins!.remaining = 25
  const { clock, intro, done, finishTrigger } = setup(reply)
  await finishTrigger()
  expect(intro.open).toHaveBeenCalledExactlyOnceWith('25', 'FREE SPINS AWARDED')
  clock.advance(4_000)
  await done
})

// Created by AA-078.
test('waiting for artwork uses none of the reading time, even across a long frame', async () => {
  const { clock, intro, button, finishTrigger, tap, done } = setup(exampleSpin('base_trigger_4'))
  let ready!: () => void
  // Callback created by AA-078.
  intro.open.mockReturnValueOnce(new Promise<void>(resolve => { ready = resolve }))
  await finishTrigger()
  clock.advance(6_000)
  tap()
  expect(button.hidden).toBe(true)
  expect(intro.draw).not.toHaveBeenCalled()
  expect(intro.musicLevel).not.toHaveBeenCalled()
  ready()
  await Promise.resolve()
  expect(intro.draw).toHaveBeenCalledExactlyOnceWith(0)
  clock.advance(1_199)
  tap()
  expect(intro.close).not.toHaveBeenCalled()
  clock.advance(5_000)
  await done
  tap()
  expect(intro.close).toHaveBeenCalledOnce()
  expect(button.disabled).toBe(true)
})

// Created by AA-078.
test('the title, popup and Continue button ship with the game', () => {
  for (const file of ['lettering/title_free_spins.png', 'ui/panels/panel_popup.png', 'ui/buttons/btn_pill_teal.png']) {
    expect.soft(hasPublicFile('/assets/art/' + file), file).toBe(true)
  }
})
