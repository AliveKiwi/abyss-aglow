import type { Sprite } from 'pixi.js'
import type { fitLayout } from '../app/layout'

const artwork = {
  freeLandscape: '/assets/art/backgrounds/bg_freespins_landscape.webp',
  freePortrait: '/assets/art/backgrounds/bg_freespins_portrait.webp',
  bubble: '/assets/art/fx/fx_bubble.png',
  glow: '/assets/art/fx/fx_glow.png',
  ray: '/assets/art/fx/fx_ray.png',
}

/** Created by AA-079. */
export async function createTransitionLayer(controls: HTMLElement) {
  const { Assets, Container, Sprite, Texture } = await import('pixi.js')
  const layer = new Container({ label: 'dive', visible: false })
  const water = layer.addChild(new Sprite({ texture: Texture.WHITE, tint: 0x02112d }))
  const light = layer.addChild(new Sprite({ anchor: 0.5, tint: 0x14dce2, blendMode: 'add' }))
  const rays: Sprite[] = []
  const bubbles: Sprite[] = []
  let width = 0
  let height = 0

  /** Created by AA-079. */
  async function load() {
    if (bubbles.length) return
    // Callback created by AA-079.
    await Assets.load(Object.entries(artwork).map(([alias, src]) => ({ alias, src })))
    light.texture = Assets.get('glow')
    for (let i = 0; i < 9; i++) {
      rays.push(layer.addChild(new Sprite({
        texture: Assets.get('ray'), anchor: { x: 0.5, y: 0 }, tint: 0x6afaff, blendMode: 'add',
      })))
    }
    for (let i = 0; i < 84; i++) {
      bubbles.push(layer.addChild(new Sprite({
        texture: Assets.get('bubble'), anchor: 0.5, tint: 0xa5fbff, blendMode: 'add',
      })))
    }
  }

  /** Created by AA-079. */
  function arrange(_: ReturnType<typeof fitLayout>, screen: { width: number, height: number }) {
    width = screen.width
    height = screen.height
    water.setSize(width, height)
  }

  /** Created by AA-079. */
  function draw(opacity: number, progress: number) {
    layer.visible = opacity > 0
    if (!layer.visible) {
      controls.style.removeProperty('--control-opacity')
      return
    }
    controls.style.setProperty('--control-opacity', String(1 - opacity))
    water.alpha = opacity
    light.alpha = 0.85 * opacity
    light.position.set(width * 0.44, height * (0.22 - progress * 0.35))
    light.setSize(width * 2.3, height * 2.5)
    for (const [i, ray] of rays.entries()) {
      ray.position.set(width * (0.15 + i * 0.09), -height * 0.3)
      ray.rotation = (4 - i) * 0.065 + 0.12 * Math.sin(i + progress)
      ray.setSize(width * (i % 2 ? 0.08 : 0.2), height * 1.5)
      ray.alpha = opacity * (i % 2 ? 0.17 : 0.09)
    }
    // Larger, nearer bubbles rise faster. Derive positions from time so a resize keeps the same wave.
    const unit = Math.min(width, height)
    for (const [i, bubble] of bubbles.entries()) {
      const depth = ((i * 37) % 83) / 83
      const travel = progress * (0.5 + depth)
      const x = ((i * 0.618) % 1) + 0.016 * Math.sin(i + 8 * travel)
      const y = 1.1 - 1.2 * ((i * 0.75488 + travel) % 1)
      bubble.position.set(x * width, y * height)
      bubble.setSize(unit * (0.009 + 0.083 * depth ** 3))
      bubble.alpha = opacity * (0.3 + depth * 0.65)
    }
  }

  return { layer, arrange, load, draw }
}
