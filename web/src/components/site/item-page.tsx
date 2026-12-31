import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CalendarDays, ExternalLink, FileDown, MapPin, UserRound } from 'lucide-react'
import type { Item, Reviews } from '@/lib/types'
import { questionsOf, type Question } from '@/lib/article'
import { absolute, cms, getSite } from '@/lib/api'
import { knowAlts, altOf, type Alts } from '@/lib/alts'
import { itemGraph } from '@/lib/graph'
import { stamp } from '@/lib/ld'
import { itemInput, JsonLd, meta } from '@/lib/seo'
import { itemUrl, PATHS } from '@/lib/urls'
import { cn, dateHi, stripHtml, timeOf } from '@/lib/utils'
import { ArticleView } from './article-view'
import { Ride } from '../fx/fly'
import { NAMES } from '@/lib/trail'
import { Crumbs } from './crumbs'
import { Html, SectionHead } from './frame'
import { ItemCard } from './cards'
import { ScanButton, ShotGrid, Zoomable } from './lightbox'
import { Player } from './player'
import { ShareBar } from './share'
import { DraftNote } from './extras'

type Near = { id: number; slug: string; title: string }
type P = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> }
export type Loaded = { item: Item; related: Item[]; testimonials?: Item[]; reviews?: Reviews; prev?: Near | null; next?: Near | null; questions?: Question[]; /** What sending the printed copy costs. */ delivery?: number | null; alts?: Alts }

export async function loadItem(resource: string, { params, searchParams }: P) {
  const slug = decodeURIComponent((await params).slug), preview = (await searchParams).preview
  const found = await cms<Loaded>(`/public/content/${resource}/${encodeURIComponent(slug)}`, preview)
  if (!found?.item) notFound()
  knowAlts(found.alts)
  return { ...found, preview }
}
export function itemMeta(resource: string) {
  return async (props: P): Promise<Metadata> => {
    const [{ item, preview }, site] = await Promise.all([loadItem(resource, props), getSite()])
    return meta(site, { ...itemInput(site, resource, item, itemUrl(resource, item)), noindex: !!preview })
  }
}

const More = ({ resource, related, all, count = 3 }: { resource: string; related: Item[]; all: string; count?: number }) => related.length > 0 && count > 0 ? <section className="no-print @container bg-cream py-16 @3xl:py-20"><div className="wrap"><SectionHead kicker="और पढ़ें" title={`More ${NAMES[resource].toLowerCase()}`} linkLabel={all} linkUrl={PATHS[resource]} /><ul className="grid gap-x-9 gap-y-12 @xl:grid-cols-2 @4xl:grid-cols-3">{related.slice(0, count).map((i) => <li key={i.id}><ItemCard resource={resource} item={i} sizes="(max-width: 700px) 92vw, 400px" /></li>)}</ul></div></section> : null

/** Articles and news: the page the admin designs under Website, Article page. */
export function articlePage(resource: 'articles' | 'news') {
  return async function ArticlePage(props: P) {
    const [{ item, related, prev, next, questions, preview }, site] = await Promise.all([loadItem(resource, props), getSite()]), d = site.article_page, asked = questionsOf(item.faqs, questions)
    return (<>
      {preview && <DraftNote />}
      <JsonLd data={itemGraph(resource, item, site, { questions: asked })} />
      <ArticleView resource={resource} item={item} site={site} design={d} url={absolute(itemUrl(resource, item))!} questions={asked} prev={prev} next={next} />
      <More resource={resource} related={related} all={site.labels.view_all} count={d.related} />
    </>)
  }
}

