'use client'
import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import { ArrowDownRight, ArrowUpRight, Download, ListFilter, RotateCcw, X, type LucideIcon } from 'lucide-react'
import { download, fail, useApi } from '@/lib/admin'
import { cn, dateEn, money } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardHead, Empty, Pills, Table } from '@/components/ui/display'
import { NativeSelect } from '@/components/ui/input'
import { BLUE, DailyChart, type Day } from '../charts'
import { Loading } from '../content'
import { usePeriod } from '../filters'
import { PageTitle } from '../shell'

export type Sum = { visits: number; visitors: number; views: number; bounce: number; seconds: number; per_visit: number; orders: number; revenue: number; rate: number; acted: number }
export type Group = Sum & { label: string | null; before: number }
export type PageRow = { label: string; title: string | null; views: number; visits: number; visitors: number; seconds: number; scroll: number | null; entries: number; bounce: number | null; exits: number; before: number }
export type Head = { from: string; to: string; days: number; before: { from: string; to: string }; totals: Sum; previous: Sum }
export type Goal = { key: string; label: string; count: number; people: number; value: number; rate: number; before: number }

export const num = (n: number) => new Intl.NumberFormat('en-IN').format(n)
export const span = (s: number) => s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}` : `${Math.floor(s / 3600)} h ${Math.floor(s % 3600 / 60)} min`
export const pct = (n: number) => `${n}%`
export const size = (b: number) => b < 1024 ? `${b} B` : b < 1048576 ? `${Math.round(b / 1024)} KB` : b < 1073741824 ? `${(b / 1048576).toFixed(1)} MB` : `${(b / 1073741824).toFixed(2)} GB`
export const address = (s: string) => { try { return decodeURI(s) } catch { return s } }
export const times = (n: number, one: string, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`
const lands = new Intl.DisplayNames(['en'], { type: 'region' }), tongues = new Intl.DisplayNames(['en'], { type: 'language' })
export const land = (c: string) => { try { return lands.of(c) ?? c } catch { return c } }
export const DEVICES: Record<string, string> = { desktop: 'Computer', mobile: 'Phone', tablet: 'Tablet' }
const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
/** The words for a value of one of the groups. */
export function name(by: string, v: string | null): string {
  if (by === 'back') return v === null ? 'Not known' : v === '1' ? 'Returning' : 'New'
  if (v === null || v === '') return 'Not known'
  if (by === 'country') return land(v)
  if (by === 'device') return DEVICES[v] ?? v
  if (by === 'lang') { try { return tongues.of(v) ?? v } catch { return v } }
  if (by === 'weekday') return WEEK[Number(v)] ?? v
  if (by === 'hour') return `${Number(v) % 12 || 12} ${Number(v) < 12 ? 'am' : 'pm'}`
  if (by === 'day') return dateEn(v)
  if (by === 'month') return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(new Date(`${v}-15`))
  return ['path', 'page', 'entry', 'exit'].includes(by) ? address(v) : v
}

