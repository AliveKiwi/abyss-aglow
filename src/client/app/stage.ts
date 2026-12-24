import type { Application, Container, Texture } from 'pixi.js'
import math from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import { targetSize } from '../controls/button'
import ui from '../data/ui.json' with { type: 'json' }
import designs from '../data/layout.json' with { type: 'json' }
import { createMotionClock } from '../motion/clock'
import { createReelFrame } from '../reels/frame'
import { createReelWindow, type ReelWindow } from '../reels/window'
import { fitLayout } from './layout'
import { connectVisibility } from './visibility'

type StageHost = Pick<HTMLElement, 'append'>
type StageApp = Pick<Application, 'canvas' | 'start' | 'destroy'>
type Overlay = {
  layer: Container
  arrange: (layout: ReturnType<typeof fitLayout>, screen: { width: number, height: number }) => void
}

const mounts = new WeakMap<StageHost, () => void>()

/** Created by AA-050. Modified by AA-052, AA-053, AA-054, AA-066, AA-080, AA-090, AA-091, AA-096. */
function positionControls({ orientation, stage }: ReturnType<typeof fitLayout>) {
  const { fields, buttons, message } = designs[orientation]
  document.getElementById('game')!.style.setProperty('--stage-scale', String(stage.scale))

  /** Created by AA-052. */
  function place(id: string, [x, y]: number[], size?: number[]) {
    const style = document.getElementById(id)!.style
    style.left = `${stage.x + x * stage.scale}px`
    style.top = `${stage.y + y * stage.scale}px`
    if (size) {
      style.width = `${size[0]}px`
      style.height = `${size[1]}px`
    }
  }

  for (const name of ['balance', 'bet', 'win'] as const) {
    const { center, labelCenter, size } = fields[name]
    place(`${name}-label`, labelCenter)
    place(`${name}-amount`, center, size)
  }
  document.getElementById('game')!.style.setProperty('--pressed-scale', String(ui.pressedScale))
  for (const [id, button] of [
    ['bet-minus', buttons.betMinus], ['bet-plus', buttons.betPlus],
    ['turbo', buttons.turbo], ['spin', buttons.spin],
    ['autoplay', buttons.autoplay], ['menu', buttons.menu], ['info', buttons.info], ['sound', buttons.sound],
  ] as const) {
    const size = targetSize(button.diameter)
    place(id, button.center, [size, size])
  }
  place('spin-message', message.center)
  document.getElementById('spin-message')!.style.fontSize = `${message.size}px`
}

/** Created by AA-047. Modified by AA-048, AA-050, AA-051, AA-052, AA-055, AA-057, AA-073, AA-078, AA-107, AA-108, AA-117, AA-118. */
export async function createPixiApp(
  view?: ReelWindow, clock = createMotionClock(), visibility?: ReturnType<typeof connectVisibility>,
  ...overlays: Overlay[]
) {
  const { Application, Assets, Container } = await import('pixi.js')
  const reels = view ?? await createReelWindow()
  const app = new Application()
  // The sea covers the viewport. All taps and swipes belong to the HTML controls.
  await app.init({
    autoStart: false, backgroundAlpha: 1, resizeTo: window,
    eventMode: 'none', eventFeatures: { move: false, globalMove: false, click: false, wheel: false },
  })
  /** The next spin can need any reel image, even after a minute without a hit. Created by AA-118. */
  function prepareReelTexture(texture: Texture) {
    texture.source.autoGarbageCollect = false
    app.renderer.texture.initSource(texture.source)
  }

  // Keep only the fixed reel artwork resident. Let Pixi reclaim unused scene assets.
  for (const { id } of math.symbols) {
    prepareReelTexture(Assets.get(id))
    prepareReelTexture(Assets.get(id + '_blur'))
  }
  prepareReelTexture(reels.glow.texture)
  prepareReelTexture(Assets.get('winFrame'))
  // Callback created by AA-117.
  reels.lines.onPrepared(() => app.renderer.graphicsContext.updateGpuContext(reels.lines.layer.context))
  const background = new Container({ label: 'background' })
  const game = new Container({ label: 'game' })
  app.stage.addChild(background, game)
  for (const overlay of overlays) app.stage.addChild(overlay.layer)
  const arrangeFrame = await createReelFrame(background, game, reels)

  /** Created by AA-048. Modified by AA-050, AA-051, AA-052, AA-073, AA-078, AA-108. */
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
    for (const overlay of overlays) overlay.arrange(layout, app.screen)
    positionControls(layout)
    clock.reproject()
  }

  resize()
  app.renderer.on('resize', resize)
  const page = visibility ?? connectVisibility(document)
  page.attach(app, clock)
  return app
}

/** Created by AA-047. Modified by AA-048, AA-107. */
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
      // A stage mounted in a hidden tab starts when the page becomes visible.
      if (!app.canvas.ownerDocument?.hidden) app.start()
    } else {
      dispose()
    }
    return dispose
  } catch (error) {
    dispose()
    throw error
  }
}
