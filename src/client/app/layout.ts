import designs from '../data/layout.json' with { type: 'json' }

type Insets = {
  top?: number
  right?: number
  bottom?: number
  left?: number
}

/**
 * Convert design pixels to CSS pixels. Both layers start at their top-left corner.
 * Created by AA-048.
 */
export function fitLayout(width: number, height: number, insets: Insets = {}) {
  const orientation = width >= height ? 'landscape' : 'portrait'
  const [designWidth, designHeight] = designs[orientation].stage
  const { left = 0, top = 0, right = 0, bottom = 0 } = insets
  const viewport = { x: 0, y: 0, width, height }
  const safe = {
    x: left,
    y: top,
    width: Math.max(0, width - left - right),
    height: Math.max(0, height - top - bottom),
  }

  /** Created by AA-048. */
  function centerIn(rect: typeof viewport, scale: number) {
    return {
      x: rect.x + (rect.width - designWidth * scale) / 2,
      y: rect.y + (rect.height - designHeight * scale) / 2,
      scale,
    }
  }

  const contain = Math.min(safe.width / designWidth, safe.height / designHeight)
  const cover = Math.max(width / designWidth, height / designHeight)

  return {
    orientation,
    design: { width: designWidth, height: designHeight },
    safe,
    stage: centerIn(safe, contain),
    background: centerIn(viewport, cover),
  } as const
}
