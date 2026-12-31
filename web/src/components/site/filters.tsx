'use client'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import { LoaderCircle, Search } from 'lucide-react'
import type { Facets } from '@/lib/types'
import { cn } from '@/lib/utils'
import { GlideMarker } from '../fx/glide'

/** Search and filters live in the address bar, so a filtered list can be shared and works with the back button. */
export function CollectionFilters({ resource, facets, search, filters, total }: { resource: string; facets?: Facets | null; search: boolean; filters: boolean; total: number }) {
  const router = useRouter(), path = usePathname(), sp = useSearchParams()
  const [busy, start] = useTransition(); const [q, setQ] = useState(sp.get('q') ?? ''); const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const set = (key: string, value: string) => { const n = new URLSearchParams(sp); if (value) n.set(key, value); else n.delete(key); n.delete('page'); n.delete('preview'); start(() => router.replace(`${path}${n.size ? `?${n}` : ''}`, { scroll: false })) }
  const events = resource === 'events' || resource === 'activities'
  const sorts: [string, string][] = resource === 'books' ? [['', 'Recommended'], ['title', 'Title'], ['price', 'Price, low to high'], ['-price', 'Price, high to low']] : events ? [['', 'Newest first'], ['starts_at', 'Oldest first'], ['title', 'Title']] : [['', 'Newest first'], ['published_at', 'Oldest first'], ['-views', 'Most read'], ['title', 'Title']]
  const cat = sp.get('category') ?? ''
  return (
    <div className="mb-10 grid gap-5 border-b border-line pb-6" aria-busy={busy}>
      <div className="flex flex-wrap items-center gap-3">
        {search && <label className="relative min-w-[min(100%,17rem)] flex-1"><span className="sr-only">Search this list</span>{busy ? <LoaderCircle className="absolute top-1/2 left-3.5 size-5 -translate-y-1/2 animate-spin text-soft" /> : <Search className="absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-soft" aria-hidden />}<input type="search" value={q} placeholder="Search this list" className="field !pl-11" onChange={(e) => { const v = e.target.value; setQ(v); clearTimeout(timer.current); timer.current = setTimeout(() => set('q', v.trim()), 350) }} /></label>}
        {filters && events && <select aria-label="Time" className="field !w-auto" value={sp.get('when') ?? ''} onChange={(e) => set('when', e.target.value)}><option value="">All dates</option><option value="upcoming">Upcoming</option><option value="past">Past</option></select>}
        {filters && (facets?.years.length ?? 0) > 1 && <select aria-label="Year" className="field !w-auto" value={sp.get('year') ?? ''} onChange={(e) => set('year', e.target.value)}><option value="">All years</option>{facets!.years.map((y) => <option key={y}>{y}</option>)}</select>}
        <select aria-label="Sort by" className="field !w-auto" value={sp.get('sort') ?? ''} onChange={(e) => set('sort', e.target.value)}>{sorts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </div>
      {filters && (facets?.categories.length ?? 0) > 1 && <div role="group" aria-label="Categories" className="relative isolate flex flex-wrap gap-2.5"><GlideMarker className="bg-navy" />{[{ name: 'All', slug: '', count: 0 }, ...facets!.categories].map((c) => <button key={c.slug} type="button" aria-pressed={cat === c.slug} onClick={() => set('category', c.slug)} className={cn('glide-tab btn btn-sm border', cat === c.slug ? 'border-navy bg-navy text-cream' : 'border-line text-strong hover:border-strong')}><span lang="hi">{c.name}</span></button>)}</div>}
      <p className="sr-only" role="status">{total} results</p>
    </div>
  )
}
export function Pager({ page, pages, path, sp }: { page: number; pages: number; path: string; sp: Record<string, string> }) {
  const url = (n: number) => { const q = new URLSearchParams(Object.entries(sp).filter(([k]) => k !== 'page' && k !== 'preview')); if (n > 1) q.set('page', String(n)); return `${path}${q.size ? `?${q}` : ''}` }
  const near = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) < 2)
  const box = 'grid h-11 min-w-11 place-items-center rounded-site border px-3 font-semibold'
  return <nav aria-label="Pages" className="mt-12 flex flex-wrap items-center gap-2">{page > 1 && <Link className={cn(box, 'border-line hover:border-strong')} href={url(page - 1)} rel="prev">Previous</Link>}{near.map((n, i) => <span key={n} className="flex items-center gap-2">{i > 0 && n - near[i - 1] > 1 && <span className="text-soft">…</span>}<Link href={url(n)} aria-current={n === page ? 'page' : undefined} className={cn(box, n === page ? 'border-navy bg-navy text-cream' : 'border-line hover:border-strong')}>{n}</Link></span>)}{page < pages && <Link className={cn(box, 'border-line hover:border-strong')} href={url(page + 1)} rel="next">Next</Link>}</nav>
}