/** One layout for videos, podcasts, interviews, events and activities. */
export function itemPage(resource: string) {
  return async function ItemPage(props: P) {
    const [{ item, related, preview }, site] = await Promise.all([loadItem(resource, props), getSite()])
    const url = absolute(itemUrl(resource, item))!, dated = resource === 'events' || resource === 'activities'
    const place = [item.venue, item.city].filter(Boolean).join(', '), text = stripHtml(item.content)
    const facts: [string, string | null | undefined][] = [['प्रकाशन', item.publication || item.outlet], ['अंक', item.issue_label], ['साक्षात्कारकर्ता', resource === 'interviews' ? item.host : null], ['अवधि', item.duration], ['कड़ी', item.episode ? String(item.episode) : null]]
    const player = item.embed_url
    const scan = item.clipping ? { src: item.clipping, title: item.title, note: [item.publication, item.issue_label, dateHi(item.published_at)].filter(Boolean).join(' · ') } : null
    return (<>
      {preview && <DraftNote />}
      <JsonLd data={itemGraph(resource, item, site)} />
      <article className="@container pt-10 pb-16 @3xl:pt-14 @3xl:pb-24">
        <header className="wrap">
          <Crumbs resource={resource} title={item.title} />
          <div className="rule-double mt-7 pt-7">
            {item.category_name && <Link href={`${PATHS[resource]}?category=${item.category_slug}`} lang="hi" className="font-heading text-[1.12em] text-mark hover:underline">{item.category_name}</Link>}
            <h1 lang="hi" className="t-1 mt-2 max-w-[24ch] text-balance">{item.title}</h1>
            {item.excerpt && !text.startsWith(item.excerpt.slice(0, 60)) && <p lang="hi" className="t-lead mt-4 max-w-[60ch] text-soft">{item.excerpt}</p>}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-x-10 gap-y-4 border-y border-line py-3.5">
              <p lang="hi" className="flex flex-wrap gap-x-5 gap-y-1 text-soft">
                {!dated && item.published_at && <time dateTime={stamp(item.published_at)}>{dateHi(item.published_at)}</time>}
                {item.publication && <span>{item.publication}</span>}{item.outlet && <span>{item.outlet}</span>}
                {dated && item.starts_at && <time dateTime={stamp(item.starts_at)}>{dateHi(item.starts_at)}</time>}
              </p>
              <ShareBar url={url} title={item.title} label={site.labels.share || 'Share'} />
            </div>
          </div>
        </header>
        <div className={cn('wrap mt-10 grid gap-x-16 gap-y-12', (item.clipping || dated) && '@4xl:grid-cols-[1fr_minmax(0,23rem)]')}>
          <div className="min-w-0">
            {player ? <div className="mb-10"><Player url={player} title={item.title} poster={item.cover} /></div> : item.cover && <Ride land={itemUrl(resource, item)} className="mb-10 block"><Zoomable shots={[{ src: item.cover, title: altOf(item.cover) ?? item.title }]} sizes="(max-width: 1000px) 92vw, 840px" hint="Enlarge" className="rounded-site" /></Ride>}
            {item.audio_url && <audio controls preload="none" src={item.audio_url} className="mb-10 w-full"><a href={item.audio_url}>Download the audio</a></audio>}
            <Html html={item.content} className="max-w-[72ch]" />
            {scan && text.length < 1600 && <p className="mt-8"><ScanButton shots={[scan]} label="पूरा लेख मूल प्रति में पढ़ें" /></p>}
            {item.source_url && <p className="mt-8"><a href={item.source_url} target="_blank" rel="noopener noreferrer" className="btn btn-outline">Read at the source <ExternalLink className="size-4" /></a></p>}
            {item.transcript && <details className="mt-10 max-w-[72ch] border-y border-line py-4"><summary className="cursor-pointer font-semibold text-strong">Transcript</summary><Html html={item.transcript} className="mt-4" /></details>}
            {!!item.gallery?.length && <div className="mt-12"><ShotGrid shots={item.gallery.map((src) => ({ src, title: altOf(src) ?? item.title }))} /></div>}
            {!!item.tags?.length && <ul className="mt-10 flex flex-wrap gap-2.5">{item.tags.map((t) => <li key={t}><Link lang="hi" className="btn btn-sm border border-line text-strong hover:border-strong" href={`/search?q=${encodeURIComponent(t)}`}>{t}</Link></li>)}</ul>}
          </div>
          {(item.clipping || dated) && (
            <aside className="space-y-8 self-start @4xl:sticky @4xl:top-28">
              {scan && <figure><Zoomable shots={[scan]} sizes="(max-width: 900px) 92vw, 370px" hint="Read the scan" className="border border-line bg-white p-2" /><figcaption lang="hi" className="t-small mt-3 text-soft">मूल प्रकाशन की प्रति{item.publication ? `: ${item.publication}` : ''}</figcaption></figure>}
              {facts.some(([, v]) => v) && item.clipping && <dl lang="hi" className="border-t border-line">{facts.filter(([, v]) => v).map(([k, v]) => <div key={k} className="flex justify-between gap-6 border-b border-line py-2.5"><dt className="text-soft">{k}</dt><dd className="text-right font-semibold text-strong">{v}</dd></div>)}</dl>}
              {dated && <div lang="hi" className="space-y-4 bg-cream p-6">
                {item.starts_at && <p className="flex gap-3"><CalendarDays className="mt-1 size-5 shrink-0 text-mark" aria-hidden /><span><strong className="text-strong">{dateHi(item.starts_at)}</strong>{!item.starts_at.endsWith('00:00:00') && <span className="block text-soft">{timeOf(item.starts_at)}</span>}{item.ends_at && item.ends_at.slice(0, 10) !== item.starts_at.slice(0, 10) && <span className="block text-soft">से {dateHi(item.ends_at)} तक</span>}</span></p>}
                {place && <p className="flex gap-3"><MapPin className="mt-1 size-5 shrink-0 text-mark" aria-hidden />{place}</p>}
                {item.role && <p className="flex gap-3"><UserRound className="mt-1 size-5 shrink-0 text-mark" aria-hidden />भूमिका: {item.role}</p>}
                {item.register_url && <a className="btn btn-flame" href={item.register_url} target="_blank" rel="noopener noreferrer">Register</a>}
                {item.starts_at && <a className="flex items-center gap-2 font-semibold text-strong" lang="en" href={`/events/${item.slug}/calendar.ics?type=${resource}`}><FileDown className="size-4" /><span className="link-line">Save to calendar</span></a>}
              </div>}
            </aside>
          )}
        </div>
      </article>
      <More resource={resource} related={related} all={site.labels.view_all} />
    </>)
  }
}
