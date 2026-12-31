import { notFound } from 'next/navigation'
import { CircleCheck, Clock, Download, ExternalLink, Truck } from 'lucide-react'
import { cms, getSite } from '@/lib/api'
import { showPhone } from '@/lib/countries'
import { meta } from '@/lib/seo'
import { cn, dateEn, money } from '@/lib/utils'
import { Plain } from '@/components/site/plain'
import { ConfirmPayment, PayAgain } from '@/components/site/shop'

type Order = { number: string; name: string; email: string; phone: string; status: string; payment_status: string; payment_method: string; subtotal: number; discount: number; shipping: number; total: number; coupon_code: string | null; address: Record<string, string> | null; carrier: string | null; tracking_number: string | null; tracking_url: string | null; created_at: string; instructions?: string; items: { id: number; title: string; format: string; qty: number; line_total: number }[]; events: { type: string; message: string; created_at: string }[]; downloads: { token: string; uses: number; max_uses: number; expires_at: string; title: string }[] }
const STEPS = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'], WORDS: Record<string, string> = { pending: 'Received', confirmed: 'Confirmed', processing: 'Packing', shipped: 'On its way', delivered: 'Delivered', cancelled: 'Cancelled', refunded: 'Refunded' }
export const generateMetadata = async ({ params }: { params: Promise<{ number: string }> }) => meta(await getSite(), { title: `Order ${(await params).number}`, path: '/track-order', noindex: true })

export default async function OrderPage({ params, searchParams }: { params: Promise<{ number: string }>; searchParams: Promise<{ token?: string; cf?: string }> }) {
  const [{ number }, { token = '', cf }] = await Promise.all([params, searchParams])
  const url = `/public/orders/${encodeURIComponent(number)}?token=${encodeURIComponent(token)}`
  const [o, site] = await Promise.all([token ? cms<Order>(url, 'live').catch(() => null) : null, getSite()])
  if (!o) notFound()
  const paid = o.payment_status === 'paid', online = o.payment_method === 'razorpay' || o.payment_method === 'cashfree', closed = ['cancelled', 'refunded'].includes(o.status), at = STEPS.indexOf(o.status)
  const pay = <><p className="mt-2 text-soft">We hold your books for two hours. If money has left your account, wait a minute and reload this page.</p><PayAgain number={o.number} token={token} siteName={site.site.name} /></>
  const digital = o.items.every((i) => i.format === 'ebook')
  return (
    <Plain title={closed ? `Order ${o.number}` : online && !paid ? 'Your order is waiting for payment' : 'Thank you for your order'} kicker="ऑर्डर" text={`Order ${o.number}, placed on ${dateEn(o.created_at)}`}>
      <div className="grid gap-x-16 gap-y-12 @4xl:grid-cols-[1fr_24rem]">
        <div className="space-y-12">
          <section aria-label="Status">
            <p className="flex items-center gap-3 text-[1.2em] font-semibold text-strong">{online && !paid && !closed ? <><Clock className="size-6 text-mark" />Payment not received yet</> : <><CircleCheck className="size-6 text-mark" />{WORDS[o.status] ?? o.status}{paid && ' and paid'}</>}</p>
            {online && !paid && !closed && (cf ? <ConfirmPayment gatewayOrder={cf}>{pay}</ConfirmPayment> : pay)}
            {o.instructions && !closed && <div className="mt-4 bg-cream p-5 whitespace-pre-line">{o.instructions}</div>}
            {!closed && !digital && <ol className="mt-8 grid grid-cols-5">{STEPS.map((s, i) => <li key={s} aria-current={i === at ? 'step' : undefined} className={cn('border-t-[3px] pt-2.5 pr-2 text-[.92em] leading-tight', i <= at ? 'border-flame font-semibold text-strong' : 'border-line text-soft')}>{WORDS[s]}</li>)}</ol>}
            {(o.tracking_number || o.tracking_url) && <p className="mt-6 flex flex-wrap items-center gap-3"><Truck className="size-5 text-mark" />{o.carrier} {o.tracking_number}{o.tracking_url && <a className="link-line inline-flex items-center gap-1.5 font-semibold text-strong" href={o.tracking_url} target="_blank" rel="noopener noreferrer">Track the parcel <ExternalLink className="size-4" /></a>}</p>}
          </section>
          {o.downloads.length > 0 && <section><h2 className="t-3 mb-4">Your eBooks</h2><ul className="grid gap-3">{o.downloads.map((d) => <li key={d.token} className="flex flex-wrap items-center justify-between gap-4 border border-line p-4"><span><span lang="hi" className="font-semibold text-strong">{d.title}</span><span className="t-small block text-soft">{Math.max(0, d.max_uses - d.uses)} downloads left, until {dateEn(d.expires_at)}</span></span><a className="btn btn-sm btn-navy" href={`/api/v1/public/download/${d.token}`}><Download className="size-4" />Download PDF</a></li>)}</ul></section>}
          {o.events.length > 0 && <section><h2 className="t-3 mb-4">Updates</h2><ol className="border-t border-line">{o.events.map((e, i) => <li key={i} className="flex flex-wrap justify-between gap-x-8 border-b border-line py-3"><span>{e.message}</span><time className="text-soft">{dateEn(e.created_at, true)}</time></li>)}</ol></section>}
        </div>
        <aside className="self-start bg-cream p-6 @4xl:p-8"><h2 className="t-3">Summary</h2><ul className="mt-4 space-y-3">{o.items.map((i) => <li key={i.id} className="flex justify-between gap-4"><span lang="hi">{i.title} <span lang="en" className="text-soft">× {i.qty}{i.format === 'ebook' && ', eBook'}</span></span><span>{money(i.line_total)}</span></li>)}</ul>
          <dl className="mt-5 space-y-1.5">{[['Subtotal', o.subtotal], ...(o.discount ? [['Discount', -o.discount]] : []), ...(digital ? [] : [['Delivery', o.shipping]])].map(([k, v]) => <div key={k} className="flex justify-between"><dt>{k}</dt><dd>{k === 'Delivery' && !v ? 'Free' : money(+v)}</dd></div>)}<div className="flex justify-between border-t border-line pt-3 text-[1.2em] font-semibold text-strong"><dt>Total</dt><dd>{money(o.total)}</dd></div></dl>
          {o.address?.line1 && <div className="mt-6 border-t border-line pt-5"><h3 className="font-semibold text-strong">Deliver to</h3><p className="mt-1">{o.name}<br />{[o.address.line1, o.address.line2].filter(Boolean).join(', ')}<br />{o.address.city}, {o.address.state} {o.address.pincode}<br />{showPhone(o.phone)}</p></div>}
          <p className="t-small mt-6 text-soft">Questions? {site.contact.email && <a className="underline" href={`mailto:${site.contact.email}?subject=Order%20${o.number}`}>{site.contact.email}</a>}</p></aside>
      </div>
    </Plain>
  )
}
