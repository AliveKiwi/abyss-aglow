type Download = Pick<PerformanceResourceTiming, 'name' | 'encodedBodySize'>

export const startupLimit = 6_000_000
const deferred = [
  'bg_freespins_', 'mus_freespins_loop', 'mus_bigwin_loop', 'title_', 'fx_sunburst',
  'coin_spin', 'abyss_gold', 'abyss_aqua', 'lure_meter', 'plate_counter', 'fx_lure_orb', 'fx_wisp',
  'bigwin_', 'coin_shower_loop', 'max_win', 'fs_intro_dive', 'fx_bubble', 'fx_glow', 'fx_ray',
]

/** Created by AA-114. */
export function checkStartup(responses: Download[]) {
  let bytes = 0
  const early: string[] = []
  for (const { name, encodedBodySize } of responses) {
    if (!Number.isSafeInteger(encodedBodySize) || encodedBodySize < 0) throw new Error(`Unknown size for ${name}`)
    bytes += encodedBodySize
    const path = new URL(name, 'https://game.test').pathname
    const file = path.split('/').at(-1)!
    // Callback created by AA-114.
    if (deferred.some(prefix => file.startsWith(prefix))) early.push(path)
  }
  if (bytes >= startupLimit || early.length) {
    const budget = `Startup used ${bytes} bytes and must stay under ${startupLimit.toLocaleString('en-US')}.`
    throw new Error(early.length ? `${budget} Defer ${early.join(', ')}.` : budget)
  }
  return bytes
}
