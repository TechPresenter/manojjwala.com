import type { SiteLink } from '@/components/blocks/data'
import { absolute, cms, getSite } from '@/lib/api'
import { stamp } from '@/lib/ld'
import { embedUrl, thumbnail } from '@/lib/media'
export const dynamic = 'force-dynamic'
const esc = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!)
const link = (path: string) => esc(encodeURI(absolute(path)!))
/** "24:10" as seconds */
const seconds = (d?: string | null) => d && /^(\d+:)?\d{1,2}:\d\d$/.test(d.trim()) ? d.trim().split(':').reduce((n, x) => n * 60 + +x, 0) : 0
function video(r: SiteLink) {
  const player = embedUrl(r.video?.embed_url), still = r.video && thumbnail(r.video)
  if (!r.video || !player || !still || /spotify/.test(player)) return ''
  const long = seconds(r.video.duration)
  return `<video:video><video:thumbnail_loc>${link(still)}</video:thumbnail_loc><video:title>${esc(r.title)}</video:title><video:description>${esc((r.text || r.title).slice(0, 2000))}</video:description><video:player_loc>${esc(player)}</video:player_loc>${long > 0 && long <= 28800 ? `<video:duration>${long}</video:duration>` : ''}${r.video.published_at ? `<video:publication_date>${stamp(r.video.published_at)}</video:publication_date>` : ''}</video:video>`
}
export async function GET() {
  const [rows, site] = await Promise.all([cms<SiteLink[]>('/public/sitemap'), getSite()])
  const skip = site.seo.sitemap_skip || []
  const list = site.seo.indexing ? (rows ?? []).filter((r) => r.url === '/' || !skip.includes(r.kind)) : []
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">\n${list.map((r) => `<url><loc>${link(r.url)}</loc>${r.updated_at ? `<lastmod>${stamp(r.updated_at)}</lastmod>` : ''}${(r.images ?? []).slice(0, 1000).map((i) => `<image:image><image:loc>${link(i)}</image:loc></image:image>`).join('')}${video(r)}</url>`).join('\n')}\n</urlset>\n`
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=300' } })
}
