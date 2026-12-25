import type { Container, Sprite } from 'pixi.js'
import type { PaidSpin } from '../../protocol/round'
import type { createMotionClock } from '../motion/clock'
import { lightField, type Brush } from './lights'
import { fraction, traceLine } from './ocean'

type Grid = { layer: Container, moving: Container, cells: { sprite: Sprite }[] }
type Hit = { born: number, color: number, cell: number, special: boolean }
const aqua = 0x43ffe4
const pink = 0xeb78ff
const gold = 0xffda84
const trailColors = [aqua, gold, pink]
const tau = 2 * Math.PI

/** Drifting specks of plankton, with larger bubbles closer to the viewer. Created by AA-144. */
function drift(paint: Brush, seconds: number, open: boolean, width: number, height: number) {
  for (let i = 0; i < (open ? 100 : 34); i++) {
    const side = i % 2 ? -1 : 1
    const seed = fraction((i + 1) * 0.618034)
    const p = fraction(i * 0.24255 + seconds * (0.062 + 0.13 * seed))
    const y = (0.5 - p) * height
    const edge = i < 34
    const drift = 19 * Math.sin(i + p * 9) + 9 * Math.sin(p * 16 - i)
    const x = edge ? side * (width / 2 + 61 + 235 * seed) + drift : (seed - 0.5) * (width - 55) + drift
    const alpha = Math.sin(p * Math.PI)
    const size = 11 + seed * seed * 47
    const color = i % 3 === 1 ? 0x8bceff : aqua
    if (i % 3 === 0) {
      paint('bubble', x, y, size, size, 0xf0ffff, alpha * 0.88, 0.26 * Math.cos(i + p * 9))
      if (size > 36) paint('bubble', x + 19, y + size * 0.56, size * 0.34, size * 0.34, color, alpha, 0.3)
    } else {
      const flicker = alpha * (0.58 + 0.39 * Math.sin(i + seconds * 2.1))
      paint('glow', x, y, size, size, color, flicker * 0.6)
      paint('star', x, y, size * 0.48, size * 0.54, 0xe4ffff, flicker)
    }
  }
}

/** The first Spin clears the shoal. It never passes through a settled reel. Created by AA-144. */
function nursery(paint: Brush, shoal: Sprite[], seconds: number, width: number, height: number) {
  paint('glow', 0, -height * 0.43, width, height * 0.92, 0x048aac, 0.64)
  for (let i = 0; i < 11; i++) {
    const x = (i / 10 - 0.5) * width * 0.81
    paint('beam', x, -height * 0.04, i % 3 ? 71 : 178, height * 0.91, 0x47dcff,
      0.059 + 0.037 * Math.sin(i * 14 + seconds * 1.14), -x * 0.00067 + 0.09 * Math.sin(i + seconds * 0.6))
  }
  for (let i = 0; i < shoal.length; i++) {
    const body = shoal[i]
    const unit = i === 0 ? 1 : (i < 3 ? 0.44 : 0.23)
    const s = seconds * (0.81 + i * 0.06) + 2 * i
    const x = (i === 0 ? 0 : (i % 2 ? -1 : 1) * (i < 3 ? 0.265 : 0.39) * width) + Math.cos(s) * 27
    const y = (i === 0 ? -18 : (i === 1 || i === 4 ? 0.14 : -0.16) * height) + Math.sin(s * 1.5) * 27
    const size = unit * height * 0.52
    const tint = i === 0 ? 0x8436ff : 0x00a5f8
    paint('glow', x, y, size * 2.3, size * 1.72, tint, i === 0 ? 0.65 : 0.36)
    paint('glow', x, y - size * 0.1, size * 1.6, size * 0.67, aqua, 0.48)
    body.position.set(x, y)
    body.rotation = Math.sin(s) * 0.13 + (i % 2 ? 0.21 : -0.06)
    body.alpha = i === 0 ? 1 : i < 3 ? 0.72 : 0.41
    body.scale.set(size / body.texture.width)
  }
  for (let arm = 0; arm < 2; arm++) {
    for (let i = 0; i < 64; i++) {
      const f = i / 63
      const phase = f * 7.3 + arm * 2.2 + seconds * 0.94
      const x = (f - 0.5) * width * 0.96
      const y = (0.27 + 0.073 * Math.sin(phase) + 0.021 * Math.sin(phase * 1.6)) * height
      const alpha = Math.sin(Math.PI * f) * (0.46 + 0.36 * Math.cos(phase * 2.7))
      paint('glow', x, y, 65, 13, arm ? aqua : pink, alpha, 0.37 * Math.cos(phase))
      if (i % 3 === 0) paint('star', x, y, 25, 27, 0xceffff, alpha, phase)
    }
  }
}

