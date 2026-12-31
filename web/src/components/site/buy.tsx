'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { BookOpen, Check, Minus, Plus, ShoppingCart, TabletSmartphone } from 'lucide-react'
import type { Item } from '@/lib/types'
import { cart, openCart } from '@/lib/cart'
import { track } from '@/lib/client'
import { gaEvent } from '@/lib/google'
import { bookItem, forSale, worth } from '@/lib/shop'
import { cn, money } from '@/lib/utils'
import { Roll } from '../fx/roll'

export function Stepper({ value, max, onChange, label }: { value: number; max: number; onChange: (n: number) => void; label: string }) {
  const b = 'grid size-11 cursor-pointer place-items-center text-strong transition-colors hover:bg-cream disabled:pointer-events-none disabled:opacity-35'
  return <div role="group" aria-label={label} className="inline-flex items-center rounded-site border border-line bg-surface"><button type="button" className={b} disabled={value <= 1} onClick={() => onChange(value - 1)} aria-label="One less"><Minus className="size-4" /></button><output className="grid min-w-8 place-items-center font-semibold tabular-nums"><Roll value={value} /></output><button type="button" className={b} disabled={value >= max} onClick={() => onChange(value + 1)} aria-label="One more"><Plus className="size-4" /></button></div>
}
export function BuyBox({ book, labels, max }: { book: Item; labels: Record<string, string>; max: number }) {
  const { print, ebook } = forSale(book)
  const [format, setFormat] = useState<'print' | 'ebook'>(print ? 'print' : 'ebook'); const [qty, setQty] = useState(1); const [added, setAdded] = useState(false), [times, setTimes] = useState(0)
  const router = useRouter()
  if (!print && !ebook) return null
  const add = () => { cart.add(book.id, format, format === 'ebook' ? 1 : qty); setAdded(true); setTimes((n) => n + 1); track('add_to_cart', { label: `${book.title}${format === 'ebook' ? ' (eBook)' : ''}` }); const it = bookItem(book, format, format === 'ebook' ? 1 : qty); gaEvent('add_to_cart', { ...worth(it), items: [it] }) }
  const choices = [{ id: 'print' as const, on: print, name: 'Printed book', text: 'Sent to your address', now: book.sale_price || book.price, was: book.sale_price ? book.price : null, I: BookOpen }, { id: 'ebook' as const, on: ebook, name: 'eBook', text: 'Download after payment', now: book.ebook_sale_price || book.ebook_price, was: book.ebook_sale_price ? book.ebook_price : null, I: TabletSmartphone }].filter((c) => c.on)
  return (
    <div className="space-y-5">
      <fieldset className="grid max-w-xl gap-2.5 @lg:grid-cols-2"><legend className="mb-2 font-semibold text-strong">Format</legend>{choices.map((c) => <label key={c.id} className={cn('flex cursor-pointer items-center gap-3.5 rounded-site border-[1.5px] px-4 py-3 has-focus-visible:outline-3 has-focus-visible:outline-flame', format === c.id ? 'border-flame bg-cream' : 'border-line')}><input type="radio" name="format" className="sr-only" checked={format === c.id} onChange={() => { setFormat(c.id); setAdded(false) }} /><c.I className="size-6 shrink-0 text-mark" aria-hidden /><span className="min-w-0 flex-1 leading-snug"><span className="block font-semibold text-strong">{c.name}</span><span className="t-small text-soft">{c.text}</span></span><span className="text-right leading-snug"><span className="block font-semibold text-strong">{money(c.now)}</span>{c.was && <s className="t-small text-soft">{money(c.was)}</s>}</span></label>)}</fieldset>
      <div className="flex flex-wrap items-center gap-3.5">
        {format === 'print' && <Stepper label="Copies" value={qty} max={max} onChange={(n) => { setQty(n); setAdded(false) }} />}
        <button type="button" className="btn btn-flame relative isolate" onClick={() => { add(); openCart(book.id) }}>{times > 0 && <span key={times} className="btn-run btn-full" aria-hidden />}{added ? <Check key={`c${times}`} className="badge-in size-[1.1em]" aria-hidden /> : <ShoppingCart className="size-[1.1em]" aria-hidden />}{labels.add_to_cart}</button>
        <button type="button" className="btn btn-outline" onClick={() => { if (!added) add(); router.push('/checkout') }}>{labels.buy_now}</button>
      </div>
      <p role="status" className={cn('flex items-center gap-2', !added && 'sr-only')}>{added && <><Check className="size-5 text-[#1c7c44]" aria-hidden />Added to your cart. <Link href="/cart" className="link-line font-semibold text-strong">View cart</Link></>}</p>
    </div>
  )
}
