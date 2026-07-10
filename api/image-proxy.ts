export const config = { runtime: 'nodejs' }

const ALLOWED = [
  'img.icons8.com',
  'flagcdn.com',
  'cdn.5sim.net',
  'ui-avatars.com',
  'images.unsplash.com',
  'cdn.knoacc.org',
  'lh3.googleusercontent.com',
  'www.google.com',  // Google Favicon CDN (/s2/favicons)
]

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*')

  const imageUrl = new URLSearchParams(req.url?.split('?')[1] || '').get('url')
  if (!imageUrl) { res.status(400).json({ error: 'url required' }); return }

  let host: string
  try { host = new URL(imageUrl).hostname }
  catch { res.status(400).json({ error: 'invalid url' }); return }

  if (!ALLOWED.some(h => host === h || host.endsWith('.' + h))) {
    res.status(403).json({ error: 'domain not allowed' }); return
  }

  try {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 8000)
    const r = await fetch(imageUrl, { signal: ctrl.signal, headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'image/*' } })
    clearTimeout(t)
    if (!r.ok) { res.status(r.status).end(); return }
    const ct = r.headers.get('content-type') || 'image/png'
    const buf = await r.arrayBuffer()
    res.setHeader('Content-Type', ct)
    res.setHeader('Cache-Control', 'public, max-age=86400')
    res.status(200).send(Buffer.from(buf))
  } catch (e: any) {
    console.error('[image-proxy]', e?.message)
    res.status(502).end()
  }
}
