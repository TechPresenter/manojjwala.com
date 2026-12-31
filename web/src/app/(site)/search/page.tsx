import Link from 'next/link'
import { Search } from 'lucide-react'
import { cms, getSite } from '@/lib/api'
import { plainGraph } from '@/lib/graph'
import { JsonLd, meta } from '@/lib/seo'
import { PATHS } from '@/lib/urls'
import type { SearchResult } from '@/components/site/search'
import { Plain } from '@/components/site/plain'
import { SearchSeen } from '@/components/site/extras'
import { Img } from '@/components/site/img'
type P = { searchParams: Promise<{ q?: string }> }
export const generateMetadata = async ({ searchParams }: P) => { const q = (await searchParams).q; return meta(await getSite(), { title: q ? `Search: ${q.slice(0, 60)}` : 'Search', path: '/search', noindex: true }) }
export default async function SearchPage({ searchParams }: P) {
  const q = ((await searchParams).q ?? '').trim().slice(0, 80), site = await getSite()
  const r = q.length > 1 ? await cms<SearchResult>(`/public/search?per_type=12&q=${encodeURIComponent(q)}`).catch(() => null) : null
  return (
    <Plain title="Search" kicker="खोज"><JsonLd data={plainGraph(site, '/search', 'Search', 'SearchResultsPage')} />{q.length > 1 && <SearchSeen q={q} />}
      <form role="search" action="/search" className="mb-10 flex max-w-2xl gap-2.5"><label className="relative flex-1"><span className="sr-only">Search the website</span><Search className="absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-soft" aria-hidden /><input name="q" type="search" defaultValue={q} placeholder={site.labels.search_placeholder} className="field !pl-11" /></label><button className="btn btn-navy">Search</button></form>
      {r && !r.total && <p className="t-lead">{site.labels.no_results}</p>}
      {r?.groups.map((g) => <section key={g.type} className="border-t border-line py-8"><h2 className="t-3 mb-5">{g.label} <span className="font-body text-[.8em] text-soft">{g.total}</span></h2><ul className="grid gap-x-12 gap-y-6 @3xl:grid-cols-2">{g.items.map((i) => <li key={i.id} className="group relative flex gap-4">{i.cover && <Img src={i.cover} sizes="90px" className="h-20 w-20 shrink-0 rounded-site object-cover object-top" />}<div className="min-w-0"><h3 lang="hi" className="t-3 !text-[1.15em]"><Link href={i.url} className="hover-line after:absolute after:inset-0">{i.title}</Link></h3>{i.excerpt && <p lang="hi" className="t-small mt-1 line-clamp-2 text-soft">{i.excerpt}</p>}</div></li>)}</ul>{g.total > g.items.length && PATHS[g.type] && <Link className="link-line mt-5 inline-block font-semibold text-strong" href={`${PATHS[g.type]}?q=${encodeURIComponent(q)}`}>See all {g.total}</Link>}</section>)}
    </Plain>
  )
}
