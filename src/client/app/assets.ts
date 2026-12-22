import math from '../../game-data/abyss-aglow.math.json' with { type: 'json' }

export const baseArtwork = {
  // Callback created by AA-060.
  ...Object.fromEntries(math.symbols.map(({ id, asset }) =>
    [`${id}_blur`, `/assets/art/symbols/blur/${asset}_blur.png`])),
  landscapeBackground: '/assets/art/backgrounds/bg_base_landscape.webp',
  portraitBackground: '/assets/art/backgrounds/bg_base_portrait.webp',
  wideLogo: '/assets/art/lettering/logo_wide.png',
  stackedLogo: '/assets/art/lettering/logo_stacked.png',
  panel: '/assets/art/reels/reel_panel.png',
  frame: '/assets/art/reels/reel_frame.png',
  winFrame: '/assets/art/reels/symbol_win_frame.png',
  anticipationGlow: '/assets/art/reels/reel_anticipation_glow.png',
  WD: '/assets/art/symbols/sym_wild.png',
  SC: '/assets/art/symbols/sym_scatter.png',
  H1: '/assets/art/symbols/sym_h1_octopus.png',
  H2: '/assets/art/symbols/sym_h2_jellyfish.png',
  H3: '/assets/art/symbols/sym_h3_turtle.png',
  H4: '/assets/art/symbols/sym_h4_seahorse.png',
  A: '/assets/art/symbols/sym_l1_a.png',
  K: '/assets/art/symbols/sym_l2_k.png',
  Q: '/assets/art/symbols/sym_l3_q.png',
  J: '/assets/art/symbols/sym_l4_j.png',
  TEN: '/assets/art/symbols/sym_l5_10.png',
} as const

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
