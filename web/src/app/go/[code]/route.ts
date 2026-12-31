import type { NextRequest } from 'next/server'
import { visitor } from '@/lib/visitor'

const API = (process.env.API_INTERNAL_URL || 'http://127.0.0.1:8088') + '/api/v1'
/** Short links: /go/book-fair counts the click and opens the page behind it. An unknown one opens the home page. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  let to = '/'
  try {
    const r = await fetch(`${API}/public/go/${encodeURIComponent((await params).code)}`, { cache: 'no-store', signal: AbortSignal.timeout(4000), headers: { 'User-Agent': req.headers.get('user-agent') ?? '', 'X-Forwarded-For': req.headers.get('x-forwarded-for') ?? '', ...visitor(req.headers) } })
    if (r.ok) to = (await r.json()).data.url
  } catch { /* the home page is better than an error on a printed poster */ }
  return new Response(null, { status: 302, headers: { Location: to, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } })
}
