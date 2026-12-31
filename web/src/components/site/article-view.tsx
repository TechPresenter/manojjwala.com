import type { CSSProperties, ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, CalendarDays, Check, Clock, ExternalLink, HeartHandshake, RefreshCw, Type, UserRound } from 'lucide-react'
import type { Item, Site } from '@/lib/types'
import { altOf } from '@/lib/alts'
import { keyPoints, sourcesOf, withToc, wordCount, type ArticleDesign, type Question } from '@/lib/article'
import { itemUrl, PATHS } from '@/lib/urls'
import { stamp } from '@/lib/ld'
import { cn, dateHi, readingMinutes, stripHtml } from '@/lib/utils'
import { Ride } from '../fx/fly'
import { Nib } from './art'
import { Crumbs } from './crumbs'
import { NewsletterForm } from './forms'
import { Html, SmartLink } from './frame'
import { Img } from './img'
import { ScanButton, ShotGrid, Zoomable } from './lightbox'
import { Questions } from './questions'
import { Contents, Progress, Reader, ReaderTools } from './reader'
import { QuoteShare, ShareBar, ShareOne } from './share'

type Near = { slug: string; title: string } | null | undefined
export type ArticleProps = { resource: 'articles' | 'news'; item: Item; site: Site; design: ArticleDesign; url: string; questions: Question[]; prev?: Near; next?: Near; /** Inside the designer nothing follows the window. */ still?: boolean }

const Title = ({ children }: { children: ReactNode }) => <h2 lang="hi" className="t-3 mb-5 flex items-center gap-3 font-semibold"><span className="h-6 w-1 rounded-full bg-flame" aria-hidden />{children}</h2>

