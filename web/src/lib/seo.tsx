import 'server-only'
import type { Metadata } from 'next'
import type { Item, Page, Site } from './types'
import { absolute, SITE_URL } from './api'
import { altOf } from './alts'
import { personNames, stamp } from './ld'
import { imageSize, thumbnail } from './media'
import { profileUrl, writers } from './graph'
import { clip, stripHtml } from './utils'

type Input = { title: string; description?: string | null; path: string; image?: string | null; seo?: Page['seo'] | null; noindex?: boolean; type?: 'website' | 'article' | 'book' | 'profile'; published?: string | null; modified?: string | null; /** What is shown, when it is an entry of the library. */ item?: Item; /** The text is by the person behind the website. */ own?: boolean }
/** One place that decides every page's title, description, canonical address and sharing picture. */
export function meta(site: Site, p: Input): Metadata {
  const s = p.seo ?? {}, home = p.path === '/', kind = p.path.split('?')[0].split('/').filter(Boolean), i = p.item
  const pattern = (site.seo.title_patterns || {})[kind.length > 1 ? kind[0] : 'pages'] || site.seo.title_template || '%s | ' + site.site.name
  const title = s.title || (home ? site.seo.home_title || site.site.name : pattern.replace('%s', () => p.title))
  const description = s.description || clip(stripHtml(p.description), 158) || site.seo.description
  const source = s.og_image || p.image || site.seo.og_image, wide = i?.share?.wide ?? (source === site.seo.og_image ? site.seo.og_share?.wide : undefined), size = wide ?? imageSize(source), image = absolute(wide?.url ?? source)
  const picture = image ? { url: image, ...(size ? { width: size.width, height: size.height } : {}), alt: altOf(source) } : null
  const shared = { title: s.og_title || title, description: s.og_description || description, ...(picture ? { images: [picture] } : {}) }
  const canonical = s.canonical ? absolute(s.canonical) : absolute(p.path)
  const hidden = !site.seo.indexing || s.noindex || p.noindex, on = site.social?.x?.match(/(?:twitter|x)\.com\/@?(\w{1,15})\/?(?:\?|$)/i)?.[1]
  const words = [s.focus, s.keywords].filter(Boolean).join(', '), book = p.type === 'book' ? { isbn: i?.isbn || undefined, authors: writers(site, i?.author).map((w) => w.own ? profileUrl(site) : w.name), tags: i?.tags ?? undefined } : {}
  return {
    title: { absolute: title }, description, ...(words ? { keywords: words } : {}),
    alternates: { canonical, types: feedLink(site) },
    robots: hidden ? { index: false, follow: !p.noindex } : { index: true, follow: true, 'max-snippet': -1, 'max-image-preview': 'large', 'max-video-preview': -1 },
    openGraph: { ...shared, url: canonical, siteName: site.site.name, locale: 'hi_IN', alternateLocale: ['en_IN'], type: p.type ?? 'website', ...book, ...(p.type === 'article' ? { publishedTime: stamp(p.published), modifiedTime: stamp(p.modified), authors: p.own ? [profileUrl(site)] : i?.author ? [i.author] : undefined, section: i?.category_name ?? undefined, tags: i?.tags ?? undefined } : {}) } as Metadata['openGraph'],
    twitter: { card: image ? 'summary_large_image' : 'summary', ...shared, ...(on ? { site: `@${on}`, creator: `@${on}` } : {}) },
  }
}
export const feedLink = (site: Site) => ({ 'application/rss+xml': [{ url: `${SITE_URL}/feed.xml`, title: site.site.name }] })
/** Title, description and sharing picture of a single entry. */
export const itemInput = (site: Site, resource: string, item: Item, path: string): Input => ({ title: item.title, description: item.excerpt || item.content, path, image: thumbnail(item), seo: item.seo, item, own: resource === 'books' ? !item.author || personNames(site).some((n) => item.author!.includes(n)) : (resource === 'articles' && item.authored_by !== 'others'), type: resource === 'books' ? 'book' : ['articles', 'news'].includes(resource) ? 'article' : 'website', published: item.published_at, modified: item.updated_at })

export const JsonLd = ({ data }: { data: unknown }) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />
