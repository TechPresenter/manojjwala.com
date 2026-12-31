'use client'
import { useDeferredValue, useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, BookOpen, CalendarDays, CircleHelp, HeartHandshake, Images, Mail, MapPin, Newspaper, PackageSearch, PenLine, Route, Search, ShoppingBag, UserRound, X, type LucideIcon } from 'lucide-react'
import type { Item } from '@/lib/types'
import { cn } from '@/lib/utils'
import { GlideMarker } from '../fx/glide'
import { Questions } from './questions'

export const TOPICS: Record<string, [name: string, icon: LucideIcon]> = { general: ['General', CircleHelp], about: ['The author', UserRound], life: ['Life and work', Route], books: ['The books', BookOpen], shop: ['Ordering books', ShoppingBag], articles: ['Articles', PenLine], news: ['News', Newspaper], events: ['Events', CalendarDays], gallery: ['Photographs', Images], contact: ['Contact', MapPin], donate: ['Contributions', HeartHandshake] }

/** All questions of the website: search, topics, and an address for every answer. */
export function HelpCenter({ items, email, still }: { items: Item[]; email?: string; still?: boolean }) {
  const [text, setText] = useState(''), [topic, setTopic] = useState(''), find = useDeferredValue(text.trim().toLowerCase())
  useEffect(() => {
    if (still) return
    const open = () => { const el = document.getElementById(location.hash.slice(1)); if (el instanceof HTMLDetailsElement) { el.open = true; el.scrollIntoView({ block: 'center' }) } }
    open(); window.addEventListener('hashchange', open); return () => window.removeEventListener('hashchange', open)
  }, [still])
  const hits = items.filter((q) => (!topic || q.topic === topic) && (!find || find.split(/\s+/).every((w) => `${q.question} ${q.answer}`.toLowerCase().includes(w)))), groups = Object.keys(TOPICS).filter((t) => items.some((q) => q.topic === t))
  const pill = (key: string, name: string, n: number, I?: LucideIcon) => <button key={key} type="button" aria-pressed={topic === key} onClick={() => setTopic(key)} className={cn('glide-tab inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-full border px-5 font-semibold transition-colors', topic === key ? 'border-navy bg-navy text-cream' : 'border-line text-strong hover:border-flame')}>{I && <I className="size-[1.1em]" aria-hidden />}{name}<span className={cn('text-[.86em] font-normal tabular-nums', topic === key ? 'opacity-80' : 'text-soft')}>{n}</span></button>
  return (
    <div className="grid gap-x-14 gap-y-12 @4xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0">
        <div role="search" className="relative"><Search className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2 text-mark" aria-hidden /><input type="text" inputMode="search" aria-label="Search the questions" placeholder="Search the questions" value={text} onChange={(e) => setText(e.target.value)} className="h-15 w-full rounded-full border border-line bg-surface pr-14 pl-13 text-[1.05em] text-strong outline-none placeholder:text-soft focus:border-flame focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--c-flame)_22%,transparent)]" />{text && <button type="button" aria-label="Clear the search" onClick={() => setText('')} className="absolute top-1/2 right-3 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-soft hover:bg-cream hover:text-strong"><X className="size-5" /></button>}</div>
        {groups.length > 1 && <div role="group" aria-label="Topics" className="relative isolate mt-5 flex flex-wrap gap-2.5"><GlideMarker className="rounded-full bg-navy" />{pill('', 'All', items.length)}{groups.map((t) => pill(t, TOPICS[t][0], items.filter((q) => q.topic === t).length, TOPICS[t][1]))}</div>}
        <p role="status" className="sr-only">{find ? `${hits.length} ${hits.length === 1 ? 'question' : 'questions'} found` : ''}</p>
        {hits.length ? groups.filter((t) => hits.some((q) => q.topic === t)).map((t) => { const list = hits.filter((q) => q.topic === t); return <section key={t} className="mt-10"><h2 className="t-3 mb-4 flex items-center gap-3 font-semibold"><span className="h-6 w-1 rounded-full bg-flame" aria-hidden />{TOPICS[t][0]}</h2><Questions key={find ? 'found' : 'all'} first={!!find} items={list.map((q) => ({ question: q.question ?? '', answer: q.answer ?? '' }))} ids={list.map((q) => `q-${q.id}`)} /></section> })
          : <div className="mt-10 rounded-site bg-cream px-6 py-10 text-center"><p className="t-3 font-semibold text-strong">No question matches that</p><p className="mt-1.5 text-soft">Try another word, or write to us.</p><Link href="/contact" className="btn btn-navy mt-5">Write to us</Link></div>}
      </div>
      <aside className="space-y-5 self-start @4xl:sticky @4xl:top-28">
        <div className="rounded-site bg-navy p-7 text-fg" data-tone="dark"><h2 className="t-3 font-semibold">Something else?</h2><p className="mt-1.5 text-soft">Write to us and we will answer by email.</p><Link href="/contact" className="btn btn-flame mt-5 w-full">Write to us</Link>{email && <a href={`mailto:${email}`} className="mt-4 flex items-center gap-2.5 text-cream hover:underline"><Mail className="size-[1.1em] shrink-0 text-gold" aria-hidden /><span className="min-w-0 break-words">{email}</span></a>}</div>
        <ul className="rounded-site border border-line">{([['Track an order', '/track-order', PackageSearch], ['Shipping & delivery', '/shipping', ArrowRight], ['Refunds & cancellation', '/refunds', ArrowRight]] as const).map(([name, url, I]) => <li key={url} className="border-b border-line last:border-0"><Link href={url} className="group flex items-center justify-between gap-4 px-5 py-3.5 font-semibold text-strong hover:text-mark">{name}<I className="size-4.5 text-mark" aria-hidden /></Link></li>)}</ul>
      </aside>
    </div>
  )
}