/** A whole article or news item, drawn as the design says. The website and the preview in the admin both use it. */
export function ArticleView({ resource, item, site, design: d, url, questions, prev, next, still }: ArticleProps) {
  const text = stripHtml(item.content), { html, list } = withToc(item.content, d.toc_deep), points = keyPoints(item.points), sources = sourcesOf(item.sources), own = resource === 'articles' && item.authored_by !== 'others'
  const writer = own ? d.author_name || item.author || site.site.name_hi || site.site.name : item.author, face = own ? d.author_image || site.seo.person_image || '' : ''
  const toc = d.toc !== 'none' && list.length >= Math.max(1, d.toc_min) ? d.toc : 'none', centered = d.layout === 'centered', big = d.layout === 'cover', split = d.layout === 'split' && !!item.cover
  const scan = item.clipping ? { src: item.clipping, title: item.title, note: [item.publication, item.issue_label, dateHi(item.published_at)].filter(Boolean).join(' · ') } : null
  const facts = ([['प्रकाशन', item.publication || (own ? null : item.outlet)], ['अंक', item.issue_label], ['लेखक', own ? null : item.author]] as [string, string | null | undefined][]).filter(([, v]) => v)
  const aside = !centered && (!!scan || toc === 'side'), nets = d.share_on.length ? { url, title: item.title, on: d.share_on, look: d.share_look, label: site.labels.share || 'Share' } : null
  const icon = 'size-[1.05em] shrink-0 text-mark', bits: [boolean, ReactNode][] = [
    [d.author && !!writer, <>{face ? <Img src={face} alt="" sizes="40px" className="size-8 rounded-full object-cover" /> : <UserRound className={icon} aria-hidden />}{own ? <Link href={site.seo.person_page || '/biography'} rel="author" className="font-semibold text-strong hover:underline">{writer}</Link> : <span className="font-semibold text-strong">{writer}</span>}</>],
    [d.date && !!item.published_at, <><CalendarDays className={icon} aria-hidden /><time dateTime={stamp(item.published_at)}>{dateHi(item.published_at)}</time></>],
    [d.updated && !!item.updated_at && item.updated_at.slice(0, 10) !== item.published_at?.slice(0, 10), <><RefreshCw className={icon} aria-hidden />अद्यतन <time dateTime={stamp(item.updated_at)}>{dateHi(item.updated_at)}</time></>],
    [d.minutes && text.length > 0, <><Clock className={icon} aria-hidden />{readingMinutes(item.content)} मिनट का पाठ</>],
    [d.words && text.length > 0, <><Type className={icon} aria-hidden />{new Intl.NumberFormat('en-IN').format(wordCount(item.content))} शब्द</>],
    [!!item.publication || (resource === 'news' && !!item.outlet && item.outlet !== writer), <>{item.publication || item.outlet}</>],
  ]
  const head = <>
    {d.crumbs && <div className={cn(centered && 'flex justify-center')}><Crumbs resource={resource} title={item.title} /></div>}
    {d.category && item.category_name && <Link href={`${PATHS[resource]}?category=${item.category_slug}`} lang="hi" className="mt-6 inline-flex items-center gap-2.5 font-heading text-[1.1em] text-mark hover:underline"><span className="h-0.5 w-7 rounded-full bg-flame" aria-hidden />{item.category_name}</Link>}
    <h1 lang="hi" className={cn('t-1 mt-3 text-balance', centered ? 'mx-auto max-w-[26ch]' : 'max-w-[24ch]', split && 'text-[clamp(1.8rem,4.6cqw,3.1rem)]')}>{item.title}</h1>
    {item.excerpt && !text.startsWith(item.excerpt.slice(0, 60)) && <p lang="hi" className={cn('t-lead mt-4 max-w-[60ch] text-soft', centered && 'mx-auto')}>{item.excerpt}</p>}
    <div lang="hi" className={cn('mt-6 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-soft', centered && 'justify-center')}>{bits.filter(([on]) => on).map(([, x], i) => <span key={i} className="inline-flex items-center gap-2">{x}</span>)}</div>
  </>
  const cover = item.cover && d.cover !== 'none' && !big && !split ? <Ride land={still ? undefined : itemUrl(resource, item)} className="mb-10 block">{d.cover === 'original' ? <Zoomable shots={[{ src: item.cover, title: altOf(item.cover) ?? item.title }]} sizes="(max-width: 1000px) 92vw, 840px" hint="Enlarge" className="rounded-site" /> : <Img src={item.cover} alt={altOf(item.cover) ?? item.title} priority sizes="(max-width: 1000px) 92vw, 840px" className={cn('w-full rounded-site object-cover', d.cover === 'wide' ? 'aspect-[21/9]' : 'aspect-[3/2]')} />}</Ride> : null
  const contents = (fold: boolean, className: string) => <Contents list={list} title={d.toc_title || 'इस लेख में'} numbers={d.toc_numbers} fold={fold} still={still} className={className} />
  return (
    <Reader sized={d.tool_size} toned={d.tool_tone} data-layout={d.layout} style={{ '--read-w': `${d.width}ch`, '--read-size': d.size / 100, '--read-line': d.line / 100 } as CSSProperties}>
      {d.progress && <Progress still={still} />}
      {big ? <header className="article-head relative isolate overflow-hidden bg-deep pt-12 pb-14 @3xl:pt-20 @3xl:pb-18" data-tone="dark">{item.cover ? <><Img src={item.cover} alt="" priority fit="cover" sizes="100vw" className="absolute inset-0 -z-20" /><span className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgb(0_16_40/.93),rgb(0_16_40/.62)),linear-gradient(0deg,rgb(0_16_40/.85),transparent_60%)]" aria-hidden /></> : <span className="absolute inset-0 -z-10 bg-[radial-gradient(60%_120%_at_85%_0%,var(--c-navy),transparent),radial-gradient(40%_90%_at_10%_110%,color-mix(in_oklab,var(--c-flame)_30%,transparent),transparent)]" aria-hidden />}<div className="wrap">{head}</div></header>
        : split ? <header className="article-head bg-cream py-10 @3xl:py-14"><div className="wrap grid items-center gap-x-14 gap-y-9 @3xl:grid-cols-[1.15fr_1fr]"><div>{head}</div><Ride land={still ? undefined : itemUrl(resource, item)} className="block"><Img src={item.cover} alt={altOf(item.cover) ?? item.title} priority sizes="(max-width: 900px) 92vw, 560px" className="aspect-[4/3] w-full rounded-site object-cover shadow-[0_30px_60px_-34px_rgb(0_20_51/.6)]" /></Ride></div></header>
          : <header className={cn('article-head wrap pt-10 @3xl:pt-14', centered && 'text-center')}>{head}</header>}
      <div className={cn('wrap pt-8 pb-16 @3xl:pb-22', centered && '[--container:56rem]')}>
        <div className={cn('mb-9 border-y border-line py-3.5', (big || split) && 'border-t-0 pt-0')}><ReaderTools still={still} size={d.tool_size} tone={d.tool_tone} listen={d.tool_listen} print={d.tool_print}>{nets && (d.share_top || d.share_side) && <div className={cn(!d.share_top && !centered && '@5xl:hidden')}><div className="@max-3xl:hidden"><ShareBar {...nets} quiet look={d.share_look === 'square' ? 'square' : 'round'} /></div><div className="@3xl:hidden"><ShareOne url={url} title={item.title} label={nets.label} /></div></div>}</ReaderTools></div>
        <div className={cn('grid gap-x-12 gap-y-12', aside ? (nets && d.share_side ? '@4xl:grid-cols-[minmax(0,1fr)_21rem] @5xl:grid-cols-[2.6rem_minmax(0,1fr)_21rem]' : '@4xl:grid-cols-[minmax(0,1fr)_21rem]') : nets && d.share_side && !centered && '@5xl:grid-cols-[2.6rem_minmax(0,1fr)]')}>
          {nets && d.share_side && !centered && <div className="hidden @5xl:block"><div className="sticky top-32"><ShareBar {...nets} upright /></div></div>}
          <div className={cn('min-w-0', centered && 'mx-auto w-full')}>
            {cover}
            {toc !== 'none' && contents(true, cn('mb-9 max-w-[46rem]', toc === 'side' && !centered && '@4xl:hidden'))}
            {points.length > 0 && <section className="mb-9 max-w-[46rem] rounded-site border-l-4 border-flame bg-cream px-6 py-5"><h2 lang="hi" className="t-3 mb-3 font-semibold">{d.points_title}</h2><ul lang="hi" className="grid gap-2.5">{points.map((p) => <li key={p} className="flex gap-3"><Check className="mt-1.5 size-[1.05em] shrink-0 text-mark" aria-hidden />{p}</li>)}</ul></section>}
            <div id="article-text" className="article-text" data-align={d.align} data-drop={d.drop ? '' : undefined}><Html html={html} /></div>
            {!still && nets && d.share_quote && <QuoteShare url={url} title={item.title} />}
            {scan && (centered ? <figure className="mt-10"><Zoomable shots={[scan]} sizes="(max-width: 900px) 92vw, 860px" hint="Read the scan" className="border border-line bg-white p-2" /><figcaption lang="hi" className="t-small mt-3 text-soft">मूल प्रकाशन की प्रति{item.publication ? `: ${item.publication}` : ''}</figcaption></figure> : text.length < 1600 && <p className="no-print mt-8"><ScanButton shots={[scan]} label="पूरा लेख मूल प्रति में पढ़ें" /></p>)}
            {item.source_url && <p className="mt-8"><a href={item.source_url} target="_blank" rel="noopener noreferrer" className="btn btn-outline">Read at the source <ExternalLink className="size-4" /></a></p>}
            {!!item.gallery?.length && <div className="mt-12"><ShotGrid shots={item.gallery.map((src) => ({ src, title: altOf(src) ?? item.title }))} /></div>}
            {questions.length > 0 && <section id="questions" className="mt-13 max-w-[52rem] scroll-mt-28"><Title>{d.faq_title}</Title><Questions items={questions} first /></section>}
            {sources.length > 0 && <section className="mt-13 max-w-[52rem]"><Title>{d.sources_title || 'सन्दर्भ और स्रोत'}</Title><ol lang="hi" className="ml-5 grid list-decimal gap-2.5 marker:text-mark">{sources.map((s, i) => <li key={i} className="pl-1.5 [overflow-wrap:anywhere]">{s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-strong underline decoration-line underline-offset-4 hover:decoration-flame">{s.title || s.url}</a> : <span className="font-semibold text-strong">{s.title}</span>}{s.note && <span className="text-soft">, {s.note}</span>}</li>)}</ol></section>}
            {own && d.opinion && <p lang="hi" className="t-small mt-10 max-w-[52rem] border-t border-line pt-4 text-soft italic">{d.opinion}</p>}
            {d.tags && !!item.tags?.length && <ul className="no-print mt-10 flex flex-wrap gap-2.5">{item.tags.map((t) => <li key={t}><Link lang="hi" className="btn btn-sm border border-line text-strong hover:border-strong" href={`/search?q=${encodeURIComponent(t)}`}># {t}</Link></li>)}</ul>}
            {nets && d.share_end && <div className="no-print mt-11 flex max-w-[52rem] flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-site bg-cream px-6 py-5"><p lang="hi" className="font-heading text-[1.15em] font-semibold text-strong">{d.share_end_title}</p><ShareBar {...nets} quiet /></div>}
            {own && d.author_box && <section aria-label="लेखक" className="mt-8 flex max-w-[52rem] flex-wrap items-center gap-x-6 gap-y-4 rounded-site border border-line p-6">{face ? <Img src={face} alt={writer ?? ''} sizes="100px" className="size-22 rounded-full object-cover ring-3 ring-flame ring-offset-3 ring-offset-paper" /> : <span className="grid size-18 place-items-center rounded-full bg-navy"><Nib className="h-9 w-6 text-flame" /></span>}<div className="min-w-[14rem] flex-1"><h2 lang="hi" className="t-3 font-semibold">{writer}</h2>{d.author_text && <p lang="hi" className="mt-1 text-soft">{d.author_text}</p>}{d.author_link && <SmartLink href={d.author_link} className="group mt-2 inline-flex items-center gap-2 font-semibold text-strong"><span lang="hi" className="link-line">परिचय पढ़ें</span><ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden /></SmartLink>}</div></section>}
            {d.box === 'donate' && site.donate.enabled && <section className="no-print mt-8 max-w-[52rem] overflow-hidden rounded-site bg-navy p-7 text-fg" data-tone="dark"><h2 lang="hi" className="t-3 font-semibold">{d.box_title}</h2>{d.box_text && <p lang="hi" className="mt-1.5 max-w-[56ch] text-soft">{d.box_text}</p>}<Link href="/donate" className="btn btn-flame mt-5"><HeartHandshake className="size-[1.1em]" aria-hidden />{site.labels.donate || 'Donate'}</Link></section>}
            {d.box === 'newsletter' && <section className="no-print mt-8 max-w-[52rem] rounded-site bg-navy p-7 text-fg" data-tone="dark"><h2 lang="hi" className="t-3 font-semibold">{d.box_title}</h2>{d.box_text && <p lang="hi" className="mt-1.5 mb-4 text-soft">{d.box_text}</p>}{still ? <span className="btn btn-flame mt-3">Subscribe</span> : <NewsletterForm source="article" siteKey={site.spam.turnstile_site_key} />}</section>}
          </div>
          {aside && <aside className="self-start @4xl:sticky @4xl:top-28"><div className="space-y-9">
            {toc === 'side' && contents(false, 'hidden @4xl:block')}
            {scan && <figure><Ride land={still || item.cover ? undefined : itemUrl(resource, item)} className="block"><Zoomable shots={[scan]} sizes="(max-width: 900px) 92vw, 370px" hint="Read the scan" className="rounded-site border border-line bg-white p-2" /></Ride><figcaption lang="hi" className="t-small mt-3 text-soft">मूल प्रकाशन की प्रति{item.publication ? `: ${item.publication}` : ''}</figcaption></figure>}
            {facts.length > 0 && <dl lang="hi" className="border-t border-line">{facts.map(([k, v]) => <div key={k} className="flex justify-between gap-6 border-b border-line py-2.5"><dt className="text-soft">{k}</dt><dd className="text-right font-semibold text-strong">{v}</dd></div>)}</dl>}
          </div></aside>}
        </div>
        {d.around && (prev || next) && <nav aria-label="अन्य लेख" lang="hi" className="no-print mt-13 grid gap-4 border-t border-line pt-8 @2xl:grid-cols-2">{([[prev, 'पिछला', ArrowLeft], [next, 'अगला', ArrowRight]] as const).map(([n, label, I], i) => n ? <Link key={label} href={itemUrl(resource, n)} className={cn('group flex items-center gap-4 rounded-site border border-line p-5 transition-colors hover:border-flame', i === 1 && 'flex-row-reverse text-right')}><span className="grid size-11 shrink-0 place-items-center rounded-full bg-cream text-strong transition-colors group-hover:bg-flame group-hover:text-deep"><I className="size-5" aria-hidden /></span><span className="min-w-0 flex-1"><span className="t-small block text-soft">{label}</span><span className="line-clamp-2 font-semibold text-strong">{n.title}</span></span></Link> : <span key={label} className="@max-2xl:hidden" />)}</nav>}
      </div>
    </Reader>
  )
}
