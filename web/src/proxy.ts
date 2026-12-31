import { NextResponse, type NextRequest } from 'next/server'
import { viaCloudflare, visitor } from '@/lib/visitor'

const API = (process.env.API_INTERNAL_URL || 'http://127.0.0.1:8088') + '/api/v1'
type Rule = { from_path: string; to_url: string; code: number }
let known: { at: number; rules: Map<string, Rule>; closed: boolean } = { at: 0, rules: new Map(), closed: false }
/** Redirects and the maintenance switch, refreshed from the API every minute. If the API is away the last answer stays. */
async function state() {
  if (Date.now() - known.at < 60_000) return known
  known.at = Date.now()
  try {
    const [rules, boot] = await Promise.all(['/public/redirects', '/public/bootstrap'].map((p) => fetch(API + p, { signal: AbortSignal.timeout(2500), cache: 'no-store' }).then((r) => r.json())))
    known = { at: Date.now(), rules: new Map((rules.data as Rule[]).map((r) => [r.from_path, r])), closed: !!boot.data.site.maintenance }
  } catch {}
  return known
}
export async function proxy(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl
  if (pathname.startsWith('/api/v1/')) {
    const headers = new Headers(req.headers); for (const name of ['x-website-key', 'x-visitor-ip', 'cf-connecting-ip', ...(viaCloudflare(req.headers) ? [] : ['cf-ipcountry'])]) headers.delete(name)
    for (const [name, value] of Object.entries(visitor(req.headers))) headers.set(name, value)
    return NextResponse.next({ request: { headers } })
  }
  // The API reports every saved change here (see app/internal/revalidate), so new redirects and the maintenance switch work at once.
  if (pathname === '/internal/revalidate') {
    const secret = process.env.REVALIDATE_SECRET
    if (secret && req.headers.get('x-revalidate-secret') === secret) known.at = 0
    return NextResponse.next()
  }
  if (pathname.startsWith('/admin')) {
    const nonce = btoa(crypto.randomUUID()), dev = process.env.NODE_ENV !== 'production'
    const csp = ["default-src 'self'", `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob: https://i.ytimg.com", "font-src 'self' data:", `connect-src 'self'${dev ? ' ws:' : ''}`, "frame-src 'self' blob: https://www.youtube-nocookie.com https://player.vimeo.com https://open.spotify.com", "media-src 'self' https: blob:", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'"].join('; ')
    const headers = new Headers(req.headers); headers.set('x-nonce', nonce); headers.set('Content-Security-Policy', csp)
    const res = NextResponse.next({ request: { headers } })
    res.headers.set('Content-Security-Policy', csp); res.headers.set('X-Robots-Tag', 'noindex, nofollow'); res.headers.set('Cache-Control', 'no-store')
    return res
  }
  // The key file that proves to IndexNow search engines that this website is ours.
  if (/^\/[A-Za-z0-9-]{8,128}\.txt$/.test(pathname)) {
    const key = await fetch(API + '/public/indexnow', { cache: 'no-store', signal: AbortSignal.timeout(2500) }).then((r) => r.json()).then((r) => r.data?.key as string | null).catch(() => null)
    if (key && pathname === `/${key}.txt`) return new NextResponse(key, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
  }
  const { rules, closed } = await state()
  const rule = rules.get(pathname) ?? rules.get(decodeURI(pathname))
  if (rule) {
    fetch(API + '/public/redirect-hit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: rule.from_path }) }).catch(() => {})
    return NextResponse.redirect(new URL(rule.to_url, req.nextUrl.origin), rule.code === 302 || rule.code === 307 ? rule.code : 301)
  }
  if (closed && !searchParams.has('preview')) return NextResponse.rewrite(new URL('/maintenance', req.url))
  return NextResponse.next()
}
export const config = { matcher: ['/internal/revalidate', '/api/v1/:path*', '/((?!api/|media/|internal/|_next/|fonts/|maintenance|favicon.ico|robots.txt|sitemap.xml|manifest.webmanifest).*)'] }
