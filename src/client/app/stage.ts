import type { Application } from 'pixi.js'
import designs from '../data/layout.json' with { type: 'json' }
import { createReelFrame } from '../reels/frame'
import { createReelWindow, type ReelWindow } from '../reels/window'
import { fitLayout } from './layout'

type StageHost = Pick<HTMLElement, 'append'>
type StageApp = Pick<Application, 'canvas' | 'start' | 'destroy'>

const mounts = new WeakMap<StageHost, () => void>()

/** Created by AA-050. */
function positionBalance({ orientation, stage }: ReturnType<typeof fitLayout>) {
  const { center, labelCenter, size } = designs[orientation].fields.balance
  const style = document.getElementById('game')!.style
  style.setProperty('--balance-x', `${stage.x + center[0] * stage.scale}px`)
  style.setProperty('--balance-y', `${stage.y + center[1] * stage.scale}px`)
  style.setProperty('--balance-label-y', `${stage.y + labelCenter[1] * stage.scale}px`)
  style.setProperty('--balance-width', `${size[0]}px`)
  style.setProperty('--balance-height', `${size[1]}px`)
  style.setProperty('--balance-scale', String(stage.scale))
}

/** Created by AA-047. Modified by AA-048, AA-050, AA-051. */
export async function createPixiApp(view?: ReelWindow) {
  const { Application, Container } = await import('pixi.js')
  const reels = view ?? await createReelWindow()
  const app = new Application()
  await app.init({ autoStart: false, backgroundAlpha: 0, resizeTo: window })
  const background = new Container({ label: 'background' })
  const game = new Container({ label: 'game' })
  app.stage.addChild(background, game)
  const arrangeFrame = await createReelFrame(background, game, reels.layer)

  /** Created by AA-048. Modified by AA-050, AA-051. */
  function resize() {
    const style = getComputedStyle(document.documentElement)
    const layout = fitLayout(app.screen.width, app.screen.height, {
      top: parseFloat(style.getPropertyValue('--safe-top')) || 0,
      right: parseFloat(style.getPropertyValue('--safe-right')) || 0,
      bottom: parseFloat(style.getPropertyValue('--safe-bottom')) || 0,
      left: parseFloat(style.getPropertyValue('--safe-left')) || 0,
    })
    background.position.set(layout.background.x, layout.background.y)
    background.scale.set(layout.background.scale)
    game.position.set(layout.stage.x, layout.stage.y)
    game.scale.set(layout.stage.scale)
    arrangeFrame(layout.orientation)
    reels.arrange(layout.orientation)
    positionBalance(layout)
  }

  resize()
  app.renderer.on('resize', resize)
  return app
}

/** Created by AA-047. Modified by AA-048. */
export async function mountStage(host: StageHost, create: () => Promise<StageApp> = createPixiApp) {
  mounts.get(host)?.()
  let app: StageApp | undefined

  /** Created by AA-047. Modified by AA-048. */
  function dispose() {
    if (mounts.get(host) === dispose) mounts.delete(host)
    app?.destroy(true, { children: true })
    app = undefined
  }

  // Reserve the host before awaiting Pixi. A newer mount can take it while we wait.
  mounts.set(host, dispose)
  try {
    app = await create()
    if (mounts.get(host) === dispose) {
      host.append(app.canvas)
      app.start()
    } else {
      dispose()
    }
    return dispose
  } catch (error) {
    dispose()
    throw error
  }
}
