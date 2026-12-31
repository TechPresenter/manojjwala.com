'use client'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { ChartLine, ChevronRight, CircleAlert, CircleCheck, ExternalLink, FileClock, Globe, History, ListChecks, MonitorSmartphone, PenLine, Plus, SearchCheck, SearchX, Wrench } from 'lucide-react'
import type { Item, Paged, Site } from '@/lib/types'
import { useApi, useCan } from '@/lib/admin'
import { cn, dateEn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge, Card, CardHead, Skeleton, SOFT, Stat, type Hue } from '@/components/ui/display'
import { SiteCanvas, useSite } from './canvas'
import { Loading } from './content'
import { PagePreview } from './design/kit'
import { Mark, useNav } from './nav'
import { PageTitle } from './shell'
import { Panes } from './panes'

type Overview = {
  live: boolean; indexing: boolean; pages: number; unpublished: number; drafts: { id: number; title: string; publish_at: string | null; updated_at: string }[]; views: number; seo: { done: number; all: number }
  sections: number; templates: number; menu_links: number; banners: number; announcements: number; popups: number; logo: boolean; floating: boolean; recent: { id: number; user_name: string | null; action: string; summary: string; created_at: string }[]
}
type Listed = { id: number; title: string; slug: string; status: string; updated_at: string; has_draft: boolean; publish_at: string | null }
const num = (n: number) => new Intl.NumberFormat('en-IN').format(n), some = (n: number, one: string, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`
const HUES: Hue[] = ['blue', 'orange', 'green', 'violet', 'pink', 'navy']
const RowLink = ({ href, children, end }: { href: string; children: ReactNode; end?: ReactNode }) => <li><Link href={href} className="flex items-center gap-3 px-5 py-3 text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"><span className="min-w-0 flex-1">{children}</span>{end}<ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden /></Link></li>

/** The home page as visitors get it, on a computer and on a phone. */
function Live({ site }: { site: Site }) {
  const books = useApi<Paged<Item>>('/public/content/books?per_page=6').data?.items ?? [], articles = useApi<Paged<Item>>('/public/content/articles?per_page=4').data?.items ?? [], events = useApi<Paged<Item>>('/public/content/events?per_page=2').data?.items ?? []
  const features = { books, articles, events }, frame = 'overflow-y-auto overscroll-contain bg-white outline-none focus-visible:ring-[3px] focus-visible:ring-ring'
  return (
    <div className="@container/live bg-[#dfe4eb]"><div className="grid grid-cols-1 items-start gap-4 p-4 @min-[34rem]/live:grid-cols-[minmax(0,1fr)_12.5rem] @min-[34rem]/live:gap-5 @min-[34rem]/live:p-5">
      <figure className="min-w-0 overflow-hidden rounded-[10px] border border-[#c3ccd8] shadow-[0_18px_34px_-24px_rgb(0_20_51/.7)]"><figcaption className="flex items-center gap-1.5 border-b bg-[#f3f5f8] px-3 py-2 text-[12.5px] text-muted-foreground">{['#e0685b', '#e2b04a', '#5cb270'].map((c) => <span key={c} className="size-2.5 rounded-full" style={{ background: c }} aria-hidden />)}<span className="ml-2 truncate">Computer</span></figcaption><div tabIndex={0} role="region" aria-label="Home page on a computer" className={cn(frame, 'h-64 sm:h-[27rem]')}><SiteCanvas theme={site.theme} width={1240}><PagePreview site={site} slug="home" features={features} floating /></SiteCanvas></div></figure>
      <figure className="mx-auto w-[12.5rem] overflow-hidden rounded-[22px] border-[5px] border-[#14233b] bg-[#14233b] shadow-[0_18px_34px_-22px_rgb(0_20_51/.8)]"><figcaption className="pb-1 text-center text-[12px] text-white/85">Phone</figcaption><div tabIndex={0} role="region" aria-label="Home page on a phone" className={cn(frame, 'h-[26rem] rounded-b-[16px] [scrollbar-width:none]')}><SiteCanvas theme={site.theme} width={390}><PagePreview site={site} slug="home" features={features} phone floating /></SiteCanvas></div></figure>
    </div></div>
  )
}

export function WebsiteScreen() {
  const { data: d } = useApi<Overview>('/admin/website', { refreshInterval: 60_000 }), { data: pages } = useApi<Listed[]>('/admin/pages?list'), site = useSite(), can = useCan(), parts = useNav().find((g) => g.key === 'Website')?.entries.filter((e) => e.href !== '/admin/website') ?? []
  if (!d) return <Loading />
  const bare = d.seo.all - d.seo.done, edited = [...(pages ?? [])].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 6)
  const facts: Record<string, string> = {
    '/admin/pages': `${d.pages} published${d.unpublished ? `, ${d.unpublished} not published` : ''}`, '/admin/sections': d.sections + d.templates ? [d.sections && some(d.sections, 'section'), d.templates && some(d.templates, 'template')].filter(Boolean).join(', ') : 'Nothing saved yet',
    '/admin/design/brand': d.logo ? 'Logo added' : 'No logo yet', '/admin/design/menus': some(d.menu_links, 'link'), '/admin/design/buttons': d.floating ? 'Switched on' : 'Switched off',
    ...Object.fromEntries((['banners', 'announcements', 'popups'] as const).map((k) => [`/admin/content/${k}`, d[k] ? `${num(d[k])} on the website now` : 'None on the website now'])),
  }
  const missing = [
    !d.live && ['Visitors see the maintenance page', '/admin/settings/site', 'settings.view'], !d.indexing && ['Search engines are kept out', '/admin/seo/files', 'seo.view'], !d.logo && ['The website has no logo', '/admin/design/brand', 'design.view'], site && !site.theme.favicon && ['No icon for the browser tab', '/admin/design/brand', 'design.view'],
    bare > 0 && [`${some(bare, 'page')} without a description for Google`, '/admin/seo/meta', 'seo.view'], site && !site.seo.og_image && ['No picture for shared links', '/admin/seo/meta', 'seo.view'],
  ].filter((m): m is string[] => !!m)
  return (<>
    <PageTitle title="Website" text="How the website looks right now, and what is left to do."><Button variant="outline" asChild><a href="/" target="_blank" rel="noopener"><ExternalLink />View website</a></Button>{can('pages.edit') && <Button asChild><Link href="/admin/pages?new"><Plus />New page</Link></Button>}</PageTitle>
    <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-3.5 xl:grid-cols-4">
      <Stat hue={d.live ? 'green' : 'orange'} icon={d.live ? Globe : Wrench} label="Website" value={d.live ? 'Online' : 'Maintenance'} note={d.live ? 'Open to everyone' : 'Only the notice is shown'} href={can('settings.view') ? '/admin/settings/site' : undefined} />
      <Stat hue={d.indexing ? 'blue' : 'pink'} icon={d.indexing ? SearchCheck : SearchX} label="Search engines" value={d.indexing ? 'Allowed' : 'Kept out'} note={`${d.seo.done} of ${d.seo.all} pages described`} href={can('seo.view') ? '/admin/seo' : undefined} />
      <Stat hue="navy" icon={ChartLine} label="Page views" value={num(d.views)} note="Last 30 days" href={can('analytics.view') ? '/admin/analytics' : undefined} />
      <Stat hue="violet" icon={FileClock} label="Waiting to be published" value={num(d.drafts.length)} note={d.drafts.length ? 'Pages with saved changes' : 'Everything is published'} href="/admin/pages" />
    </div>
    <Panes name="website" cols={[1, '23rem']}>
      <Card className="overflow-hidden"><CardHead icon={MonitorSmartphone} title="Home page" text="As visitors see it now. Scroll inside to see the rest." action={(() => { const home = pages?.find((p) => p.slug === 'home'); return home && can('pages.edit') && <Button size="sm" variant="outline" asChild><Link href={`/admin/builder/${home.id}`}><PenLine />Edit</Link></Button> })()} />{site ? <Live site={site} /> : <Skeleton className="h-[30rem] rounded-none" />}</Card>
      <div className="grid gap-5">
        <Card><CardHead icon={FileClock} tone="violet" title="Waiting to be published" />{d.drafts.length ? <ul className="divide-y">{d.drafts.slice(0, 6).map((p) => <RowLink key={p.id} href={`/admin/builder/${p.id}`}><span className="block truncate font-medium">{p.title}</span><span className="block text-[13px] text-muted-foreground">{p.publish_at ? `Goes live ${dateEn(p.publish_at, true)}` : `Changed ${dateEn(p.updated_at, true)}`}</span></RowLink>)}{d.drafts.length > 6 && <RowLink href="/admin/pages">{some(d.drafts.length - 6, 'more page')}</RowLink>}</ul> : <p className="flex items-center gap-2.5 px-5 py-4 text-sm"><CircleCheck className="size-[18px] text-[#0c6e46]" aria-hidden />Every change is on the website.</p>}</Card>
        <Card><CardHead icon={ListChecks} tone="green" title="Still missing" />{missing.length ? <ul className="divide-y">{missing.map(([text, href, need]) => can(need) ? <RowLink key={text} href={href}><span className="flex items-center gap-2.5"><CircleAlert className="size-[18px] shrink-0 text-[#a64c00]" aria-hidden />{text}</span></RowLink> : <li key={text} className="flex items-center gap-2.5 px-5 py-3 text-sm"><CircleAlert className="size-[18px] shrink-0 text-[#a64c00]" aria-hidden />{text}</li>)}</ul> : <p className="flex items-center gap-2.5 px-5 py-4 text-sm"><CircleCheck className="size-[18px] text-[#0c6e46]" aria-hidden />Nothing is missing.</p>}</Card>
      </div>
    </Panes>
    {parts.length > 0 && <section className="mt-6"><h2 className="mb-3 text-[17px] font-bold">Every part of the website</h2><ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{parts.map((e, i) => <li key={e.href}><Link href={e.href} className="flex h-full items-center gap-3 rounded-[12px] border bg-card px-3.5 py-3 outline-none transition-shadow hover:shadow-[0_14px_26px_-20px_rgb(20_35_59/.6)] focus-visible:ring-2 focus-visible:ring-ring"><span className={cn('grid size-10 shrink-0 place-items-center rounded-[10px]', SOFT[HUES[i % HUES.length]])}><Mark icon={e.icon} className="size-5" /></span><span className="min-w-0 leading-snug"><span className="block text-sm font-semibold">{e.label}</span><span className="block truncate text-[13px] text-muted-foreground">{facts[e.href] ?? e.text}</span></span></Link></li>)}</ul></section>}
    <div className={cn('mt-6 grid items-start gap-5', d.recent.length > 0 && 'xl:grid-cols-2')}>
      <Card><CardHead icon={PenLine} tone="orange" title="Recently edited pages" action={<Link href="/admin/pages" className="text-[13.5px] font-medium hover:underline">All pages</Link>} />{pages ? <ul className="divide-y">{edited.map((p) => <RowLink key={p.id} href={`/admin/builder/${p.id}`} end={p.publish_at ? <Badge tone="info">Scheduled</Badge> : p.has_draft ? <Badge tone="info">Draft changes</Badge> : p.status === 'published' ? <Badge tone="good">Published</Badge> : <Badge tone="warn">Draft</Badge>}><span className="block truncate font-medium">{p.title}</span><span className="block text-[13px] text-muted-foreground">{dateEn(p.updated_at, true)}</span></RowLink>)}</ul> : <Skeleton className="m-5 h-52" />}</Card>
      {d.recent.length > 0 && <Card><CardHead icon={History} tone="violet" title="Latest changes" action={<Link href="/admin/security/audit" className="text-[13.5px] font-medium hover:underline">Whole log</Link>} /><ul className="divide-y">{d.recent.slice(0, 6).map((r) => <li key={r.id} className="px-5 py-3 text-sm"><span className="block truncate font-medium" title={r.summary}>{r.summary}</span><span className="block text-[13px] text-muted-foreground">{r.user_name ?? 'System'}, {dateEn(r.created_at, true)}</span></li>)}</ul></Card>}
    </div>
  </>)
}
