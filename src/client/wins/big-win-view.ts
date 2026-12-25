import type { BitmapFont, Spritesheet } from 'pixi.js'
import type { fitLayout } from '../app/layout'
import layout from '../data/layout.json' with { type: 'json' }
import motion from '../data/motion.json' with { type: 'json' }
import presentation from '../data/presentation.json' with { type: 'json' }
import { lightField } from '../effects/lights'
import { drawBurst } from '../effects/ocean'
import type { BigWinTitle } from './big-win-tiers'
import type { CoinField } from './coins'

const lettering = {
  big: '/assets/art/lettering/title_big_win.png',
  mega: '/assets/art/lettering/title_mega_win.png',
  epic: '/assets/art/lettering/title_epic_win.png',
}
const rays = '/assets/art/fx/fx_sunburst.png'
const font = '/assets/art/fonts/abyss_gold.fnt'
// Keep the taller EPIC artwork clear of the fixed amount below it.
const titleWidth = { big: 820, mega: 940, epic: 700 }

/** Created by AA-073. Modified by AA-074, AA-075, AA-076, AA-095, AA-144. */
export async function createBigWinLayer(reduced = { active: false }) {
  const { Assets, BitmapText, Container, Sprite, Texture } = await import('pixi.js')
  const layer = new Container({ label: 'bigWin', visible: false })
  const shade = layer.addChild(new Sprite({ texture: Texture.WHITE, tint: 0x020413, alpha: 0.68 }))
  const rain = layer.addChild(new Container({ label: 'coins' }))
  const group = layer.addChild(new Container())
  const coins: CoinField = {
    width: 0, height: 0, frames: [], reduced,
    amount: { x: 0, y: 0, scale: 1 },
    /** Created by AA-076. */
    create() {
      return rain.addChild(new Sprite({ anchor: 0.5, blendMode: 'add' }))
    },
  }

  /** Created by AA-073. Modified by AA-076. */
  function arrange(
    { orientation, stage }: ReturnType<typeof fitLayout>,
    screen: { width: number, height: number },
  ) {
    // The shade covers the whole viewport. The title stays inside the safe stage.
    shade.setSize(screen.width, screen.height)
    // The shower fills the viewport in design pixels, including the space beside the stage.
    const unit = stage.scale || 1
    rain.scale.set(unit)
    coins.width = screen.width / unit
    coins.height = screen.height / unit
    const { center, scale } = layout[orientation].overlays.bigWin
    group.position.set(stage.x + center[0] * stage.scale, stage.y + center[1] * stage.scale)
    group.scale.set(stage.scale * scale)
    const [x, y] = layout.overlayOffsets.bigWinAmount
    coins.amount = { x: group.x / unit + x * scale, y: group.y / unit + y * scale, scale }
  }

  /** Created by AA-073. Modified by AA-074, AA-075, AA-076, AA-095, AA-144. */
  async function load(controls: HTMLElement) {
    const [, sheet] = await Promise.all([
      Assets.load([...Object.values(lettering), rays, font]),
      Assets.load<Spritesheet>(presentation.bigWin.coinShower.sprite).catch(console.warn),
    ])
    if (sheet) coins.frames = sheet.animations?.coin_spin ?? []
    const button = controls.querySelector<HTMLButtonElement>('#big-win-skip')!
    const burst = group.addChild(new Sprite({
      texture: Assets.get(rays), anchor: 0.5, blendMode: 'add', alpha: 0.6,
    }))
    burst.scale.set(1.6)
    const tide = await lightField(group)
    const title = group.addChild(new Sprite({ anchor: 0.5 }))
    const amount = group.addChild(new BitmapText({
      text: '', style: { fontFamily: 'abyss_gold', fontSize: 120 }, anchor: 0.5,
    }))
    const [x, y] = layout.overlayOffsets.bigWinAmount
    amount.position.set(x, y)
    // Pixi includes half the font's baseline offset below a centred line of digits.
    amount.pivot.y = Assets.get<BitmapFont>(font).baseLineOffset / 2
    let active: BigWinTitle
    let titleStart: number
    let titleScale: number

    /** Created by AA-074. */
    function setTitle(name: BigWinTitle, start: number) {
      active = name
      titleStart = start
      title.texture = Assets.get(lettering[name])
      titleScale = titleWidth[name] / title.texture.width
    }

    /** Created by AA-073. Modified by AA-074, AA-095, AA-144. */
    function draw(text: string, elapsed: number, opacity: number) {
      layer.visible = true
      layer.alpha = opacity
      controls.style.setProperty('--control-opacity', String(1 - shade.alpha * opacity))
      const age = elapsed - titleStart
      const entrance = motion.bigwin[`${active}_in`].durationMs
      const loop = motion.bigwin[`${active}_loop`].durationMs
      const wave = age < entrance
        ? 0.06 * Math.sin(Math.PI * age / entrance)
        : 0.015 * Math.sin(2 * Math.PI * (age - entrance) / loop)
      title.scale.set(reduced.active ? titleScale : titleScale * (0.75 + 0.25 * opacity + wave))
      burst.rotation = reduced.active ? 0 : elapsed * 0.0001
      burst.tint = active === 'big' ? 0x5effef : active === 'mega' ? 0xec70ff : 0xffdc89
      burst.alpha = 0.32
      drawBurst(tide.paint, active, age, reduced.active)
      tide.finish()
      amount.text = text
    }

    /** Created by AA-073. */
    function close() {
      layer.visible = false
      controls.style.removeProperty('--control-opacity')
    }

    return {
      button, setTitle, draw, close,
      /** Created by AA-076. Modified by AA-095. */
      get coins() {
        if (coins.frames.length) return coins
      },
    }
  }

  return { layer, arrange, load }
}
