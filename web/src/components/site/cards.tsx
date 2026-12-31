import Link from 'next/link'
import { CalendarDays, Headphones, MapPin, Play } from 'lucide-react'
import type { Item } from '@/lib/types'
import { thumbnail } from '@/lib/media'
import { clip, cn, dateHi, money, toDate } from '@/lib/utils'
import { itemUrl } from '@/lib/urls'
import { Ride } from '../fx/fly'
import { PictureVeil } from '../fx/handoff'
import { Img } from './img'
import { Graticule, Nib } from './art'

type Labels = Record<string, string>
const when = (r: string, i: Item) => dateHi(['events', 'activities'].includes(r) ? i.starts_at : i.published_at)

/** "हम हिंदुस्तानी, U.S.A. · 1 नवंबर 2019", like the dateline of a report. */
export function Dateline({ resource, item, className }: { resource: string; item: Item; className?: string }) {
  const parts = [item.publication || item.outlet || item.venue || item.category_name, when(resource, item), item.duration].filter(Boolean)
  return parts.length ? <p lang="hi" className={cn('t-small text-soft', className)}>{parts.join('  ·  ')}</p> : null
}

/** Cover, or a typeset one for books that have no photograph yet. */
export function BookCover({ book, sizes = '280px', className, priority, fly, land }: { book: Pick<Item, 'title' | 'subtitle' | 'cover'>; sizes?: string; className?: string; priority?: boolean; /** Travels to this page when it is opened. */ fly?: string; /** The page on which it arrives. */ land?: string }) {
  return (
    <Ride fly={fly} land={land} className={cn('relative block aspect-[2/3] w-full overflow-hidden rounded-[2px_4px_4px_2px] bg-navy shadow-[0_1px_2px_rgb(0_20_51/.3),0_18px_36px_-16px_rgb(0_20_51/.55)] after:pointer-events-none after:absolute after:inset-0 after:bg-[linear-gradient(90deg,rgb(0_0_0/.28)_0,rgb(255_255_255/.2)_2.5%,rgb(0_0_0/.14)_4.5%,transparent_9%)]', className)}>
      {book.cover && !priority && <PictureVeil />}{book.cover ? <Img src={book.cover} alt={`Cover: ${book.title}`} sizes={sizes} fit="cover" priority={priority} /> : (
        <span data-tone="dark" className="absolute inset-0 flex flex-col justify-between bg-navy p-[11%] text-cream">
          <Graticule ring={false} className="absolute -right-1/3 -bottom-1/4 w-[120%] text-gold/45" />
          <Nib className="h-7 w-5 text-flame" />
          <span className="relative"><span lang="hi" className="block font-heading text-[1.45em] leading-snug">{book.title}</span>{book.subtitle && <span lang="hi" className="mt-1.5 block text-[.85em] opacity-80">{book.subtitle}</span>}</span>
          <span lang="hi" className="relative text-[.85em] text-gold">मनोज ज्वाला</span>
        </span>
      )}
    </Ride>
  )
}
export function Price({ book, labels, className }: { book: Item; labels: Labels; className?: string }) {
  // An eBook is the price to show when there is no printed copy, or none for sale.
  if (book.ebook_ready && (book.has_print === false || book.availability !== 'available' || book.price == null || book.in_stock === false)) return <span className={cn('font-semibold text-strong', className)}>{book.ebook_sale_price ? <>{money(book.ebook_sale_price)} <s className="ml-1 font-normal text-soft">{money(book.ebook_price)}</s></> : money(book.ebook_price)}<span className="ml-2 font-normal text-soft">eBook</span></span>
  if (book.availability === 'forthcoming') return <span className={cn('font-semibold text-mark', className)}>{labels.forthcoming}</span>
  if (book.availability === 'out_of_print') return <span className={cn('text-soft', className)}>Out of print</span>
  if (book.price === null || book.price === undefined) return <span className={cn('text-soft', className)}>{labels.price_on_enquiry}</span>
  return <span className={cn('font-semibold text-strong', className)}>{book.sale_price ? <>{money(book.sale_price)} <s className="ml-1 font-normal text-soft">{money(book.price)}</s></> : money(book.price)}{book.availability === 'available' && book.in_stock === false && <span className="ml-2 font-normal text-soft">Out of stock</span>}</span>
}
export function BookCard({ book, labels, sizes }: { book: Item; labels: Labels; sizes?: string }) {
  return (
    <article className="group relative flex h-full flex-col">
      <BookCover book={book} sizes={sizes} fly={itemUrl('books', book)} className="transition-transform duration-500 ease-out group-hover:-translate-y-1.5" />
      <h3 lang="hi" className="t-3 mt-5"><Link href={itemUrl('books', book)} className="hover-line after:absolute after:inset-0">{book.title}</Link></h3>
      {book.subtitle && <p lang="hi" className="t-small mt-0.5 line-clamp-2 text-soft">{book.subtitle}</p>}
      <p className="mt-auto pt-2"><Price book={book} labels={labels} />{book.ebook_ready && book.has_print !== false && book.availability === 'available' && book.price != null && book.in_stock !== false && <span className="t-small block text-soft">eBook {money(book.ebook_sale_price || book.ebook_price)}</span>}</p>
    </article>
  )
}

