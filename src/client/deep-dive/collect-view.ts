import type { Container } from 'pixi.js'
import type { LureFrame } from './collect'

const orbArt = '/assets/art/fx/fx_lure_orb.png'
const wispArt = '/assets/art/fx/fx_wisp.png'

/** Created by AA-082. Modified by AA-083. */
export async function createLureFlight(lures: Container) {
  const { Assets, Container, Sprite } = await import('pixi.js')
  const flights: ReturnType<typeof createFlight>[] = []

  /** Created by AA-082. Modified by AA-083. */
  async function load() {
    await Assets.load([orbArt, wispArt])
  }

  /** Created by AA-083. */
  function createFlight() {
    const flight = lures.addChild(new Container({ label: 'lureFlight' }))
    // The bright head of the wisp sits near the right end of its texture.
    const wisp = flight.addChild(new Sprite({
      texture: Assets.get(wispArt), anchor: { x: 0.81, y: 0.5 }, blendMode: 'add', tint: 0xffd45a,
    }))
    const orb = flight.addChild(new Sprite({
      texture: Assets.get(orbArt), anchor: 0.5, blendMode: 'add',
    }))
    return { flight, wisp, orb }
  }

  /** Created by AA-082. Modified by AA-083. */
  function draw(frame: LureFrame | null, slot: number) {
    // Overlapping flights need independent pictures. Reuse each pair on the next spin.
    if (!frame) {
      if (flights[slot]) flights[slot].flight.visible = false
      return
    }
    const { flight, wisp, orb } = flights[slot] ??= createFlight()
    flight.visible = true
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
