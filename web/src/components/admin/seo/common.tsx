'use client'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useId, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, ExternalLink, Info, PlugZap, type LucideIcon } from 'lucide-react'
import { reload, useCan } from '@/lib/admin'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, SOFT, type Hue, type Tone } from '@/components/ui/display'

export const num = (n: number, digits = 0) => new Intl.NumberFormat('en-IN', { maximumFractionDigits: digits }).format(n)
export const many = (n: number, one: string, more = one + 's') => `${num(n)} ${n === 1 ? one : more}`
export const CONNECT = '/admin/settings/integrations'
export type Severity = 'important' | 'medium' | 'small'
export const SEVERITY: Record<Severity, { label: string; tone: Tone; dot: string }> = { important: { label: 'Important', tone: 'bad', dot: '#b42318' }, medium: { label: 'Medium', tone: 'warn', dot: '#b86a00' }, small: { label: 'Small', tone: 'info', dot: '#1D5FC4' } }
export type Page = { path: string; title: string }
export const grade = (n: number) => n >= 90 ? { label: 'Good', color: '#0c6e46', tone: 'good' as Tone } : n >= 50 ? { label: 'Could be better', color: '#b86a00', tone: 'warn' as Tone } : { label: 'Poor', color: '#b42318', tone: 'bad' as Tone }
/** Whether the person may change something here. */
export const useEdit = () => useCan()('seo.edit')
export const refresh = () => reload('/admin/seo')

/** One value kept in the address, so that a link can open the right list. */
export function useParam(key: string, first = ''): [string, (v: string) => void] {
  const start = useSearchParams(), [v, setV] = useState(start.get(key) ?? first)
  return [v, (x) => { setV(x); const p = new URLSearchParams(window.location.search); if (x === first) p.delete(key); else p.set(key, x); const s = p.toString(); window.history.replaceState(null, '', s ? `?${s}` : window.location.pathname) }]
}

/** Score as a ring; the number stands in the middle, so the colour is never the only sign. */
export function Ring({ score, size = 148 }: { score: number | null; size?: number }) {
  const r = 52, c = 2 * Math.PI * r, g = grade(score ?? 0)
  return <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} role="img" aria-label={score === null ? 'No score yet' : `${score} of 100, ${g.label}`}>
    <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90" aria-hidden><circle cx="60" cy="60" r={r} fill="none" stroke="#e8ecf2" strokeWidth="9" />{score !== null && <circle cx="60" cy="60" r={r} fill="none" stroke={g.color} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${c * score / 100} ${c}`} />}</svg>
    <span className="relative text-center leading-tight"><span className="block font-bold tabular-nums" style={{ fontSize: size / 4 }}>{score ?? '–'}</span>{size > 100 && <span className="block text-[13px] text-muted-foreground">of 100</span>}</span></div>
}
export const Bar = ({ label, score, none, href }: { label: string; score: number | null; none?: string; href?: string }) => {
  const line = <><span className="mb-1 flex items-baseline justify-between gap-3 text-sm"><span className="font-medium">{label}</span><span className={cn('tabular-nums', score === null && 'text-[13px] text-muted-foreground')}>{score ?? none ?? 'No data yet'}</span></span><span className="block h-2 rounded-full bg-[#e8ecf2]">{score !== null && <span className="block h-full rounded-full" style={{ width: `${Math.max(2, score)}%`, background: grade(score).color }} />}</span></>
  return href ? <Link href={href} className="block rounded-lg outline-none hover:opacity-85 focus-visible:ring-2 focus-visible:ring-ring">{line}</Link> : <div>{line}</div>
}
export const Figure = ({ icon: I, hue, value, label, note }: { icon: LucideIcon; hue: Hue; value: ReactNode; label: string; note?: ReactNode }) => <div className="flex min-w-0 items-center gap-3"><span className={cn('grid size-11 shrink-0 place-items-center rounded-[11px] max-sm:size-9', SOFT[hue])}><I className="size-5" aria-hidden /></span><span className="min-w-0 leading-tight"><span className="block text-xl font-bold tabular-nums">{value}</span><span className="block text-[13px] text-muted-foreground">{label}</span>{note && <span className="block text-[12.5px] text-muted-foreground">{note}</span>}</span></div>
export const Figures = ({ children }: { children: ReactNode }) => <Card className="mb-5 grid grid-cols-2 gap-x-4 gap-y-4 p-4 lg:grid-cols-4">{children}</Card>

