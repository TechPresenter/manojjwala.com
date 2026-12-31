'use client'
import { useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ListFilter, RotateCcw, Search } from 'lucide-react'
import { useApi } from '@/lib/admin'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/display'
import { Input, NativeSelect } from '@/components/ui/input'

export type Values = Record<string, string>
/** Filters kept in the address, so the back button and a shared link bring them back. */
export function useFilters() {
  const start = useSearchParams(), [v, setV] = useState<Values>(() => Object.fromEntries(start)), [q, setQ] = useState(v.q ?? ''), latest = useRef(v)
  const write = (next: Values) => { const clean = Object.fromEntries(Object.entries(next).filter(([, x]) => x !== '')); latest.current = clean; setV(clean); const s = new URLSearchParams(clean).toString(); window.history.replaceState(null, '', s ? `?${s}` : window.location.pathname) }
  const set = (change: Values) => write({ ...latest.current, page: '', ...change })
  const typed = useRef(set); useEffect(() => { typed.current = set })
  useEffect(() => { const t = setTimeout(() => { if (q.trim() !== (latest.current.q ?? '')) typed.current({ q: q.trim() }) }, 300); return () => clearTimeout(t) }, [q])
  return { v, q, setQ, set, reset: (keep: Values = {}) => { setQ(''); write(keep) }, page: Number(v.page) || 1, setPage: (n: number) => set({ page: n > 1 ? String(n) : '' }), query: (extra: Values = {}) => new URLSearchParams({ ...v, ...extra }).toString() }
}
export type Filters = ReturnType<typeof useFilters>
export type Choice = { key: string; label: string; options: readonly (readonly [string, string])[]; any?: string }

const Cell = ({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) => <label className={cn('block min-w-0', wide && 'sm:col-span-2')}><span className="mb-1 block text-[13px] font-medium text-muted-foreground">{label}</span>{children}</label>
export function FilterCard({ f, placeholder, choices = [], dates, money, sorts, defaultSort, keep = [] }: { f: Filters; placeholder?: string; choices?: Choice[]; dates?: string; money?: string; sorts?: readonly (readonly [string, string])[]; defaultSort?: string; keep?: string[] }) {
  const [open, setOpen] = useState(false)
  const own = [...choices.map((c) => c.key), 'from', 'to', 'min', 'max'], on = own.filter((k) => f.v[k]).length, any = on > 0 || !!f.v.q || !!f.v.sort
  const more = choices.length > 0 || dates || money || sorts
  return <Card className="mb-4 p-4"><div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]">
    {placeholder && <Cell label="Search" wide><span className="relative block"><Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" aria-hidden /><Input type="search" value={f.q} onChange={(e) => f.setQ(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="pl-9" /></span></Cell>}
    {more && <Button variant="outline" className="sm:hidden" aria-expanded={open} onClick={() => setOpen(!open)}><ListFilter />Filters{on > 0 && ` (${on})`}</Button>}
    <div className={cn('contents', !open && 'max-sm:hidden')}>
      {choices.map((c) => <Cell key={c.key} label={c.label}><NativeSelect value={f.v[c.key] ?? ''} onChange={(e) => f.set({ [c.key]: e.target.value })}><option value="">{c.any ?? 'Any'}</option>{c.options.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect></Cell>)}
      {dates && <><Cell label={`${dates} from`}><Input type="date" value={f.v.from ?? ''} max={f.v.to} onChange={(e) => f.set({ from: e.target.value })} /></Cell><Cell label="to"><Input type="date" value={f.v.to ?? ''} min={f.v.from} onChange={(e) => f.set({ to: e.target.value })} /></Cell></>}
      {money && <><Cell label={`${money} from ₹`}><Input type="number" min={0} inputMode="numeric" value={f.v.min ?? ''} onChange={(e) => f.set({ min: e.target.value })} /></Cell><Cell label="to ₹"><Input type="number" min={0} inputMode="numeric" value={f.v.max ?? ''} onChange={(e) => f.set({ max: e.target.value })} /></Cell></>}
      {sorts && <Cell label="Sort by"><NativeSelect value={f.v.sort ?? defaultSort ?? sorts[0][0]} onChange={(e) => f.set({ sort: e.target.value })}>{sorts.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect></Cell>}
    </div>
    {any && <Button variant="ghost" className="justify-self-start" onClick={() => f.reset(Object.fromEntries(keep.filter((k) => f.v[k]).map((k) => [k, f.v[k]])))}><RotateCcw />Clear filters</Button>}
  </div></Card>
}
/** "70 records, showing 1 to 25", with room for buttons. */
export const CountLine = ({ total, page, per, one, many, children }: { total: number; page: number; per: number; one: string; many: string; children?: ReactNode }) => <div className="flex min-h-14 flex-wrap items-center justify-between gap-3 border-b px-5 py-2.5"><p className="text-sm"><strong>{new Intl.NumberFormat('en-IN').format(total)}</strong> {total === 1 ? one : many}{total > per && <span className="text-muted-foreground">, showing {(page - 1) * per + 1} to {Math.min(total, page * per)}</span>}</p><div className="flex flex-wrap items-center gap-2">{children}</div></div>
/** The titles of another list, as choices. */
export function useOptions(path: string | null): [string, string][] { return (useApi<{ id: number; label: string }[]>(path).data ?? []).map((o) => [String(o.id), o.label]) }

const DAY = 86400000, iso = (t: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(t), ago = (days = 0) => iso(Date.now() - days * DAY)
const SPANS = [['1', 'Today'], ['7', '7 days'], ['30', '30 days'], ['90', '90 days'], ['365', '12 months']] as const
/** Today, 7 days … or any two dates. Gives the query for the API. */
export function usePeriod(first = '30') {
  const f = useFilters(), days = f.v.from || f.v.to ? '' : f.v.days ?? first
  const bar = <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Period">
    {SPANS.map(([k, l]) => <button key={k} type="button" aria-pressed={days === k} onClick={() => f.set({ days: k, from: '', to: '' })} className={cn('cursor-pointer rounded-full border px-3.5 py-1.5 text-[13.5px] font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50', days === k ? 'border-transparent! bg-(image:--on) text-white shadow-[0_8px_16px_-10px_rgb(0_32_76/.7)]' : 'bg-card hover:bg-accent')}>{l}</button>)}
    <span className="flex items-center gap-1.5 text-sm text-muted-foreground"><Input type="date" aria-label="From" value={f.v.from ?? (days ? ago(Number(days) - 1) : '')} max={f.v.to ?? ago()} onChange={(e) => f.set({ from: e.target.value, to: f.v.to ?? ago(), days: '' })} className="w-[9.5rem]" />to<Input type="date" aria-label="To" value={f.v.to ?? ago()} max={ago()} onChange={(e) => f.set({ to: e.target.value, from: f.v.from ?? ago(Number(days || first) - 1), days: '' })} className="w-[9.5rem]" /></span></div>
  return { ...f, bar, query: () => f.query(days ? { days } : {}) }
}
