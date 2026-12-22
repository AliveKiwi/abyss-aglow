import type { Container } from 'pixi.js'
import type { LureFrame } from './collect'

const orbArt = '/assets/art/fx/fx_lure_orb.png'
const wispArt = '/assets/art/fx/fx_wisp.png'

/** Created by AA-082. */
export async function createLureFlight(hud: Container) {
  const { Assets, Container, Sprite } = await import('pixi.js')
  const flight = hud.addChild(new Container({ label: 'lureFlight', visible: false }))
  // The bright head of the wisp sits near the right end of its texture.
  const wisp = flight.addChild(new Sprite({
    anchor: { x: 0.81, y: 0.5 }, blendMode: 'add', tint: 0xffd45a,
  }))
  const orb = flight.addChild(new Sprite({ anchor: 0.5, blendMode: 'add' }))

  /** Created by AA-082. */
  async function load() {
    await Assets.load([orbArt, wispArt])
    orb.texture = Assets.get(orbArt)
    wisp.texture = Assets.get(wispArt)
  }

  /** Created by AA-082. */
  function draw(frame: LureFrame | null) {
    flight.visible = frame !== null
    if (!frame) return
    flight.position.set(frame.x, frame.y)
    flight.alpha = frame.alpha
    // The orb is painted at twice its design size. The wisp uses design pixels.
    orb.scale.set(frame.scale / 2)
    wisp.rotation = frame.heading
    wisp.scale.set(frame.trail, 0.65 * frame.scale)
    wisp.alpha = frame.trail
  }

  return { load, draw }
}
