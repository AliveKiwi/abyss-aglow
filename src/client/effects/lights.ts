import type { Container, Texture } from 'pixi.js'

type Shape = 'glow' | 'star' | 'bubble' | 'ripple' | 'beam'
export type Brush = (shape: Shape, x: number, y: number, width: number, height: number,
  tint: number, alpha: number, rotation?: number) => void
const tau = Math.PI * 2

/** One sprite per simultaneous light, with no allocation on subsequent frames. Created by AA-144. */
export function brushPool<T extends { visible: boolean }>(make: () => T) {
  const pool: T[] = []
  let used = 0
  let last = 0
  return {
    /** Created by AA-144. */
    next() {
      const light = pool[used] ??= make()
      used++
      light.visible = true
      return light
    },
    /** Created by AA-144. */
    finish() {
      while (last > used) pool[--last].visible = false
      last = used
      used = 0
    },
  }
}

/** Draw each soft-edged stamp once, never on the frame clock. Created by AA-144. */
function stamp(shape: Shape) {
  const canvas = document.createElement('canvas')
  const size = shape === 'ripple' ? 384 : 128
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.scale(size / 128, size / 128)
  ctx.translate(64, 64)

  /** Created by AA-144. */
  function gradient(...stops: [number, number][]) {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 64)
    for (const [at, alpha] of stops) g.addColorStop(at, 'rgba(255,255,255,' + alpha + ')')
    ctx.fillStyle = g
    ctx.fillRect(-64, -64, 128, 128)
  }

  if (shape === 'glow') {
    gradient([0, 1], [0.12, 0.88], [0.31, 0.48], [0.64, 0.11], [1, 0])
  } else if (shape === 'star') {
    gradient([0, 1], [0.14, 0.85], [0.32, 0.34], [1, 0])
    ctx.fillStyle = 'white'
    ctx.beginPath()
    ctx.moveTo(64, 0)
    for (let i = 0; i < 4; i++) {
      ctx.quadraticCurveTo(2.8, 2.8, 0, 64)
      ctx.rotate(Math.PI / 2)
    }
    ctx.fill()
  } else if (shape === 'ripple') {
    gradient([0, 0], [0.58, 0], [0.8, 0.08], [0.858, 0.38], [0.866, 0.96],
      [0.878, 0.29], [0.898, 0.05], [0.91, 0.43], [0.922, 0.04], [1, 0])
  } else if (shape === 'bubble') {
    gradient([0, 0.015], [0.46, 0.025], [0.66, 0.18], [0.735, 0.66], [0.758, 0.15], [1, 0])
    ctx.lineCap = 'round'
    for (const [radius, start, end, width, color] of [
      [45, 3.42, 5.47, 4, '#92f6ff'], [40, 3.86, 4.33, 8, 'white'],
      [43, 0.34, 1.56, 5.5, '#80baff'], [39, 0.65, 1.1, 3.2, '#ffc0ff'],
      [47, 2.31, 2.84, 3, '#64ffec'], [34, 4.65, 4.73, 5, 'white'],
    ] as const) {
      ctx.lineWidth = width
      ctx.strokeStyle = color
      ctx.beginPath()
      ctx.arc(0, 0, radius, start, end)
      ctx.stroke()
    }
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.arc(-29, -29, 5, 0, tau)
    ctx.fill()
  } else {
    const shaft = ctx.createLinearGradient(0, -64, 0, 64)
    shaft.addColorStop(0, 'transparent')
    shaft.addColorStop(0.12, 'white')
    shaft.addColorStop(0.64, '#ffffff55')
    shaft.addColorStop(1, 'transparent')
    ctx.fillStyle = shaft
    ctx.beginPath()
    ctx.moveTo(-11, -64)
    ctx.lineTo(11, -64)
    ctx.lineTo(64, 64)
    ctx.lineTo(-64, 64)
    ctx.fill()
  }
  return canvas
}

let stamps: Record<Shape, Texture> | undefined

/** Each layer batches a handful of textures in additive light. Created by AA-144. */
export async function lightField(parent: Container) {
  const { Container, Sprite, Texture } = await import('pixi.js')
  const textures = stamps ??= {
    glow: Texture.from(stamp('glow'), true),
    star: Texture.from(stamp('star'), true),
    bubble: Texture.from(stamp('bubble'), true),
    ripple: Texture.from(stamp('ripple'), true),
    beam: Texture.from(stamp('beam'), true),
  }
  const layer = parent.addChild(new Container({ label: 'oceanLights', eventMode: 'none' }))
  // Callback created by AA-144.
  const pool = brushPool(() => layer.addChild(new Sprite({ anchor: 0.5, blendMode: 'add' })))
  /** Created by AA-144. */
  const paint: Brush = (shape, x, y, width, height, tint, alpha, rotation = 0) => {
    if (alpha <= 0.003 || width <= 0 || height <= 0) return
    const item = pool.next()
    const texture = textures[shape]
    item.texture = texture
    item.position.set(x, y)
    item.scale.set(width / texture.width, height / texture.height)
    item.rotation = rotation
    item.tint = tint
    item.alpha = Math.min(1, alpha)
  }
  return { paint, finish: pool.finish }
}
