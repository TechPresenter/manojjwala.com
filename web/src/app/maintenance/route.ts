import { getSite } from '@/lib/api'
import { sized } from '@/lib/media'
export const dynamic = 'force-dynamic'
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
export async function GET() {
  const { site, theme } = await getSite(), c = theme.colors
  return new Response(`<!doctype html><html lang="hi"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>${esc(site.name)}</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;justify-items:center;gap:24px;background:${c.navy};color:${c.cream};font:20px/1.6 'Nirmala UI',system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box">${theme.logo_light ? `<img src="${esc(sized(theme.logo_light, 800))}" alt="${esc(site.name)}" style="height:140px">` : `<h1>${esc(site.name)}</h1>`}<p style="max-width:32em;margin:0">${esc(site.maintenance_message || 'We will be back soon.')}</p></body></html>`, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Retry-After': '3600', 'Cache-Control': 'no-store' } })
}
