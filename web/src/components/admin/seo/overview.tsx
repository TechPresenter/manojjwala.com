'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ArrowRight, Braces, Check, ChevronRight, CircleCheck, Compass, Eye, EyeOff, FileText, Gauge, ImageUp, IndianRupee, Link2Off, ListChecks, LoaderCircle, Map as MapIcon, MessageCircleQuestion, MousePointerClick, Newspaper, Radar, Search, Share2, ShoppingBag, Split, Unplug, UserRoundPen, Waypoints, Zap, type LucideIcon } from 'lucide-react'
import { fail, post, useApi, useCan } from '@/lib/admin'
import { cn, dateEn, money } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge, Card, CardHead, Empty, Pills, Skeleton } from '@/components/ui/display'
import { BLUE, DailyChart, Ranked, change } from '../charts'
import { Loading } from '../content'
import { PageTitle } from '../shell'
import { Bar, Figure, Note, Ring, SEVERITY, grade, many, num, refresh, useEdit, type Severity } from './common'
import { useAudit, type AuditRun, type Problem } from './audit'
import { ReportButton } from './report'
import { Panes } from '../panes'

type Data = { score: number; areas: { key: string; label: string; score: number | null; href: string; none: string }[]; todo: { tone: Severity; title: string; text: string; href: string }[]; dead: { inside: number; outside: number; opened: number }; audit: AuditRun | null; problems: Problem[]; running: boolean; connected: { search_console: boolean; speed: boolean; links: boolean; words: number }; indexing: boolean; online: boolean; ready: boolean }
type Visits = { days: { day: string; visits: number }[]; visits: number; visits_before: number; orders: number; orders_before: number; revenue: number; revenue_before: number; engines: { label: string; views: number }[]; pages: { label: string; title: string; views: number }[] }

