'use client'
import { useCallback, useEffect, useState } from 'react'
import { Dialog } from 'radix-ui'
import { ArrowLeft, ArrowRight, X, ZoomIn, ZoomOut } from 'lucide-react'
import type { Facets, Item } from '@/lib/types'
import { cn, dateHi } from '@/lib/utils'
import { GlideMarker } from '../fx/glide'
import { imageSize } from '@/lib/media'
import { Img } from './img'

export type Shot = { src: string; title?: string; note?: string }
/** Full-screen viewer with zoom, for photographs and newspaper scans. */
export function Viewer({ shots, index, onIndex }: { shots: Shot[]; index: number | null; onIndex: (i: number | null) => void }) {
  const [zoom, setZoom] = useState(false)
  const go = useCallback((d: number) => { setZoom(false); onIndex(index === null ? null : (index + d + shots.length) % shots.length) }, [index, onIndex, shots.length])
  useEffect(() => {
    if (index === null) return
    const key = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1) }
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key)
  }, [index, go])
  const shot = index === null ? null : shots[index]
  const button = 'grid size-11 cursor-pointer place-items-center rounded-full bg-white/12 text-white transition-colors hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-[#FE8007]'
  return (
    <Dialog.Root open={!!shot} onOpenChange={(open) => { if (!open) { setZoom(false); onIndex(null) } }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-[#000d24]/95" />
        <Dialog.Content aria-describedby={undefined} className="site fixed inset-0 z-[81] flex flex-col !bg-transparent text-white outline-none">
          <div className="flex items-center justify-between gap-4 p-4">
            <Dialog.Title className="!font-body text-base !text-white" lang="hi">{shot?.title || 'Photograph'}</Dialog.Title>
            <div className="flex gap-2"><button type="button" className={button} onClick={() => setZoom(!zoom)} aria-label={zoom ? 'Fit to screen' : 'Zoom in'}>{zoom ? <ZoomOut className="size-5" /> : <ZoomIn className="size-5" />}</button><Dialog.Close className={button} aria-label="Close"><X className="size-5" /></Dialog.Close></div>
          </div>
          <div className={cn('min-h-0 flex-1 px-4', zoom ? 'overflow-auto' : 'grid place-items-center')}>
            {shot && <button type="button" className={cn('block', zoom ? 'mx-auto w-max cursor-zoom-out' : 'h-full max-h-full max-w-full cursor-zoom-in')} onClick={() => setZoom(!zoom)} aria-label={zoom ? 'Fit to screen' : 'Zoom in'}><Img key={shot.src} src={shot.src} alt={shot.title ?? ''} priority className={zoom ? '!w-[max(100vw,1500px)] !max-w-none' : 'mx-auto !h-full !w-auto max-w-full object-contain'} /></button>}
          </div>
          <div className="flex items-center justify-between gap-4 p-4 text-sm text-white/80"><span lang="hi">{shot?.note}</span>{shots.length > 1 && <span className="flex items-center gap-3"><button type="button" className={button} onClick={() => go(-1)} aria-label="Previous"><ArrowLeft className="size-5" /></button>{(index ?? 0) + 1} / {shots.length}<button type="button" className={button} onClick={() => go(1)} aria-label="Next"><ArrowRight className="size-5" /></button></span>}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** One image that opens in the viewer, e.g. a newspaper scan. */
export function Zoomable({ shots, start = 0, sizes, hint, className }: { shots: Shot[]; start?: number; sizes?: string; hint?: string; className?: string }) {
  const [index, setIndex] = useState<number | null>(null)
  return (<>
    <button type="button" onClick={() => setIndex(start)} className={cn('group relative block w-full cursor-zoom-in overflow-hidden', className)}>
      <Img src={shots[start].src} alt={shots[start].title ?? ''} sizes={sizes} className="w-full" />
      <span className="absolute right-3 bottom-3 inline-flex items-center gap-2 rounded-site bg-deep/88 px-3 py-1.5 text-[.85em] text-cream transition-colors group-hover:bg-flame group-hover:text-deep"><ZoomIn className="size-4" aria-hidden />{hint ?? 'Open'}</span>
    </button>
    <Viewer shots={shots} index={index} onIndex={setIndex} />
  </>)
}
export function ScanButton({ shots, label }: { shots: Shot[]; label: string }) {
  const [index, setIndex] = useState<number | null>(null)
  return <><button type="button" lang="hi" className="btn btn-navy" onClick={() => setIndex(0)}><ZoomIn className="size-[1.1em]" aria-hidden />{label}</button><Viewer shots={shots} index={index} onIndex={setIndex} /></>
}
export function ShotGrid({ shots }: { shots: Shot[] }) {
  const [index, setIndex] = useState<number | null>(null)
  if (shots.length === 1) return <Zoomable shots={shots} sizes="(max-width: 1240px) 95vw, 1240px" hint="Enlarge" className="rounded-site" />
  return (<>
    <div className="gap-4 @lg:columns-2 @4xl:columns-3">{shots.map((s, i) => <button key={s.src} type="button" onClick={() => setIndex(i)} className="group mb-4 block w-full cursor-zoom-in overflow-hidden rounded-site"><Img src={s.src} alt={s.title ?? ''} sizes="(max-width: 700px) 92vw, 400px" className="w-full transition-transform duration-700 group-hover:scale-[1.03]" /></button>)}</div>
    <Viewer shots={shots} index={index} onIndex={setIndex} />
  </>)
}

/** Photo wall: rows of equal height that keep every photograph's own proportions. */
export function PhotoWall({ items, facets, filters }: { items: Item[]; facets?: Facets; filters?: boolean }) {
  const [album, setAlbum] = useState('')
  const [index, setIndex] = useState<number | null>(null)
  const shown = album ? items.filter((i) => i.category_slug === album) : items
  const shots = shown.map((i) => ({ src: i.image!, title: i.title, note: [i.caption, i.location, dateHi(i.taken_on)].filter(Boolean).join(' · ') }))
  const chip = (on: boolean) => cn('glide-tab btn btn-sm border', on ? 'border-navy bg-navy text-cream' : 'border-line text-strong hover:border-strong')
  return (<>
    {filters && !!facets?.categories.length && <div role="group" aria-label="Albums" className="relative isolate mb-9 flex flex-wrap gap-2.5"><GlideMarker className="bg-navy" /><button type="button" aria-pressed={!album} className={chip(!album)} onClick={() => setAlbum('')}>All</button>{facets.categories.map((c) => <button key={c.slug} type="button" aria-pressed={album === c.slug} className={chip(album === c.slug)} onClick={() => setAlbum(c.slug)}>{c.name}</button>)}</div>}
    <ul className="columns-2 gap-2.5 @2xl:flex @2xl:flex-wrap @2xl:gap-3.5 @2xl:after:grow-[99] @2xl:after:content-['']">
      {shown.map((item, i) => {
        const size = imageSize(item.image) ?? { width: 3, height: 2 }, ratio = Math.min(2.4, size.width / size.height)
        return (
          <li key={item.id} className="relative mb-2.5 aspect-(--ratio) break-inside-avoid @2xl:mb-0 @2xl:aspect-auto @2xl:h-64 @5xl:h-72" style={{ '--ratio': ratio, flexGrow: ratio, flexBasis: `calc(${ratio} * 11.5rem)` } as React.CSSProperties}>
            <button type="button" onClick={() => setIndex(i)} className="group block h-full w-full cursor-zoom-in overflow-hidden rounded-site bg-navy" aria-label={`Open: ${item.title}`}>
              <Img src={item.image} alt={item.alt || item.title} sizes="(max-width: 700px) 46vw, 560px" fit="cover" pos="50% 25%" className="transition-transform duration-700 ease-out group-hover:scale-[1.04]" />
              <span lang="hi" className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-deep/85 to-transparent px-3.5 pt-10 pb-2.5 text-left text-[.88em] text-cream opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{item.title}</span>
            </button>
          </li>
        )
      })}
    </ul>
    <Viewer shots={shots} index={index} onIndex={setIndex} />
  </>)
}