export const Note = ({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'bad'; children: ReactNode }) => <div role={tone === 'info' ? 'note' : 'alert'} className={cn('mb-5 flex gap-2.5 rounded-[12px] px-4 py-3 text-sm', tone === 'bad' ? 'bg-[#fbdcd7] text-[#8a1c10]' : tone === 'warn' ? 'bg-[#fff1d9] text-[#6b3f00]' : 'bg-[#e6effc] text-[#123a7a]')}><Info className="mt-0.5 size-4 shrink-0" aria-hidden /><div className="min-w-0">{children}</div></div>
export const Offline = ({ what }: { what: string }) => <Note>{what} The website still runs on a test address, so this starts once it is online on its own domain.</Note>
export const Steps = ({ items }: { items: ReactNode[] }) => <ol className="grid gap-2.5 text-sm">{items.map((x, i) => <li key={i} className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-(--soft) text-[13px] font-semibold text-(--soft-ink)">{i + 1}</span><span className="min-w-0 pt-0.5 [&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:break-all">{x}</span></li>)}</ol>
/** What a screen would show, and how to get there, when a service is not connected. Never a made-up figure. */
export function NotConnected({ title, text, shows, steps, action = 'Connect', href = CONNECT }: { title: string; text: string; shows?: [LucideIcon, string, string][]; steps: ReactNode[]; action?: string; href?: string }) {
  return <Card className="p-5 sm:p-7"><div className="flex flex-wrap items-start gap-4"><span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-(--soft) text-(--soft-ink)"><PlugZap className="size-7" aria-hidden /></span><div className="min-w-0 flex-1 basis-64"><h2 className="text-lg font-semibold">{title}</h2><p className="mt-1 max-w-2xl text-sm text-muted-foreground">{text}</p></div><Button asChild><Link href={href}><PlugZap />{action}</Link></Button></div>
    {shows && <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{shows.map(([I, t, d]) => <li key={t} className="flex gap-3 rounded-[12px] border p-4"><I className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden /><span><span className="block text-sm font-semibold">{t}</span><span className="block text-[13px] text-muted-foreground">{d}</span></span></li>)}</ul>}
    <h3 className="mt-7 mb-3 text-[15px] font-semibold">How to connect</h3><Steps items={steps} /></Card>
}
export const CONSOLE_STEPS: ReactNode[] = [
  <>Open <a href="https://search.google.com/search-console" target="_blank" rel="noopener">Google Search Console</a> and add this website, if it is not there yet.</>,
  <>In the <a href="https://console.cloud.google.com/apis/library/searchconsole.googleapis.com" target="_blank" rel="noopener">Google Cloud Console</a>, make a project and switch on the “Google Search Console API”.</>,
  <>Under IAM &amp; Admin, Service Accounts, make a service account. Open it, choose Keys, Add key, JSON. A file is downloaded.</>,
  <>In Search Console, under Settings, Users and permissions, add the email address of the service account with “Full” access.</>,
  <>Paste the text of the file and the name of the property under Integrations, then press Test.</>,
]

/** Title and address of a page, with a link that opens it. */
export const PageCell = ({ title, path, href }: { title?: string | null; path: string; href?: string }) => <span className="block min-w-0"><span className="line-clamp-2 font-medium">{title || path}</span><a href={href ?? path} target="_blank" rel="noopener" className="inline-flex max-w-full items-center gap-1 text-[13px] text-muted-foreground hover:underline"><span className="break-all">{safe(path)}</span><ExternalLink className="size-3 shrink-0" aria-hidden /></a></span>
export const safe = (path: string) => { try { return decodeURI(path) } catch { return path } }
/** Input with the pages of the website as suggestions. */
export function PagePick({ pages, value, onChange, label, placeholder = '/books', className }: { pages: Page[]; value: string; onChange: (v: string) => void; label: string; placeholder?: string; className?: string }) {
  const id = useId()
  return <><input list={id} aria-label={label} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={cn('h-9 w-full min-w-0 rounded-[9px] border border-input bg-card px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40', className)} /><datalist id={id}>{pages.map((p) => <option key={p.path} value={p.path}>{p.title}</option>)}</datalist></>
}
export function Pager({ page, total, per, onPage }: { page: number; total: number; per: number; onPage: (n: number) => void }) {
  const last = Math.max(1, Math.ceil(total / per))
  return last < 2 ? null : <nav aria-label="Pages of the list" className="flex items-center justify-center gap-3 border-t p-3 text-sm"><Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft />Back</Button><span className="tabular-nums">{page} of {last}</span><Button size="sm" variant="outline" disabled={page >= last} onClick={() => onPage(page + 1)}>Next<ChevronRight /></Button></nav>
}
/** Small line without axes; the exact figures stand beside it. */
export function Spark({ values, down, label, className }: { values: number[]; down?: boolean; label: string; className?: string }) {
  if (values.length < 2) return <span className="text-[13px] text-muted-foreground">Too little data</span>
  const low = Math.min(...values), high = Math.max(...values), w = 96, h = 26, y = (v: number) => { const t = high === low ? 0.5 : (v - low) / (high - low); return 2 + (down ? t : 1 - t) * (h - 4) }
  return <svg viewBox={`0 0 ${w} ${h}`} className={cn('h-[26px] w-24', className)} role="img" aria-label={label}><polyline points={values.map((v, i) => `${(i / (values.length - 1) * (w - 4) + 2).toFixed(1)},${y(v).toFixed(1)}`).join(' ')} fill="none" stroke="#1D5FC4" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" /></svg>
}
/** Up or down against an earlier figure. For places in Google a smaller number is a climb. */
export function Move({ now, before, less, digits = 0, unit = '' }: { now: number | null; before: number | null | undefined; less?: boolean; digits?: number; unit?: string }) {
  if (now === null || before === null || before === undefined) return <span className="text-muted-foreground">–</span>
  const d = Number((now - before).toFixed(digits)), good = less ? d < 0 : d > 0
  return d === 0 ? <span className="text-muted-foreground">Same</span> : <span className={cn('whitespace-nowrap tabular-nums', good ? 'text-[#0c6e46]' : 'text-[#b42318]')}>{(less ? good : d > 0) ? '▲' : '▼'} {num(Math.abs(d), digits)}{unit}<span className="sr-only">{good ? ' better' : ' worse'}</span></span>
}
