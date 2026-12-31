'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Lock } from 'lucide-react'
import type { PayStart, Policy, Site } from '@/lib/types'
import { ApiError, publicPost } from '@/lib/client'
import { cart, useCart } from '@/lib/cart'
import { gaEvent } from '@/lib/google'
import { lineItem } from '@/lib/shop'
import { pay } from '@/lib/pay'
import { STATES } from '@/lib/states'
import { cn, money } from '@/lib/utils'
import { Handoff } from '../fx/handoff'
import { HoldButton } from '../fx/hold'
import { Agree } from './agree'
import { Again, CartSheet, Empty, Notes, Outline, priced, save, saved, Totals, useQuote } from './cart-parts'
import { Field, Notice, Submit, useSend } from './forms'
import { useHydrated } from './header'
import { PhoneInput } from './phone'

export function CartView({ shop, design, checkout }: { shop: Site['shop']; design: Site['cart']; checkout: string }) {
  const ready = useHydrated(), items = useCart(), [coupon, setCoupon] = useState<string | null>(null), [round, setRound] = useState(0), again = () => setRound((n) => n + 1)
  const code = coupon ?? (ready ? saved() : '')
  const { quote: q, error, busy } = useQuote(items, { coupon: code }, round)
  if (ready && !items.length) return <Empty />
  if (ready && !q && error) return <Again error={error} onClick={again} />
  return <Handoff ready={ready && !!q} outline={<Outline />} label="Loading your cart">{q && <CartSheet q={q} items={items} busy={busy} error={error} again={again} code={code} onCoupon={(c) => { save(c); setCoupon(c) }} shop={shop} design={design} checkout={checkout} />}</Handoff>
}

