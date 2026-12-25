import type { BigWinTitle } from '../wins/big-win-tiers'
import type { Brush } from './lights'

const tau = 2 * Math.PI
const colors = {
  big:  { rim: 0x25ffe2, depth: 0x0088ff, core: 0x96fff5, rays: 16 },
  mega: { rim: 0xd885ff, depth: 0x5843ff, core: 0x72faff, rays: 24 },
  epic: { rim: 0xffbe52, depth: 0x0077ff, core: 0x52ffed, rays: 34 },
}

/** A reproducible placement independent of both the reel RNG and the frame rate. Created by AA-144. */
export function fraction(value: number) {
  return value - Math.floor(value)
}

/** Sample an awarded path by column. Each segment ends exactly at its winning symbol. Created by AA-144. */
export function traceLine(paint: Brush, route: readonly { x: number, y: number }[], t: number, tint: number) {
  if (t < 0 || t >= 1.35 || route.length < 2) return
  const opacity = Math.min(1, (1.35 - t) / 0.35)
  const last = route.length - 1
  let x = 0
  let y = 0
  for (let i = 16; i >= 0; i--) {
    const progress = (t - i * 0.021) * last
    if (progress < 0) continue
    if (progress > last && i > 0) continue
    const at = Math.min(progress, last)
    const index = Math.min(last - 1, Math.floor(at))
    const a = route[index]
    const b = route[index + 1]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const distance = Math.hypot(dx, dy)
    const tilt = Math.atan2(dy, dx)
    const offset = Math.sin(Math.PI * at) * Math.sin(at * 5 - t * 12) * 14
    x = a.x + dx * (at - index) - offset * Math.sin(tilt)
    y = a.y + dy * (at - index) + offset * Math.cos(tilt)
    const size = 1 - i / 18
    const length = Math.max(42, distance * last * 0.084)
    if (progress <= last) {
      paint('glow', x, y, length * 1.6, 34 * size, tint, size * opacity * 0.54, tilt)
      paint('glow', x, y, length, 8 * size, 0xe1ffff, size * opacity * 0.68, tilt)
    }
    if (i % 3 === 0) paint('star', x, y - i * 2.7, 18, 24, tint, opacity * size, tilt)
  }
  paint('glow', x, y, 110, 110, tint, 0.5 * opacity)
  paint('star', x, y, 70, 86, 0xffffff, opacity * 0.88, t * 2.3)
}

/** Radiating streaks lose speed in water, then curl and drift up. Time restarts at each title. Created by AA-144. */
export function drawBurst(paint: Brush, title: BigWinTitle, age: number, reduced: boolean) {
  if (reduced || age < 0) return
  const { rim, depth, core, rays } = colors[title]
  const seconds = age / 1000
  const pulse = 0.5 + 0.5 * Math.cos(seconds * 3.5)
  const kick = Math.exp(-age / 440)
  paint('glow', 0, 0, 1580, 1000, depth, 0.61 + 0.24 * pulse)
  paint('glow', 0, -22, 1050, 530, rim, 0.47 + 0.46 * kick)
  paint('glow', 0, -14, 1670, 32 + kick * 135, core, 0.85)
  paint('glow', 0, -14, 1440, 7 + kick * 16, 0xf4ffff, 0.9)

  // Paired pressure fronts, with a different axis and speed for each one.
  for (let n = 0; n < 3; n++) {
    const u = (age - n * 145) / 1420
    if (u < 0 || u >= 1) continue
    const size = 320 + (1690 - n * 190) * (1 - (1 - u) ** 3)
    paint('ripple', 0, -18, size, size * (0.68 - 0.18 * n), n === 1 ? rim : core,
      (1 - u) ** 1.6, (n - 1) * 0.16)
  }

  for (let i = 0; i < rays; i++) {
    const seed = fraction(i * 0.618034 + 0.13)
    const arc = i * 2.39996 + 0.09 * Math.sin(i * 3.72)
    const tint = i % 3 === 0 ? core : rim
    const u = fraction((seconds + seed * Math.min(1, seconds)) / (1.6 + seed))
    const fade = Math.sin(Math.PI * u) ** 0.65
    const a = arc + 0.25 * u * (i % 2 ? 1 : -1)
    const radius = 105 + (360 + 415 * seed) * (1 - (1 - u) ** 3)
    const x = Math.cos(a) * radius
    const y = Math.sin(a) * radius * 0.77 - 90 * u * u
    const length = (90 + 230 * seed) * (1 - u)
    const tailX = x - 0.34 * length * Math.cos(a)
    const tailY = y - 0.34 * length * Math.sin(a)
    paint('glow', tailX, tailY, length * 1.7, 13, tint, 0.86 * fade, a)
    paint('glow', tailX, tailY, length, 4.5, 0xffffff, 0.95 * fade, a)
    paint('star', x, y, 38 + 38 * seed, 28 + 32 * seed, tint, fade, a + seconds)
    paint('glow', x, y, 14, 14, 0xffffff, fade)
    const drift = fraction(seconds * (0.19 + seed * 0.28) + i * 0.34211)
    const bx = (i % 2 ? -1 : 1) * (288 + 410 * seed + 42 * Math.sin(4 * drift + i))
    const by = 530 - drift * 1110
    const diameter = 15 + 60 * seed ** 3
    paint('bubble', bx, by, diameter, diameter, 0xe1ffff, 0.94 * Math.sin(drift * Math.PI), 0.3 * Math.cos(i + seconds))
  }
  // Two asymmetric strands spiral around the title. Break them up with travelling pearl highlights.
  for (let arm = 0; arm < 2; arm++) {
    for (let i = 0; i < 32; i++) {
      const u = i / 32
      const a = seconds * 0.91 + arm * Math.PI + u * 2.36
      const radius = 352 + 179 * u + 22 * Math.sin(seconds * 2 + u * 6.28)
      const x = radius * Math.cos(a)
      const y = radius * 0.68 * Math.sin(a) - 22
      const tilt = Math.atan2(0.68 * Math.cos(a), -Math.sin(a))
      const tint = arm ? core : rim
      paint('glow', x, y, 116, 7 + 16 * u, tint, u * 0.76, tilt)
      if (i % 4 === 3) paint('star', x, y, 12 + 63 * u ** 3, 12 + 63 * u ** 3, 0xeaffff, u, a)
    }
  }
}
