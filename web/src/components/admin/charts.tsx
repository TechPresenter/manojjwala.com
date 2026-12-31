'use client'
import { useState } from 'react'
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { dateEn, toDate } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Table } from '@/components/ui/display'

export type Day = { day: string } & Record<string, number | string>
/** "dash" draws a broken line, for the period before; "show" writes the numbers another way, such as money. */
export type Series = { key: string; label: string; color: string; dash?: boolean; show?: (n: number) => string }
/** Checked for colour-blind readers on white: 27.8 apart, both above 3:1. */
export const BLUE = '#1D5FC4', ORANGE = '#D26A00'
const hourOf = (d: string) => { const h = Number(d.slice(11, 13)); return `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}` }, dayName = (d: string) => d.length > 10 ? hourOf(d) : dateEn(d)
const short = (d: string) => d.length > 10 ? hourOf(d) : new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(toDate(d))
const full = (n: number) => new Intl.NumberFormat('en-IN').format(n)
const axis = { fontSize: 12, fill: '#55617a' }

function Tip({ active, payload, label, series }: { active?: boolean; payload?: readonly { payload?: Day }[]; label?: string | number; series: Series[] }) {
  const row = payload?.[0]?.payload
  if (!active || !row) return null
  return <div className="rounded-md border bg-card px-3 py-2 text-sm shadow-md"><p className="text-[13px] text-muted-foreground">{dayName(String(label))}</p>{series.map((s) => <p key={s.key} className="flex items-center gap-2"><span className="h-0.5 w-3.5 rounded" style={{ background: s.color }} /><strong>{(s.show ?? full)(Number(row[s.key]))}</strong><span className="text-muted-foreground">{s.label}</span></p>)}</div>
}
/** Daily figures on one scale, with a crosshair, a legend and the same numbers as a table. */
export function DailyChart({ data, series, height = 260, label }: { data: Day[]; series: Series[]; height?: number; label: string }) {
  const [table, setTable] = useState(false)
  return (
    <figure aria-label={label}>
      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">{series.length > 1 && series.map((s) => <span key={s.key} className="flex items-center gap-2"><span className="h-0.5 w-4 rounded" style={s.dash ? { backgroundImage: `linear-gradient(90deg,${s.color} 60%,transparent 60%)`, backgroundSize: '6px 2px' } : { background: s.color }} />{s.label}</span>)}<Button size="sm" variant="ghost" className="ml-auto" aria-pressed={table} onClick={() => setTable(!table)}>{table ? 'Show chart' : 'Show table'}</Button></div>
      {table ? <div className="overflow-y-auto" style={{ maxHeight: height }}><Table><thead><tr><th>{data[0]?.day.length > 10 ? 'Hour' : 'Day'}</th>{series.map((s) => <th key={s.key} className="text-right">{s.label}</th>)}</tr></thead><tbody>{[...data].reverse().map((d) => <tr key={d.day}><td className="whitespace-nowrap">{dayName(d.day)}</td>{series.map((s) => <td key={s.key} className="text-right tabular-nums">{(s.show ?? full)(Number(d[s.key]))}</td>)}</tr>)}</tbody></Table></div> : (
        <ResponsiveContainer width="100%" height={height}><ComposedChart data={data} margin={{ top: 6, right: 8, bottom: 0, left: 0 }}><CartesianGrid vertical={false} stroke="#e4e8ee" /><XAxis dataKey="day" tickFormatter={short} tick={axis} tickLine={false} axisLine={{ stroke: '#c6cfdc' }} minTickGap={44} /><YAxis tick={axis} tickLine={false} axisLine={false} width={40} allowDecimals={false} tickFormatter={full} /><Tooltip content={(p) => <Tip active={p.active} payload={p.payload as readonly { payload?: Day }[]} label={p.label as string} series={series} />} cursor={{ stroke: '#8a94a8', strokeWidth: 1 }} isAnimationActive={false} />
          <Area dataKey={series[0].key} stroke="none" fill={series[0].color} fillOpacity={0.1} isAnimationActive={false} activeDot={false} />{series.map((s) => <Line key={s.key} dataKey={s.key} stroke={s.color} strokeWidth={s.dash ? 1.5 : 2} strokeDasharray={s.dash ? '4 4' : undefined} dot={false} strokeLinecap="round" strokeLinejoin="round" activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2, fill: s.color }} isAnimationActive={false} />)}</ComposedChart></ResponsiveContainer>)}
    </figure>
  )
}
/** Ranked list: the bar behind each row is the share of the largest value. With onPick, a row filters the whole report. */
export function Ranked({ rows, empty, name = (s) => s, show = full, onPick }: { rows: { label: string; views: number; visitors?: number }[]; empty: string; name?: (s: string) => string; show?: (n: number) => string; onPick?: (label: string) => void }) {
  const max = Math.max(1, ...rows.map((r) => r.views))
  if (!rows.length) return <p className="px-5 py-8 text-center text-sm text-muted-foreground">{empty}</p>
  return <ul className="grid gap-1 px-3 py-3">{rows.map((r) => {
    const inner = <><span className="mb-1 flex justify-between gap-4"><span className="truncate">{name(r.label)}</span><span className="tabular-nums">{show(r.views)}</span></span><span className="block h-1.5 rounded-r-[3px] bg-[#edf0f5]"><span className="block h-full rounded-r-[3px]" style={{ width: `${r.views / max * 100}%`, background: BLUE }} /></span></>, tip = r.visitors !== undefined && r.visitors !== r.views ? `${full(r.views)} views, ${full(r.visitors)} visitors` : undefined
    return <li key={r.label} className="min-w-0 text-sm" title={tip}>{onPick ? <button type="button" onClick={() => onPick(r.label)} className="block w-full cursor-pointer rounded-lg px-2 py-1 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">{inner}</button> : <div className="px-2 py-1">{inner}</div>}</li> })}</ul>
}
/** Steps on the way to an order; each bar is the share of the first step. */
export function Funnel({ steps }: { steps: { label: string; n: number }[] }) {
  const top = Math.max(1, steps[0]?.n ?? 0)
  return <ol className="grid gap-3.5 p-5">{steps.map((s, i) => { const before = steps[i - 1]?.n ?? 0; return <li key={s.label} className="text-sm"><div className="mb-1 flex flex-wrap justify-between gap-x-4"><span className="font-medium">{s.label}</span><span className="tabular-nums">{full(s.n)}{i > 0 && before > 0 && <span className="text-muted-foreground"> ({Math.min(100, Math.round(s.n / before * 100))}% of the step before)</span>}</span></div><div className="h-5 rounded-r-[4px] bg-[#edf0f5]"><div className="h-full rounded-r-[4px]" style={{ width: `${Math.min(100, s.n / top * 100)}%`, background: BLUE }} /></div></li> })}</ol>
}
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], hour = (h: number) => `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`
/** Visits by weekday and hour: one hue, darker means more. */
export function Hours({ data }: { data: number[][] }) {
  const max = Math.max(1, ...data.flat())
  return <div className="relative overflow-x-auto p-5"><table className="w-full min-w-[36rem] table-fixed border-separate border-spacing-[2px] text-xs"><thead><tr><th className="w-10" />{Array.from({ length: 24 }, (_, h) => <th key={h} className="font-normal text-muted-foreground">{h % 3 === 0 ? <span className="block w-0 whitespace-nowrap">{hour(h)}</span> : <span className="sr-only">{hour(h)}</span>}</th>)}</tr></thead><tbody>{data.map((row, d) => <tr key={d}><th className="pr-1 text-left font-normal text-muted-foreground">{DAYS[d]}</th>{row.map((n, h) => <td key={h} title={`${DAYS[d]}, ${hour(h)}: ${full(n)} ${n === 1 ? 'visit' : 'visits'}`} className="h-6 rounded-[3px]" style={{ background: n ? `color-mix(in oklab, ${BLUE} ${Math.round(18 + 82 * n / max)}%, white)` : '#f0f3f8' }}><span className="sr-only">{n}</span></td>)}</tr>)}</tbody></table>
    <p className="mt-3 flex items-center gap-2 text-[13px] text-muted-foreground">None<span className="flex gap-0.5" aria-hidden>{[0, 18, 45, 72, 100].map((m) => <span key={m} className="size-3.5 rounded-[3px]" style={{ background: m ? `color-mix(in oklab, ${BLUE} ${m}%, white)` : '#f0f3f8' }} />)}</span>{full(max)} {max === 1 ? 'visit' : 'visits'} in one hour</p></div>
}
/** The change against the period before, in words. */
export function change(now: number, before: number): string {
  if (!before) return now ? 'Nothing in the period before' : ''
  const p = Math.round((now - before) / before * 100)
  return p === 0 ? 'Same as the period before' : `${p > 0 ? '▲' : '▼'} ${Math.abs(p)}% vs the period before`
}