const DRAFT = 'mj_checkout', ATTEMPT = 'mj_attempt'
/** One key for one order. The very same order sent again, because its answer got lost, carries the same key and is not made twice. */
function attempt(body: string) {
  try { const was = JSON.parse(sessionStorage.getItem(ATTEMPT) ?? 'null') as { key: string; body: string } | null; if (was?.body === body) return was.key } catch {}
  const h = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join(''), key = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
  try { sessionStorage.setItem(ATTEMPT, JSON.stringify({ key, body })) } catch {}
  return key
}
const settled = () => { try { sessionStorage.removeItem(ATTEMPT) } catch {} }
type Person = { name: string; email: string; phone: string; line1: string; line2: string; city: string; state: string; pincode: string; note: string }
const BLANK: Person = { name: '', email: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '', note: '' }
export function CheckoutView({ shop, siteName, policies }: { shop: Site['shop']; siteName: string; policies?: Policy[] }) {
  const ready = useHydrated()
  return ready ? <Checkout shop={shop} siteName={siteName} policies={policies} /> : <Outline />
}
function Checkout({ shop, siteName, policies }: { shop: Site['shop']; siteName: string; policies?: Policy[] }) {
  const items = useCart(), send = useSend(), form = useRef<HTMLFormElement>(null), begun = useRef(false)
  const [p, setP] = useState<Person>(() => { try { return { ...BLANK, ...JSON.parse(sessionStorage.getItem(DRAFT) ?? '{}') } } catch { return BLANK } })
  const [method, setMethod] = useState(''); const [coupon, setCoupon] = useState(saved); const [going, setGoing] = useState(false), [round, setRound] = useState(0)
  const { quote: q, error, busy } = useQuote(items, { coupon, state: p.state, pincode: p.pincode.length === 6 ? p.pincode : '', email: /\S+@\S+\.\S+/.test(p.email) ? p.email : '', method }, round)
  useEffect(() => { try { sessionStorage.setItem(DRAFT, JSON.stringify(p)) } catch {} }, [p])
  useEffect(() => { if (q?.lines.length && !begun.current) { begun.current = true; gaEvent('begin_checkout', { currency: 'INR', value: q.subtotal - q.discount, ...(q.coupon ? { coupon: q.coupon } : {}), items: q.lines.map(lineItem) }) } }, [q])
  if (going) return <p className="border-t border-line pt-8" role="status">Opening your order…</p>
  if (!items.length) return <Empty />
  if (!q) return error ? <Again error={error} onClick={() => setRound((n) => n + 1)} /> : <Outline />
  if (!q.lines.length) return <div><Notes q={q} /><Link href="/cart" className="btn btn-navy">Open the cart</Link></div>
  const chosen = q.methods.some((m) => m.id === method) ? method : q.methods[0]?.id ?? ''
  if (chosen !== method) setMethod(chosen) // the price is asked for the method that is really chosen, with its fee
  const online = chosen === 'razorpay' || chosen === 'cashfree' // the payment window asks once more by itself
  const put = (k: keyof Person) => ({ value: p[k], onChange: (e: { target: { value: string } }) => setP({ ...p, [k]: e.target.value }), className: 'field' })
  const f = send.fields, err = (k: string) => f[k] ?? f[`address.${k}`]
  const submit = (e: FormEvent) => {
    e.preventDefault()
    send.run(async () => {
      const { line1, line2, city, state, pincode, ...person } = p
      let r: { number: string; token: string; payment?: PayStart }
      const body = { items: priced(q), method: chosen, coupon, ...person, address: { line1, line2, city, state, pincode }, expected_total: q.total }
      try { r = await publicPost('/public/checkout', { ...body, attempt: attempt(JSON.stringify(body)) }) }
      catch (x) { if (x instanceof ApiError && x.status !== 0) settled(); if (x instanceof ApiError && (x.status === 409 || x.fields?.coupon || x.fields?.method)) setRound((n) => n + 1); if (x instanceof ApiError && x.status !== 0) requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid=true]')?.focus()); throw x }
      setGoing(true); settled(); cart.clear(); save('')
      try { sessionStorage.removeItem(DRAFT) } catch {}
      const paid = r.payment ? await pay(r.payment, `Order ${r.number}`, siteName).catch(() => false) : true
      if (paid) gaEvent('purchase', { transaction_id: r.number, currency: 'INR', value: q.subtotal - q.discount, shipping: q.shipping, ...(q.coupon ? { coupon: q.coupon } : {}), items: q.lines.map(lineItem) })
      // Opened anew, so no statistics script sees the personal link.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      location.assign(`/order/${encodeURIComponent(r.number)}?token=${r.token}`)
    })
  }
  return (
    <form ref={form} onSubmit={submit} noValidate className="grid gap-x-16 gap-y-12 @4xl:grid-cols-[1fr_24rem]">
      <div className="space-y-11">{error && !busy && <Again error={error} onClick={() => setRound((n) => n + 1)} />}<Notes q={q} />
        <section><h2 className="t-3 mb-5">Your details</h2><div className="grid gap-5 @xl:grid-cols-2"><Field label="Name" required error={err('name')} className="@xl:col-span-2">{(a) => <input {...a} {...put('name')} autoComplete="name" />}</Field><Field label="Email" required error={err('email')}>{(a) => <input {...a} {...put('email')} type="email" autoComplete="email" />}</Field><Field label="Mobile number" required error={err('phone')}>{(a) => <PhoneInput {...a} value={p.phone} onChange={(phone) => setP((x) => ({ ...x, phone }))} />}</Field></div></section>
        {q.needs_shipping && <section><h2 className="t-3 mb-5">Delivery address</h2><div className="grid gap-5 @xl:grid-cols-2"><Field label="House, street, area" required error={err('line1')} className="@xl:col-span-2">{(a) => <input {...a} {...put('line1')} autoComplete="address-line1" />}</Field><Field label="Landmark" error={err('line2')} className="@xl:col-span-2">{(a) => <input {...a} {...put('line2')} autoComplete="address-line2" />}</Field><Field label="City or town" required error={err('city')}>{(a) => <input {...a} {...put('city')} autoComplete="address-level2" />}</Field><Field label="PIN code" required error={err('pincode')}>{(a) => <input {...a} {...put('pincode')} inputMode="numeric" maxLength={6} autoComplete="postal-code" />}</Field><Field label="State" required error={err('state')} className="@xl:col-span-2">{(a) => <select {...a} {...put('state')} autoComplete="address-level1"><option value="">Choose your state</option>{STATES.map((s) => <option key={s}>{s}</option>)}</select>}</Field></div></section>}
        <section><h2 className="t-3 mb-5">Payment</h2>{q.methods.length ? <div className="grid gap-2.5">{q.methods.map((m) => <label key={m.id} className={cn('flex cursor-pointer items-start gap-3 rounded-site border-[1.5px] px-4 py-3.5', chosen === m.id ? 'border-flame bg-cream' : 'border-line')}><input type="radio" name="method" className="mt-1.5 size-4 accent-[var(--c-flame)]" checked={chosen === m.id} onChange={() => setMethod(m.id)} /><span><span className="font-semibold text-strong">{m.label}</span>{m.note && <span className="t-small block text-soft">{m.note}</span>}{!!m.fee && <span className="t-small block text-soft">Adds {money(m.fee)}</span>}</span></label>)}</div> : <p>No payment method is available right now. Please <Link className="underline" href="/contact">write to us</Link> to order.</p>}{f.method && <p className="mt-1.5 text-[#b42318]">{f.method}</p>}</section>
        <Field label="Note for the sender">{(a) => <textarea {...a} {...put('note')} rows={2} maxLength={1000} />}</Field>
      </div>
      <aside className="self-start bg-cream p-6 @4xl:sticky @4xl:top-28 @4xl:p-8" aria-busy={busy}><h2 className="t-3">Your order</h2>
        <ul className="mt-4 space-y-3">{q.lines.map((l) => <li key={l.book_id + l.format} className="flex justify-between gap-4"><span lang="hi">{l.title} <span lang="en" className="text-soft">× {l.qty}{l.format === 'ebook' && ', eBook'}</span></span><span className="tabular-nums">{money(l.line_total)}</span></li>)}</ul>
        <Totals q={q} gst={shop.gst_note} where={!p.state ? 'Choose your state' : p.pincode.length < 6 ? 'Enter your PIN code' : 'We do not deliver there yet'} />{q.eta && <p className="t-small mt-2 text-soft">Delivery: {q.eta}</p>}{q.coupon_error && <p className="mt-2 text-[#b42318]">{q.coupon_error} <button type="button" className="cursor-pointer underline" onClick={() => { save(''); setCoupon('') }}>Remove coupon</button></p>}
        <div className="mt-5 grid gap-4"><Notice error={send.error} />{online || send.busy ? <Submit busy={send.busy || busy} className="w-full text-[1.05em]"><Lock className="size-4" aria-hidden />{online ? `Pay ${money(q.total)}` : 'Place order'}</Submit> : <HoldButton hint="Hold to place the order" disabled={busy} className="btn btn-flame w-full text-[1.05em]" onConfirm={() => form.current?.requestSubmit()}><Lock className="size-4" aria-hidden />Place order</HoldButton>}<Agree policies={policies} when="By placing the order" /></div>
      </aside>
    </form>
  )
}

