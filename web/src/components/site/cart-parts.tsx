'use client'
import Link from 'next/link'
import { useEffect, useState, type ReactNode } from 'react'
import { Trash2 } from 'lucide-react'
import type { CartLine, Quote, Site } from '@/lib/types'
import { publicPost } from '@/lib/client'
import { cart, type CartEntry } from '@/lib/cart'
import { cn, money } from '@/lib/utils'
import { Bone } from '../fx/handoff'
import { HoldButton } from '../fx/hold'
import { Roll } from '../fx/roll'
import { Stepper } from './buy'
import { BookCover } from './cards'

const COUPON = 'mj_coupon'
export const saved = () => { try { return sessionStorage.getItem(COUPON) ?? '' } catch { return '' } }
export const save = (c: string) => { try { if (c) sessionStorage.setItem(COUPON, c); else sessionStorage.removeItem(COUPON) } catch {} }
export type Extra = { coupon?: string; state?: string; pincode?: string; email?: string; method?: string }
/** Prices always come from the server; the browser only remembers which books were chosen. */
export function useQuote(items: CartEntry[], extra: Extra, round = 0) {
  const key = JSON.stringify([items, extra, round]) // another round asks again, although nothing was changed here
  const [got, setGot] = useState<{ key: string; quote: Quote | null; error: string }>({ key: '', quote: null, error: '' })
  useEffect(() => {
    const [list, more] = JSON.parse(key) as [CartEntry[], Extra]
    if (!list.length) return
    let live = true
    const t = setTimeout(() => publicPost<Quote>('/public/cart/quote', { items: list, ...more }).then((quote) => { if (live) setGot({ key, quote, error: '' }) }).catch((e: Error) => { if (live) setGot((g) => ({ key, quote: g.quote, error: e.message })) }), 160)
    return () => { live = false; clearTimeout(t) }
  }, [key])
  return { quote: got.quote, error: got.error, busy: got.key !== key }
}
export const Money = ({ n }: { n: number }) => <Roll value={money(n)} />
export const Row = ({ label, value, strong }: { label: string; value: ReactNode; strong?: boolean }) => <div className={cn('flex justify-between gap-6 py-1.5', strong && 'mt-2 border-t border-line pt-4 text-[1.25em] font-semibold text-strong')}><dt>{label}</dt><dd className="tabular-nums">{value}</dd></div>
/** A price that did not arrive must not take the cart or the filled-in form away. */
export const Again = ({ error, onClick }: { error: string; onClick: () => void }) => <div role="alert" className="mb-6 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-site border border-[#e7b0a7] bg-[#fdeeeb] px-4 py-3 text-[#8a1c10]"><p className="min-w-0 flex-1">{error}</p><button type="button" className="btn btn-sm btn-outline" onClick={onClick}>Try again</button></div>
export function Totals({ q, gst, where }: { q: Quote; gst?: string; /** What is said while the delivery charge is not known. */ where: string }) {
  return <dl className="mt-5"><Row label="Subtotal" value={<Money n={q.subtotal} />} />{q.discount > 0 && <Row label={`Discount${q.coupon ? ` (${q.coupon})` : ''}`} value={<>− <Money n={q.discount} /></>} />}{q.needs_shipping && <Row label="Delivery" value={q.zone_missing ? where : q.shipping ? <Money n={q.shipping} /> : 'Free'} />}<Row label="Total" value={<Money n={q.total} />} strong />{gst && <p className="t-small mt-1 text-soft">{gst}</p>}</dl>
}
/** The cart as the server can deliver it: sold-out books left out, and no more copies than there are. */
export const priced = (q: Quote): CartEntry[] => q.lines.map(({ book_id, format, qty }) => ({ book_id, format, qty }))
export const Notes = ({ q }: { q: Quote }) => q.notes.length ? <ul className="mb-6 space-y-1 rounded-site border border-[#e5c07a] bg-[#fff6e0] px-4 py-3 text-[#6b4400]">{q.notes.map((n) => <li key={n}>{n}</li>)}</ul> : null
export const Empty = () => <div className="grid justify-items-start gap-5 border-t border-line pt-8"><p className="t-lead">Your cart is empty.</p><Link href="/shop" className="btn btn-navy">Browse the shop</Link></div>
export const Outline = () => <div className="grid gap-x-16 gap-y-12 @4xl:grid-cols-[1fr_24rem]"><div className="border-t border-line">{[0, 1].map((i) => <div key={i} className="grid grid-cols-[5rem_1fr] gap-x-5 border-b border-line py-6 @xl:grid-cols-[6rem_1fr_auto]"><Bone className="aspect-[2/3] w-full" /><div className="space-y-3 pt-1"><Bone className="h-6 w-3/5" /><Bone className="h-4 w-2/5" /><Bone className="mt-5 h-11 w-40" /></div><Bone className="h-6 w-16 @max-xl:hidden" /></div>)}</div><div className="self-start bg-cream p-6 @4xl:p-8"><Bone className="h-7 w-2/5" />{[0, 1, 2].map((i) => <div key={i} className="mt-4 flex justify-between"><Bone className="h-5 w-24" /><Bone className="h-5 w-16" /></div>)}<Bone className="mt-7 h-12 w-full" /></div></div>

