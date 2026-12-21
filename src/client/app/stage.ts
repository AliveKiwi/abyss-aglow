import type { Application } from 'pixi.js'

type StageHost = Pick<HTMLElement, 'append'>
type StageApp = Pick<Application, 'canvas' | 'start' | 'destroy'>

const mounts = new WeakMap<StageHost, () => void>()

/** Created by AA-047. */
async function createPixiApp() {
  const { Application } = await import('pixi.js')
  const app = new Application()
  await app.init({ autoStart: false, backgroundAlpha: 0, resizeTo: window })
  return app
}

/** Created by AA-047. */
export async function mountStage(host: StageHost, create: () => Promise<StageApp> = createPixiApp) {
  mounts.get(host)?.()
  let app: StageApp | undefined

  /** Created by AA-047. */
  function dispose() {
    if (mounts.get(host) === dispose) mounts.delete(host)
    app?.destroy(true)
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
