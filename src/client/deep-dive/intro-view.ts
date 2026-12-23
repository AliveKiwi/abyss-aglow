import type { BitmapFont, Sprite, Text } from 'pixi.js'
import { loadOnce } from '../app/assets'
import type { fitLayout } from '../app/layout'
import layout from '../data/layout.json' with { type: 'json' }
import motion from '../data/motion.json' with { type: 'json' }
import strings from '../data/strings.en.json' with { type: 'json' }

const title = '/assets/art/lettering/title_free_spins.png'
const panel = '/assets/art/ui/panels/panel_popup.png'
const pill = '/assets/art/ui/buttons/btn_pill_teal.png'
const font = '/assets/art/fonts/abyss_gold.fnt'

/** Created by AA-078. Modified by AA-114. */
export async function createIntroLayer(controls: HTMLElement) {
  const { Assets, BitmapText, Container, Sprite, Text, Texture } = await import('pixi.js')
  const button = controls.querySelector<HTMLButtonElement>('#feature-intro')!
  const layer = new Container({ label: 'featureIntro', visible: false })
  const shade = layer.addChild(new Sprite({ texture: Texture.WHITE, tint: 0x020413, alpha: 0.72 }))
  const group = layer.addChild(new Container())
  const action = new Container({ y: 300 })
  let lettering: Sprite | Text
  let titleScale: number

  /** Created by AA-078. */
  function label(text: string, fontSize: number) {
    return new Text({
      text, anchor: 0.5,
      style: { fontFamily: 'system-ui', fontWeight: 'bold', fontSize, fill: 0xf0faff, letterSpacing: 1.5 },
    })
  }

  /** Created by AA-078. */
  async function load() {
    const art = await Assets.load([title, panel, pill, font]).catch(console.warn)
    // Keep the award readable even if a decorative image fails to load.
    if (art) {
      const frame = group.addChild(new Sprite({ texture: Assets.get(panel), anchor: 0.5, y: 70 }))
      frame.setSize(1_080, 720)
      action.addChild(new Sprite({ texture: Assets.get(pill), anchor: 0.5, scale: 0.5 }))
    }
    lettering = group.addChild(art
      ? new Sprite({ texture: Assets.get(title), anchor: 0.5 })
      : label(strings.panels.featureIntroTitleAlt, 64))
    titleScale = 680 / lettering.width
    lettering.y = -100
    const count = group.addChild(art
      ? new BitmapText({ style: { fontFamily: 'abyss_gold', fontSize: 120 }, anchor: 0.5 })
      : label('', 110))
    if (art) count.pivot.y = Assets.get<BitmapFont>(font).baseLineOffset / 2
    const caption = group.addChild(label('', 38))
    const { featureAmount, featureCaption } = layout.overlayOffsets
    count.position.set(featureAmount[0], featureAmount[1])
    caption.position.set(featureCaption[0], featureCaption[1])
    action.addChild(label(strings.ui.continue, 32))
    group.addChild(action)
    return { count, caption }
  }

  const prepare = loadOnce(load)

  /** Created by AA-078. */
  function arrange({ orientation, stage }: ReturnType<typeof fitLayout>, screen: { width: number, height: number }) {
    shade.setSize(screen.width, screen.height)
    const { center, scale } = layout[orientation].overlays.featureTitle
    group.position.set(stage.x + center[0] * stage.scale, stage.y + center[1] * stage.scale)
    group.scale.set(stage.scale * scale)
  }

  /** Created by AA-078. Modified by AA-114. */
  async function open(value: string, text: string) {
    const { count, caption } = await prepare()
    count.text = value
    caption.text = text
    controls.style.setProperty('--control-opacity', String(1 - shade.alpha))
    layer.visible = true
  }

  /** Created by AA-078. */
  function draw(elapsed: number) {
    const { in: entrance, loop } = motion.feature_title
    const wave = elapsed < entrance.durationMs
      ? 0.05 * Math.sin(Math.PI * elapsed / entrance.durationMs)
      : 0.015 * Math.sin(2 * Math.PI * (elapsed - entrance.durationMs) / loop.durationMs)
    const progress = Math.min(1, elapsed / entrance.cues.title_hit)
    lettering.scale.set(titleScale * (0.75 + 0.25 * progress + wave))
    action.alpha = button.disabled ? 0.45 : 1
  }

  /** Created by AA-078. */
  function close() {
    layer.visible = false
    controls.style.removeProperty('--control-opacity')
  }

  return { layer, arrange, prepare, view: { button, open, draw, close } }
}
