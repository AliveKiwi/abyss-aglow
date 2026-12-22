import presentation from '../data/presentation.json' with { type: 'json' }
import strings from '../data/strings.en.json' with { type: 'json' }
import type { createMotionClock } from '../motion/clock'
import { waitForDismissal, type PanelButton } from './panel'

export type IntroView = {
  button: PanelButton & Pick<HTMLButtonElement, 'ariaLabel'>
  open: (count: string, caption: string) => Promise<void>
  draw: (elapsed: number) => void
  close: () => void
  musicLevel: (level: number) => void
}

/** Created by AA-078. Modified by AA-088. */
export async function showIntro(clock: ReturnType<typeof createMotionClock>, view: IntroView, award: number) {
  const { featureIntroCount, featureIntroCaption, featureIntroTitleAlt } = strings.panels
  const count = featureIntroCount.replace('{count}', String(award))
  // Loading artwork and playing the trigger must not consume reading time.
  await view.open(count, featureIntroCaption)
  const { button } = view
  button.ariaLabel = `${featureIntroTitleAlt} · ${count} ${featureIntroCaption} · ${strings.ui.continue}`
  view.musicLevel(presentation.audio.duckMusicDuringFeatureIntro)
  // Callback created by AA-088.
  return waitForDismissal(clock, button, 'intro', view.draw, () => {
    view.close()
    view.musicLevel(1)
  })
}
