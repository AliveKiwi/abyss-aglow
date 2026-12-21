import type { Application } from 'pixi.js'
import { fitLayout } from './layout'

type StageHost = Pick<HTMLElement, 'append'>
type StageApp = Pick<Application, 'canvas' | 'start' | 'destroy'>

const mounts = new WeakMap<StageHost, () => void>()

/** Created by AA-047. Modified by AA-048. */
async function createPixiApp() {
  const { Application, Container } = await import('pixi.js')
  const app = new Application()
  await app.init({ autoStart: false, backgroundAlpha: 0, resizeTo: window })
  const background = new Container({ label: 'background' })
  const game = new Container({ label: 'game' })
  app.stage.addChild(background, game)

  /** Created by AA-048. */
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
