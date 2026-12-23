import type { Sprite, Texture } from 'pixi.js'
import type { Play } from '../audio/mixer'
import presentation from '../data/presentation.json' with { type: 'json' }
import type { BigWinTitle } from './big-win-tiers'

export type CoinField = {
  reduced?: { active: boolean }
  width: number
  height: number
  amount: { x: number, y: number, scale: number }
  frames: readonly Texture[]
  create: () => Sprite
  random?: () => number
}

type Coin = {
  sprite: Sprite
  born: number
  frame: number
  x: number
  drift: number
  spin: number
  radius: number
}

const { framesPerSecond, gravity, maxLive, ratePerSecond } = presentation.bigWin.coinShower

/** One local sequence per shower. A fixed browser start time reproduces the artwork.
 * Created by AA-076.
 */
function visualRandom() {
  let seed = Date.now()
  // Callback created by AA-076.
  return () => {
    seed = (Math.imul(1_664_525, seed) + 1_013_904_223) >>> 0
    return seed / 2 ** 32
  }
}

/** Created by AA-076. Modified by AA-095, AA-108. */
export function startCoinShower(field: CoinField, play: Play) {
  const random = field.random ?? visualRandom()
  const active: Coin[] = []
  const spare: Sprite[] = []
  const stopLoop = play('coin_shower_loop')
  let elapsed = 0
  let remainder = 0
  let stopped = false

  /** Keep bright edges away from the decimal point in the 120 px counter.
   * Created by AA-076.
   */
  function opacity(x: number, y: number) {
    const { amount } = field
    const dx = Math.abs(x - amount.x) / amount.scale
    const dy = Math.abs(y - amount.y) / amount.scale
    const distance = Math.max(dx - 340, dy - 60)
    return Math.max(0.12, Math.min(1, distance / 100))
  }

  /** Created by AA-076. Modified by AA-108. */
  function draw(coin: Coin) {
    const age = (elapsed - coin.born) / 1000
    const x = coin.x * field.width + coin.drift * age
    const y = gravity * age * age / 2 - coin.radius
    const { sprite, radius } = coin
    if (y - radius > field.height || x + radius < 0 || x - radius > field.width) {
      sprite.visible = false
      return false
    }
    const frame = (coin.frame + Math.floor(age * framesPerSecond)) % field.frames.length
    sprite.texture = field.frames[frame]
    sprite.position.set(x, y)
    sprite.rotation = coin.spin * age
    sprite.alpha = opacity(x, y)
    sprite.visible = true
    return true
  }

  /** Created by AA-108. */
  function reproject() {
    // A turn can temporarily put a coin outside the viewport. Only a tick can recycle it.
    for (const coin of active) draw(coin)
  }

  /** Created by AA-076. Modified by AA-095, AA-108. */
  function advanceTo(time: number, tier: BigWinTitle) {
    if (stopped || time <= elapsed) return
    if (field.reduced?.active) {
      for (const coin of active) coin.sprite.destroy()
      active.length = 0
      elapsed = time
      return
    }
    const rate = ratePerSecond[tier]
    // One coin costs 1,000 here because elapsed time is in milliseconds.
    const budget = remainder + (time - elapsed) * rate
    const count = Math.floor(budget / 1000)
    remainder = budget % 1000
    elapsed = time
    for (let i = active.length - 1; i >= 0; i--) {
      if (draw(active[i])) continue
      spare.push(active[i].sprite)
      active.splice(i, 1)
    }
    // Spread births across a slow frame. Never replay an unlimited backlog.
    for (let i = Math.min(count, maxLive) - 1; i >= 0 && active.length < maxLive; i--) {
      const sprite = spare.pop() ?? field.create()
      const coin = {
        sprite,
        born: time - (remainder + i * 1000) / rate,
        frame: Math.floor(random() * field.frames.length),
        x: random(),
        drift: (random() - 0.5) * 120,
        spin: (random() - 0.5) * 2,
        radius: 22 + random() * 18,
      }
      if (draw(coin)) {
        sprite.setSize(coin.radius * 2)
        active.push(coin)
      } else spare.push(sprite)
    }
  }

  /** Created by AA-076. */
  function stop() {
    if (stopped) return
    stopped = true
    stopLoop?.()
    for (const coin of active) coin.sprite.destroy()
    for (const sprite of spare) sprite.destroy()
    active.length = spare.length = 0
  }

  return { advanceTo, stop, reproject }
}
