// Only the authenticated Wrangler session can reach this route-free preview.
const site = 'https://127.0.0.1:19135'
export default {
  /** Created by AA-135. */
  fetch(request, env) {
    const url = new URL(request.url)
    if (url.origin !== site) return new Response(null, { status: 403 })
    if (request.method !== 'GET' && request.method !== 'HEAD' && request.method !== 'POST') {
      return new Response(null, { status: 405 })
    }
    const headers = new Headers(request.headers)
    if (request.method === 'POST') {
      if (headers.get('Origin') !== site) return new Response(null, { status: 403 })
      headers.set('Origin', env.PREVIEW_URL)
    }
    headers.delete('host')
    headers.delete('authorization')
    return env.GAME.fetch(env.PREVIEW_URL + url.pathname + url.search, {
      headers, method: request.method, body: request.body, redirect: 'manual',
    })
  },
}
