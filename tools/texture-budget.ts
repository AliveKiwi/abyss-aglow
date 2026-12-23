import { readFileSync } from 'node:fs'

export const phoneTextureLimit = 128_000_000
export type TextureChange = { id: string, width: number, height: number } | { id: string, released: true }

/** Use full image dimensions, even for an atlas or a scaled sprite. Created by AA-116. */
export function readTexture(id: string) {
  const data = readFileSync(`public${id}`)
  if (data.toString('ascii', 12, 16) === 'IHDR') {
    return { id, width: data.readUInt32BE(16), height: data.readUInt32BE(20) }
  }
  // Extended WebP stores canvas dimensions minus one. VP8 packs scale flags above the 14 size bits.
  switch (data.toString('ascii', 8, 16)) {
    case 'WEBPVP8X':
      return { id, width: data.readUIntLE(24, 3) + 1, height: data.readUIntLE(27, 3) + 1 }
    case 'WEBPVP8 ':
      return { id, width: data.readUInt16LE(26) & 0x3fff, height: data.readUInt16LE(28) & 0x3fff }
    default:
      throw new Error(`Unsupported texture header: ${id}`)
  }
}

/** Carry live RGBA8 allocations from one scene into the next. Created by AA-116. */
export function textureBudget() {
  const live = new Map<string, number>()
  let bytes = 0

  /** Created by AA-116. */
  return function measure(scene: string, changes: TextureChange[]) {
    let peakBytes = bytes
    for (const image of changes) {
      const { id } = image
      const previous = live.get(id) ?? 0
      if ('released' in image) {
        live.delete(id)
        bytes -= previous
        continue
      }
      const { width, height } = image
      if (!Number.isSafeInteger(width) || width <= 0 || !Number.isSafeInteger(height) || height <= 0) {
        throw new Error(`Invalid texture dimensions for ${id}: ${width} × ${height}`)
      }
      const size = width * height * 4
      live.set(id, size)
      bytes += size - previous
      peakBytes = Math.max(peakBytes, bytes)
      if (bytes >= phoneTextureLimit) {
        throw new Error(`${scene}: ${id} reached ${bytes.toLocaleString('en-US')} bytes, must stay below ${phoneTextureLimit.toLocaleString('en-US')}.`)
      }
    }
    return { count: live.size, bytes, peakBytes }
  }
}
