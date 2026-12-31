'use client'
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { CircleCheck, LoaderCircle } from 'lucide-react'
import type { FormDef, FormField } from '@/lib/types'
import { ApiError, loadScript, publicGet, publicPost, useTicket } from '@/lib/client'
import { gaEvent } from '@/lib/google'
import { cn } from '@/lib/utils'
import { PhoneInput } from './phone'

export function Field({ label, error, required, className, children }: { label: string; error?: string; required?: boolean; className?: string; children: (p: { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }) => ReactNode }) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-semibold text-strong">{label}{!required && <span className="font-normal text-soft"> (optional)</span>}</label>
      {children({ id, ...(error ? { 'aria-invalid': true as const, 'aria-describedby': `${id}-e` } : {}) })}
      {error && <p id={`${id}-e`} className="mt-1 text-[.9em] text-[#b42318] [[data-tone=dark]_&]:text-[#ffb4a6]">{error}</p>}
    </div>
  )
}
/** Hidden from people; automated senders fill it in. */
export const Trap = () => <div className="absolute -left-[9999px]" aria-hidden><label>Website<input type="text" name="website_url" tabIndex={-1} autoComplete="off" /></label></div>

declare global { interface Window { turnstile?: { render: (el: HTMLElement, o: Record<string, unknown>) => string; reset: (id?: string) => void } } }
export function Turnstile({ siteKey, onToken }: { siteKey?: string | null; onToken: (t: string) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  // The footer has a form on every page, so the check is fetched only when somebody starts to fill one in.
  useEffect(() => {
    const form = ref.current?.closest('form'); if (!siteKey || !form) return
    const start = () => { loadScript('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit').then(() => { if (ref.current && !ref.current.childElementCount) window.turnstile?.render(ref.current, { sitekey: siteKey, callback: onToken }) }).catch(() => {}) }
    if (form.contains(document.activeElement)) { start(); return }
    form.addEventListener('focusin', start, { once: true }); return () => form.removeEventListener('focusin', start)
  }, [siteKey, onToken])
  return siteKey ? <div ref={ref} /> : null
}

export function useSend() {
  const [state, setState] = useState<{ busy: boolean; done: string; error: string; fields: Record<string, string> }>({ busy: false, done: '', error: '', fields: {} })
  const run = async (work: () => Promise<string | void>) => {
    setState({ busy: true, done: '', error: '', fields: {} })
    try { const done = await work(); setState({ busy: false, done: done || '', error: '', fields: {} }); return true }
    catch (e) { const x = e instanceof ApiError ? e : new ApiError('Something went wrong. Please try again.', 0); setState({ busy: false, done: '', error: x.message, fields: x.fields }); return false }
  }
  return { ...state, run }
}
export const Submit = ({ busy, children, className }: { busy: boolean; children: ReactNode; className?: string }) => <button type="submit" disabled={busy} className={cn('btn btn-flame relative isolate', className)}>{busy && <span className="btn-run" aria-hidden />}{busy && <LoaderCircle className="size-[1.1em] animate-spin" aria-hidden />}{children}</button>
export const Notice = ({ error }: { error?: string }) => error ? <p role="alert" className="rounded-site border border-[#e7b0a7] bg-[#fdeeeb] px-4 py-3 text-[#8a1c10]">{error}</p> : null

const options = (f: FormField) => (f.options ?? '').split(',').map((o) => o.trim()).filter(Boolean)
const AUTO: Record<string, string> = { name: 'name', email: 'email', city: 'address-level2' }
/** Any form built in the admin. Pass the definition, or a slug to load it. */
export function SiteForm({ form: given, slug, preset, siteKey, compact }: { form?: FormDef | null; slug?: string; preset?: Record<string, string>; siteKey?: string | null; compact?: boolean }) {
  const [loaded, setLoaded] = useState<FormDef | null>(null)
  const form = given ?? loaded
  const ticket = useTicket(); const send = useSend(); const [token, setToken] = useState('')
  useEffect(() => { if (!given && slug) publicGet<FormDef>(`/public/forms/${slug}`).then(setLoaded).catch(() => {}) }, [given, slug])
  if (!form) return null
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const el = e.currentTarget, values = Object.fromEntries(new FormData(el)) as Record<string, string>
    const { website_url, ...data } = values
    send.run(async () => { const r = await publicPost<{ message: string }>(`/public/forms/${form.slug}`, { data, website_url, ticket: await ticket(), turnstile: token, page: location.pathname }); el.reset(); gaEvent('generate_lead', { lead_source: form.slug }); return r.message })
  }
  if (send.done) return <p role="status" className="flex items-start gap-3 rounded-site border border-line bg-surface p-6 text-[1.08em]"><CircleCheck className="mt-0.5 size-6 shrink-0 text-flame" aria-hidden />{send.done}</p>
  return (
    <form onSubmit={submit} noValidate className={cn('relative grid gap-5', !compact && '@xl:grid-cols-2')}>
      {form.fields.map((f) => f.type === 'checkbox' ? (
        <label key={f.name} className="flex items-start gap-3 @xl:col-span-2"><input type="checkbox" name={f.name} value="1" className="mt-1.5 size-4 accent-[var(--c-flame)]" />{f.label}{send.fields[f.name] && <span className="text-[#b42318]">{send.fields[f.name]}</span>}</label>
      ) : (
        <Field key={f.name} label={f.label} required={f.required} error={send.fields[f.name]} className={f.half && !compact ? '' : '@xl:col-span-full'}>
          {(p) => f.type === 'textarea' ? <textarea {...p} name={f.name} rows={compact ? 3 : 5} className="field" defaultValue={preset?.[f.name]} />
            : f.type === 'select' ? <select {...p} name={f.name} className="field" defaultValue={preset?.[f.name] ?? options(f)[0]}>{options(f).map((o) => <option key={o}>{o}</option>)}</select>
            : f.type === 'tel' ? <PhoneInput {...p} name={f.name} defaultValue={preset?.[f.name]} />
            : <input {...p} type={f.type} name={f.name} className="field" autoComplete={AUTO[f.name]} defaultValue={preset?.[f.name]} readOnly={f.name === 'book' && !!preset?.book} />}
        </Field>
      ))}
      <Trap />
      <div className="grid gap-4 @xl:col-span-full"><Turnstile siteKey={siteKey} onToken={setToken} /><Notice error={send.error} /><div><Submit busy={send.busy}>{form.submit_label}</Submit></div></div>
    </form>
  )
}