export function Coupon({ applied, busy, error, onApply, className = 'mt-6' }: { applied: string; busy: boolean; error?: string | null; onApply: (c: string) => void; className?: string }) {
  const [code, setCode] = useState(applied)
  return <form className={className} onSubmit={(e) => { e.preventDefault(); onApply(code.trim().toUpperCase()) }}><label htmlFor="coupon" className="mb-1.5 block font-semibold text-strong">Coupon code</label><div className="flex gap-2"><input id="coupon" className="field min-w-0 flex-1 uppercase" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" /><button className="btn btn-outline">Apply</button></div>{applied && <p role="status" className={cn('mt-1.5 text-[.92em]', busy ? 'text-soft' : error ? 'text-[#b42318]' : 'text-[#1c7c44]')}>{busy ? 'Checking the code…' : error || `${applied} applied.`} <button type="button" className="cursor-pointer underline" onClick={() => { setCode(''); onApply('') }}>Remove</button></p>}</form>
}

export type CartProps = { q: Quote; items: CartEntry[]; busy: boolean; error: string; again: () => void; code: string; onCoupon: (c: string) => void; shop: Site['shop']; design: Site['cart']; checkout: string }
/** What the visitor chose of one line. It may be more than the server can deliver. */
export const chosenOf = (items: CartEntry[], l: CartLine) => items.find((x) => x.book_id === l.book_id && x.format === l.format)?.qty
/** Offers to take over what can really be delivered, where that is not what stands in the cart. */
export const Take = ({ q, items, busy, error }: Pick<CartProps, 'q' | 'items' | 'busy' | 'error'>) => (q.lines.length < items.length || q.lines.some((l) => chosenOf(items, l) !== l.qty)) && !busy && !error ? <button type="button" className="btn btn-sm btn-outline mb-6" onClick={() => cart.replace(priced(q))}>{q.lines.length ? 'Use this cart' : 'Empty the cart'}</button> : null
/** The cart on its own page. The admin shows the same with sample books. */
export function CartSheet({ q, items, busy, error, again, code, onCoupon, shop, design, checkout }: CartProps) {
  return (
    <div className="grid gap-x-16 gap-y-12 @4xl:grid-cols-[1fr_24rem]" aria-busy={busy}>
      <div>{error && !busy && <Again error={error} onClick={again} />}<Notes q={q} /><Take q={q} items={items} busy={busy} error={error} /><ul className="border-t border-line">{q.lines.map((l) => (
        <li key={l.book_id + l.format} className="grid grid-cols-[5rem_1fr] gap-x-5 gap-y-3 border-b border-line py-6 @xl:grid-cols-[6rem_1fr_auto]">
          <BookCover book={l} sizes="100px" className="text-[.5rem]" />
          <div className="min-w-0"><Link lang="hi" href={`/books/${l.slug}`} className="t-3 hover-line text-strong">{l.title}</Link><p className="t-small text-soft">{l.format === 'ebook' ? 'eBook' : 'Printed book'} · {money(l.unit_price)}{l.list_price > l.unit_price && <s className="ml-1.5">{money(l.list_price)}</s>}</p>
            <div className="mt-3 flex items-center gap-3">{l.format === 'print' && <Stepper label={`Copies of ${l.title}`} value={Math.min(chosenOf(items, l) ?? l.qty, l.max_qty)} max={l.max_qty} onChange={(n) => cart.set(l.book_id, l.format, n)} />}<button type="button" className="grid size-11 cursor-pointer place-items-center rounded-full text-soft hover:bg-cream hover:text-[#b42318]" aria-label={`Remove ${l.title}`} onClick={() => cart.set(l.book_id, l.format, 0)}><Trash2 className="size-5" /></button></div></div>
          <p className="col-start-2 font-semibold text-strong tabular-nums @xl:col-start-3"><Money n={l.line_total} /></p>
        </li>))}</ul>{q.lines.length > 1 && <HoldButton hint="Hold to empty the cart" className="btn btn-sm btn-outline mt-6" onConfirm={() => cart.clear()}><Trash2 className="size-[1.05em]" aria-hidden />Empty the cart</HoldButton>}</div>
      <aside className="self-start rounded-site bg-cream p-6 @4xl:sticky @4xl:top-28 @4xl:p-8"><h2 className="t-3">Summary</h2><Totals q={q} gst={shop.gst_note} where="Worked out at checkout" />{q.needs_shipping && q.zone_missing && <p className="t-small text-soft">Delivery is worked out from your state at checkout.</p>}{(design?.coupon !== false || code) && <Coupon key={code} applied={code} busy={busy} error={q.coupon_error} onApply={onCoupon} />}{q.lines.length > 0 && <Link href="/checkout" className="btn btn-flame mt-6 w-full">{checkout}</Link>}{(design?.note || shop.policy) && <p className="t-small mt-4 text-soft">{design?.note || shop.policy}</p>}</aside>
    </div>
  )
}
