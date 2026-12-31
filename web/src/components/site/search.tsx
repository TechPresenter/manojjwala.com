'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { ArrowRight, FileText, LoaderCircle, Search, X } from 'lucide-react'
import { publicGet } from '@/lib/client'
import { cn } from '@/lib/utils'
import { Bone } from '../fx/handoff'
import { Img } from './img'

export type SearchResult = { total: number; groups: { type: string; label: string; total: number; items: { id: number; title: string; excerpt: string | null; cover: string | null; url: string }[] }[] }
const known = new Map<string, SearchResult>() // answers of this visit, so going back a letter needs no waiting
const SHORTCUTS = [['Books', '/books'], ['Articles', '/articles'], ['News', '/news'], ['Events', '/events'], ['Shop', '/shop']]
type Words = { placeholder: string; empty: string }

function useSuggestions(term: string) {
  const [found, setFound] = useState<{ q: string; result: SearchResult | null } | null>(null)
  useEffect(() => {
    if (term.length < 2 || known.has(term)) return
    let live = true
    const t = setTimeout(() => publicGet<SearchResult>(`/public/search?per_type=3&q=${encodeURIComponent(term)}`).then((result) => { if (known.size > 60) known.clear(); known.set(term, result); if (live) setFound({ q: term, result }) }).catch(() => { if (live) setFound({ q: term, result: null }) }), 180)
    return () => { live = false; clearTimeout(t) }
  }, [term])
  const result = term.length < 2 ? null : known.get(term) ?? (found?.q === term ? found.result : null)
  return { result, busy: term.length > 1 && !result && found?.q !== term }
}

/** A search field with suggestions while typing. Arrow keys choose one, Enter opens it or the page with all results. */
export function SearchField({ placeholder, empty, onDone, up, flow, autoFocus, className }: Words & { onDone?: () => void; up?: boolean; flow?: boolean; autoFocus?: boolean; className?: string }) {
  const [q, setQ] = useState(''), [on, setOn] = useState(!!autoFocus), [at, setAt] = useState(-1), id = useId(), router = useRouter(), box = useRef<HTMLFormElement>(null), input = useRef<HTMLInputElement>(null)
  const term = q.trim(), { result, busy } = useSuggestions(term), rows = result?.groups.flatMap((g) => g.items) ?? [], all = `/search?q=${encodeURIComponent(term)}`, open = on && (flow ? term.length > 1 : true), more = !!result && result.total > rows.length
  const leave = () => { setOn(false); setAt(-1); onDone?.() }
  const go = (url: string) => { leave(); input.current?.blur(); router.push(url) }
  const key = (e: KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (q && !onDone) setQ(''); else { leave(); input.current?.blur() } }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && rows.length) { e.preventDefault(); const n = (at + (e.key === 'ArrowDown' ? 1 : -1) + rows.length + 1) % (rows.length + 1); const next = at === -1 && e.key === 'ArrowUp' ? rows.length - 1 : n === rows.length ? -1 : n; setAt(next); document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: 'nearest' }) }
  }
  return (
    <form ref={box} role="search" data-tone="light" className={cn('relative text-[1rem]', className)} onSubmit={(e) => { e.preventDefault(); if (rows[at]) go(rows[at].url); else if (term) go(all) }} onKeyDown={key} onFocus={() => setOn(true)} onBlur={(e) => { if (!box.current?.contains(e.relatedTarget as Node)) setOn(false) }}>
      <div className="flex h-12 items-center gap-2.5 rounded-full border border-line bg-paper pr-1.5 pl-4 text-fg transition-shadow focus-within:border-flame focus-within:shadow-[0_0_0_3px_color-mix(in_oklab,var(--c-flame)_28%,transparent)]">
        {busy ? <LoaderCircle className="size-[1.15rem] shrink-0 animate-spin text-soft" aria-hidden /> : <Search className="size-[1.15rem] shrink-0 text-soft" aria-hidden />}
        <input ref={input} autoFocus={autoFocus} value={q} onChange={(e) => { setQ(e.target.value); setAt(-1); setOn(true) }} placeholder={placeholder} aria-label="Search the website" role="combobox" aria-expanded={open && rows.length > 0} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={at >= 0 ? `${id}-${at}` : undefined} autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="search" maxLength={120} className="min-w-0 flex-1 bg-transparent placeholder:text-soft/80 !outline-none" />
        {(q || onDone) && <button type="button" aria-label={q ? 'Clear the search' : 'Close the search'} onClick={() => { if (q) { setQ(''); setAt(-1); input.current?.focus() } else leave() }} className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-soft hover:bg-cream hover:text-strong"><X className="size-[1.1rem]" /></button>}
      </div>
      {open && <div className={cn('overflow-y-auto overscroll-contain rounded-[14px] border border-line bg-paper text-left', flow ? 'mt-2 max-h-[50dvh]' : 'absolute inset-x-0 z-10 max-h-[min(27rem,calc(var(--seen,100dvh)-9rem))] shadow-[0_24px_60px_-24px_rgb(0_20_51/.55)]', !flow && (up ? 'bottom-full mb-2.5' : 'top-full mt-2.5'))}>
        <p role="status" className="sr-only">{result ? (result.total ? `${result.total} results` : empty) : ''}</p>
        {term.length < 2 ? <div className="p-4"><p className="t-small mb-2.5 text-soft">Type two letters or more, or go to</p><ul className="flex flex-wrap gap-2">{SHORTCUTS.map(([label, url]) => <li key={url}><Link href={url} onClick={leave} className="block rounded-full border border-line px-3.5 py-1.5 text-[.92em] font-semibold text-strong transition-colors hover:border-flame hover:bg-cream">{label}</Link></li>)}</ul></div>
          : !result && busy ? <div className="grid gap-1 p-2" role="status"><span className="sr-only">Searching</span>{[72, 54, 63].map((w) => <div key={w} className="flex items-center gap-3 px-2.5 py-2"><Bone className="h-11 w-9 shrink-0" /><span className="min-w-0 flex-1 space-y-2"><span className="block" style={{ width: `${w}%` }}><Bone className="h-4 w-full" /></span><Bone className="h-3 w-2/5" /></span></div>)}</div>
          : !result ? <p className="px-4 py-5 text-soft">The search did not answer. Press Enter to try again.</p>
          : !result.total ? <p className="px-4 py-5 text-soft">{empty}</p>
          : <div id={`${id}-list`} role="listbox" aria-label="Suggestions" className="handoff-new p-2">{result.groups.map((g) => <div key={g.type} role="group" aria-label={g.label} className="not-first:mt-1.5 not-first:border-t not-first:border-line not-first:pt-1.5"><p aria-hidden className="px-2.5 pt-1.5 pb-1 text-[.8em] font-semibold text-mark">{g.label}</p>{g.items.map((i) => { const k = rows.indexOf(i); return <Link key={i.id} id={`${id}-${k}`} role="option" aria-selected={k === at} tabIndex={-1} href={i.url} onClick={leave} onMouseMove={() => { if (at !== k) setAt(k) }} className={cn('flex items-center gap-3 rounded-[10px] px-2.5 py-2', k === at && 'bg-cream')}><span className="grid h-11 w-9 shrink-0 place-items-center overflow-hidden rounded-[4px] bg-cream text-soft">{i.cover ? <Img src={i.cover} sizes="44px" className="h-full w-full object-cover object-top" /> : <FileText className="size-4" aria-hidden />}</span><span className="min-w-0 flex-1"><span lang="hi" className="block truncate leading-snug font-semibold text-strong">{i.title}</span>{i.excerpt && <span lang="hi" className="block truncate text-[.86em] leading-snug text-soft">{i.excerpt}</span>}</span></Link> })}</div>)}</div>}
        {more && <button type="button" onClick={() => go(all)} className="sticky bottom-0 flex w-full cursor-pointer items-center justify-center gap-2 border-t border-line bg-paper px-4 py-3 text-[.94em] font-semibold text-strong hover:bg-cream">See all {result.total} results<ArrowRight className="size-4" aria-hidden /></button>}
      </div>}
    </form>
  )
}

