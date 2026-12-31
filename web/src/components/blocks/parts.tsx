'use client'
import { useEffect, useId, useState, type ReactNode } from 'react'
import { MapPin } from 'lucide-react'
import { cn } from '@/lib/utils'
import { GlideMarker } from '../fx/glide'
import { Icon } from '@/components/icon'

export function TabSet({ items, side }: { items: { title: string; icon?: string; body: ReactNode }[]; side?: boolean }) {
  const [on, setOn] = useState(0), id = useId(), now = Math.min(on, items.length - 1)
  const key = (e: React.KeyboardEvent) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const to = (now + d + items.length) % items.length; setOn(to); document.getElementById(`${id}t${to}`)?.focus() }
  if (!items.length) return null
  return (
    <div className={cn('grid gap-8', side && '@3xl:grid-cols-[16rem_1fr] @3xl:gap-14')}>
      <div role="tablist" aria-orientation={side ? 'vertical' : 'horizontal'} onKeyDown={key} className={cn('scrollbar-none relative isolate flex overflow-x-auto border-b border-line', side && '@3xl:flex-col @3xl:border-b-0 @3xl:border-l')}><GlideMarker className={cn('rounded-t-site border-b-3 border-flame bg-flame/10', side && '@3xl:rounded-t-none @3xl:rounded-r-site @3xl:border-b-0 @3xl:border-l-3')} />{items.map((t, i) => <button key={i} id={`${id}t${i}`} type="button" role="tab" aria-selected={i === now} aria-controls={`${id}p${i}`} tabIndex={i === now ? 0 : -1} onClick={() => setOn(i)} className={cn('glide-tab flex shrink-0 cursor-pointer items-center gap-2.5 px-5 py-3 text-left font-semibold transition-colors', side ? '-mb-px border-b-3 @3xl:mb-0 @3xl:-ml-px @3xl:border-b-0 @3xl:border-l-3' : '-mb-px border-b-3', i === now ? 'border-flame text-strong' : 'border-transparent text-soft hover:text-strong')}><Icon name={t.icon} /><span lang="hi">{t.title}</span></button>)}</div>
      {items.map((t, i) => <div key={i} id={`${id}p${i}`} role="tabpanel" aria-labelledby={`${id}t${i}`} hidden={i !== now} tabIndex={0} className="min-w-0">{t.body}</div>)}
    </div>
  )
}

const UNITS = [['days', 'दिन', 86400], ['hours', 'घंटे', 3600], ['minutes', 'मिनट', 60], ['seconds', 'सेकंड', 1]] as const
/** Dates from the admin are India time. */
export const india = (at: string) => new Date(at.replace(' ', 'T').slice(0, 16) + ':00+05:30').getTime()
export function useLeft(until: string) {
  const [left, setLeft] = useState<number | null>(null)
  useEffect(() => { const end = india(until), tick = () => setLeft(Math.max(0, Math.floor((end - Date.now()) / 1000))); tick(); const t = setInterval(tick, 1000); return () => clearInterval(t) }, [until])
  return left
}
export function Countdown({ until, hindi, done, className }: { until: string; hindi?: boolean; done?: string; className?: string }) {
  const left = useLeft(until)
  if (left === 0) return <p lang="hi" className={cn('t-3', className)}>{done || 'समय पूरा हुआ।'}</p>
  const rest = left ?? 0
  return <div role="timer" className={cn('each flex flex-wrap justify-center gap-3 @xl:gap-5', className)}>{UNITS.map(([en, hi, n], i) => { const v = Math.floor((i ? rest % UNITS[i - 1][2] : rest) / n); return <div key={en} className="min-w-20 rounded-site border border-line bg-surface px-4 py-4 text-center @xl:min-w-28"><span className="block font-heading text-[2.1em] leading-none text-strong tabular-nums @xl:text-[2.8em]">{left === null ? '–' : String(v).padStart(2, '0')}</span><span lang={hindi ? 'hi' : 'en'} className="mt-2 block text-[.9em] text-soft">{hindi ? hi : en}</span></div> })}</div>
}

export function Logos({ items, moving, gray, height }: { items: { image: string; label?: string; url?: string }[]; moving?: boolean; gray?: boolean; height: number }) {
  const one = (l: (typeof items)[0]) => { const img = <img src={l.image} alt={l.label ?? ''} loading="lazy" style={{ height }} className={cn('w-auto max-w-48 object-contain transition', gray && 'opacity-70 grayscale hover:opacity-100 hover:grayscale-0')} />; return l.url ? <a href={l.url} target="_blank" rel="noopener noreferrer">{img}</a> : img }
  const row = (copy: boolean) => <ul aria-hidden={copy || undefined} inert={copy} className={cn('flex shrink-0 items-center gap-14 pr-14', !moving && 'each !shrink flex-wrap justify-center !pr-0')}>{items.map((l, i) => <li key={i}>{one(l)}</li>)}</ul>
  return moving ? <div className="flex w-max animate-marquee hover:[animation-play-state:paused]">{row(false)}{row(true)}</div> : row(false)
}

/** The map is fetched from Google only after a click, so nobody is followed without asking. */
export function MapFrame({ address, zoom, height, still }: { address: string; zoom: number; height: number; still?: boolean }) {
  const [on, setOn] = useState(false), q = encodeURIComponent(address)
  if (on && !still) return <iframe title={`Map: ${address}`} src={`https://maps.google.com/maps?q=${q}&z=${zoom}&output=embed`} style={{ height }} className="w-full rounded-site border border-line" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
  return <div style={{ height }} className="grid place-content-center justify-items-center gap-5 rounded-site border border-line bg-[repeating-linear-gradient(0deg,var(--line)_0_1px,transparent_1px_46px),repeating-linear-gradient(90deg,var(--line)_0_1px,transparent_1px_46px)] p-6 text-center"><MapPin className="size-10 text-flame" aria-hidden /><p lang="hi" className="max-w-[44ch] font-semibold whitespace-pre-line text-strong">{address}</p><div className="flex flex-wrap justify-center gap-3"><button type="button" className="btn btn-navy" onClick={() => setOn(true)}>Show the map</button><a className="btn btn-outline" href={`https://www.google.com/maps/search/?api=1&query=${q}`} target="_blank" rel="noopener noreferrer">Directions</a></div></div>
}