/** Pay again when the first attempt was closed or failed. */
export function PayAgain({ number, token, siteName, kind = 'order' }: { number: string; token: string; siteName: string; kind?: 'order' }) {
  const send = useSend(), router = useRouter()
  return <div className="mt-5"><form onSubmit={(e) => { e.preventDefault(); send.run(async () => { const r = await publicPost<{ payment: PayStart }>(`/public/${kind}s/${number}/pay`, { token }); const ok = await pay(r.payment, `Order ${number}`, siteName); router.refresh(); if (!ok) throw new ApiError('The payment window was closed before the payment finished.', 0) }) }}><Submit busy={send.busy}>Pay now</Submit></form><div className="mt-3"><Notice error={send.error} /></div></div>
}
/** After a redirect back from the gateway: ask our server to confirm, then reload the page data. When it is not paid, what stands inside is shown. */
export function ConfirmPayment({ gatewayOrder, children }: { gatewayOrder: string; children?: ReactNode }) {
  const router = useRouter(), [open, setOpen] = useState(false)
  useEffect(() => { publicPost<{ status: string }>('/public/payments/verify', { gateway: 'cashfree', gateway_order_id: gatewayOrder }).then((r) => { if (r.status !== 'paid') setOpen(true) }, () => setOpen(true)).finally(() => router.refresh()) }, [gatewayOrder, router])
  return open ? <>{children}</> : <p role="status" className="mt-3 text-soft">Checking the payment with the bank…</p>
}
export function UnsubscribeForm({ token }: { token: string }) {
  const send = useSend()
  if (send.done) return <p role="status" className="t-lead">{send.done}</p>
  return <form onSubmit={(e) => { e.preventDefault(); send.run(async () => { await publicPost('/public/unsubscribe', { token }); return 'You are unsubscribed. No more newsletters will be sent to you.' }) }}><p className="t-lead mb-6">Stop receiving the newsletter at this address?</p><Notice error={send.error} /><Submit busy={send.busy} className="mt-4">Unsubscribe</Submit></form>
}
