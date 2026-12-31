import type { SiteLink } from '@/components/blocks/data'
import { absolute, cms, getSite, SITE_URL } from '@/lib/api'
import { profileUrl } from '@/lib/graph'
import { personNames } from '@/lib/ld'
import { COLLECTIONS } from '@/lib/urls'
import type { Paged } from '@/lib/types'
export const dynamic = 'force-dynamic'
const NAMES: Record<string, string> = { books: 'Books', articles: 'Articles', news: 'News and media', interviews: 'Interviews', videos: 'Videos', podcasts: 'Podcasts', events: 'Events', activities: 'Activities' }
/** Working pages about orders and rules say nothing about the author. */
const RULES = ['/privacy', '/terms', '/refunds', '/shipping']
/** A short guide to the website for AI assistants. */
export async function GET() {
  const site = await getSite(), s = site.seo
  if (!s.indexing || !(s.llms ?? true)) return new Response('Not available.\n', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
  const [map, faqs] = await Promise.all([cms<SiteLink[]>('/public/sitemap'), cms<Paged>('/public/content/faqs?per_page=60')]), all = map ?? []
  const clean = (x?: string | null) => (x ?? '').replace(/\s+/g, ' ').trim(), rows = (x?: string | null) => (x ?? '').split('\n').map(clean).filter(Boolean).join('; ')
  const line = (l: SiteLink) => `- [${clean(l.title).replace(/[[\]]/g, '')}](${encodeURI(absolute(l.url)!)})${l.date ? ` (${l.date.slice(0, 10)})` : ''}${l.text ? `: ${clean(l.text).slice(0, 200)}` : ''}`
  const part = (title: string, lines: string[], note?: string) => lines.length ? [`## ${title}`, '', ...(note ? [note, ''] : []), ...lines, ''] : []
  const [name, ...others] = personNames(site), links = [...new Set([...Object.values(site.social ?? {}).filter(Boolean), ...rows(s.person_links).split('; '), ...rows(s.person_ids).split('; ')].filter(Boolean))]
  const facts = ([['Name', name], ['Also known as', others.join('; ')], ['Occupation', s.person_job || site.site.tagline], ['Active since', s.person_since], ['Born in', s.person_birthplace], ['Education', rows(s.person_schools)], ['Has worked for', rows(s.person_worked)], ['Languages', s.person_languages], ['Subjects', s.person_topics], ['Profile page', profileUrl(site)], ['Other profiles', links.join(' ')], ...(s.person_contact ? [['Email', site.contact.email], ['Phone', site.contact.phone]] : []), ['Contact page', all.some((l) => l.url === '/contact') ? absolute('/contact') : '']] as [string, string | undefined][]).filter(([, v]) => clean(v)).map(([k, v]) => `- ${k}: ${clean(v)}`)
  const pages = all.filter((l) => l.kind === 'pages')
  const text = [`# ${site.site.name}${site.site.name_hi ? ` (${site.site.name_hi})` : ''}`, '', `> ${clean(s.description) || site.site.tagline}`, '', `Website: ${SITE_URL}/`, 'Language: Hindi, with an English interface', `New articles as a feed: ${SITE_URL}/feed.xml`, '', ...(s.llms_intro?.trim() ? [s.llms_intro.trim(), ''] : []),
    ...(s.person_schema ? part(s.person_type === 'Organization' ? 'About' : 'About the author', facts, clean(s.person_about) || undefined) : []),
    ...part('Main pages', pages.filter((l) => !RULES.includes(l.url)).map(line)),
    ...['books', 'articles', 'news', ...COLLECTIONS.filter((k) => !['books', 'articles', 'news'].includes(k))].flatMap((k) => part(NAMES[k] ?? k, all.filter((l) => l.kind === k).slice(0, 100).map(line), k === 'articles' ? clean(site.article_page.opinion) || undefined : undefined)),
    ...part('Questions and answers', (faqs?.items ?? []).flatMap((f) => [`### ${clean(f.question)}`, '', clean(f.answer), ''])),
    ...part('Orders and rules', pages.filter((l) => RULES.includes(l.url)).map(line))].join('\n').trimEnd() + '\n'
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300' } })
}
