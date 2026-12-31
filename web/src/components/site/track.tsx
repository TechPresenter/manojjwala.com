'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { BadgeCheck, Home, Mail, PackageCheck, PackageOpen, PackageSearch, Phone, ReceiptText, Smartphone, Truck } from 'lucide-react'
import type { Site } from '@/lib/types'
import { publicPost } from '@/lib/client'
import { showPhone, telLink } from '@/lib/countries'
import { cn } from '@/lib/utils'
import { Field, Notice, Submit, useSend } from './forms'
import { PhoneInput } from './phone'

const STAGES = [['Received', 'We have your order', ReceiptText], ['Confirmed', 'Payment or details are checked', BadgeCheck], ['Packing', 'Your books are being packed', PackageOpen], ['On its way', 'With courier and tracking number', Truck], ['Delivered', 'The parcel has arrived', Home]] as const

/** Finds an order by its number and either the mobile number or the email it was placed with. */
export function TrackOrder({ prefix, contact }: { prefix: string; contact: Pick<Site['contact'], 'email' | 'phone'> }) {
  const send = useSend(), router = useRouter(), [by, setBy] = useState<'phone' | 'email'>('phone'), [number, setNumber] = useState(''), [phone, setPhone] = useState(''), [email, setEmail] = useState('')
  const example = `${prefix || 'MJ'}26120001`, f = send.fields
  const find = () => send.run(async () => { const r = await publicPost<{ number: string; token: string }>('/public/orders/track', { number, contact: by === 'phone' ? phone : email }); router.push(`/order/${r.number}?token=${r.token}`) })
  return (
    <div className="grid items-start gap-x-14 gap-y-12 @4xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <form noValidate onSubmit={(e) => { e.preventDefault(); find() }} className="rounded-[calc(var(--r)+6px)] border border-line bg-surface p-5 shadow-[0_30px_60px_-46px_rgb(0_20_51/.6)] @lg:p-8">
        <div className="mb-7 flex items-center gap-4"><span className="grid size-13 shrink-0 place-items-center rounded-full bg-flame text-deep"><PackageSearch className="size-6" strokeWidth={1.8} aria-hidden /></span><div><h2 className="t-3">Find your order</h2><p className="t-small text-soft">Order number, and your mobile number or email</p></div></div>
        <div className="grid gap-6">
          <Field label="Order number" required error={f.number}>{(a) => <input {...a} name="number" value={number} onChange={(e) => setNumber(e.target.value)} placeholder={example} className="field text-[1.1em] font-semibold tracking-[.03em] uppercase placeholder:font-normal placeholder:tracking-normal" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={40} />}</Field>
          <div>
            <div role="radiogroup" aria-label="Find the order with" className="mb-3 grid grid-cols-2 gap-1 rounded-site bg-cream p-1">{([['phone', 'Mobile', Smartphone], ['email', 'Email', Mail]] as const).map(([k, label, I]) => <label key={k} className={cn('flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[max(2px,calc(var(--r)-3px))] px-3 text-center leading-tight font-semibold transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-flame', by === k ? 'bg-navy text-cream' : 'text-strong hover:bg-paper')}><input type="radio" name="by" value={k} checked={by === k} onChange={() => setBy(k)} className="sr-only" /><I className="size-[1.1em] shrink-0" aria-hidden />{label}</label>)}</div>
            {by === 'phone' ? <Field label="Mobile number used for the order" required error={f.contact}>{(a) => <PhoneInput {...a} name="phone" value={phone} onChange={setPhone} />}</Field>
              : <Field label="Email used for the order" required error={f.contact}>{(a) => <input {...a} type="email" name="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className="field" autoComplete="email" />}</Field>}
          </div>
          <Notice error={send.error} />
          <Submit busy={send.busy} className="w-full text-[1.06em]">Track my order</Submit>
        </div>
      </form>
      <div className="grid gap-9">
        <section><h2 className="t-3 mb-5">What you will see</h2><ol>{STAGES.map(([name, text, I], i) => <li key={name} className="relative flex gap-4 pb-5 last:pb-0">{i < STAGES.length - 1 && <span className="absolute top-10 bottom-0 left-5 w-0.5 -translate-x-1/2 bg-line" aria-hidden />}<span className="relative grid size-10 shrink-0 place-items-center rounded-full border border-line bg-cream text-mark"><I className="size-5" strokeWidth={1.8} aria-hidden /></span><span className="pt-1 leading-snug"><span className="block font-semibold text-strong">{name}</span><span className="t-small block text-soft">{text}</span></span></li>)}</ol></section>
        <section className="border-t border-line pt-7"><h2 className="t-3 mb-2">Where is the order number?</h2><p className="text-soft">It begins with {prefix || 'MJ'} and stands on the page you saw after ordering and in our emails about the order.</p>
          <p className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 font-semibold text-strong"><Link href="/contact" className="link-line inline-flex items-center gap-2"><PackageCheck className="size-4.5 text-mark" aria-hidden />Ask us</Link>{contact.phone && <a href={telLink(contact.phone)} className="link-line inline-flex items-center gap-2"><Phone className="size-4.5 text-mark" aria-hidden />{showPhone(contact.phone)}</a>}</p></section>
      </div>
    </div>
  )
}
