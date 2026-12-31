'use client'
import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowRight, Check, ChevronDown, Lock, ShoppingCart, TicketPercent, Trash2, X } from 'lucide-react'
import type { Site } from '@/lib/types'
import { cart, useCart } from '@/lib/cart'
import { cn, money } from '@/lib/utils'
import { Stepper } from './buy'
import { BookCover } from './cards'
import { Again, chosenOf, Coupon, Money, Notes, save, saved, Take, useQuote, type CartProps } from './cart-parts'
import { CartBones } from './cart-wait'

const round = 'grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-strong transition-colors hover:bg-cream'
const Head = ({ n, title, close }: { n: number; title: ReactNode; close: ReactNode }) => <div className="flex items-center gap-3 border-b border-line py-2.5 pr-3 pl-5"><ShoppingCart className="size-6 text-mark" strokeWidth={1.9} aria-hidden />{title}{n > 0 && <span className="rounded-full bg-flame px-2.5 text-[.85em] leading-6 font-bold text-deep tabular-nums">{n}</span>}<span className="flex-1" />{close}</div>
const None = () => <div className="grid flex-1 content-center justify-items-center gap-5 px-8 pb-20 text-center"><span className="grid size-24 place-items-center rounded-full bg-cream"><ShoppingCart className="size-10 text-mark" strokeWidth={1.5} aria-hidden /></span><p className="t-lead">Your cart is empty.</p><Link href="/shop" className="btn btn-navy">Browse the shop</Link></div>

/** The lines and the sum, for the drawer on the website and for its picture in the admin. */
export function CartSide({ q, items, busy, error, again, code, onCoupon, shop, design, checkout, added }: CartProps & { added?: number | null }) {
  const [ask, setAsk] = useState(false), coupon = design?.coupon !== false || !!code
  return (<>
    <div className="min-h-44 flex-1 overflow-y-auto overscroll-contain px-5" aria-busy={busy}>
      {(error && !busy) || q.notes.length || q.lines.length < items.length ? <div className="pt-5">{error && !busy && <Again error={error} onClick={again} />}<Notes q={q} /><Take q={q} items={items} busy={busy} error={error} /></div> : null}
      <ul className="divide-y divide-line">{q.lines.map((l) => (
        <li key={l.book_id + l.format} className={cn('relative grid grid-cols-[4.2rem_1fr] gap-x-4 py-5', added === l.book_id && 'cart-new')}>
          <BookCover book={l} sizes="80px" className="text-[.42rem]" />
          <div className="min-w-0"><div className="flex items-start gap-1"><Link lang="hi" href={`/books/${l.slug}`} className="hover-line line-clamp-2 min-w-0 flex-1 text-[1.05em] leading-snug font-semibold text-strong">{l.title}</Link><button type="button" className="-mt-2 -mr-3 grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-soft transition-colors hover:bg-cream hover:text-[#b42318]" aria-label={`Remove ${l.title}`} title="Remove" onClick={() => cart.set(l.book_id, l.format, 0)}><Trash2 className="size-4.5" /></button></div>
            <p className="t-small text-soft">{l.format === 'ebook' ? 'eBook' : 'Printed book'} · {money(l.unit_price)}{l.list_price > l.unit_price && <s className="ml-1.5">{money(l.list_price)}</s>}</p>
            <div className="mt-3 flex items-center justify-between gap-3">{l.format === 'print' ? <Stepper label={`Copies of ${l.title}`} value={Math.min(chosenOf(items, l) ?? l.qty, l.max_qty)} max={l.max_qty} onChange={(n) => cart.set(l.book_id, l.format, n)} /> : <span className="t-small text-soft">One copy</span>}<span className="font-semibold text-strong tabular-nums"><Money n={l.line_total} /></span></div></div>
        </li>))}</ul>
    </div>
    {q.lines.length > 0 && <div className="border-t border-line bg-cream px-5 pt-3 pb-5">
      {coupon && <div className="border-b border-line pb-3">{!ask && !code ? <button type="button" onClick={() => setAsk(true)} className="flex min-h-10 w-full cursor-pointer items-center gap-2.5 font-semibold text-strong"><TicketPercent className="size-5 text-mark" aria-hidden />Have a coupon code?<ChevronDown className="ml-auto size-4" aria-hidden /></button> : <Coupon key={code} className="pt-1" applied={code} busy={busy} error={q.coupon_error} onApply={onCoupon} />}</div>}
      <dl className="grid grid-cols-[1fr_auto] gap-y-1 py-3">{q.discount > 0 && <><dt>Subtotal</dt><dd className="text-right tabular-nums"><Money n={q.subtotal} /></dd><dt>Discount{q.coupon ? ` (${q.coupon})` : ''}</dt><dd className="text-right tabular-nums">− <Money n={q.discount} /></dd></>}<dt className="text-[1.15em] font-semibold text-strong">Total</dt><dd className="text-right text-[1.3em] leading-tight font-bold text-strong tabular-nums"><Money n={q.total} /></dd></dl>
      <p className="t-small -mt-1 text-soft">{q.needs_shipping && q.zone_missing ? 'Delivery is worked out from your state at checkout.' : ''}{shop.gst_note ? ` ${shop.gst_note}` : ''}</p>
      <Link href="/checkout" className="btn btn-flame mt-3 w-full"><Lock className="size-[1em]" aria-hidden />{checkout}</Link>
      <Link href="/cart" data-full="" className="mt-1.5 flex min-h-11 items-center justify-center gap-1.5 font-semibold text-strong hover:underline">Open the full cart<ArrowRight className="size-4" aria-hidden /></Link>
      {design?.note && <p className="t-small text-center text-soft">{design.note}</p>}
    </div>}
  </>)
}
export function CartPanel({ shop, design, labels, added, onClose }: { shop: Site['shop']; design?: Site['cart']; labels: Record<string, string>; added: number | null; onClose: () => void }) {
  const items = useCart(), [code, setCode] = useState(saved), [turn, setTurn] = useState(0), again = () => setTurn((n) => n + 1), { quote: q, error, busy } = useQuote(items, { coupon: code }, turn)
  return (<>
    <Head n={items.reduce((n, i) => n + i.qty, 0)} title={<Dialog.Title className="t-3">Your cart</Dialog.Title>} close={<Dialog.Close className={round} aria-label="Close the cart" onClick={onClose}><X className="size-6" /></Dialog.Close>} />
    <p role="status" className={added != null && items.length ? 'flex items-center gap-2 bg-[#e6f4ea] px-5 py-2.5 font-semibold text-[#17683a]' : 'sr-only'}>{added != null && items.length ? <><Check className="badge-in size-5" aria-hidden />Added to your cart</> : ''}</p>
    {!items.length ? <None /> : q ? <CartSide q={q} items={items} busy={busy} error={error} again={again} code={code} onCoupon={(c) => { save(c); setCode(c) }} shop={shop} design={design as Site['cart']} checkout={labels.checkout} added={added} /> : <div className="flex-1 px-5 pt-5">{error ? <Again error={error} onClick={again} /> : <><CartBones /><span className="sr-only" role="status">Loading your cart</span></>}</div>}
  </>)
}
/** The drawer as a picture. */
export const CartSample = (p: CartProps) => <><Head n={p.q.lines.reduce((n, l) => n + l.qty, 0)} title={<p className="t-3 font-heading font-bold">Your cart</p>} close={<span className={round}><X className="size-6" aria-hidden /></span>} /><CartSide {...p} /></>