/** Created by AA-144. */
function splash(paint: Brush, x: number, y: number, age: number, tint: number, special: boolean) {
  const p = age / (special ? 820 : 390)
  if (p < 0 || p >= 1) return
  const r = 1 - (1 - p) ** 3
  const opacity = (1 - p) ** 1.4
  if (special) {
    const size = 85 + 305 * r
    paint('glow', x, y, 300, 300, tint, opacity * 0.66)
    paint('ripple', x, y, size, size * 0.88, tint, opacity)
    paint('star', x - 65, y - 63, 96, 115, 0xffffff, opacity * 0.84, r * 2)
  } else paint('glow', x, y, 226, 52, tint, opacity)
  for (let n = 0; n < (special ? 14 : 6); n++) {
    const theta = (n + 0.14) * 2.39996
    const radius = (special ? 62 : 27) + r * (62 + 55 * Math.sin(n * 5))
    const bx = x + radius * Math.cos(theta)
    const by = y + (special ? 1 : 0.16) * radius * Math.sin(theta) - p * p * 84
    const diameter = 13 + 23 * fraction(n * 0.61)
    paint(n % 2 ? 'star' : 'bubble', bx, by, diameter, diameter, n % 2 ? tint : 0xffffff, opacity, theta)
  }
}

/** Coordinates stay relative to the middle reel, including after a resize. Created by AA-144. */
export async function createReef(grid: Grid, clock: ReturnType<typeof createMotionClock>, reduced: { active: boolean }) {
  const { Assets, Container, Sprite } = await import('pixi.js')
  const layer = new Container({ label: 'bioluminescence', eventMode: 'none' })
  const field = await lightField(layer)
  const { paint } = field
  const opening = layer.addChild(new Container())
  const shoal: Sprite[] = []
  for (let i = 0; i < 5; i++) {
    const body = opening.addChild(new Sprite({ texture: Assets.get('H2'), anchor: 0.5 }))
    if (i > 0) body.tint = 0x5effff
    shoal.push(body)
  }
  const hits: Hit[] = []
  const paths: Sprite[][] = []
  const awards: Sprite[] = []
  let now = 0
  let start = 0
  let still = false
  const center = grid.cells[7].sprite

  /** Created by AA-144. */
  function draw() {
    const cell = grid.cells[1].sprite.x - grid.cells[0].sprite.x
    layer.position.copyFrom(center)
    const empty = !grid.layer.visible && !grid.moving.visible
    opening.visible = empty
    const seconds = reduced.active ? 0 : now / 1000
    if (empty) nursery(paint, shoal, seconds, cell * 5, cell * 3)
    if (!reduced.active) {
      drift(paint, seconds, empty, cell * 5, cell * 3)
      for (let i = hits.length - 1; i >= 0; i--) {
        const hit = hits[i]
        const age = now - hit.born
        if (age >= 820) {
          hits.splice(i, 1)
          continue
        }
        const origin = grid.cells[hit.cell].sprite
        splash(paint, origin.x - center.x, hit.special ? origin.y - center.y : 1.5 * cell + 20,
          age, hit.color, hit.special)
      }
      const elapsed = now - start
      if (elapsed < 1180) {
        for (let i = 0; i < awards.length; i++) {
          const symbol = awards[i]
          const u = (elapsed - (i % 5) * 42) / 920
          if (u < 0 || u > 1) continue
          const angle = i * 1.618 + 3.2 * u
          const x = symbol.x - center.x + Math.cos(angle) * cell * 0.45
          const y = symbol.y - center.y + Math.sin(angle) * cell * 0.43
          paint('star', x, y, 75, 89, 0xbaffff, Math.sin(u * Math.PI), angle)
        }
      }
    }
    field.finish()
  }
  // Paths use live sprite coordinates in design space. Keep them above the winning artwork.
  const trails = new Container()
  const lines = await lightField(trails)
  /** Created by AA-144. */
  function render() {
    draw()
    trails.position.set(-center.x, -center.y)
    if (!reduced.active) for (let i = 0; i < paths.length; i++) {
      traceLine(lines.paint, paths[i], (now - start - i * 115) / 690, trailColors[i])
    }
    lines.finish()
  }
  layer.addChild(trails)
  // Callback created by AA-144.
  clock.onFrame(delta => {
    now += delta
    if (still && reduced.active && opening.visible === (!grid.layer.visible && !grid.moving.visible)) return
    still = reduced.active
    render()
  }, render)

  /** Created by AA-144. */
  function clear() {
    hits.length = paths.length = awards.length = 0
    opening.visible = false
    field.finish()
    lines.finish()
  }
  /** Created by AA-144. */
  function impact(reel: number, symbols: string[]) {
    if (reduced.active) return
    // Callback created by AA-144.
    const row = symbols.findIndex(id => id === 'SC' || id === 'WD')
    hits.push({ born: now, cell: reel + Math.max(row, 0) * 5, special: row >= 0,
      color: row < 0 ? aqua : symbols[row] === 'SC' ? gold : pink })
  }
  /** Created by AA-144. */
  function win(wins: PaidSpin['lineWins'], winners: ReadonlySet<number>) {
    start = now
    paths.length = awards.length = 0
    if (reduced.active) return
    for (const index of winners) awards.push(grid.cells[index].sprite)
    for (const line of wins.slice(0, trailColors.length)) {
      // Callback created by AA-144.
      paths.push(line.positions.map(([reel, row]) => grid.cells[row * 5 + reel].sprite))
    }
  }
  return { layer, clear, win, impact }
}
