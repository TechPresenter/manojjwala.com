'use client'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Dialog } from 'radix-ui'
import { ArrowRight, Check, CreditCard, Eye, FileDown, Grid2x2, Heart, Headset, List, PackageSearch, RotateCcw, Search, ShoppingCart, SlidersHorizontal, Star, Truck, X } from 'lucide-react'
import type { Item, Site } from '@/lib/types'
import { cart, openCart, useCart } from '@/lib/cart'
import { track } from '@/lib/client'
import { gaEvent } from '@/lib/google'
import { recent, saved } from '@/lib/shelf'
import { bookItem, firstFormat, forSale, worth } from '@/lib/shop'
import { clip, cn, money } from '@/lib/utils'
import { itemUrl } from '@/lib/urls'
import { Recede } from '../fx/depth'
import { GlideMarker } from '../fx/glide'
import { Roll } from '../fx/roll'
import { BuyBox, Stepper } from './buy'
import { BookCover, Price } from './cards'
import { DeliveryCheck } from './delivery'
import { Img } from './img'
import { SaveButton } from './save'

export type Book = Item & { about: string; rating: number | null; reviews: number; best: number | null }
export type Zone = { name: string; everywhere: boolean; rate: number; extra: number; free_over: number | null; eta: string | null; cod: boolean }
export type ShopData = { books: Book[]; zones: Zone[]; methods: { id: string; label: string; fee: number }[]; returns: boolean }
export type StoreOptions = { limit?: number; columns?: number | string; spotlight?: boolean; book_id?: number | null; show_categories?: boolean; show_filters?: boolean; show_recent?: boolean; show_info?: boolean }
type Info = Pick<Site, 'labels' | 'shop' | 'contact'>

const STATE = { in: 'Ready to order', out: 'Out of stock', ask: 'Price on enquiry', soon: 'Forthcoming', gone: 'Out of print' }
type State = keyof typeof STATE
const stateOf = (b: Item): State => { const s = forSale(b); return s.print || s.ebook ? 'in' : b.availability === 'forthcoming' ? 'soon' : b.availability === 'out_of_print' ? 'gone' : b.availability === 'available' && b.price != null ? 'out' : 'ask' }
const printPrice = (b: Item) => b.has_print !== false && b.availability === 'available' && b.price != null && !(b.in_stock === false && b.ebook_ready) ? b.sale_price || b.price : null
const ebookPrice = (b: Item) => b.ebook_ready ? (b.ebook_sale_price || b.ebook_price) ?? null : null
const priceOf = (b: Item, format = '') => format === 'ebook' ? ebookPrice(b) : printPrice(b) ?? ebookPrice(b)
const offOf = (b: Item) => { const p = printPrice(b), [now, was] = p != null ? [p, b.price!] : [ebookPrice(b), b.ebook_price ?? 0]; return now != null && was > now ? Math.round((1 - now / was) * 100) : 0 }