function Thumb({ resource, item, sizes, className, priority }: { resource: string; item: Item; sizes?: string; className?: string; priority?: boolean }) {
  const src = thumbnail(item)
  const play = resource === 'videos' || (resource === 'interviews' && item.embed_url)
  return (
    <Ride fly={itemUrl(resource, item)} className={cn('relative block aspect-[3/2] overflow-hidden rounded-site bg-navy', className)}>
      {src && !priority && <PictureVeil />}{src ? <Img src={src} sizes={sizes} fit="cover" priority={priority} pos={item.clipping && !item.cover ? '50% 0' : '50% 28%'} className="transition-transform duration-700 ease-out group-hover:scale-[1.035]" />
        : <span className="absolute inset-0 grid place-items-center text-gold"><Graticule className="absolute w-[85%] opacity-40" />{resource === 'podcasts' ? <Headphones className="size-9 text-flame" /> : <Nib className="h-12 w-8 text-flame" />}</span>}
      {play && <span className="absolute bottom-3 left-3 grid size-12 place-items-center rounded-full bg-flame text-deep"><Play className="ml-0.5 size-5 fill-current" aria-hidden /></span>}
    </Ride>
  )
}

export function ItemCard({ resource, item, sizes }: { resource: string; item: Item; sizes?: string }) {
  return (
    <article className="tile group relative flex h-full flex-col">
      <Thumb resource={resource} item={item} sizes={sizes} />
      <Dateline resource={resource} item={item} className="mt-4" />
      <h3 lang="hi" className="t-3 mt-1"><Link href={itemUrl(resource, item)} className="hover-line after:absolute after:inset-0">{item.title}</Link></h3>
      {item.excerpt && <p lang="hi" className="t-small mt-2 line-clamp-3 text-soft">{item.excerpt}</p>}
    </article>
  )
}
/** Wide row used on index pages. */
export function ItemRow({ resource, item }: { resource: string; item: Item }) {
  return (
    <article className="group relative grid gap-x-9 gap-y-4 border-t border-line py-7 first:border-0 first:pt-0 @2xl:grid-cols-[minmax(0,17rem)_1fr]">
      <Thumb resource={resource} item={item} sizes="(max-width: 700px) 92vw, 280px" />
      <div className="self-center">
        <Dateline resource={resource} item={item} />
        <h3 lang="hi" className="t-2 mt-1 !text-[clamp(1.35rem,1.1rem+1cqw,1.9rem)]"><Link href={itemUrl(resource, item)} className="hover-line after:absolute after:inset-0">{item.title}</Link></h3>
        {item.excerpt && <p lang="hi" className="mt-2.5 line-clamp-3 max-w-[68ch] text-soft">{item.excerpt}</p>}
      </div>
    </article>
  )
}
/** Text-only row for the column beside a lead story. */
export const ItemLine = ({ resource, item }: { resource: string; item: Item }) => (
  <article className="group relative border-t border-line py-5 first:border-0 first:pt-0 last:pb-0">
    <Dateline resource={resource} item={item} />
    <h3 lang="hi" className="t-3 mt-1"><Link href={itemUrl(resource, item)} className="hover-line after:absolute after:inset-0">{item.title}</Link></h3>
    {item.excerpt && <p lang="hi" className="t-small mt-1.5 line-clamp-2 text-soft">{item.excerpt}</p>}
  </article>
)
export const LeadStory = ({ resource, item }: { resource: string; item: Item }) => (
  <article className="group relative">
    <Thumb resource={resource} item={item} sizes="(max-width: 900px) 92vw, 700px" className="aspect-[16/10]" />
    <Dateline resource={resource} item={item} className="mt-5" />
    <h3 lang="hi" className="t-2 mt-1.5"><Link href={itemUrl(resource, item)} className="hover-line after:absolute after:inset-0">{item.title}</Link></h3>
    {item.excerpt && <p lang="hi" className="mt-3 max-w-[62ch] text-soft">{clip(item.excerpt, 260)}</p>}
  </article>
)
/** Large event card with a calendar-style date. */
export function EventFeature({ resource, item, flip, sheet }: { resource: string; item: Item; flip?: boolean; /** Stands on a sheet of its own. */ sheet?: boolean }) {
  const d = item.starts_at ? toDate(item.starts_at) : null
  const part = (o: Intl.DateTimeFormatOptions) => d ? new Intl.DateTimeFormat('hi-IN-u-nu-latn', { ...o, timeZone: 'Asia/Kolkata' }).format(d) : ''
  const place = [item.venue, item.city].filter(Boolean).join(', ')
  return (
    <article className={cn('group relative grid items-center gap-x-12 gap-y-6 @3xl:grid-cols-12', !sheet && 'border-t border-line py-9 first:border-0 first:pt-0 last:pb-0')}>
      <div className={cn('@3xl:col-span-7', flip && '@3xl:order-2')}><Thumb resource={resource} item={item} sizes="(max-width: 900px) 92vw, 720px" className={cn('aspect-[16/10]', sheet && '!rounded-none @3xl:aspect-auto @3xl:h-[min(27rem,58vh)]')} /></div>
      <div className={cn('@3xl:col-span-5', sheet && 'px-6 pb-7 @3xl:py-8 @3xl:pr-10 @3xl:pl-0')}>
        {d && <p lang="hi" className="flex items-end gap-3 text-mark"><span className="font-heading text-[3.6em] leading-none">{part({ day: 'numeric' })}</span><span className="pb-1 leading-tight">{part({ month: 'long' })}<br />{part({ year: 'numeric' })}</span></p>}
        {!d && <Dateline resource={resource} item={item} />}
        <h3 lang="hi" className="t-2 mt-4 !text-[clamp(1.4rem,1.1rem+1.2cqw,2.1rem)]"><Link href={itemUrl(resource, item)} className="hover-line after:absolute after:inset-0">{item.title}</Link></h3>
        <div lang="hi" className="t-small mt-3 space-y-1 text-soft">
          {place && <p className="flex gap-2"><MapPin className="mt-1 size-4 shrink-0" aria-hidden />{place}</p>}
          {item.role && <p className="flex gap-2"><CalendarDays className="mt-1 size-4 shrink-0" aria-hidden />भूमिका: {item.role}</p>}
        </div>
        {item.excerpt && <p lang="hi" className={cn('mt-3 text-soft', sheet && 'line-clamp-5')}>{item.excerpt}</p>}
      </div>
    </article>
  )
}
