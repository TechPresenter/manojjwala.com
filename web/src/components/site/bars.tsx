'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { ArrowUp, ChevronLeft, ChevronRight, HeartHandshake, Mail, MapPin, MessageCircle, Phone, Plus, X } from 'lucide-react'
import type { Announcement, FloatButton, Site } from '@/lib/types'
import { paint } from '@/lib/look'
import { cn, isExternal } from '@/lib/utils'
import { BrandIcon, Icon } from '@/components/icon'
import { useLeft } from '@/components/blocks/parts'
import { MiniSearch } from './search'

/** "*" for every page, or addresses such as /, /books*, /donate */
export const onPath = (rules: string | null | undefined, path: string) => { const list = (rules ?? '').split(/[\n,]/).map((r) => r.trim()).filter(Boolean); return !list.length || list.some((r) => r === '*' || r === path || (r.endsWith('*') && path.startsWith(r.slice(0, -1)))) }

const TONES: Record<string, string> = { flame: 'bg-flame text-deep', navy: 'bg-navy text-cream', gold: 'bg-gold text-deep', cream: 'bg-cream text-navy', green: 'bg-[#0f5c3a] text-white', red: 'bg-[#a3201a] text-white' }
const KEY = 'mj-closed-news'
let kept: string | null = null
const listeners = new Set<() => void>()
const read = () => { if (kept === null) try { kept = localStorage.getItem(KEY) ?? '' } catch { kept = '' } return kept }
const shut = (id: number) => { kept = `${read()},${id}`.split(',').filter(Boolean).slice(-60).join(','); try { localStorage.setItem(KEY, kept) } catch { /* private window */ } listeners.forEach((f) => f()) }
const watch = (f: () => void) => { listeners.add(f); return () => listeners.delete(f) }