const KEYS = ['q', 'category', 'format', 'stock', 'language', 'min', 'max', 'offer', 'rating', 'saved'] as const
type Key = (typeof KEYS)[number]
type F = Record<Key, string>
const NONE = Object.fromEntries(KEYS.map((k) => [k, ''])) as F
const words = (s: string) => s.toLocaleLowerCase('hi').normalize('NFC')
/** Whether a book passes every filter. "skip" leaves one out, so each choice can show how many books it would leave. */
const passes = (b: Book, f: F, mine: number[], skip?: Key) => {
  const on = (k: Key) => k !== skip && f[k] !== '', price = priceOf(b, f.format)
  if (on('q')) { const text = words([b.title, b.title_roman, b.subtitle, b.author, b.publisher, b.isbn, b.category_name, b.about].filter(Boolean).join(' ')); if (!words(f.q).split(/\s+/).every((w) => text.includes(w))) return false }
  if (on('category') && b.category_slug !== f.category) return false
  if (on('format') && (f.format === 'ebook' ? !b.ebook_ready : b.has_print === false)) return false
  if (on('stock') && stateOf(b) !== f.stock) return false
  if (on('language') && b.language !== f.language) return false
  if (on('min') && (price == null || price < +f.min)) return false
  if (on('max') && (price == null || price > +f.max)) return false
  if (on('offer') && !offOf(b)) return false
  if (on('rating') && (b.rating ?? 0) < +f.rating) return false
  return !(on('saved') && !mine.includes(b.id))
}
const SORTS: Record<string, [string, (a: Book, b: Book) => number]> = {
  best: ['Best selling', (a, b) => (a.best ?? 1e6) - (b.best ?? 1e6)], new: ['Newest first', (a, b) => (b.publication_year ?? 0) - (a.publication_year ?? 0) || String(b.published_at ?? '').localeCompare(String(a.published_at ?? ''))],
  low: ['Price, low to high', (a, b) => (priceOf(a) ?? 1e9) - (priceOf(b) ?? 1e9)], high: ['Price, high to low', (a, b) => (priceOf(b) ?? -1) - (priceOf(a) ?? -1)],
  rating: ['Best rated', (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.reviews - a.reviews], title: ['Title', (a, b) => a.title.localeCompare(b.title, 'hi')],
}

const Rating = ({ b, className }: { b: Book; className?: string }) => b.rating ? <span className={cn('t-small inline-flex items-center gap-1 text-soft', className)}><Star className="size-4 fill-flame text-flame" aria-hidden /><span className="sr-only">Rated </span><strong className="font-semibold text-strong">{b.rating}</strong><span className="sr-only"> out of 5</span><span>({b.reviews})</span></span> : null
const Badge = ({ b, className }: { b: Book; className?: string }) => { const off = offOf(b); return off || b.best === 1 ? <span className={cn('flex flex-col items-start gap-1.5', className)}>{off > 0 && <span className="t-small rounded-[3px] bg-[#c0341d] px-2 py-0.5 font-semibold text-white">{off}% off</span>}{b.best === 1 && <span className="t-small rounded-[3px] bg-flame px-2 py-0.5 font-semibold text-deep">Best seller</span>}</span> : null }

/** What a visitor can do with a book right here: put it in the cart, change the count, or ask about it. */
function Actions({ b, info, wide }: { b: Book; info: Info; wide?: boolean }) {
  const items = useCart(), router = useRouter(), sale = forSale(b), open = info.shop.enabled, format = sale.print ? 'print' as const : 'ebook' as const, line = items.find((x) => x.book_id === b.id && x.format === format), url = itemUrl('books', b)
  const add = (f: 'print' | 'ebook') => { cart.add(b.id, f); track('add_to_cart', { label: `${b.title}${f === 'ebook' ? ' (eBook)' : ''}` }); const it = bookItem(b, f); gaEvent('add_to_cart', { ...worth(it), items: [it] }) }
  if (!open || (!sale.print && !sale.ebook)) { const s = stateOf(b); return s === 'gone' ? null : <Link href={`${url}#enquire`} className="btn btn-sm btn-outline w-full">{s === 'soon' ? 'Tell me when it is out' : info.labels.enquire}</Link> }
  return <div className="grid gap-2">
    {!line ? <div className={wide ? 'grid gap-2' : 'flex flex-wrap gap-2'}><button type="button" onClick={() => { add(format); openCart(b.id) }} aria-label={`${info.labels.add_to_cart}: ${b.title}`} className="btn btn-sm btn-flame flex-[1_1_8.5rem]"><ShoppingCart className="size-[1.1em]" aria-hidden />{info.labels.add_to_cart}</button><button type="button" onClick={() => { add(format); router.push('/checkout') }} aria-label={`${info.labels.buy_now}: ${b.title}`} className="btn btn-sm btn-outline flex-[1_1_6rem]">{info.labels.buy_now}</button></div>
      : <div className={cn('flex flex-wrap items-center gap-2', wide && 'flex-col items-stretch')}>{format === 'print' ? <Stepper label={`Copies of ${b.title}`} value={line.qty} max={info.shop.max_qty || 10} onChange={(n) => cart.set(b.id, format, n)} /> : <span className="inline-flex items-center gap-1.5 font-semibold text-[#17683a]"><Check className="size-5" aria-hidden />In your cart</span>}<button type="button" onClick={() => cart.set(b.id, format, 0)} className="t-small cursor-pointer px-1 py-2 text-soft underline hover:text-strong">Remove</button></div>}
    {sale.print && sale.ebook && <button type="button" onClick={() => { add('ebook'); openCart(b.id) }} disabled={items.some((x) => x.book_id === b.id && x.format === 'ebook')} className="t-small cursor-pointer text-left font-semibold text-mark underline-offset-4 hover:underline disabled:cursor-default disabled:text-soft disabled:no-underline">{items.some((x) => x.book_id === b.id && x.format === 'ebook') ? 'eBook is in your cart' : `Add the eBook, ${money(ebookPrice(b)!)}`}</button>}
  </div>
}
function Card({ b, info, rows, onView }: { b: Book; info: Info; rows: boolean; onView: () => void }) {
  const url = itemUrl('books', b), view = <button type="button" onClick={onView} aria-label={`Quick view: ${b.title}`} title="Quick view" className="grid size-11 cursor-pointer place-items-center rounded-full bg-surface text-strong shadow-[0_6px_18px_-8px_rgb(0_20_51/.55)] transition-transform hover:scale-110"><Eye className="size-5" aria-hidden /></button>
  if (rows) return <article className="grid grid-cols-[6.5rem_1fr] gap-x-6 gap-y-5 border-b border-line py-7 @2xl:grid-cols-[8.5rem_1fr_13rem] @2xl:gap-x-8">
    <div className="relative self-start"><Link href={url} tabIndex={-1} aria-hidden><BookCover book={b} fly={url} sizes="140px" className="text-[.62rem]" /></Link><Badge b={b} className="absolute top-2 left-2" /></div>
    <div className="min-w-0">{b.category_name && <p lang="hi" className="t-small text-mark">{b.category_name}</p>}<h3 lang="hi" className="t-3"><Link href={url} className="hover-line">{b.title}</Link></h3>{b.subtitle && <p lang="hi" className="text-soft">{b.subtitle}</p>}<Rating b={b} className="mt-1.5" />{b.about && <p lang="hi" className="mt-2.5 line-clamp-3 max-w-[62ch]">{b.about}</p>}<p className="t-small mt-2.5 text-soft">{[b.language, b.pages && `${b.pages} pages`, b.binding, b.publisher].filter(Boolean).join('  ·  ')}</p></div>
    <div className="col-span-2 grid content-start gap-3 @2xl:col-span-1"><p className="text-[1.15em]"><Price book={b} labels={info.labels} /></p><Actions b={b} info={info} wide /><div className="flex gap-2">{view}<SaveButton id={b.id} title={b.title} /></div></div>
  </article>
  return <article className="group flex h-full flex-col">
    <div className="relative"><Link href={url} tabIndex={-1} aria-hidden><BookCover book={b} fly={url} sizes="(max-width: 700px) 45vw, 280px" className="transition-transform duration-500 ease-out group-hover:-translate-y-1" /></Link><Badge b={b} className="absolute top-2.5 left-2.5" /><span className="absolute right-2 bottom-2 flex flex-col gap-2 transition-opacity @3xl:opacity-0 @3xl:group-focus-within:opacity-100 @3xl:group-hover:opacity-100"><SaveButton id={b.id} title={b.title} />{view}</span></div>
    {b.category_name && <p lang="hi" className="t-small mt-4 text-mark">{b.category_name}</p>}<h3 lang="hi" className={cn('t-3', !b.category_name && 'mt-4')}><Link href={url} className="hover-line">{b.title}</Link></h3>{b.subtitle && <p lang="hi" className="t-small line-clamp-2 text-soft">{b.subtitle}</p>}<Rating b={b} className="mt-1" />
    <div className="mt-auto grid gap-3 pt-3"><p><Price book={b} labels={info.labels} /></p><Actions b={b} info={info} /></div>
  </article>
}
const facts = (b: Book) => ([['Author', b.author], ['Publisher', b.publisher], ['Published', b.publication_year], ['Language', b.language], ['Pages', b.pages], ['Binding', b.binding], ['ISBN', b.isbn]] as [string, string | number | null][]).filter(([, v]) => v)
function QuickView({ b, info, onClose }: { b: Book; info: Info; onClose: () => void }) {
  const sale = forSale(b), pics = [b.cover, ...(b.gallery ?? [])].filter((x, i, a): x is string => !!x && a.indexOf(x) === i), [pic, setPic] = useState(0), s = stateOf(b)
  return <Dialog.Root open onOpenChange={(o) => { if (!o) onClose() }}><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-[70] bg-[#001433]/70" /><Dialog.Content aria-describedby={undefined} className="site animate-in @container fixed top-1/2 left-1/2 z-[71] max-h-[92dvh] w-[min(60rem,calc(100vw-1.5rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-site !bg-paper shadow-2xl outline-none"><Recede />
    <Dialog.Close aria-label="Close" className="absolute top-2 right-2 z-10 grid size-11 cursor-pointer place-items-center rounded-full bg-paper text-strong hover:bg-cream"><X className="size-6" /></Dialog.Close>
    <div className="grid gap-x-10 gap-y-7 p-6 @2xl:grid-cols-[17rem_1fr] @2xl:p-9">
      <div className="mx-auto w-44 @2xl:w-full">{pic === 0 || !pics[pic] ? <BookCover book={b} sizes="280px" /> : <Img src={pics[pic]} alt={`${b.title}, picture ${pic + 1}`} sizes="280px" className="w-full rounded-[3px]" />}{pics.length > 1 && <div className="mt-3 flex flex-wrap gap-2">{pics.map((x, i) => <button key={x} type="button" aria-label={`Picture ${i + 1}`} aria-pressed={pic === i} onClick={() => setPic(i)} className={cn('relative h-16 w-12 cursor-pointer overflow-hidden rounded-[3px] border-2', pic === i ? 'border-flame' : 'border-line')}><Img src={x} alt="" sizes="60px" fit="cover" /></button>)}</div>}</div>
      <div className="min-w-0">{b.category_name && <p lang="hi" className="text-mark">{b.category_name}</p>}<Dialog.Title lang="hi" className="t-2 pr-8">{b.title}</Dialog.Title>{b.subtitle && <p lang="hi" className="mt-1 text-[1.1em] text-soft">{b.subtitle}</p>}<Rating b={b} className="mt-2" /><p className="mt-4 text-[1.4em]"><Price book={b} labels={info.labels} /></p>
        {b.about && <p lang="hi" className="mt-4">{b.about}</p>}
        <div className="mt-6">{info.shop.enabled && (sale.print || sale.ebook) ? <BuyBox book={b} labels={info.labels} max={info.shop.max_qty || 10} /> : s === 'gone' ? <p className="font-semibold text-soft">{STATE.gone}</p> : <Link href={`${itemUrl('books', b)}#enquire`} className="btn btn-flame">{s === 'soon' ? 'Tell me when it is out' : info.labels.enquire}</Link>}</div>
        {facts(b).length > 0 && <dl className="t-small mt-7 grid gap-x-8 border-t border-line @xl:grid-cols-2">{facts(b).map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-line py-1.5"><dt className="text-soft">{k}</dt><dd lang="hi" className="text-right font-semibold text-strong">{v}</dd></div>)}</dl>}
        <div className="mt-6 flex flex-wrap items-center gap-3"><SaveButton id={b.id} title={b.title} label className="btn-sm" />{b.sample_url && <a href={b.sample_url} target="_blank" rel="noopener" className="btn btn-sm btn-outline"><FileDown className="size-[1.1em]" aria-hidden />Read a sample</a>}<Link href={itemUrl('books', b)} className="link-line ml-1 inline-flex items-center gap-1.5 font-semibold text-strong">All details<ArrowRight className="size-4" aria-hidden /></Link></div>
      </div>
    </div>
  </Dialog.Content></Dialog.Portal></Dialog.Root>
}

type Choice = [value: string, label: string, count: number]
const Options = ({ title, name, value, items, onPick, hindi }: { title: string; name: string; value: string; items: Choice[]; onPick: (v: string) => void; hindi?: boolean }) => items.length < 2 && !value ? null : <fieldset className="border-t border-line pt-4 pb-5"><legend className="float-left mb-2 w-full font-semibold text-strong">{title}</legend><div className="clear-both grid gap-0.5">{items.map(([v, l, n]) => <label key={v} className={cn('flex cursor-pointer items-center gap-2.5 py-1.5', !n && value !== v && 'opacity-50')}><input type="checkbox" name={name} checked={value === v} onChange={() => onPick(value === v ? '' : v)} className="size-[1.15em] shrink-0 accent-(--c-navy)" /><span lang={hindi ? 'hi' : undefined} className="min-w-0 flex-1">{l}</span><span className="t-small text-soft tabular-nums">{n}</span></label>)}</div></fieldset>

export function Store({ data, info, options: o, editing }: { data: ShopData; info: Info; options: StoreOptions; editing?: boolean }) {
  const sp = useSearchParams(), all = data.books, mine = saved.use(), seen = recent.use(), items = useCart()
  const f = useMemo(() => editing ? NONE : { ...NONE, ...Object.fromEntries(KEYS.map((k) => [k, (sp.get(k) ?? '').slice(0, 120)])) } as F, [sp, editing]), sort = editing ? '' : sp.get('sort') ?? '', rows = !editing && sp.get('view') === 'rows'
  const [q, setQ] = useState(f.q), [view, setView] = useState<number | null>(null), [open, setOpen] = useState(false), step = Math.max(3, Number(o.limit) || 12), [show, setShow] = useState(step), timer = useRef<ReturnType<typeof setTimeout>>(undefined), typed = useRef(f.q), top = useRef<HTMLDivElement>(null)
  // The filters live in the address, so a filtered shop can be shared and the back button works.
  const put = (change: Record<string, string>) => { if (editing) return; const n = new URLSearchParams(window.location.search); for (const [k, v] of Object.entries(change)) if (v) n.set(k, v); else n.delete(k); n.delete('preview'); window.history.replaceState(null, '', `${window.location.pathname}${n.size ? `?${n}` : ''}`); setShow(step) }
  useEffect(() => { if (f.q !== typed.current) { typed.current = f.q; setQ(f.q) } }, [f.q])
  useEffect(() => () => clearTimeout(timer.current), [])
  const search = (v: string) => { setQ(v); clearTimeout(timer.current); timer.current = setTimeout(() => { typed.current = v.trim(); put({ q: v.trim() }) }, 220) }
  const now = useDeferredValue(f), list = useMemo(() => { const l = all.filter((b) => passes(b, now, mine)), by = SORTS[sort]?.[1], rank = { in: 0, out: 1, ask: 2, soon: 3, gone: 4 }; return [...l].sort(by ?? ((a, b) => rank[stateOf(a)] - rank[stateOf(b)])) }, [all, now, sort, mine])
  const count = (key: Key, test: (b: Book) => boolean) => all.filter((b) => passes(b, f, mine, key) && test(b)).length
  const uniq = (get: (b: Book) => string | null | undefined) => [...new Set(all.map(get).filter((x): x is string => !!x))]
  const cats = uniq((b) => b.category_slug).map((s): Choice => [s, all.find((b) => b.category_slug === s)!.category_name!, count('category', (b) => b.category_slug === s)])
  const prices = all.map((b) => priceOf(b)).filter((x): x is number => x != null), low = Math.floor(Math.min(...prices)), high = Math.ceil(Math.max(...prices)), ebooks = all.some((b) => b.ebook_ready), offers = all.filter((b) => offOf(b)).length, rated = all.some((b) => b.rating)
  const states = (Object.keys(STATE) as State[]).filter((s) => all.some((b) => stateOf(b) === s)), sorts = Object.entries(SORTS).filter(([k]) => k === 'best' ? all.some((b) => b.best) : k === 'rating' ? rated : k === 'low' || k === 'high' ? new Set(prices).size > 1 : true)
  const chips: [Partial<F>, string][] = [...(f.q ? [[{ q: '' }, `“${f.q}”`]] : []), ...(f.category ? [[{ category: '' }, cats.find((c) => c[0] === f.category)?.[1] ?? f.category]] : []), ...(f.format ? [[{ format: '' }, f.format === 'ebook' ? 'eBook' : 'Printed book']] : []), ...(f.stock ? [[{ stock: '' }, STATE[f.stock as State] ?? f.stock]] : []), ...(f.language ? [[{ language: '' }, f.language]] : []), ...(f.min || f.max ? [[{ min: '', max: '' }, f.min && f.max ? `₹${f.min} to ₹${f.max}` : f.min ? `From ₹${f.min}` : `Up to ₹${f.max}`]] : []), ...(f.offer ? [[{ offer: '' }, 'On offer']] : []), ...(f.rating ? [[{ rating: '' }, `${f.rating} stars or more`]] : []), ...(f.saved ? [[{ saved: '' }, 'Saved books']] : [])] as [Partial<F>, string][]
  const clear = () => { setQ(''); typed.current = ''; put(NONE) }, active = chips.length > 0
  const star = o.spotlight !== false && !active && !sort ? all.find((b) => b.id === Number(o.book_id)) ?? all.find((b) => b.featured && stateOf(b) === 'in') ?? null : null, quick = all.find((b) => b.id === view)
  const inCart = items.flatMap((x) => { const b = all.find((y) => y.id === x.book_id), p = b && (x.format === 'ebook' ? ebookPrice(b) : printPrice(b)); return p != null ? [{ n: x.qty, sum: p * x.qty }] : [] }), copies = inCart.reduce((n, x) => n + x.n, 0), sum = inCart.reduce((n, x) => n + x.sum, 0), bar = !editing && copies > 0
  useEffect(() => { document.documentElement.style.setProperty('--cart-bar', bar ? '4.6rem' : '0px'); return () => { document.documentElement.style.removeProperty('--cart-bar') } }, [bar])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (!editing && list.length) gaEvent('view_item_list', { item_list_id: 'shop', item_list_name: 'Shop', items: list.slice(0, step).map((b, index) => ({ ...bookItem(b, firstFormat(b)), index })) }) }, [])
  if (!all.length) return <p className="t-lead border-t border-line pt-8">Books will appear here as soon as they are published.</p>
  const filters = <>
    <Options title="Category" name="category" hindi value={f.category} items={cats} onPick={(v) => put({ category: v })} />
    {ebooks && <Options title="Format" name="format" value={f.format} items={[['print', 'Printed book', count('format', (b) => b.has_print !== false)], ['ebook', 'eBook', count('format', (b) => !!b.ebook_ready)]]} onPick={(v) => put({ format: v })} />}
    <Options title="Availability" name="stock" value={f.stock} items={states.map((s) => [s, STATE[s], count('stock', (b) => stateOf(b) === s)])} onPick={(v) => put({ stock: v })} />
    {(new Set(prices).size > 1 || f.min || f.max) && <fieldset className="border-t border-line pt-4 pb-5"><legend className="float-left mb-2 w-full font-semibold text-strong">Price (₹)</legend><div className="clear-both flex items-center gap-2">{(['min', 'max'] as const).map((k, i) => <input key={k} type="number" inputMode="numeric" min={0} aria-label={k === 'min' ? 'Lowest price' : 'Highest price'} placeholder={String(i ? high : low)} value={f[k]} onChange={(e) => put({ [k]: e.target.value.replace(/\D/g, '').slice(0, 6) })} className="field min-w-0 !min-h-11" />)}</div></fieldset>}
    <Options title="Language" name="language" value={f.language} items={uniq((b) => b.language).map((l) => [l, l, count('language', (b) => b.language === l)])} onPick={(v) => put({ language: v })} />
    {rated && <Options title="Rating" name="rating" value={f.rating} items={['4', '3'].map((r) => [r, `${r} stars or more`, count('rating', (b) => (b.rating ?? 0) >= +r)])} onPick={(v) => put({ rating: v })} />}
    <fieldset className="border-t border-line pt-4 pb-5"><legend className="sr-only">Only</legend>{offers > 0 && <label className="flex cursor-pointer items-center gap-2.5 py-1.5"><input type="checkbox" checked={!!f.offer} onChange={() => put({ offer: f.offer ? '' : '1' })} className="size-[1.15em] accent-(--c-navy)" /><span className="flex-1">On offer</span><span className="t-small text-soft">{count('offer', (b) => offOf(b) > 0)}</span></label>}<label className="flex cursor-pointer items-center gap-2.5 py-1.5"><input type="checkbox" checked={!!f.saved} onChange={() => put({ saved: f.saved ? '' : '1' })} className="size-[1.15em] accent-(--c-navy)" /><span className="flex-1">Saved books</span><span className="t-small text-soft">{count('saved', (b) => mine.includes(b.id))}</span></label></fieldset>
  </>, side = o.show_filters !== false, tool = 'glide-tab grid size-11 cursor-pointer place-items-center text-strong transition-colors aria-pressed:bg-navy aria-pressed:text-cream'
  return (<>
    {star && <section aria-label="Featured book" className="mb-14 grid gap-x-12 gap-y-8 rounded-site bg-cream p-6 @3xl:grid-cols-[15rem_1fr] @3xl:p-10"><Link href={itemUrl('books', star)} tabIndex={-1} aria-hidden className="mx-auto w-40 @3xl:w-full"><BookCover book={star} fly={itemUrl('books', star)} sizes="(max-width: 767px) 160px, 250px" priority /></Link><div className="min-w-0"><p className="flex flex-wrap items-center gap-3 font-semibold text-mark">Featured book<Badge b={star} className="!flex-row" /></p><h2 lang="hi" className="t-2 mt-1.5"><Link href={itemUrl('books', star)} className="hover-line">{star.title}</Link></h2>{star.subtitle && <p lang="hi" className="mt-1 text-[1.1em] text-soft">{star.subtitle}</p>}<Rating b={star} className="mt-2" />{star.about && <p lang="hi" className="mt-4 max-w-[68ch]">{clip(star.about, 300)}</p>}<p className="mt-5 text-[1.45em]"><Price book={star} labels={info.labels} /></p><div className="mt-5">{info.shop.enabled ? <BuyBox book={star} labels={info.labels} max={info.shop.max_qty || 10} /> : <Link href={itemUrl('books', star)} className="btn btn-flame">Open the book</Link>}</div></div></section>}
    {o.show_categories !== false && cats.length > 1 && <div role="group" aria-label="Shop by category" className="scrollbar-none mb-10 grid gap-4 @max-xl:-mx-1 @max-xl:flex @max-xl:snap-x @max-xl:overflow-x-auto @max-xl:p-1 @xl:grid-cols-2 @4xl:grid-cols-3">{cats.map(([slug, name, n]) => { const covers = all.filter((b) => b.category_slug === slug).sort((a, b) => Number(!!b.cover) - Number(!!a.cover)).slice(0, 2), on = f.category === slug; return <button key={slug} type="button" aria-pressed={on} onClick={() => { put({ category: on ? '' : slug }); if (!on) top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }} className={cn('group flex shrink-0 cursor-pointer snap-start items-center gap-5 overflow-hidden rounded-site border p-4 text-left transition-colors @max-xl:p-3 @max-xl:pr-5', on ? 'border-navy bg-navy text-cream' : 'border-line hover:border-strong')}><span className="flex shrink-0 -space-x-6">{covers.map((b) => <span key={b.id} className="block w-12 transition-transform group-hover:-translate-y-1"><BookCover book={b} sizes="60px" className="text-[.3rem]" /></span>)}</span><span className="min-w-0"><span lang="hi" className={cn('block font-heading text-[1.25em] leading-snug', on ? 'text-cream' : 'text-strong')}>{name}</span><span className={cn('t-small', on ? 'text-cream/80' : 'text-soft')}>{n} {n === 1 ? 'book' : 'books'}</span></span></button> })}</div>}
    <div className="@container/shop"><div ref={top} className={cn('grid scroll-mt-28 gap-x-12', side && '@4xl:grid-cols-[15rem_1fr]')}>
      {side && <aside aria-label="Filters" className="hidden self-start @4xl:sticky @4xl:top-28 @4xl:block @4xl:max-h-[calc(100dvh-8rem)] @4xl:overflow-y-auto @4xl:pr-2">{filters}</aside>}
      <div className="@container min-w-0">
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4 pb-4"><label className="relative min-w-[min(100%,15rem)] flex-1 @max-lg:basis-full"><span className="sr-only">Search the shop</span><Search className="absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-soft" aria-hidden /><input type="search" value={q} placeholder="Title, subject or ISBN" onChange={(e) => search(e.target.value)} className="field !pl-11" /></label>
          <select aria-label="Sort by" className="field !w-auto min-w-0 @max-lg:flex-1" value={sort in SORTS ? sort : ''} onChange={(e) => put({ sort: e.target.value })}><option value="">Recommended</option>{sorts.map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
          <span role="group" aria-label="View" className="relative isolate flex overflow-hidden rounded-site border border-line"><GlideMarker className="bg-navy" /><button type="button" aria-label="Grid" aria-pressed={!rows} className={tool} onClick={() => put({ view: '' })}><Grid2x2 className="size-5" /></button><button type="button" aria-label="Rows" aria-pressed={rows} className={tool} onClick={() => put({ view: 'rows' })}><List className="size-5" /></button></span>
          {side && <button type="button" onClick={() => setOpen(true)} className="btn btn-outline !px-4 @4xl/shop:!hidden" data-filters><SlidersHorizontal className="size-[1.1em]" aria-hidden />Filters{active && ` (${chips.length})`}</button>}</div>
        <div className="mb-8 flex flex-wrap items-center gap-2.5"><p role="status" className="mr-2 text-soft"><Roll value={list.length} /> {list.length === 1 ? 'book' : 'books'}</p>{chips.map(([off, label]) => <button key={label} type="button" onClick={() => { if ('q' in off) { setQ(''); typed.current = '' } put(off as Record<string, string>) }} aria-label={`Remove filter: ${label}`} className="t-small inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface py-1.5 pr-2.5 pl-3.5 text-strong hover:border-strong"><span lang="hi">{label}</span><X className="size-4" aria-hidden /></button>)}{active && <button type="button" onClick={clear} className="t-small cursor-pointer px-1 py-1.5 font-semibold text-mark underline-offset-4 hover:underline">Clear all</button>}</div>
        {!list.length ? <div className="grid justify-items-start gap-5 border-t border-line pt-8"><p className="t-lead">{f.saved && !mine.length ? 'You have not saved a book yet. Press the heart on a book to keep it here.' : 'No book matches these filters.'}</p><button type="button" onClick={clear} className="btn btn-navy">Show all books</button></div>
          : <ul className={rows ? 'border-t border-line' : cn('grid grid-cols-2 gap-x-5 gap-y-12 @lg:gap-x-8 @2xl:grid-cols-3', (!side || Number(o.columns) === 4) && '@5xl:grid-cols-4')}>{list.slice(0, show).map((b) => <li key={b.id}><Card b={b} info={info} rows={rows} onView={() => setView(b.id)} /></li>)}</ul>}
        {list.length > show && <div className="mt-12 text-center"><button type="button" onClick={() => setShow(show + step)} className="btn btn-outline">Show more books ({list.length - show})</button></div>}
      </div>
    </div></div>
    {o.show_recent !== false && !active && seen.some((id) => all.some((b) => b.id === id)) && <section aria-label="Recently viewed" className="mt-18 border-t border-line pt-8"><h2 className="t-3 mb-6">Recently viewed</h2><ul className="grid grid-cols-3 gap-x-5 gap-y-8 @2xl:grid-cols-4 @4xl:grid-cols-6">{seen.flatMap((id) => all.find((b) => b.id === id) ?? []).slice(0, 6).map((b) => <li key={b.id}><Link href={itemUrl('books', b)} className="group block"><BookCover book={b} fly={itemUrl('books', b)} sizes="170px" className="text-[.62rem] transition-transform group-hover:-translate-y-1" /><span lang="hi" className="t-small mt-3 line-clamp-2 font-semibold text-strong">{b.title}</span><span className="t-small"><Price book={b} labels={info.labels} /></span></Link></li>)}</ul></section>}
    {o.show_info !== false && <Help data={data} info={info} />}
    {quick && <QuickView key={quick.id} b={quick} info={info} onClose={() => setView(null)} />}
    <Dialog.Root open={open} onOpenChange={setOpen}><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-[60] bg-[#001433]/60" /><Dialog.Content aria-describedby={undefined} className="site data-[state=open]:animate-in fixed inset-y-0 left-0 z-[61] flex w-[min(22rem,88vw)] flex-col !bg-paper outline-none"><Recede /><div className="flex items-center justify-between px-5 py-3"><Dialog.Title className="t-3">Filters</Dialog.Title><Dialog.Close aria-label="Close" className="grid size-11 cursor-pointer place-items-center rounded-full text-strong hover:bg-cream"><X className="size-6" /></Dialog.Close></div><div className="flex-1 overflow-y-auto px-5">{filters}</div><div className="flex gap-2 border-t border-line p-4">{active && <button type="button" onClick={clear} className="btn btn-outline">Clear</button>}<button type="button" onClick={() => setOpen(false)} className="btn btn-flame flex-1">Show {list.length} {list.length === 1 ? 'book' : 'books'}</button></div></Dialog.Content></Dialog.Portal></Dialog.Root>
    {bar && <div role="region" aria-label="Your cart" className="no-print not-embedded animate-in fixed inset-x-0 bottom-(--phone-bar) z-[44] border-t border-line bg-paper shadow-[0_-14px_34px_-22px_rgb(0_20_51/.7)]"><div className="wrap flex min-h-[4.6rem] items-center gap-3 py-2.5"><ShoppingCart className="size-6 shrink-0 text-mark max-sm:hidden" aria-hidden /><p className="min-w-0 flex-1 leading-snug"><strong className="text-strong tabular-nums"><Roll value={money(sum)} /></strong><span className="t-small block text-soft">{copies} {copies === 1 ? 'book' : 'books'} in your cart</span></p><Link href="/cart" className="btn btn-sm btn-outline">View cart</Link><Link href="/checkout" className="btn btn-sm btn-flame">Checkout</Link></div></div>}
  </>)
}
/** Delivery, payment, returns and help, from what is filled in under Bookshop and Settings. Nothing is claimed that is not set there. */
function Box({ icon: I, title, children }: { icon: typeof Truck; title: string; children: ReactNode }) { return <div><I className="size-7 text-mark" aria-hidden /><h3 className="t-3 mt-3 mb-2">{title}</h3><div className="grid gap-1.5">{children}</div></div> }
function Help({ data, info }: { data: ShopData; info: Info }) {
  const { zones, methods, returns } = data, one = data.books.find((b) => forSale(b).print), c = info.contact, plain = zones.length === 1 && zones[0].everywhere
  return <section aria-label="Delivery, payment and help" className="mt-18 border-t border-line pt-10"><div className="grid gap-x-12 gap-y-10 @2xl:grid-cols-2 @5xl:grid-cols-4">
    {zones.length > 0 && <Box icon={Truck} title="Delivery">{zones.map((z) => <p key={z.name}><strong className="text-strong">{z.name}</strong>{z.rate > 0 && `: ${money(z.rate)}${z.extra > 0 ? `, then ${money(z.extra)} for each further book` : ''}`}{z.free_over != null && z.rate > 0 && `. Free from ${money(z.free_over)}`}{z.eta && <span className="t-small block text-soft">{z.eta}</span>}</p>)}<p className="t-small text-soft">The exact charge is shown before you pay.</p></Box>}
    {methods.length > 0 && <Box icon={CreditCard} title="Payment">{methods.map((m) => <p key={m.id}>{m.label}{m.fee > 0 && ` (+ ${money(m.fee)})`}</p>)}</Box>}
    {(info.shop.policy || returns) && <Box icon={RotateCcw} title="Returns">{info.shop.policy && <p>{info.shop.policy}</p>}{returns && <Link href="/refunds" className="link-line justify-self-start font-semibold text-strong">Refunds and cancellation</Link>}</Box>}
    <Box icon={PackageSearch} title="Your order"><Link href="/track-order" className="link-line justify-self-start font-semibold text-strong">Track an order</Link><Link href="/shop?saved=1" className="link-line inline-flex items-center gap-1.5 justify-self-start font-semibold text-strong"><Heart className="size-4" aria-hidden />Saved books</Link></Box>
    <Box icon={Headset} title="Help">{c.email && <a href={`mailto:${c.email}`} className="link-line justify-self-start break-all">{c.email}</a>}<Link href="/contact" className="link-line justify-self-start font-semibold text-strong">Write to us</Link></Box>
  </div>{one && !plain && zones.length > 0 && <div className="mt-10 max-w-xl"><DeliveryCheck bookId={one.id} /></div>}</section>
}
