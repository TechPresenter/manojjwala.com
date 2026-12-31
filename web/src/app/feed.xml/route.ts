import { absolute, cms, getSite, SITE_URL } from '@/lib/api'
import { personNames } from '@/lib/ld'
import { imageSize, thumbnail } from '@/lib/media'
import type { Item, Paged } from '@/lib/types'
import { itemUrl } from '@/lib/urls'
import { clip, stripHtml, toDate } from '@/lib/utils'
export const dynamic = 'force-dynamic'
const esc = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const cdata = (s: string) => `<![CDATA[${s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/]]>/g, ']]]]><![CDATA[>')}]]>`
/** A reader shows the text far away from the website, so every address in it is written out. */
const whole = (html: string) => html.replace(/\s(src|href)="\/(?!\/)/gi, ` $1="${SITE_URL}/`).replace(/\ssrcset="[^"]*"/gi, '')
const day = (i: Item) => i.published_at || i.updated_at

/** New articles and own news. Feed readers use it, and so does the Follow button of Google. */
export async function GET() {
  const [site, articles, news] = await Promise.all([getSite(), cms<Paged>('/public/content/articles?per_page=30&full=1'), cms<Paged>('/public/content/news?per_page=30&full=1')])
  // A news item that names a paper or channel tells about somebody else's text.
  const list = [...(articles?.items ?? []).map((i) => ({ i, kind: 'articles' })), ...(news?.items ?? []).filter((i) => !i.outlet).map((i) => ({ i, kind: 'news' }))].filter(({ i }) => site.seo.indexing && !i.seo?.noindex).sort((a, b) => day(b.i).localeCompare(day(a.i))).slice(0, 30)
  const me = site.article_page.author_name || site.site.name_hi || personNames(site)[0]
  const items = list.map(({ i, kind }) => {
    const link = esc(encodeURI(absolute(itemUrl(kind, i))!)), own = kind === 'articles' && i.authored_by !== 'others', by = own ? site.article_page.author_name || i.author || me : i.author, src = i.share?.wide.url ?? thumbnail(i), size = i.share?.wide ?? imageSize(src), type = src?.match(/\.(webp|png|jpe?g|avif)$/i)?.[1].toLowerCase().replace('jpg', 'jpeg')
    return `<item><title>${esc(i.title)}</title><link>${link}</link><guid isPermaLink="true">${link}</guid>${i.published_at ? `<pubDate>${toDate(i.published_at).toUTCString()}</pubDate>` : ''}${by ? `<dc:creator>${esc(by)}</dc:creator>` : ''}${[i.category_name, ...(i.tags ?? [])].filter(Boolean).map((c) => `<category>${esc(c!)}</category>`).join('')}<description>${esc(clip(stripHtml(i.excerpt || i.content), 400))}</description>${i.content ? `<content:encoded>${cdata(whole(i.content))}</content:encoded>` : ''}${src ? `<media:content url="${esc(encodeURI(absolute(src)!))}" medium="image"${type ? ` type="image/${type}"` : ''}${size ? ` width="${size.width}" height="${size.height}"` : ''}/>` : ''}</item>`
  }).join('\n')
  const last = list.map(({ i }) => i.updated_at > day(i) ? i.updated_at : day(i)).sort().at(-1), logo = absolute(site.theme.favicon)
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:media="http://search.yahoo.com/mrss/"><channel><title>${esc(site.site.name + (site.site.name_hi ? ` (${site.site.name_hi})` : ''))}</title><link>${SITE_URL}/</link><description>${esc(site.seo.description || site.site.tagline)}</description><language>hi</language>${last ? `<lastBuildDate>${toDate(last).toUTCString()}</lastBuildDate>` : ''}<atom:link href="${SITE_URL}/feed.xml" rel="self" type="application/rss+xml"/>${logo ? `<image><url>${esc(encodeURI(logo))}</url><title>${esc(site.site.name)}</title><link>${SITE_URL}/</link></image>` : ''}\n${items}\n</channel></rss>\n`, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'public, max-age=300' } })
}
