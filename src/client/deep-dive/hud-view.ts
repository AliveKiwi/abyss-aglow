import type { BitmapFont, BitmapText } from 'pixi.js'
import type { fitLayout } from '../app/layout'
import layout from '../data/layout.json' with { type: 'json' }
import motion from '../data/motion.json' with { type: 'json' }
import strings from '../data/strings.en.json' with { type: 'json' }
import type { createMotionClock } from '../motion/clock'
import type { Orientation } from '../reels/frame'
import type { HudView } from './hud'

const meterArt = '/assets/art/props/lure_meter.png'
const counterArt = '/assets/art/ui/panels/plate_counter.png'
const font = '/assets/art/fonts/abyss_aqua.fnt'

/** Created by AA-080. Modified by AA-081, AA-082, AA-083. */
export async function createHudLayer(clock: ReturnType<typeof createMotionClock>, controls: HudView) {
  const { Assets, BitmapText, Container, RenderLayer, Sprite, Text } = await import('pixi.js')
  const layer = new Container({ label: 'featureHud', visible: false })
  const meter = layer.addChild(new Container({ label: 'lureMeter' }))
  const dial = meter.addChild(new Container({ label: 'dial' }))
  const face = dial.addChild(new Sprite({ anchor: 0.5 }))
  const counter = layer.addChild(new Container({ label: 'spinCounter' }))
  const plate = counter.addChild(new Sprite({ label: 'plate', anchor: 0.5 }))
  const style = {
    fontFamily: 'system-ui', fontWeight: 'bold', fontSize: 29, fill: 0xf1fbff,
    stroke: { color: 0x020d26, width: 5, join: 'round' },
  } as const
  const title = meter.addChild(new Text({ text: strings.ui.lureMultiplier, anchor: 0.5, style }))
  const label = counter.addChild(new Text({ text: strings.ui.freeSpins, anchor: 0.5, style }))
  const lures = layer.addChild(new Container({ label: 'lures' }))
  const digits = layer.addChild(new RenderLayer())
  let multiplier: BitmapText
  let count: BitmapText
  let detach: (() => void) | undefined
  let orientation: Orientation = 'landscape'
  const { durationMs, cues: { value_change: peak } } = motion.lure_meter.bump
  let bumpAge = durationMs

  /** Created by AA-080. Modified by AA-083. */
  async function load() {
    if (multiplier) return
    await Assets.load([meterArt, counterArt, font])
    face.texture = Assets.get(meterArt)
    face.setSize(216, 216)
    plate.texture = Assets.get(counterArt)
    const { baseLineOffset } = Assets.get<BitmapFont>(font)
    multiplier = dial.addChild(new BitmapText({
      label: 'multiplier', anchor: 0.5, style: { fontFamily: 'abyss_aqua', fontSize: 106 },
    }))
    // Keep the dial's pulse and draw its number above the next arriving orb.
    digits.attach(multiplier)
    count = counter.addChild(new BitmapText({
      label: 'count', anchor: 0.5, style: { fontFamily: 'abyss_aqua', fontSize: 82 },
    }))
    multiplier.pivot.y = count.pivot.y = baseLineOffset / 2
    arrangeWidgets()
  }

  /** Created by AA-083. */
  function bump(ageMs: number) {
    // Grow to the number change, then ease back to this layout's normal dial size.
    bumpAge = Math.min(ageMs, durationMs)
    const strength = bumpAge < peak
      ? Math.sin(Math.PI / 2 * bumpAge / peak)
      : ((durationMs - bumpAge) / (durationMs - peak)) ** 3
    dial.scale.set(layout[orientation].freeSpinsHud.lureMeter.scale * (1 + 0.12 * strength))
  }

  /** Created by AA-080. Modified by AA-083. */
  function arrangeWidgets() {
    const { lureMeter, counter: spin } = layout[orientation].freeSpinsHud
    meter.position.set(lureMeter.center[0], lureMeter.center[1])
    title.y = lureMeter.labelCenter[1] - lureMeter.center[1]
    bump(bumpAge)
    counter.position.set(spin.center[0], spin.center[1])
    // The layout sizes the gold frame. The PNG has 48 extra pixels of shadow on each edge.
    const { width, height } = plate.texture
    const margin = 48
    plate.setSize(spin.plateSize[0] * width / (width - 2 * margin),
      spin.plateSize[1] * height / (height - 2 * margin))
    label.y = spin.labelCenter[1] - spin.center[1]
    count.y = spin.valueCenter[1] - spin.center[1]
  }

  /** Created by AA-080. */
  function arrange(screen: ReturnType<typeof fitLayout>) {
    orientation = screen.orientation
    layer.position.set(screen.stage.x, screen.stage.y)
    layer.scale.set(screen.stage.scale)
    if (multiplier) arrangeWidgets()
  }

  /** Created by AA-080. */
  function write(value: BitmapText, text: string, width: number) {
    value.text = text
    value.scale.set(1)
    value.scale.set(Math.min(1, width / value.width))
  }

  const view: HudView = {
    betweenSpins: controls.betweenSpins,
    infoOpen: controls.infoOpen,
    /** Created by AA-080. Modified by AA-083. */
    show(values) {
      write(multiplier, values.multiplier, 148)
      write(count, values.count, 218)
      controls.show(values)
      if (layer.visible) return
      layer.visible = true
      const { appear, idle } = motion.lure_meter
      let elapsed = 0
      meter.alpha = 0
      // Callback created by AA-080. Modified by AA-083.
      detach = clock.onFrame(delta => {
        elapsed += delta
        if (bumpAge < durationMs) bump(bumpAge + delta)
        meter.alpha = Math.min(1, elapsed / appear.durationMs)
        const age = Math.max(0, elapsed - appear.durationMs)
        face.alpha = 0.97 + 0.03 * Math.cos(2 * Math.PI * age / idle.durationMs)
      })
    },
    /** Created by AA-080. Modified by AA-083. */
    hide() {
      detach?.()
      bump(durationMs)
      layer.visible = false
      controls.hide()
    },
  }
  return { layer, arrange, load, view, meter: meter.position, bump, lures }
}
