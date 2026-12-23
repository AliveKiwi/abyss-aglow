import math from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import layout from '../data/layout.json' with { type: 'json' }

/** Created by AA-114. */
export function symbolArt(asset: string) {
  return `/assets/art/symbols/${asset}.webp`
}

export const baseArtwork = {
  // Callback created by AA-060. Modified by AA-114.
  ...Object.fromEntries(math.symbols.flatMap(({ id, asset }) => [
    [id, symbolArt(asset)],
    [`${id}_blur`, symbolArt(`blur/${asset}_blur`)],
  ])),
  landscapeBackground: `/assets/${layout.landscape.background.file}.webp`,
  portraitBackground: `/assets/${layout.portrait.background.file}.webp`,
  wideLogo: `/assets/${layout.landscape.logo.file}`,
  stackedLogo: `/assets/${layout.portrait.logo.file}`,
  panel: `/assets/${layout.landscape.reels.panel}`,
  frame: `/assets/${layout.landscape.reels.frame}`,
  winFrame: '/assets/art/reels/symbol_win_frame.png',
  anticipationGlow: '/assets/art/reels/reel_anticipation_glow.png',
} as const

/** Start on first use and share the result across rounds. Created by AA-114. */
export function loadOnce<T>(load: () => Promise<T>) {
  let ready: Promise<T> | undefined
  /** Created by AA-114. */
  return function prepare() {
    return ready ??= load()
  }
}

/** Created by AA-049. */
async function loadTextures(
  images: { alias: string, src: string }[],
  progress: (fraction: number) => void,
) {
  const { Assets } = await import('pixi.js')
  await Assets.load(images, progress)
}

/** Created by AA-049. */
export async function loadBaseArtwork(
  report: (percent: number) => void,
  load = loadTextures,
) {
  // Callback created by AA-049.
  const images = Object.entries(baseArtwork).map(([alias, src]) => ({ alias, src }))
  let loading = true
  try {
    // Callback created by AA-049.
    await load(images, fraction => {
      if (loading) report(Math.round(fraction * 100))
    })
  } finally {
    // Other downloads can finish after the first failure.
    loading = false
  }
}
