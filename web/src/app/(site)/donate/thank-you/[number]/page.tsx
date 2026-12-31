import Link from 'next/link'
import { FileDown } from 'lucide-react'
import { notFound } from 'next/navigation'
import { cms, getSite } from '@/lib/api'
import { meta } from '@/lib/seo'
import { dateEn, money } from '@/lib/utils'
import { Plain } from '@/components/site/plain'
import { ConfirmPayment } from '@/components/site/shop'
type Gift = { number: string; name: string; amount: number; purpose: string | null; method: string; reference: string | null; status: string; created_at: string; received_at: string | null; receipt: string }
export const generateMetadata = async () => meta(await getSite(), { title: 'Thank you', path: '/donate', noindex: true })
export default async function ThankYou({ params, searchParams }: { params: Promise<{ number: string }>; searchParams: Promise<{ token?: string; cf?: string }> }) {
  const [{ number }, { token = '', cf }] = await Promise.all([params, searchParams])
  const g = token ? await cms<Gift>(`/public/donations/${encodeURIComponent(number)}?token=${encodeURIComponent(token)}`, 'live').catch(() => null) : null
  if (!g) notFound()
  const got = g.status === 'received' || g.status === 'paid', online = g.method === 'razorpay' || g.method === 'cashfree', back = g.status === 'refunded', lost = g.status === 'failed' && !online
  const text = got ? 'Your contribution has been received.' : back ? 'This contribution was returned to you.' : lost ? 'We could not find this transfer. Please write to us if the money has left your account.' : online ? 'The payment has not reached us yet. If money has left your account, reload this page in a minute.' : g.method === 'pledge' ? 'Your pledge has been noted. We will write to you about the next step.' : 'We will confirm by email once the transfer is matched.'
  return <Plain title={back ? 'Contribution returned' : !got && online ? 'Payment not finished' : `Thank you, ${g.name}`} kicker="सहयोग" text={text}>{cf && !got && !back && <ConfirmPayment gatewayOrder={cf} />}<dl className="max-w-xl border-t border-line">{([['Reference', g.number], ['Amount', money(g.amount)], ['For', g.purpose], ['Your transaction reference', g.reference], ['Date', dateEn(g.received_at ?? g.created_at)]] as [string, string | null][]).filter(([, v]) => v).map(([k, v]) => <div key={k} className="flex justify-between gap-6 border-b border-line py-3"><dt className="text-soft">{k}</dt><dd className="text-right font-semibold text-strong">{v}</dd></div>)}</dl><div className="no-print mt-8 flex flex-wrap gap-3">{g.receipt && <a href={g.receipt} download={`receipt-${g.number}.pdf`} className="btn btn-flame"><FileDown className="size-[1.15em]" aria-hidden />Download the receipt (PDF)</a>}{!got && !back && online ? <Link href="/donate" className="btn btn-flame">Try again</Link> : lost ? <Link href="/contact" className="btn btn-navy">Write to us</Link> : <Link href="/articles" className="btn btn-navy">Read the articles</Link>}<Link href="/" className="btn btn-outline">Home</Link></div>{g.receipt ? <p className="t-small mt-4 text-soft">Keep the link to this page: the receipt can be downloaded here again at any time.</p> : !got && !online && !back && !lost && <p className="t-small mt-4 text-soft">Your receipt can be downloaded on this page as soon as the amount has been received.</p>}</Plain>
}