export const FILTERS: [string, string][] = [['channel', 'Channel'], ['source', 'Source'], ['campaign', 'Campaign'], ['country', 'Country'], ['region', 'State'], ['city', 'City'], ['device', 'Device'], ['browser', 'Browser'], ['os', 'System'], ['path', 'Page seen'], ['entry', 'First page'], ['back', 'Visitor']]
/** Fields for every filter that has something to choose. */
export function FilterFields({ v, set, keys = FILTERS.map((f) => f[0]) }: { v: Record<string, string>; set: (x: Record<string, string>) => void; keys?: string[] }) {
  const { data } = useApi<Record<string, string[]>>('/admin/analytics/choices')
  return <>{FILTERS.filter(([k]) => keys.includes(k)).map(([k, label]) => {
    const list = k === 'device' ? ['mobile', 'desktop', 'tablet'] : k === 'back' ? ['0', '1'] : data?.[k === 'entry' ? 'path' : k] ?? [], all = v[k] && !list.includes(v[k]) ? [v[k], ...list] : list
    if (!all.length) return null
    return <label key={k} className="block min-w-0"><span className="mb-1 block text-[13px] font-medium text-muted-foreground">{label}</span><NativeSelect value={v[k] ?? ''} onChange={(e) => set({ [k]: e.target.value })}><option value="">Any</option>{k === 'source' && <option value="Direct">Direct</option>}{all.map((x) => <option key={x} value={x}>{name(k, x)}</option>)}</NativeSelect></label> })}</>
}
/** Period, filters and data of one screen. */
export function useStats<T extends object>(path: string, refreshInterval = 120_000) {
  const p = usePeriod(), { data, error, isValidating } = useApi<T & Head>(`/admin/analytics${path}?${p.query()}`, { refreshInterval })
  return { p, d: data, error, busy: isValidating, pick: (k: string) => (v: string | null) => { if (v !== null) p.set({ [k]: v }) }, save: (kind: string, file: string) => download(`/admin/analytics${path}?${p.query()}&export=${kind}`, `${file}.csv`).catch(fail), filtered: FILTERS.some(([k]) => p.v[k]) }
}
export type Stats = Pick<ReturnType<typeof useStats>, 'p' | 'error' | 'busy' | 'filtered' | 'save'> & { d?: Partial<Head> }
export function Screen({ s, title, text, actions, only, children }: { s: Stats; title: string; text: string; actions?: ReactNode; only?: string[]; children: ReactNode }) {
  const [open, setOpen] = useState(false), { p, d } = s, on = FILTERS.filter(([k]) => p.v[k] && (!only || only.includes(k)))
  return (<>
    <PageTitle title={title} text={text}>{actions}</PageTitle>
    <div className="mb-5 grid gap-3">
      <div className="flex flex-wrap items-center gap-2">{p.bar}<Button variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}><ListFilter />Filter{on.length > 0 && ` (${on.length})`}</Button></div>
      {open && <Card className="p-4"><div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4"><FilterFields v={p.v} set={p.set} keys={only} />{on.length > 0 && <Button variant="ghost" className="justify-self-start" onClick={() => p.set(Object.fromEntries(on.map(([k]) => [k, ''])))}><RotateCcw />Clear filters</Button>}</div></Card>}
      {(on.length > 0 || d?.before) && <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">{on.map(([k, label]) => <button key={k} type="button" onClick={() => p.set({ [k]: '' })} className="inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-full bg-(--soft) px-3 py-1 font-medium text-(--soft-ink) outline-none hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring"><span className="truncate">{label}: {name(k, p.v[k])}</span><X className="size-3.5 shrink-0" aria-label="Remove this filter" /></button>)}{d?.before && d.from && <span>{d.days === 1 ? `${dateEn(d.from)}, compared with ${dateEn(d.before.from)}` : `${dateEn(d.from)} to ${dateEn(d.to)}, compared with ${dateEn(d.before.from)} to ${dateEn(d.before.to)}`}</span>}</div>}
    </div>
    {s.error && !d ? <Card><Empty title="The figures could not be read" text={s.error.message} /></Card> : !d ? <Loading /> : <div className={cn('grid gap-5 transition-opacity', s.busy && 'opacity-70')}>{children}</div>}
  </>)
}
/** An arrow and the change in percent; green when it is good news. */
export function Change({ now, before, less, points }: { now: number; before: number; less?: boolean; points?: boolean }) {
  if (points ? now === before : !before) return <span className="text-[12.5px] text-muted-foreground">{points || !now ? 'No change' : 'Nothing before'}</span>
  const p = points ? Math.round((now - before) * 10) / 10 : Math.round((now - before) / before * 100), good = less ? p < 0 : p > 0, I = p > 0 ? ArrowUpRight : ArrowDownRight
  if (!p) return <span className="text-[12.5px] text-muted-foreground">No change</span>
  return <span className={cn('inline-flex items-center gap-0.5 text-[12.5px] font-semibold', good ? 'text-[#14663a]' : 'text-[#a3261a]')}><I className="size-3.5" aria-hidden />{p > 0 ? '+' : '−'}{num(Math.abs(p))}{points ? ' points' : '%'}</span>
}
export type Kpi = { key?: string; label: string; now: number; before: number; show?: (n: number) => string; less?: boolean; points?: boolean; help?: string }
/** Figures in a row. Those with a key change the chart below. */
export function Kpis({ items, series, start, children }: { items: Kpi[]; series?: Day[]; start?: string; children?: ReactNode }) {
  const [on, setOn] = useState(start ?? items[0].key ?? ''), it = items.find((i) => i.key === on), show = it?.show ?? num
  return (
    <Card className="overflow-hidden">
      <div className="grid grid-cols-2 gap-px sm:grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))]">{items.map((i) => {
        const inner = <><span className="block text-[13px] font-medium text-muted-foreground">{i.label}</span><span className="block truncate text-[22px] leading-tight font-bold tabular-nums">{(i.show ?? num)(i.now)}</span><Change now={i.now} before={i.before} less={i.less} points={i.points} /></>
        return i.key && series ? <button key={i.label} type="button" title={i.help} aria-pressed={on === i.key} onClick={() => setOn(i.key!)} className={cn('relative cursor-pointer bg-card px-5 py-3.5 text-left shadow-[0_0_0_1px_var(--border)] outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset', on === i.key && 'after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:bg-[#1D5FC4]')}>{inner}</button> : <div key={i.label} title={i.help} className="bg-card px-5 py-3.5 shadow-[0_0_0_1px_var(--border)]">{inner}</div> })}</div>
      {series && it && <div className="border-t p-5"><DailyChart data={series} height={270} label={`${it.label}, with the period before`} series={[{ key: on, label: it.label, color: BLUE, show }, { key: `${on}_before`, label: 'Period before', color: '#7a869c', dash: true, show }]} /></div>}
      {children}
    </Card>
  )
}
/** Short list with a share bar behind every row. A click filters the screen. */
export function Shares({ rows, by, value = 'visits', onPick, empty = 'Nothing in this period.', total }: { rows: { label: string | null; title?: string | null; before?: number; [k: string]: unknown }[]; by: string; value?: string; onPick?: (v: string | null) => void; empty?: string; total?: number }) {
  const n = (r: Record<string, unknown>) => Number(r[value]), max = Math.max(1, ...rows.map(n)), all = Math.max(1, total ?? rows.reduce((a, r) => a + n(r), 0))
  if (!rows.length) return <p className="px-5 py-8 text-center text-sm text-muted-foreground">{empty}</p>
  return <ul className="grid gap-1 p-3">{rows.map((r) => {
    const inner = <><span className="absolute inset-y-0 left-0 rounded-md bg-[#e4edfb]" style={{ width: `${n(r) / max * 100}%` }} aria-hidden /><span className="relative min-w-0 flex-1"><span className="block truncate">{name(by, r.label)}</span>{r.title && <span className="block truncate text-[12.5px] text-muted-foreground">{r.title}</span>}</span><span className="relative tabular-nums font-semibold">{num(n(r))}</span><span className="relative w-10 text-right text-[12.5px] tabular-nums text-muted-foreground">{Math.round(n(r) / all * 100)}%</span></>, look = 'relative flex w-full min-w-0 items-center gap-3 overflow-hidden rounded-md px-2.5 py-1.5 text-left text-sm'
    return <li key={String(r.label)} className="min-w-0">{onPick && r.label !== null ? <button type="button" onClick={() => onPick(r.label)} title="Show only these visits" className={cn(look, 'cursor-pointer outline-none hover:brightness-[.97] focus-visible:ring-2 focus-visible:ring-ring')}>{inner}</button> : <div className={look}>{inner}</div>}</li> })}</ul>
}
export const More = ({ href, children = 'See all' }: { href: string; children?: ReactNode }) => <Link href={href} className="shrink-0 rounded text-sm font-semibold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">{children}</Link>
export const Csv = ({ onClick }: { onClick: () => void }) => <Button size="sm" variant="outline" onClick={onClick}><Download />CSV</Button>

const COLS: Record<string, [string, (n: number) => string, string?]> = {
  visits: ['Visits', num], visitors: ['Visitors', num, 'One person on one day'], views: ['Page views', num], per_visit: ['Pages per visit', String], seconds: ['Average time', span], bounce: ['Bounce rate', pct, 'Left after one page without doing anything'], acted: ['Reached a goal', pct], orders: ['Orders', num], revenue: ['Sales', (n) => money(n) || '₹0', 'Paid orders'], rate: ['Conversion rate', pct, 'Visits with an order'], entries: ['Visits begin here', num], exits: ['Visits end here', num], scroll: ['Read to', pct, 'How far down the page people get, on average'],
}
export const title = (c: string) => COLS[c]?.[0] ?? c
/** A table that is sorted by a click on a column. */
export function Figures({ rows, by, cols, first, onPick, empty, few, extra, limit = 12 }: { rows: (Record<string, unknown> & { label: string | null; title?: string | null; before?: number })[]; by: string; cols: string[]; first: string; onPick?: (v: string | null) => void; empty?: string; few?: boolean; extra?: (label: string) => ReactNode; limit?: number }) {
  const [sort, setSort] = useState<string | null>(null), [all, setAll] = useState(false)
  if (!rows.length) return <p className="px-5 py-8 text-center text-sm text-muted-foreground">{empty ?? 'Nothing in this period.'}</p>
  const list = sort ? [...rows].sort((a, b) => Number(b[sort] ?? -1) - Number(a[sort] ?? -1)) : rows, shown = all ? list : list.slice(0, limit), main = cols[0], sum = Math.max(1, rows.reduce((a, r) => a + Number(r[main]), 0))
  return (<>
    <Table><thead><tr><th>{first}</th>{cols.map((c) => <th key={c} className="text-right"><button type="button" title={COLS[c][2]} aria-pressed={sort === c} onClick={() => setSort(sort === c ? null : c)} className={cn('cursor-pointer rounded outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring', sort === c && 'text-foreground underline underline-offset-4')}>{COLS[c][0]}</button></th>)}<th className="text-right">Change</th>{extra && <th><span className="sr-only">More</span></th>}</tr></thead>
      <tbody>{shown.map((r) => { const words = <><span className="block max-w-[26rem] truncate font-medium max-sm:max-w-[11rem]">{name(by, r.label)}</span>{r.title && <span className="block max-w-[26rem] truncate text-[13px] text-muted-foreground max-sm:max-w-[11rem]">{r.title}</span>}<span className="mt-1 block h-1 rounded-r-[2px]" style={{ width: `${Math.max(1, Number(r[main]) / sum * 100)}%`, background: BLUE }} aria-hidden /></>
        return <tr key={String(r.label)}><td className="min-w-40">{onPick && r.label !== null ? <button type="button" title="Show only these visits" onClick={() => onPick(r.label)} className="block w-full cursor-pointer rounded text-left outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring">{words}</button> : words}</td>{cols.map((c) => <td key={c} className="text-right whitespace-nowrap tabular-nums">{r[c] === null || r[c] === undefined ? '–' : few && c === 'rate' && Number(r.visits) < 30 ? <span className="text-[13px] text-muted-foreground" title="A rate from fewer than 30 visits says little">Too few visits</span> : COLS[c][1](Number(r[c]))}</td>)}<td className="text-right whitespace-nowrap"><Change now={Number(r[main])} before={r.before ?? 0} /></td>{extra && <td className="text-right whitespace-nowrap">{r.label && extra(r.label)}</td>}</tr> })}</tbody></Table>
    {list.length > limit && <div className="border-t px-5 py-2.5"><Button size="sm" variant="ghost" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${list.length}`}</Button></div>}
  </>)
}
/** Several lists in one card, one shown at a time. */
export function Switched({ icon, title: head, text, tabs, action }: { icon?: LucideIcon; title: string; text?: string; action?: (key: string) => ReactNode; tabs: { key: string; label: string; body: ReactNode }[] }) {
  const [on, setOn] = useState(tabs[0].key), tab = tabs.find((t) => t.key === on) ?? tabs[0]
  return <Card><CardHead icon={icon} title={head} text={text} action={action?.(tab.key)} />{tabs.length > 1 && <div className="px-5 pt-4"><Pills label={head} value={tab.key} onChange={setOn} items={tabs.map(({ key, label }) => ({ key, label }))} /></div>}{tab.body}</Card>
}

