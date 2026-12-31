'use client'
import { Clock, Compass, Flag, Globe, Lightbulb, MapPin, MonitorSmartphone, Radio, LayoutGrid, TrendingDown, TrendingUp, TriangleAlert } from 'lucide-react'
import Link from 'next/link'
import { money } from '@/lib/utils'
import { Card, CardHead } from '@/components/ui/display'
import { BLUE, Hours, type Day } from '../charts'
import { Csv, Kpis, More, num, pct, Screen, Shares, span, Switched, times, useStats, type Goal, type Group, type PageRow } from './parts'
import { Panes } from '../panes'

export type Now = { people: number; minutes: number[] }
type Data = { series: Day[]; notes: { tone: 'good' | 'warn' | 'bad'; text: string; href: string }[]; now: Now; bots: number; channels: Group[]; referrers: Group[]; pages: PageRow[]; countries: Group[]; regions: Group[]; devices: Group[]; browsers: Group[]; hours: number[][]; goals: Goal[]; geo: boolean }
export const rupees = (n: number) => money(n) || '₹0'

export function Minutes({ now, height = 84 }: { now: Now; height?: number }) {
  const max = Math.max(1, ...now.minutes)
  return <div role="img" aria-label={`Page views in each of the last 30 minutes, ${times(now.minutes.reduce((a, b) => a + b, 0), 'view')} in all`}><div className="flex items-end gap-[3px]" style={{ height }}>{now.minutes.map((n, i) => <span key={i} title={`${29 - i ? `${29 - i} min ago` : 'This minute'}: ${times(n, 'view')}`} className="flex h-full flex-1 items-end"><span className="w-full rounded-t-[2px]" style={{ height: n ? `${Math.max(6, n / max * 100)}%` : 2, background: n ? BLUE : '#dbe2ec' }} /></span>)}</div><div className="mt-1.5 flex justify-between text-[12.5px] text-muted-foreground"><span>30 minutes ago</span><span>Now</span></div></div>
}
const NOTE = { good: [TrendingUp, 'text-[#14663a]'], bad: [TrendingDown, 'text-[#a3261a]'], warn: [TriangleAlert, 'text-[#8a5200]'] } as const
export function Overview() {
  const s = useStats<Data>('', 60_000), d = s.d, t = d?.totals, b = d?.previous
  return (
    <Screen s={s} title="Overview" text="Counted by this website itself, without cookies. Robots and your team are left out." actions={<><Link href="/admin/analytics/live" className="inline-flex h-9 items-center gap-2 rounded-full border bg-card px-3.5 text-sm font-semibold outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"><span className="size-2 rounded-full bg-[#0f8455]" aria-hidden />{num(d?.now.people ?? 0)} on the website now</Link><Csv onClick={() => s.save('csv', 'visits')} /></>}>
      {d && t && b && <>
        <Kpis series={d.series} items={[{ key: 'visitors', label: 'Visitors', now: t.visitors, before: b.visitors, help: 'One person on one day' }, { key: 'visits', label: 'Visits', now: t.visits, before: b.visits, help: 'A new visit begins after 30 quiet minutes' }, { key: 'views', label: 'Page views', now: t.views, before: b.views }, { key: 'orders', label: 'Orders', now: t.orders, before: b.orders }, { key: 'revenue', label: 'Sales', now: t.revenue, before: b.revenue, show: rupees, help: 'Paid orders that began in these visits' }]}>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-t bg-muted px-5 py-3.5 text-sm sm:grid-cols-4">{([['Average visit', span(t.seconds), span(b.seconds)], ['Bounce rate', pct(t.bounce), pct(b.bounce)], ['Pages per visit', String(t.per_visit), String(b.per_visit)], ['Conversion rate', pct(t.rate), pct(b.rate)]] as const).map(([l, x, y]) => <div key={l}><dt className="text-[13px] text-muted-foreground">{l}</dt><dd><strong className="tabular-nums">{x}</strong>{b.visits > 0 && <span className="text-[13px] text-muted-foreground"> before {y}</span>}</dd></div>)}</dl>
        </Kpis>
        <Panes name="analytics-overview" cols={[1.5, 1]}>
          <Card><CardHead icon={Lightbulb} tone="orange" title="What stands out" />{d.notes.length ? <ul className="divide-y">{d.notes.map((n) => { const [I, ink] = NOTE[n.tone]; return <li key={n.text}><Link href={n.href} className="flex gap-3 px-5 py-3 text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"><I className={`mt-0.5 size-4 shrink-0 ${ink}`} aria-hidden /><span className="min-w-0 break-words">{n.text}</span></Link></li> })}</ul> : <p className="px-5 py-8 text-sm text-muted-foreground"><strong className="block text-foreground">Nothing unusual</strong>When visits, orders or a source change clearly, it is said here in one sentence. That needs at least 20 visits in the period before.</p>}</Card>
          <Card><CardHead icon={Radio} tone="green" title="Right now" text={d.now.people === 1 ? 'One person in the last five minutes' : `${num(d.now.people)} people in the last five minutes`} action={<More href="/admin/analytics/live">Who and where</More>} /><div className="p-5"><Minutes now={d.now} /></div></Card>
        </Panes>
        <div className="grid items-start gap-5 lg:grid-cols-3">
          <Card><CardHead icon={Compass} title="Channels" action={<More href="/admin/analytics/sources" />} /><Shares rows={d.channels} by="channel" onPick={s.pick('channel')} /></Card>
          <Card><CardHead icon={Globe} title="Top sources" action={<More href="/admin/analytics/sources" />} /><Shares rows={d.referrers} by="source" onPick={s.pick('source')} total={t.visits} /></Card>
          <Card><CardHead icon={LayoutGrid} title="Top pages" action={<More href="/admin/analytics/pages" />} /><Shares rows={d.pages} by="path" value="views" onPick={s.pick('path')} total={t.views} /></Card>
        </div>
        <div className="grid items-start gap-5 lg:grid-cols-3">
          <Switched icon={MapPin} title="Places" action={() => <More href="/admin/analytics/audience" />} tabs={[{ key: 'c', label: 'Countries', body: <Shares rows={d.countries} by="country" onPick={s.pick('country')} total={t.visits} /> }, { key: 's', label: 'States', body: <Shares rows={d.regions} by="region" onPick={s.pick('region')} total={t.visits} empty={d.geo ? 'No state known in this period.' : 'Add the free city file under Counting to see states and cities.'} /> }]} />
          <Switched icon={MonitorSmartphone} title="Devices and browsers" tabs={[{ key: 'd', label: 'Devices', body: <Shares rows={d.devices} by="device" onPick={s.pick('device')} /> }, { key: 'b', label: 'Browsers', body: <Shares rows={d.browsers} by="browser" onPick={s.pick('browser')} total={t.visits} /> }]} />
          <Card><CardHead icon={Flag} tone="green" title="Goals" text="Visits that did it" action={<More href="/admin/analytics/conversions" />} /><Shares rows={d.goals.filter((g) => g.people).map((g) => ({ label: g.label, visits: g.people }))} by="goal" total={t.visits} empty="No goal was reached in this period." /></Card>
        </div>
        <Card><CardHead icon={Clock} title="When people visit" text={busiest(d.hours)} /><Hours data={d.hours} /></Card>
        <p className="text-sm text-muted-foreground">Robots opened {times(d.bots, 'page')} in this period. They are not counted above.</p>
      </>}
    </Screen>
  )
}
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], clock = (h: number) => `${h % 12 || 12} ${h % 24 < 12 ? 'am' : 'pm'}`
export function busiest(data: number[][]): string {
  const max = Math.max(...data.flat()); if (!max) return 'Indian time'
  const d = data.findIndex((r) => r.includes(max)), h = data[d].indexOf(max)
  return `Busiest: ${DAYS[d]}, ${clock(h)} to ${clock(h + 1)}, ${times(max, 'visit')}. Indian time.`
}
