'use client'
import type { CartDesign, Quote, Site } from '@/lib/types'
import { cn } from '@/lib/utils'
import { SiteHeader, type Features } from '@/components/site/header'
import { CartSheet } from '@/components/site/cart-parts'
import { CartSample } from '@/components/site/cart-panel'
import { Skeleton } from '@/components/ui/display'
import { Field } from '../fields'
import { Choose, Fold } from '../kit'
import { Split, useDesk } from './kit'

const STYLES = [{ key: 'drawer', name: 'At the side', text: 'Slides in over the page. The visitor stays where they are.' }, { key: 'page', name: 'Full page', text: 'The cart is a page of its own.' }] as const
const Look = ({ side, left }: { side: boolean; left: boolean }) => <svg viewBox="0 0 120 74" className="block w-full rounded" aria-hidden><rect width="120" height="74" fill="#fff" /><rect width="120" height="9" fill="#0B3049" />{side ? <><g fill="#c6d1db">{[8, 44, 80].map((x) => <rect key={x} x={x} y="17" width="30" height="34" rx="2" />)}<rect x="8" y="57" width="80" height="4" rx="2" /></g><rect width="120" height="74" fill="#001433" opacity=".42" /><g transform={left ? 'translate(-74 0)' : undefined}><rect x="74" width="46" height="74" fill="#fff" />{[10, 28].map((y) => <g key={y}><rect x="79" y={y} width="9" height="13" fill="#0B4A6F" /><rect x="92" y={y + 1} width="22" height="3" rx="1.5" fill="#8fa3b3" /><rect x="92" y={y + 7} width="14" height="3" rx="1.5" fill="#c6d1db" /></g>)}<rect x="79" y="58" width="36" height="9" rx="2" fill="#FE8007" /></g></> : <><rect x="8" y="15" width="30" height="5" rx="2.5" fill="#0B3049" />{[27, 46].map((y) => <g key={y}><rect x="8" y={y} width="11" height="15" fill="#0B4A6F" /><rect x="24" y={y + 2} width="34" height="3.4" rx="1.7" fill="#8fa3b3" /><rect x="24" y={y + 8} width="22" height="3" rx="1.5" fill="#c6d1db" /></g>)}<rect x="76" y="25" width="36" height="38" rx="2" fill="#eaf0f4" /><rect x="81" y="31" width="20" height="3" rx="1.5" fill="#8fa3b3" /><rect x="81" y="38" width="26" height="3" rx="1.5" fill="#c6d1db" /><rect x="81" y="50" width="26" height="8" rx="2" fill="#FE8007" /></>}</svg>

export function CartEditor({ site, features }: { site: Site; features: Features }) {
  const g = useDesk<CartDesign>('cart'), d = g.value
  if (!d) return <Skeleton className="h-96" />
  const side = d.style !== 'page', left = d.side === 'left', sw = (k: 'on_add' | 'coupon', label: string, help?: string) => <Field def={{ type: 'bool', label, help }} value={d[k]} onChange={(v) => g.set(k, !!v)} />
  const lines = features.books.filter((b) => b.cover).slice(0, 2).map((b, i): Quote['lines'][number] => { const p = Number(b.sale_price ?? b.price) || 300; return { book_id: b.id, format: 'print', title: b.title, slug: b.slug, cover: b.cover ?? null, unit_price: p, list_price: Number(b.price) || p, qty: i ? 1 : 2, line_total: p * (i ? 1 : 2), max_qty: 10 } }), sum = lines.reduce((n, l) => n + l.line_total, 0)
  const q: Quote = { lines, notes: [], subtotal: sum, discount: 0, shipping: 0, total: sum, coupon: null, coupon_error: null, needs_shipping: true, eta: null, zone_missing: true, methods: [] }
  const props = { q, items: lines.map(({ book_id, format, qty }) => ({ book_id, format, qty })), busy: false, error: '', again: () => {}, code: '', onCoupon: () => {}, shop: site.shop, design: d, checkout: site.labels.checkout }
  return <Split flush desk={g.desk} theme={site.theme} form={<>
    <Fold title="The cart opens" open><div role="group" aria-label="The cart opens" className="grid grid-cols-2 gap-2.5">{STYLES.map((s) => <button key={s.key} type="button" aria-pressed={side === (s.key === 'drawer')} onClick={() => g.set('style', s.key)} className={cn('cursor-pointer rounded-lg border-2 bg-[#eef2f6] p-1.5 text-left text-[#12324a] outline-none focus-visible:ring-2 focus-visible:ring-ring', side === (s.key === 'drawer') ? 'border-[#FE8007]' : 'border-transparent hover:border-[#c8d2dd]')}><Look side={s.key === 'drawer'} left={left} /><span className="mt-1.5 block px-1 text-[13px] font-semibold">{s.name}</span><span className="block px-1 pb-1 text-[12px] leading-snug text-[#51677a]">{s.text}</span></button>)}</div>
      {side && <><Choose label="Side" value={d.side} options={{ left: 'Left', right: 'Right' }} onChange={(v) => g.set('side', v ?? 'right')} />{sw('on_add', 'Open it when a book is added', 'Otherwise it opens from the cart in the header.')}</>}</Fold>
    <Fold title="In the cart" open>{sw('coupon', 'Field for a coupon code')}<Field def={{ type: 'text', label: 'Short note under the button', help: 'For example how orders are sent. Empty: the note from Settings, Bookshop, on the page.' }} value={d.note} onChange={(v) => g.set('note', v)} /></Fold>
  </>} preview={(phone) => <div inert className="relative min-h-[46rem] overflow-hidden"><SiteHeader preview site={site} menu={site.menus.main ?? []} features={features} />{side
    ? <><div aria-hidden className="wrap grid grid-cols-2 gap-6 py-10 opacity-40 @3xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="space-y-3"><div className="aspect-[2/3] bg-line" /><div className="h-4 w-4/5 bg-line" /></div>)}</div><div className="absolute inset-0 z-[60] bg-[#001433]/60" /><div className={cn('absolute inset-y-0 z-[61] flex flex-col bg-paper', left ? 'left-0' : 'right-0')} style={{ width: phone ? '94%' : '27rem' }}><CartSample {...props} /></div></>
    : <div className="wrap @container py-10"><h1 className="t-1 mb-8">Your cart</h1><CartSheet {...props} /></div>}</div>} />
}
