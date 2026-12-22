import presentation from '../data/presentation.json' with { type: 'json' }
import strings from '../data/strings.en.json' with { type: 'json' }
import type { createMotionClock } from '../motion/clock'

export type IntroView = {
  button: EventTarget & Pick<HTMLButtonElement, 'hidden' | 'disabled' | 'ariaLabel'>
  open: (count: string, caption: string) => Promise<void>
  draw: (elapsed: number) => void
  close: () => void
  musicLevel: (level: number) => void
}

const { panelMinTime, autoContinueAfter } = presentation.freeSpins.intro

/** Created by AA-078. */
export async function showIntro(clock: ReturnType<typeof createMotionClock>, view: IntroView, award: number) {
  const { featureIntroCount, featureIntroCaption, featureIntroTitleAlt } = strings.panels
  const count = featureIntroCount.replace('{count}', String(award))
  // Loading artwork and playing the trigger must not consume reading time.
  await view.open(count, featureIntroCaption)
  const { button } = view
  button.ariaLabel = `${featureIntroTitleAlt} · ${count} ${featureIntroCaption} · ${strings.ui.continue}`
  button.disabled = true
  button.hidden = false
  view.musicLevel(presentation.audio.duckMusicDuringFeatureIntro)
  let elapsed = 0
  view.draw(elapsed)
  // Callback created by AA-078.
  return new Promise<void>(resolve => {
    // Callback created by AA-078.
    const detach = clock.onFrame(delta => {
      elapsed += delta
      if (elapsed >= autoContinueAfter) return dismiss()
      if (button.disabled && elapsed >= panelMinTime) {
        button.disabled = false
        button.addEventListener('click', dismiss)
      }
      view.draw(elapsed)
    })

    /** Created by AA-078. */
    function dismiss() {
      detach()
      button.removeEventListener('click', dismiss)
      button.disabled = true
      button.hidden = true
      view.close()
      view.musicLevel(1)
      resolve()
    }
  })
}