function Left({ until }: { until: string }) {
  const n = useLeft(until)
  if (n === null) return null
  const d = Math.floor(n / 86400), p = (x: number) => String(x).padStart(2, '0')
  return <span className="rounded-site bg-black/15 px-2 py-0.5 font-semibold whitespace-nowrap tabular-nums">{d > 0 && `${d} ${d === 1 ? 'day' : 'days'} `}{p(Math.floor(n / 3600) % 24)}:{p(Math.floor(n / 60) % 60)}:{p(n % 60)}</span>
}
/** The line above the header. Several announcements take turns; the turn waits while somebody reads. */
export function AnnouncementBar({ items, preview }: { items: Announcement[]; preview?: boolean }) {
  const path = usePathname(), closed = useSyncExternalStore(watch, read, () => ''), [at, setAt] = useState(0), [wait, setWait] = useState(false)
  const list = preview ? items : items.filter((a) => onPath(a.show_on, path) && !closed.split(',').includes(String(a.id))), many = list.length > 1, a = list[at % Math.max(1, list.length)]
  useEffect(() => { if (!many || wait || preview || matchMedia('(prefers-reduced-motion: reduce)').matches) return; const t = setInterval(() => setAt((n) => n + 1), 6000); return () => clearInterval(t) }, [many, wait, preview])
  if (!a) return null
  const move = (d: number) => setAt((n) => (n + d + list.length) % list.length), b = 'grid size-8 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-black/15'
  return (
    <div role="region" aria-label="Announcement" onMouseEnter={() => setWait(true)} onMouseLeave={() => setWait(false)} onFocus={() => setWait(true)} onBlur={() => setWait(false)} className={cn('no-print not-embedded @container relative z-[51] transition-colors duration-500', TONES[a.color] ?? TONES.flame)}>
      <div className="mx-auto flex min-h-11 max-w-[var(--container)] items-center gap-2 px-3 py-1.5">
        {many && <button type="button" className={b} aria-label="Previous announcement" onClick={() => move(-1)}><ChevronLeft className="size-4" /></button>}
        <div key={a.id} className={cn('flex min-w-0 flex-1 flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-[.95em] leading-snug', !preview && 'news-in')}><Icon name={a.icon} className="size-4.5 shrink-0" /><span lang="hi" className="font-medium">{a.text}</span>{a.until && <Left until={a.until} />}{a.link_label && a.link_url && <a href={a.link_url} {...(isExternal(a.link_url) ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className="font-semibold whitespace-nowrap underline underline-offset-3">{a.link_label}</a>}</div>
        {many && <button type="button" className={b} aria-label="Next announcement" onClick={() => move(1)}><ChevronRight className="size-4" /></button>}
        {!!Number(a.closable) && <button type="button" className={b} aria-label="Close this announcement" onClick={() => { if (!preview) { setAt(0); shut(a.id) } }}><X className="size-4" /></button>}
      </div>
    </div>
  )
}

export const FLOAT_KINDS: Record<string, { label: string; color: string; icon: typeof Mail | null; hint: string }> = {
  whatsapp: { label: 'WhatsApp', color: '#128C4B', icon: null, hint: 'Number with country code. Empty: the number from the contact settings.' }, call: { label: 'Phone call', color: '#00204C', icon: Phone, hint: 'Empty: the phone number from the contact settings.' }, email: { label: 'Email', color: '#00204C', icon: Mail, hint: 'Empty: the email from the contact settings.' },
  telegram: { label: 'Telegram', color: '#1B7DB5', icon: null, hint: 'Your Telegram address, for example https://t.me/name' }, map: { label: 'Directions', color: '#a3201a', icon: MapPin, hint: 'Empty: the map link from the contact settings.' }, donate: { label: 'Donate', color: '#FE8007', icon: HeartHandshake, hint: 'Empty: the Donate page.' }, link: { label: 'Any link', color: '#00204C', icon: null, hint: 'An address such as /books or https://…' },
}
const digits = (s: string) => { const d = s.replace(/\D/g, ''); return d.length === 10 ? '91' + d : d }
/** Where a button leads. An empty string means: nothing to lead to, so it is not shown. */
export function floatUrl(b: FloatButton, c: Site['contact']): string {
  const v = (b.value ?? '').trim()
  switch (b.kind) {
    case 'whatsapp': { const n = digits(v || c.whatsapp || ''); return n ? `https://wa.me/${n}${b.text ? `?text=${encodeURIComponent(b.text)}` : ''}` : '' }
    case 'call': { const n = (v || c.phone || '').replace(/[^\d+]/g, ''); return n && `tel:${n}` }
    case 'email': { const m = v || c.email; return m ? `mailto:${m}${b.text ? `?subject=${encodeURIComponent(b.text)}` : ''}` : '' }
    case 'map': return v || c.map_url || (c.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.address)}` : '')
    case 'donate': return v || '/donate'
  }
  return v
}
const Face = ({ b }: { b: FloatButton }) => { const K = FLOAT_KINDS[b.kind]?.icon; return b.icon ? <Icon name={b.icon} className="size-6" /> : ['whatsapp', 'telegram'].includes(b.kind) ? <BrandIcon name={b.kind} className="size-6" /> : K ? <K className="size-6" aria-hidden /> : <Icon name="Link" className="size-6" /> }
const ink = (c?: string) => { const v = paint(c); if (['flame', 'gold', 'cream', 'paper', 'white'].includes(c ?? '')) return 'var(--c-deep)'; if (v[0] !== '#' || v.length < 7) return '#fff'; const [r, g, b] = [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16) / 255).map((x) => x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.26 ? '#001433' : '#fff' }

/** WhatsApp, call, search, back to top: whatever is switched on under Website, Search & buttons. */
export function Floaters({ site, preview, phone }: { site: Pick<Site, 'floating' | 'contact' | 'labels'>; preview?: boolean; phone?: boolean }) {
  const f = site.floating, path = usePathname(), [y, setY] = useState(0), [open, setOpen] = useState(false), after = Number(f?.show_after ?? 0)
  useEffect(() => { if (preview || !f || (!f.top && !after)) return; const s = () => setY(Math.floor(scrollY / 60) * 60); s(); addEventListener('scroll', s, { passive: true }); return () => removeEventListener('scroll', s) }, [preview, f, after])
  if (!f) return null
  const links = f.enabled ? (f.buttons ?? []).map((b) => ({ b, url: floatUrl(b, site.contact) })).filter((x) => x.url) : [], shown = preview || y >= after, menu = f.layout === 'menu' && links.length > 1, left = f.side === 'left'
  const shape = f.shape === 'square' ? 'rounded-[14px]' : 'rounded-full', labels = f.labels || f.shape === 'pill', bar = (f.bar_items ?? []).filter((i) => i.label && i.url).slice(0, 5), hasBar = f.bar && bar.length > 0
  const base = cn('grid min-h-13 min-w-13 cursor-pointer place-items-center shadow-[0_12px_28px_-10px_rgb(0_20_51/.65)] transition-transform hover:scale-105', shape), pos = preview ? 'absolute' : 'fixed'
  const one = ({ b, url }: (typeof links)[0], i: number) => { const color = b.color || FLOAT_KINDS[b.kind]?.color || 'navy', name = b.label || FLOAT_KINDS[b.kind]?.label; return <a key={i} href={preview ? undefined : url} {...(isExternal(url) && !/^(tel|mailto):/.test(url) ? { target: '_blank', rel: 'noopener noreferrer' } : {})} aria-label={name} className={cn(base, 'flex items-center justify-center gap-2.5', labels && 'px-4.5', f.pulse && i === 0 && !menu && 'float-pulse', left ? 'self-start' : 'self-end')} style={{ background: paint(color), color: ink(color) }}><Face b={b} />{labels && <span className="font-semibold">{name}</span>}</a> }
  const phoneOnly = preview ? (phone ? '' : 'hidden') : 'md:hidden'
  return (<>
    {(links.length > 0 || f.top || f.search === 'floating') && <div className={cn(pos, 'no-print not-embedded z-[45] flex flex-col gap-3 transition-opacity', left ? 'left-4' : 'right-4', !shown && !f.top && 'pointer-events-none opacity-0')} style={{ bottom: `calc(${Number(f.bottom ?? 20)}px + ${preview ? '0px' : 'var(--cart-bar, 0px)'} + ${hasBar ? (preview ? (phone ? '4.2rem' : '0px') : 'var(--phone-bar)') : '0px'})` }}>
      {f.top && (preview || y > 700) && <button type="button" aria-label="Back to top" onClick={() => { if (!preview) scrollTo({ top: 0 }) }} className={cn(base, 'border border-line bg-paper text-strong', left ? 'self-start' : 'self-end')}><ArrowUp className="size-6" /></button>}
      {f.search === 'floating' && (shown || preview) && <div className={left ? 'self-start' : 'self-end'}><MiniSearch up left={left} placeholder={site.labels.search_placeholder} empty={site.labels.no_results} className={cn(base, 'bg-navy !text-cream hover:!bg-navy')} /></div>}
      {shown && (menu ? <>{(open || preview) && links.map(one)}<button type="button" aria-expanded={open} aria-label={open ? 'Close the contact buttons' : 'Contact'} onClick={() => setOpen(!open)} className={cn(base, 'bg-flame text-deep', f.pulse && !open && 'float-pulse', left ? 'self-start' : 'self-end')}>{open || preview ? <Plus className="size-6 rotate-45" /> : <MessageCircle className="size-6" />}</button></> : links.map(one))}
    </div>}
    {hasBar && <nav aria-label="Quick links" className={cn(pos, 'phone-bar no-print not-embedded inset-x-0 bottom-0 z-[46] border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_30px_-20px_rgb(0_20_51/.6)]', phoneOnly)}><ul className="flex">{bar.map((i, n) => <li key={n} className="min-w-0 flex-1"><Link href={i.url} aria-current={path === i.url ? 'page' : undefined} className="flex min-h-15 flex-col items-center justify-center gap-0.5 px-1 text-[.78em] font-semibold text-soft aria-[current]:text-strong"><Icon name={i.icon || 'BookOpen'} className="size-5.5" /><span className="max-w-full truncate">{i.label}</span></Link></li>)}</ul></nav>}
  </>)
}
