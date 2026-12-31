'use client'
import { useEffect, useState, type FormEvent } from 'react'
import { Check, Copy } from 'lucide-react'
import type { Method, PayStart, Policy, Site } from '@/lib/types'
import { publicPost, useTicket } from '@/lib/client'
import { gaEvent } from '@/lib/google'
import { pay } from '@/lib/pay'
import { cn, money } from '@/lib/utils'
import { Agree } from './agree'
import { Field, Notice, Submit, Trap, Turnstile, useSend } from './forms'
import { PhoneInput } from './phone'

function CopyLine({ label, value }: { label: string; value: string }) {
  const [done, setDone] = useState(false)
  if (!value) return null
  return <div className="flex items-center justify-between gap-3 border-b border-line py-2 last:border-0"><span><span className="block text-[.88em] text-soft">{label}</span><span className="font-semibold break-all text-strong">{value}</span></span><button type="button" className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-cream" aria-label={`Copy ${label}`} onClick={() => navigator.clipboard?.writeText(value).then(() => { setDone(true); setTimeout(() => setDone(false), 1800) })}>{done ? <Check className="size-4 text-[#1c7c44]" /> : <Copy className="size-4" />}</button></div>
}
export function UpiCode({ id, name, amount, note }: { id: string; name: string; amount: number; note: string }) {
  const [svg, setSvg] = useState('')
  const link = `upi://pay?${new URLSearchParams({ pa: id, pn: name || 'Manoj Jwala', am: amount.toFixed(2), cu: 'INR', tn: note })}`.replace(/\+/g, '%20')
  useEffect(() => { let live = true; import('qrcode').then((q) => q.toString(link, { type: 'svg', margin: 1, color: { dark: '#001433', light: '#ffffff' } })).then((s) => { if (live) setSvg(s) }); return () => { live = false } }, [link])
  return <div className="flex flex-wrap items-center gap-6"><div className="size-44 rounded-site border border-line bg-white p-1.5" role="img" aria-label={`UPI QR code for ${money(amount)}`} dangerouslySetInnerHTML={{ __html: svg }} /><div className="min-w-48 flex-1"><p>Scan with any UPI app to pay <strong>{money(amount)}</strong>.</p><a href={link} className="btn btn-sm btn-navy mt-3 md:!hidden">Open UPI app</a><CopyLine label="UPI ID" value={id} /></div></div>
}

export function DonateForm({ donate, methods, siteName, siteKey, policies }: { donate: Site['donate']; methods: Method[]; siteName: string; siteKey?: string | null; policies?: Policy[] }) {
  const presets = donate.presets.split(',').map((n) => parseInt(n, 10)).filter((n) => n > 0)
  const purposes = donate.purposes.split(',').map((x) => x.trim()).filter(Boolean)
  const [amount, setAmount] = useState(String(presets[1] ?? presets[0] ?? donate.min)); const [method, setMethod] = useState(methods[0]?.id ?? '')
  const ticket = useTicket(); const send = useSend(); const [token, setToken] = useState(''), [tries, setTries] = useState(0)
  if (!donate.enabled) return <p className="mt-4">Donations are closed at the moment.</p>
  const value = Number(amount) || 0
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget))
    send.run(async () => {
      const r = await publicPost<{ number: string; token: string; payment?: PayStart }>('/public/donate', { ...f, amount: value, method, is_anonymous: !!f.is_anonymous, ticket: await ticket(), turnstile: token })
      // Whatever happens in the payment window, the next page knows the reference and asks the bank.
      const paid = r.payment ? await pay(r.payment, `Contribution ${r.number}`, siteName).catch(() => false) : true
      if (paid) gaEvent('donate', { transaction_id: r.number, currency: 'INR', value, method })
      // Opened anew, so no statistics script sees the personal link.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      location.assign(`/donate/thank-you/${r.number}?token=${r.token}${r.payment?.gateway === 'cashfree' ? `&cf=${encodeURIComponent(r.payment.order_id)}` : ''}`)
    }).then((ok) => { if (!ok) { setToken(''); setTries((n) => n + 1) } }) // the check for people can be used only once
  }
  const pill = (on: boolean) => cn('cursor-pointer rounded-site border-[1.5px] px-4 py-2.5 text-center font-semibold transition-colors', on ? 'border-flame bg-flame text-deep' : 'border-line text-strong hover:border-strong')
  return (
    <form onSubmit={submit} noValidate className="relative mt-6 grid gap-6">
      <fieldset><legend className="mb-2 font-semibold text-strong">Amount</legend>
        <div className="grid grid-cols-2 gap-2.5 @md:grid-cols-4">{presets.map((n) => <button key={n} type="button" aria-pressed={value === n} className={pill(value === n)} onClick={() => setAmount(String(n))}>{money(n)}</button>)}</div>
        <label className="relative mt-2.5 block"><span className="sr-only">Other amount in rupees</span><span className="absolute top-1/2 left-3.5 -translate-y-1/2 text-soft">₹</span><input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ''))} className="field !pl-8" aria-invalid={send.fields.amount ? true : undefined} /></label>
        {send.fields.amount && <p className="mt-1 text-[.9em] text-[#b42318]">{send.fields.amount}</p>}
      </fieldset>
      {purposes.length > 1 && <Field label="For" required>{(p) => <select {...p} name="purpose" className="field">{purposes.map((x) => <option key={x}>{x}</option>)}</select>}</Field>}
      <div className="grid gap-5 @lg:grid-cols-2">
        <Field label="Your name" required error={send.fields.name}>{(p) => <input {...p} name="name" autoComplete="name" className="field" />}</Field>
        <Field label="Email" required error={send.fields.email}>{(p) => <input {...p} type="email" name="email" autoComplete="email" className="field" />}</Field>
        <Field label="Phone" error={send.fields.phone}>{(p) => <PhoneInput {...p} name="phone" />}</Field>
        <Field label="Message">{(p) => <input {...p} name="message" maxLength={1000} className="field" />}</Field>
      </div>
      <fieldset><legend className="mb-2 font-semibold text-strong">How would you like to give?</legend>
        <div className="grid gap-2.5">{methods.map((m) => <label key={m.id} className={cn('flex cursor-pointer items-center gap-3 rounded-site border-[1.5px] px-4 py-3', method === m.id ? 'border-flame bg-cream' : 'border-line')}><input type="radio" name="m" checked={method === m.id} onChange={() => setMethod(m.id)} className="size-4 accent-[var(--c-flame)]" />{m.label}</label>)}</div>
        {send.fields.method && <p className="mt-1 text-[#b42318]">{send.fields.method}</p>}
      </fieldset>
      {method === 'upi' && value > 0 && <UpiCode id={donate.upi_id} name={donate.upi_name} amount={value} note="Contribution" />}
      {method === 'bank' && <div className="rounded-site border border-line px-4 py-2"><CopyLine label="Account holder" value={donate.bank_account_name} /><CopyLine label="Account number" value={donate.bank_account} /><CopyLine label="IFSC" value={donate.bank_ifsc} /><CopyLine label="Bank" value={donate.bank_name} /></div>}
      {(method === 'upi' || method === 'bank') && <Field label="Transaction reference (UTR)">{(p) => <input {...p} name="reference" maxLength={120} className="field" />}</Field>}
      <label className="flex items-start gap-3"><input type="checkbox" name="is_anonymous" value="1" className="mt-1.5 size-4 accent-[var(--c-flame)]" />Keep my name private</label>
      <Trap /><Turnstile key={tries} siteKey={siteKey} onToken={setToken} /><Notice error={send.error} />
      <Submit busy={send.busy} className="w-full text-[1.08em]">{method === 'upi' || method === 'bank' ? 'I have paid' : method === 'pledge' ? 'Send my pledge' : `Give ${money(value)}`}</Submit>
      <Agree policies={policies} when="By contributing" only={['terms', 'refunds', 'privacy']} />
      {donate.note && <p className="t-small whitespace-pre-line text-soft">{donate.note}</p>}
    </form>
  )
}