/** A round button. Pressed, it turns into the search field on the very same spot. */
export function MiniSearch({ className, up, left, ...words }: Words & { className?: string; up?: boolean; left?: boolean }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => { if (e.key === 'k' && (e.ctrlKey || e.metaKey) && button.current?.getClientRects().length) { e.preventDefault(); setOpen(true) } }
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key)
  }, [])
  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    // The keyboard of a phone lies over the page: the field moves up above it.
    const view = window.visualViewport, fit = () => { const el = box.current; if (!el || !view) return; const gap = innerHeight - view.height - view.offsetTop; el.style.setProperty('--seen', `${view.height}px`); el.style.setProperty('--lift', up && gap > 80 ? `${innerHeight - el.getBoundingClientRect().bottom - gap - 8}px` : '0px') }
    fit(); document.addEventListener('pointerdown', out); view?.addEventListener('resize', fit); view?.addEventListener('scroll', fit)
    return () => { document.removeEventListener('pointerdown', out); view?.removeEventListener('resize', fit); view?.removeEventListener('scroll', fit) }
  }, [open, up])
  return (
    <div ref={box} className="relative">
      <button ref={button} type="button" aria-label="Search" title="Search (Ctrl K)" aria-expanded={open} onClick={() => setOpen(true)} className={cn('grid size-11 cursor-pointer place-items-center rounded-full text-strong transition-colors hover:bg-(--hover)', className, open && 'invisible')}><Search className="size-[1.35rem]" strokeWidth={1.9} aria-hidden /></button>
      {open && <div className={cn('mini-search absolute z-50 w-[min(24rem,calc(100vw-2rem))]', left ? 'left-0 [--from:0_85%_0_0]' : 'right-0 [--from:0_0_0_85%]', up ? 'bottom-0' : 'top-1/2 -mt-6')} style={{ transform: 'translateY(var(--lift, 0px))' }}><SearchField {...words} autoFocus up={up} onDone={() => { setOpen(false); requestAnimationFrame(() => { if (document.activeElement === document.body) button.current?.focus({ preventScroll: true }) }) }} className="[&>div:first-child]:shadow-[0_14px_40px_-18px_rgb(0_20_51/.6)]" /></div>}
    </div>
  )
}