export function NewsletterForm({ source, siteKey, label = 'Subscribe' }: { source: string; siteKey?: string | null; label?: string }) {
  const ticket = useTicket(); const send = useSend(); const [token, setToken] = useState(''); const id = useId()
  if (send.done) return <p role="status" className="flex items-center gap-2.5 text-[1.05em]"><CircleCheck className="size-5 text-flame" aria-hidden />{send.done}</p>
  return (
    <form noValidate className="relative" onSubmit={(e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.currentTarget)); send.run(async () => { const r = await publicPost<{ message: string }>('/public/subscribe', { ...v, source, turnstile: token, ticket: await ticket() }); gaEvent('sign_up', { method: 'newsletter' }); return r.message }) }}>
      <div className="flex flex-col gap-2.5 @md:flex-row">
        <label htmlFor={id} className="sr-only">Email address</label>
        <input id={id} type="email" name="email" autoComplete="email" placeholder="Your email address" className="field min-w-0 flex-1" aria-invalid={send.fields.email ? true : undefined} />
        <Submit busy={send.busy}>{label}</Submit>
      </div>
      <Trap /><Turnstile siteKey={siteKey} onToken={setToken} />
      {(send.fields.email || send.error) && <p role="alert" className="mt-2 text-[.92em] text-[#b42318] [[data-tone=dark]_&]:text-[#ffb4a6]">{send.fields.email || send.error}</p>}
    </form>
  )
}