export function Overview() {
  const { data } = useApi<Data>('/admin/seo'), edit = useEdit(), [all, setAll] = useState(false)
  if (!data) return <Loading />
  const g = grade(data.score), todo = all ? data.todo : data.todo.slice(0, 6)
  return <>
    <PageTitle title="SEO" text="How well search engines find and understand this website">{data.ready && edit && <Button asChild variant="outline"><Link href="/admin/seo/audit"><Radar />{data.running ? 'Check is running' : 'Check the website'}</Link></Button>}<ReportButton /></PageTitle>
    {!data.ready && <Note tone="warn">The database needs an update before the checks and lists of this section work. Run <code>php api/bin/migrate.php</code> once on the server.</Note>}
    {!data.indexing && <Note tone="bad">Search engines are told to stay away from the whole website. <Link className="font-semibold underline" href="/admin/seo/files?tab=robots">Open the setting</Link> when you are ready to go live.</Note>}
    <Panes name="seo-overview" cols={[5, 7]} className="mb-5">
      <div className="grid gap-5"><Card><CardHead icon={Gauge} title="Score" text="Built from the areas that have data" /><div className="flex flex-wrap items-center gap-6 p-5"><div className="mx-auto text-center"><Ring score={data.score} /><p className="mt-2 text-sm font-semibold" style={{ color: g.color }}>{g.label}</p></div><div className="grid min-w-52 flex-1 gap-3.5">{data.areas.map((a) => <Bar key={a.key} label={a.label} score={a.score} none={a.none} href={a.href} />)}</div></div></Card><Places /></div>
      <Card><CardHead icon={ListChecks} tone="orange" title="What to do next" text="The most useful step stands first" />{!data.todo.length ? <Empty icon={<CircleCheck />} title="Nothing to do" text="All checks passed." /> : <><ul className="divide-y">{todo.map((t) => <li key={t.title}><Link href={t.href} className="flex items-center gap-3 px-5 py-3 outline-none hover:bg-accent/60 focus-visible:bg-accent"><Badge tone={SEVERITY[t.tone].tone} className="w-[82px] justify-center max-sm:w-auto">{SEVERITY[t.tone].label}</Badge><span className="min-w-0 flex-1"><span className="block text-sm font-medium">{t.title}</span><span className="block text-[13px] text-muted-foreground max-sm:line-clamp-2">{t.text}</span></span><ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden /></Link></li>)}</ul>{data.todo.length > 6 && <div className="border-t p-2.5 text-center"><Button size="sm" variant="ghost" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${data.todo.length} steps`}</Button></div>}</>}</Card>
    </Panes>
    <VisitsCard />
    {(!data.connected.search_console || !data.connected.speed || !data.connected.links) && <Card className="mb-5"><CardHead icon={Unplug} tone="violet" title="Connect to see more" text="Free services of Google that know what this website cannot count itself" /><ul className="grid gap-3 p-4 md:grid-cols-3">{([['search_console', Search, 'Google Search Console', 'Words people search, places in Google, which pages are listed', '/admin/seo/search'], ['speed', Zap, 'PageSpeed Insights', 'How fast pages open on a phone and a computer, tested by Google', '/admin/seo/speed'], ['links', Waypoints, 'Links from other websites', 'Bring in the list from Search Console as a file', '/admin/seo/backlinks?tab=import']] as const).map(([k, I, t, d, href]) => <li key={k} className="flex flex-col rounded-[12px] border p-4"><span className="flex items-center gap-2 text-sm font-semibold"><I className="size-4 text-primary" aria-hidden />{t}</span><span className="mt-1 mb-3 flex-1 text-[13px] text-muted-foreground">{d}</span>{data.connected[k] ? <Badge tone="good" className="self-start"><Check className="size-3.5" aria-hidden />Connected</Badge> : <Button asChild size="sm" variant="outline" className="self-start"><Link href={href}>Set up<ArrowRight /></Link></Button>}</li>)}</ul></Card>}
    <Panes name="seo-overview-2" cols={[5, 7]}>
      <Card><CardHead icon={Link2Off} tone="orange" title="Dead ends" text="Links and addresses that lead nowhere" /><ul className="divide-y">{([['Links on this website', data.dead.inside, '/admin/seo/audit?problem=broken_link', data.audit ? '' : 'Known after the first check'], ['Links on other websites', data.dead.outside, '/admin/seo/backlinks?tab=broken', data.connected.links ? '' : 'Known once links are brought in'], ['Addresses visitors opened', data.dead.opened, '/admin/seo/not-found', '']] as const).map(([l, n, href, none]) => <li key={l}><Link href={href} className="flex items-center gap-3 px-5 py-3.5 text-sm outline-none hover:bg-accent/60 focus-visible:bg-accent"><span className="min-w-0 flex-1">{l}{none && <span className="block text-[13px] text-muted-foreground">{none}</span>}</span>{!none && <span className={cn('text-lg font-bold tabular-nums', n > 0 && 'text-[#b42318]')}>{num(n)}</span>}<ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden /></Link></li>)}</ul></Card>
      <LastAudit audit={data.audit} problems={data.problems} ready={data.ready} />
    </Panes>
  </>
}

const PLACES: [LucideIcon, string, string, string][] = [
  [UserRoundPen, 'Author profile', '/admin/seo/author', 'seo.view'], [Share2, 'Social profiles', '/admin/settings/social', 'settings.view'], [Newspaper, 'Google Discover', '/admin/seo/discover', 'seo.view'], [ImageUp, 'Picture texts', '/admin/seo/alt', 'seo.view'],
  [MessageCircleQuestion, 'Questions & answers', '/admin/content/faqs', 'faqs.view'], [Split, 'Redirects', '/admin/content/redirects', 'redirects.view'], [MapIcon, 'Sitemap', '/admin/seo/files?tab=sitemap', 'seo.view'], [Braces, 'Structured data', '/admin/seo/files', 'seo.view'],
]
/** Shorter ways to the screens that are needed most; some of them stand in other sections of the menu. */
function Places() {
  const can = useCan()
  return <Card><CardHead icon={Compass} tone="violet" title="Where to find it" /><ul className="grid grid-cols-2 gap-1 p-2.5">{PLACES.filter((p) => can(p[3])).map(([I, label, href]) => <li key={href}><Link href={href} className="flex items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-sm font-medium outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"><I className="size-4 shrink-0 text-primary" aria-hidden /><span className="min-w-0">{label}</span></Link></li>)}</ul></Card>
}

function LastAudit({ audit, problems, ready }: { audit: AuditRun | null; problems: Problem[]; ready: boolean }) {
  const edit = useEdit(), run = useAudit(false), router = useRouter(), [busy, setBusy] = useState(false)
  const start = async () => { setBusy(true); try { await post('/admin/seo/audit'); await refresh(); router.push('/admin/seo/audit') } catch (e) { fail(e); setBusy(false) } }
  if (!audit) return <Card><CardHead icon={Radar} title="Site audit" /><Empty icon={<Radar />} title="Not checked yet" text="The check opens every public page like a search engine does. It takes a minute or two.">{ready && edit && <Button disabled={busy} onClick={start}>{busy ? <LoaderCircle className="animate-spin" /> : <Radar />}Check now</Button>}</Empty></Card>
  return <Card><CardHead icon={Radar} title="Site audit" text={`${run.state?.running ? 'A new check is running. ' : ''}Last check ${dateEn(audit.finished_at, true)}`} action={<Button asChild size="sm" variant="outline"><Link href="/admin/seo/audit">Open</Link></Button>} />
    <div className="grid grid-cols-2 gap-4 border-b p-5 sm:grid-cols-4"><Figure icon={Gauge} hue="blue" value={audit.score ?? '–'} label="Score" /><Figure icon={FileText} hue="navy" value={num(audit.pages)} label="Pages read" /><Figure icon={Eye} hue="green" value={num(audit.searchable)} label="Searchable" /><Figure icon={EyeOff} hue="violet" value={num(audit.hidden)} label="Hidden" /></div>
    {!problems.length ? <Empty icon={<CircleCheck />} title="No problems found" /> : <ul className="divide-y">{problems.slice(0, 6).map((p) => <li key={p.code}><Link href={`/admin/seo/audit?problem=${p.code}`} className="flex items-center gap-3 px-5 py-2.5 text-sm outline-none hover:bg-accent/60 focus-visible:bg-accent"><span className="size-2.5 shrink-0 rounded-full" style={{ background: SEVERITY[p.severity].dot }} aria-hidden /><span className="sr-only">{SEVERITY[p.severity].label}:</span><span className="min-w-0 flex-1">{p.title}</span><span className="whitespace-nowrap text-muted-foreground">{many(p.places, 'place')}</span><ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden /></Link></li>)}</ul>}</Card>
}

function VisitsCard() {
  const [days, setDays] = useState('28'), { data } = useApi<Visits>(`/admin/seo/visits?days=${days}`)
  return <Card className="mb-5"><CardHead icon={MousePointerClick} tone="green" title="Visits from search engines" text="Counted by this website itself" action={<Pills label="Period" value={days} onChange={setDays} items={[{ key: '7', label: '7 days' }, { key: '28', label: '28 days' }, { key: '90', label: '90 days' }]} />} />
    {!data ? <div className="p-5"><Skeleton className="h-64" /></div> : <><div className="grid gap-4 border-b p-5 sm:grid-cols-3"><Figure icon={Search} hue="blue" value={num(data.visits)} label="Visits" note={change(data.visits, data.visits_before)} /><Figure icon={ShoppingBag} hue="orange" value={num(data.orders)} label="Orders" note={change(data.orders, data.orders_before)} /><Figure icon={IndianRupee} hue="green" value={money(data.revenue)} label="Paid orders" note={change(data.revenue, data.revenue_before)} /></div>
      {!data.visits ? <Empty icon={<Search />} title="No visits from search engines in this time" text="They appear here as soon as somebody comes from Google, Bing or another search engine." /> : <div className="grid gap-x-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"><div className="min-w-0 p-5"><DailyChart data={data.days} series={[{ key: 'visits', label: 'Visits', color: BLUE }]} height={230} label="Visits from search engines for each day" /></div><div className="min-w-0 border-t py-2 lg:border-t-0 lg:border-l"><h3 className="px-5 pt-3 text-sm font-semibold">Search engines</h3><Ranked rows={data.engines} empty="Nothing yet" /><h3 className="px-5 pt-2 text-sm font-semibold">Pages they came to</h3><Ranked rows={data.pages.slice(0, 5)} empty="Nothing yet" name={(p) => data.pages.find((x) => x.label === p)?.title || p} /></div></div>}</>}</Card>
}
