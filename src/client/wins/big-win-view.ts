import type { BitmapFont } from 'pixi.js'
import type { fitLayout } from '../app/layout'
import layout from '../data/layout.json' with { type: 'json' }
import motion from '../data/motion.json' with { type: 'json' }

const lettering = '/assets/art/lettering/title_big_win.png'
const rays = '/assets/art/fx/fx_sunburst.png'
const font = '/assets/art/fonts/abyss_gold.fnt'

/** Created by AA-073. */
export async function createBigWinLayer() {
  const { Assets, BitmapText, Container, Sprite, Texture } = await import('pixi.js')
  const layer = new Container({ label: 'bigWin', visible: false })
  const shade = layer.addChild(new Sprite({ texture: Texture.WHITE, tint: 0x020413, alpha: 0.68 }))
  const group = layer.addChild(new Container())

  /** Created by AA-073. */
  function arrange(
    { orientation, stage }: ReturnType<typeof fitLayout>,
    screen: { width: number, height: number },
  ) {
    // The shade covers the whole viewport. The title stays inside the safe stage.
    shade.setSize(screen.width, screen.height)
    const { center, scale } = layout[orientation].overlays.bigWin
    group.position.set(stage.x + center[0] * stage.scale, stage.y + center[1] * stage.scale)
    group.scale.set(stage.scale * scale)
  }

  /** Created by AA-073. */
  async function load(controls: HTMLElement) {
    await Assets.load([lettering, rays, font])
    const burst = group.addChild(new Sprite({
      texture: Assets.get(rays), anchor: 0.5, blendMode: 'add', alpha: 0.6,
    }))
    burst.scale.set(1.6)
    const title = group.addChild(new Sprite({ texture: Assets.get(lettering), anchor: 0.5 }))
    const amount = group.addChild(new BitmapText({
      text: '', style: { fontFamily: 'abyss_gold', fontSize: 120 }, anchor: 0.5,
    }))
    const [x, y] = layout.overlayOffsets.bigWinAmount
    amount.position.set(x, y)
    // Pixi includes half the font's baseline offset below a centred line of digits.
    amount.pivot.y = Assets.get<BitmapFont>(font).baseLineOffset / 2
    const { big_in, big_loop } = motion.bigwin

    /** Created by AA-073. */
    function draw(text: string, elapsed: number, opacity: number) {
      layer.visible = true
      layer.alpha = opacity
      controls.style.setProperty('--control-opacity', String(1 - shade.alpha * opacity))
      const wave = elapsed < big_in.durationMs
        ? 0.06 * Math.sin(Math.PI * elapsed / big_in.durationMs)
        : 0.015 * Math.sin(2 * Math.PI * (elapsed - big_in.durationMs) / big_loop.durationMs)
      title.scale.set(820 / title.texture.width * (0.75 + 0.25 * opacity + wave))
      burst.rotation = elapsed * 0.0001
      amount.text = text
    }

    /** Created by AA-073. */
    function close() {
      layer.visible = false
      controls.style.removeProperty('--control-opacity')
    }

    return { draw, close }
  }

  return { layer, arrange, load }
}
