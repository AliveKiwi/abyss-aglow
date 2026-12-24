import { readFileSync, realpathSync } from 'node:fs'
import { basename, join } from 'node:path'
import type { Plugin } from 'vite'

// HTML and CSS name resources directly, even when the URL has no file extension.
const pagePaths = /(?:\b(?:src|href)\s*=|url\()\s*["']?([^"'()\s>]+)/gi
const scriptPaths = /["'`]((?:\.{0,2}[/\\]|[a-z]+:|studio\/|reference\/)[^"'`\n]*)["'`]/gi
const media = /\.(?:webp|png|fnt|ogg|m4a|json|svg|jpe?g|gif|wav|mp3|woff2?)(?:[?#].*)?$/i
const art = /^\/assets\/art\/(?:backgrounds|fonts|fx|lettering|props|reels|symbols(?:\/blur)?|ui\/(?:buttons|icons|panels))\/[\w-]+\.(?:webp|png|fnt)$/
const audio = /^\/assets\/audio\/(?:ambience|music|sfx)\/[\w-]+\.(?:ogg|m4a)$/

/** Created by AA-123. */
export function isGameMedia(url: string) {
  return art.test(url) || audio.test(url)
    || url === '/assets/animation/coin_spin.json' || url === '/assets/animation/coin_spin.png'
    || url === '/assets/art/fonts/OFL.txt'
}

/** Created by AA-123. */
function readMedia(root: string, url: string) {
  if (!isGameMedia(url)) throw new Error(`Unsupported release asset: ${url}`)
  const path = join(root, url)
  if (realpathSync(path) !== path) throw new Error(`Linked release asset: ${url}`)
  const source = readFileSync(path)
  if (!source.length) throw new Error(`Empty release asset: ${url}`)
  return source
}

/** The game uses one sheet per bitmap font and one sheet for the coin atlas. Created by AA-123. */
function companionImage(url: string, text: string) {
  const image = url.replace(/\.\w+$/, '.png')
  const pages = url.endsWith('.json')
    ? [JSON.parse(text).meta?.image]
    : Array.from(text.matchAll(/^page\s+.*?file="([^"]+)"/gm),
      // Callback created by AA-123.
      match => match[1])
  if (pages.length !== 1 || pages[0] !== basename(image)) {
    throw new Error(`Expected companion image ${basename(image)} beside ${url}`)
  }
  return image
}

/** Created by AA-123. */
export function releaseAssets(startupImages: string[]): Plugin {
  let publicDir: string
  return {
    name: 'abyss-release-assets',
    apply: 'build',
    enforce: 'post',
    /** Created by AA-123. */
    configResolved(config) {
      publicDir = realpathSync(config.publicDir)
    },
    /** Created by AA-123. */
    generateBundle(_, bundle) {
      // Startup creates its URLs at runtime. Other media are named in JS, CSS or HTML.
      const urls = new Set(startupImages)
      urls.add('/assets/art/fonts/OFL.txt')
      for (const file of Object.values(bundle)) {
        const text = file.type === 'chunk' ? file.code : file.source
        if (typeof text !== 'string') continue
        if (file.type === 'chunk') {
          for (const [, url] of text.matchAll(scriptPaths)) {
            if (url.startsWith('/assets/') && url.includes('${')) continue
            if (media.test(url)) urls.add(url)
          }
        } else {
          for (const [, url] of text.matchAll(pagePaths)) {
            if (url.startsWith('/') && Object.hasOwn(bundle, url.slice(1))) continue
            urls.add(url)
          }
        }
      }
      for (const url of urls) {
        const source = readMedia(publicDir, url)
        if (url.endsWith('.fnt') || url.endsWith('.json')) urls.add(companionImage(url, source.toString()))
        this.emitFile({ type: 'asset', fileName: url.slice(1), source })
      }
    },
  }
}
