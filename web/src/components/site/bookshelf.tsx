'use client'
import 'swiper/css'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import Link from 'next/link'
import { A11y, FreeMode, Keyboard, Mousewheel } from 'swiper/modules'
import { Swiper, SwiperSlide } from 'swiper/react'
import type { Swiper as Instance } from 'swiper'
import { ArrowLeft, ArrowRight, Check, ShoppingCart } from 'lucide-react'
import type { Item } from '@/lib/types'
import { cart, openCart, useCart } from '@/lib/cart'
import { track } from '@/lib/client'
import { gaEvent } from '@/lib/google'
import { bookItem, forSale, worth } from '@/lib/shop'
import { itemUrl } from '@/lib/urls'
import { cn } from '@/lib/utils'
import { BookCover, Price } from './cards'
import { SmartLink } from './frame'
import { SaveButton } from './save'

type Labels = Record<string, string>
function Buy({ b, labels, open }: { b: Item; labels: Labels; open: boolean }) {
  const sale = forSale(b), url = itemUrl('books', b), format = sale.print ? 'print' as const : 'ebook' as const, inside = useCart().some((x) => x.book_id === b.id && x.format === format), soon = b.availability === 'forthcoming'
  const round = 'relative z-10 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full transition-[transform,background-color,box-shadow] duration-300 hover:scale-110'
  if (open && (sale.print || sale.ebook)) return inside
    ? <Link href="/cart" aria-label={`${b.title} is in your cart. View cart`} title="View cart" className={cn(round, 'bg-[#1c7c44] text-white')}><Check className="size-5" aria-hidden /></Link>
    : <button type="button" onClick={() => { cart.add(b.id, format); openCart(b.id); track('add_to_cart', { label: b.title }); const it = bookItem(b, format); gaEvent('add_to_cart', { ...worth(it), items: [it] }) }} aria-label={`${labels.add_to_cart}: ${b.title}`} title={labels.add_to_cart} className={cn(round, 'bg-flame text-deep shadow-[0_10px_20px_-10px_var(--c-flame)]')}><ShoppingCart className="size-5" aria-hidden /></button>
  return b.availability === 'out_of_print' ? null : <Link href={`${url}#enquire`} aria-label={`${soon ? 'Tell me when it is out' : labels.enquire}: ${b.title}`} className="relative z-10 inline-flex min-h-10 items-center rounded-full border border-line px-4 text-[.9em] font-semibold text-strong transition-colors hover:border-flame hover:bg-flame hover:text-deep">{soon ? 'Tell me' : 'Enquire'}</Link>
}
/** A book standing in its own light: it turns to the reader under the pointer. */
export function ShelfCard({ b, labels, open, i = 0 }: { b: Item; labels: Labels; open: boolean; i?: number }) {
  const url = itemUrl('books', b), off = b.sale_price && b.price ? Math.round((1 - b.sale_price / b.price) * 100) : 0
  return (
    <article className="shelf-card group relative flex h-full flex-col" style={{ '--i': i } as CSSProperties}>
      <div className="shelf-stage">
        <span className="shelf-glow" aria-hidden />
        <div className="shelf-book" aria-hidden><span className="shelf-pages" /><BookCover book={b} fly={url} sizes="220px" className="shelf-front !rounded-[1px_3px_3px_1px] text-[.68rem] !shadow-none" /></div>
        <span className="shelf-floor" aria-hidden />
        {(off > 0 || b.availability === 'forthcoming') && <span className="absolute top-3.5 left-3.5 rounded-full bg-navy px-3 py-1 text-[.82em] leading-snug font-semibold text-cream">{off > 0 ? `${off}% off` : labels.forthcoming}</span>}
        <span className="absolute top-3 right-3 z-10"><SaveButton id={b.id} title={b.title} /></span>
        <span className="shelf-look" aria-hidden>See the book<ArrowRight className="size-4" /></span>
      </div>
      <div className="flex flex-1 flex-col px-1 pt-5">
        <h3 lang="hi" className="t-3 text-[1.18em] leading-snug"><Link href={url} className="after:absolute after:inset-0 after:rounded-site">{b.title}</Link></h3>
        {b.subtitle && <p lang="hi" className="t-small mt-1 line-clamp-2 text-soft">{b.subtitle}</p>}
        <div className="mt-auto flex min-h-14 items-end justify-between gap-3 pt-4"><Price book={b} labels={labels} className="pb-2 text-[1.16em]" /><Buy b={b} labels={labels} open={open} /></div>
      </div>
    </article>
  )
}
export function BookShelf({ items, labels, open, kicker, title, text, linkLabel, linkUrl, grid }: { items: Item[]; labels: Labels; open: boolean; kicker?: string; title?: string; text?: string; linkLabel?: string; linkUrl?: string; grid?: boolean }) {
  const [swiper, setSwiper] = useState<Instance | null>(null), [s, setS] = useState({ start: true, end: false, locked: false, share: 0.3, at: 0 }), box = useRef<HTMLDivElement>(null)
  const sync = (w: Instance) => setS({ start: w.isBeginning, end: w.isEnd, locked: w.isLocked, share: Math.min(1, w.width / Math.max(1, w.virtualSize || w.width)), at: Math.max(0, Math.min(1, w.progress || 0)) })
  useEffect(() => {
    const el = box.current; if (!el || el.closest('.still') || matchMedia('(prefers-reduced-motion: reduce)').matches || el.getBoundingClientRect().top < innerHeight * 0.8) return
    el.dataset.state = 'wait'
    const eye = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.dataset.state = 'in'; eye.disconnect() } }, { threshold: 0.15 }); eye.observe(el); return () => { eye.disconnect(); delete el.dataset.state }
  }, [])
  const arrow = 'grid size-12 cursor-pointer place-items-center rounded-full border border-line text-strong transition-[background-color,border-color,color,opacity] duration-300 hover:border-flame hover:bg-flame hover:text-deep disabled:pointer-events-none disabled:opacity-35'
  const cards = items.map((b, i) => <ShelfCard key={b.id} b={b} labels={labels} open={open} i={i % 6} />)
  return (
    <div ref={box} className="shelf">
      <header className="mb-9 flex flex-wrap items-end justify-between gap-x-10 gap-y-5 @3xl:mb-11">
        <div>{kicker && <p lang="hi" className="flex items-center gap-3 font-heading text-[1.12em] text-mark"><span className="h-0.5 w-9 rounded-full bg-flame" aria-hidden />{kicker}</p>}{title && <h2 className="t-2 mt-1.5">{title}</h2>}{text && <p className="mt-1.5 max-w-[58ch] text-soft">{text}</p>}</div>
        <div className="flex items-center gap-3">{linkLabel && linkUrl && <SmartLink href={linkUrl} className="btn btn-outline group">{linkLabel}<ArrowRight className="size-[1.05em] transition-transform group-hover:translate-x-1" aria-hidden /></SmartLink>}{!grid && !s.locked && <span className="flex gap-2.5 @max-xl:hidden"><button type="button" className={arrow} aria-label="Previous books" disabled={s.start} onClick={() => swiper?.slidePrev()}><ArrowLeft className="size-5" /></button><button type="button" className={arrow} aria-label="More books" disabled={s.end} onClick={() => swiper?.slideNext()}><ArrowRight className="size-5" /></button></span>}</div>
      </header>
      {grid ? <ul className="grid grid-cols-1 gap-x-7 gap-y-11 @md:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4">{cards.map((c, i) => <li key={items[i].id}>{c}</li>)}</ul> : <>
        <div role="region" aria-roledescription="carousel" aria-label={title || 'Books'}><Swiper modules={[A11y, FreeMode, Keyboard, Mousewheel]} onSwiper={(w) => { setSwiper(w); sync(w) }} onProgress={sync} onResize={sync} onLock={sync} onUnlock={sync} slidesPerView="auto" spaceBetween={26} speed={650} grabCursor watchOverflow keyboard={{ enabled: true }} mousewheel={{ forceToAxis: true }} freeMode={{ enabled: true, sticky: true }} className="!overflow-visible">{cards.map((c, i) => <SwiperSlide key={items[i].id} className="!h-auto !w-[min(74cqw,17.75rem)]">{c}</SwiperSlide>)}</Swiper></div>
        {!s.locked && <div className="relative mt-9 h-[3px] overflow-hidden rounded-full bg-line" aria-hidden><span className="absolute inset-y-0 rounded-full bg-flame transition-[left] duration-200" style={{ width: `${s.share * 100}%`, left: `${s.at * (1 - s.share) * 100}%` }} /></div>}
      </>}
    </div>
  )
}
