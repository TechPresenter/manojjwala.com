'use client'
import Link from 'next/link'
import { BookOpen, Filter, Flag, ShoppingBag } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, CardHead, Empty, Table } from '@/components/ui/display'
import { BLUE, type Day } from '../charts'
import { Change, Csv, Figures, Kpis, num, pct, Screen, Switched, times, useStats, type Goal, type Group } from './parts'
import { rupees } from './overview'
import { Panes } from '../panes'

type Side = { paid: number; carts: number; lost: number }
type Data = { more: Side; more_before: Side; series: Day[]; funnel: { label: string; n: number }[]; goals: Goal[]; buyers: { channel: Group[]; device: Group[]; entry: Group[] }; books: { id: number; title: string; path: string; visits: number; sold: number }[] }
const ADVICE = ['Bring visitors to a book sooner: put a book on the home page and at the end of articles.', 'Look at the book pages: is the price clear, is there a sample to read, are there reviews?', 'Make the way to the checkout shorter, and show the delivery charge early.', 'Look at the checkout: the number of fields, the ways to pay and the delivery charge.']
/** Every step with the number that did not go on; the largest loss is named in words. */
function Steps({ steps }: { steps: Data['funnel'] }) {
  const top = steps[0].n, lost = steps.map((s, i) => i ? Math.max(0, steps[i - 1].n - s.n) : 0), worst = lost.slice(1).reduce((w, n, i) => n > lost[w] ? i + 1 : w, 1)
  if (!top) return <Empty icon={<Filter />} title="No visits in this period" />
  return <div className="p-5"><ol className="grid gap-1">{steps.map((s, i) => <li key={s.label} className="text-sm">
    {i > 0 && <p className={cn('py-1.5 pl-3 text-[13px]', i === worst && lost[i] ? 'font-semibold text-[#a3261a]' : 'text-muted-foreground')}>{steps[i - 1].n ? `${Math.min(100, Math.round(s.n / steps[i - 1].n * 1000) / 10)}% went on` : 'Nobody came this far'}{lost[i] > 0 && `, ${num(lost[i])} left${i === worst ? ': the largest loss' : ''}`}</p>}
    <div className="relative flex items-center justify-between gap-4 overflow-hidden rounded-md bg-[#edf0f5] px-3 py-2.5"><span className="absolute inset-y-0 left-0 border-r-2 bg-[#cfe0f8]" style={{ width: `${Math.min(100, s.n / top * 100)}%`, borderColor: BLUE }} aria-hidden /><span className="relative font-medium">{s.label}</span><strong className="relative tabular-nums">{num(s.n)}</strong></div></li>)}</ol>
    {lost[worst] > 0 && top >= 20 && <p className="mt-4 rounded-lg bg-muted px-4 py-3 text-sm">Most are lost between “{steps[worst - 1].label}” and “{steps[worst].label}”. {ADVICE[worst - 1]}</p>}</div>
}
export function Conversions() {
  const s = useStats<Data>('/conversions'), d = s.d, t = d?.totals, b = d?.previous, buy = ['visits', 'orders', 'revenue', 'rate']
  const mean = (x?: { revenue: number }, m?: Side) => x && m?.paid ? Math.round(x.revenue / m.paid) : 0
  return (
    <Screen s={s} title="Conversions" text="From a visit to an order, and everything else worth reaching.">{d && t && b && <>
      <Kpis start="orders" series={d.series} items={[{ key: 'orders', label: 'Orders', now: t.orders, before: b.orders }, { key: 'revenue', label: 'Sales', now: t.revenue, before: b.revenue, show: rupees }, { key: 'visits', label: 'Visits', now: t.visits, before: b.visits }, { label: 'Conversion rate', now: t.rate, before: b.rate, show: pct, points: true, help: 'Orders for every 100 visits' }, { label: 'Average paid order', now: mean(t, d.more), before: mean(b, d.more_before), show: rupees }, { label: 'Visits with a cart', now: d.more.carts, before: d.more_before.carts }, { label: 'Carts left behind', now: d.more.lost, before: d.more_before.lost, less: true }]} />
      <Panes name="analytics-conversions" cols={[1, 1]}>
        <Card><CardHead icon={Filter} title="From a visit to an order" /><Steps steps={d.funnel} /></Card>
        <Card><CardHead icon={Flag} tone="green" title="Goals" text="How often, and in what share of the visits" /><Table><thead><tr><th>Goal</th><th className="text-right">Times</th><th className="text-right">Visits</th><th className="text-right">Share</th><th className="text-right">Change</th></tr></thead><tbody>{d.goals.map((g) => <tr key={g.key}><td className="font-medium">{g.label}{g.value > 0 && <span className="block text-[13px] font-normal text-muted-foreground">{rupees(g.value)} in total</span>}</td><td className="text-right tabular-nums">{num(g.count)}</td><td className="text-right tabular-nums">{num(g.people)}</td><td className="text-right tabular-nums">{g.rate}%</td><td className="text-right whitespace-nowrap"><Change now={g.count} before={g.before} /></td></tr>)}</tbody></Table></Card>
      </Panes>
      <Switched icon={ShoppingBag} title="What brings buyers" action={(k) => <Csv onClick={() => s.save(k, `buyers-${k}`)} />} tabs={[{ key: 'channel', label: 'Channels', body: <div className="pt-4"><Figures rows={d.buyers.channel} by="channel" first="Channel" cols={buy} onPick={s.pick('channel')} few /></div> }, { key: 'device', label: 'Devices', body: <div className="pt-4"><Figures rows={d.buyers.device} by="device" first="Device" cols={buy} onPick={s.pick('device')} few /></div> }, { key: 'entry', label: 'First pages', body: <div className="pt-4"><Figures rows={d.buyers.entry} by="entry" first="First page" cols={buy} onPick={s.pick('entry')} few /></div> }]} />
      <Card><CardHead icon={BookOpen} tone="orange" title="Looked at often, bought seldom" text="Books with many visits for every copy sold come first" />{!d.books.length ? <Empty icon={<BookOpen />} title="No book page was opened in this period" /> : <Table><thead><tr><th>Book</th><th className="text-right">Visits</th><th className="text-right">Copies ordered</th><th className="text-right">Visits per copy</th><th><span className="sr-only">Open</span></th></tr></thead><tbody>{d.books.map((x) => <tr key={x.id}><td className="min-w-48 font-medium">{x.title}</td><td className="text-right tabular-nums">{num(x.visits)}</td><td className="text-right tabular-nums">{num(x.sold)}</td><td className="text-right tabular-nums">{x.sold ? Math.round(x.visits / x.sold * 10) / 10 : `${times(x.visits, 'visit')}, none sold`}</td><td className="text-right"><Link href={`/admin/content/books/${x.id}`} className="rounded text-sm font-semibold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">Edit</Link></td></tr>)}</tbody></Table>}</Card>
    </>}</Screen>
  )
}
