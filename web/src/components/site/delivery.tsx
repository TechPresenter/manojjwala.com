'use client'
import { useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import { publicPost } from '@/lib/client'
import { STATES } from '@/lib/states'
import { money } from '@/lib/utils'

type Quote = { shipping: number; eta: string | null; zone_missing: boolean; methods: { id: string }[] }
/** What delivery costs to one address, asked from the same place that prices the order. */
export function DeliveryCheck({ bookId }: { bookId: number }) {
  const [state, setState] = useState(''), [pin, setPin] = useState(''), [got, setGot] = useState<{ q?: Quote; error?: string } | null>(null), [busy, setBusy] = useState(false)
  const ask = async () => { setBusy(true); try { setGot({ q: await publicPost<Quote>('/public/cart/quote', { items: [{ book_id: bookId, format: 'print', qty: 1 }], state, pincode: pin }) }) } catch (e) { setGot({ error: (e as Error).message }) } finally { setBusy(false) } }
  const q = got?.q
  return <form onSubmit={(e) => { e.preventDefault(); ask() }}><p className="mb-2 font-semibold text-strong">Check delivery to your address</p><div className="flex flex-wrap gap-2"><select aria-label="State" required className="field !w-auto min-w-0 flex-[2_1_10rem]" value={state} onChange={(e) => { setState(e.target.value); setGot(null) }}><option value="">Your state</option>{STATES.map((s) => <option key={s}>{s}</option>)}</select><input aria-label="PIN code" inputMode="numeric" autoComplete="postal-code" pattern="[1-9][0-9]{5}" title="Six digits" placeholder="PIN code" className="field !w-auto min-w-0 flex-[1_1_7rem]" value={pin} onChange={(e) => { setPin(e.target.value.replace(/\D/g, '').slice(0, 6)); setGot(null) }} /><button className="btn btn-outline" disabled={busy}>{busy && <LoaderCircle className="size-[1.1em] animate-spin" aria-hidden />}Check</button></div>
    <p role="status" className="mt-2 min-h-[1.6em]">{got?.error ?? (q ? q.zone_missing ? 'We do not deliver there yet. Please contact us.' : <>Delivery of one copy: <strong className="text-strong">{q.shipping ? money(q.shipping) : 'free'}</strong>{q.eta && `, ${q.eta}`}{q.methods.some((m) => m.id === 'cod') && '. Cash on delivery is possible'}.</> : null)}</p></form>
}
