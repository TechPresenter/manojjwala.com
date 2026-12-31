'use client'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react'
import { BookOpenText, ChartColumn, Eye, EyeOff, HandCoins, KeyRound, LoaderCircle, LockKeyhole, Mail, MailCheck, ShieldCheck, ShoppingBag, Smartphone, TriangleAlert, type LucideIcon } from 'lucide-react'
import { ApiError, call } from '@/lib/client'
import { accept, useSession, type Session } from '@/lib/admin'
import { cn } from '@/lib/utils'
import { GlideMarker } from '@/components/fx/glide'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useSite } from './canvas'

export function useBusy() {
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [fields, setFields] = useState<Record<string, string>>({})
  const run = async (work: () => Promise<void>) => { setBusy(true); setError(''); setFields({}); try { await work() } catch (e) { const x = e as ApiError; setError(x.message); setFields(x.fields ?? {}) } finally { setBusy(false) } }
  return { busy, error, fields, run }
}
export function Line({ label, error, help, children }: { label: string; error?: string; help?: string; children: (id: string) => ReactNode }) {
  const id = useId()
  return <div><label htmlFor={id} className="mb-1 block text-sm font-medium">{label}</label>{children(id)}{help && !error && <p className="mt-1 text-[13px] text-muted-foreground">{help}</p>}{error && <p className="mt-1 text-[13px] text-destructive">{error}</p>}</div>
}
export function Password({ id, value, onChange, auto = 'current-password' }: { id: string; value: string; onChange: (v: string) => void; auto?: string }) {
  const [show, setShow] = useState(false)
  return <div className="relative"><Input id={id} type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={auto} className="pr-10" required /><button type="button" className="absolute inset-y-0 right-0 grid w-10 cursor-pointer place-items-center text-muted-foreground" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button></div>
}
export const Problem = ({ text }: { text?: string }) => text ? <p role="alert" className="rounded-md bg-[#fbdcd7] px-3 py-2 text-sm text-[#8a1c10]">{text}</p> : null

const INSIDE: [LucideIcon, string][] = [[BookOpenText, 'Articles, books, pages and photos'], [ShoppingBag, 'Orders, payments and stock'], [HandCoins, 'Donations, messages and readers'], [ChartColumn, 'Visitors, search and campaigns']]
/** The page around every sign-in step: what the admin is for on the left, the step itself on the right. */
export function Gate({ icon: I = LockKeyhole, title, text, children, wide }: { icon?: LucideIcon; title: string; text?: ReactNode; children: ReactNode; wide?: boolean }) {
  const site = useSite(), logo = site?.theme.logo_light
  return (
    <main className="gate grid min-h-dvh place-items-center p-3 sm:p-8">
      <div className={cn('grid w-full overflow-hidden rounded-[26px] bg-card shadow-[0_50px_90px_-40px_rgb(0_0_0/.75)] lg:grid-cols-[1fr_1.05fr]', wide ? 'max-w-[74rem]' : 'max-w-[68rem]')}>
        <aside className="gate-side relative isolate flex flex-col overflow-hidden px-7 py-6 text-white sm:px-10 lg:min-h-[41rem] lg:p-[3.2rem]">
          <span className="absolute -right-44 -bottom-52 -z-10 size-[34rem] rounded-full border-[3.4rem] border-white/7" aria-hidden />
          <div className="flex h-20 items-center lg:h-24">{logo ? <img src={logo} alt={site.site.name} width={900} height={514} className="h-full w-auto object-contain" /> : site && <span className="text-2xl font-bold">{site.site.name}</span>}</div>
          <p className="mt-9 max-w-[17ch] text-[2.1rem] leading-[1.2] font-bold tracking-tight max-lg:hidden">Everything of the website in one place</p>
          <ul className="mt-8 grid gap-[1.05rem] max-lg:hidden">{INSIDE.map(([Mark, label]) => <li key={label} className="flex items-center gap-4 text-[1.06rem] font-semibold"><span className="grid size-12 shrink-0 place-items-center rounded-[13px] bg-white/14"><Mark className="size-[23px]" strokeWidth={1.7} aria-hidden /></span>{label}</li>)}</ul>
          <p className="mt-auto flex items-center gap-3 pt-10 text-[.98rem] text-white/90 max-lg:hidden"><ShieldCheck className="size-6 shrink-0" strokeWidth={1.6} aria-hidden />Every login and change is written to the audit log.</p>
        </aside>
        <div className="flex flex-col justify-center px-7 py-8 sm:px-10 lg:p-[3.2rem]">
          <span className="grid size-[3.6rem] place-items-center rounded-[17px] bg-(image:--pill) text-(--pill-ink) shadow-[0_16px_26px_-14px_var(--glow)] max-sm:size-12"><I className="size-7" strokeWidth={1.7} aria-hidden /></span>
          <h1 className="mt-5 text-[2rem] leading-tight font-bold tracking-tight max-sm:text-[1.7rem]">{title}</h1>{text && <p className="mt-1.5 text-[1.02rem] text-muted-foreground">{text}</p>}
          <div className="mt-6">{children}</div>
          <div className="mt-8 flex items-center justify-between gap-4 border-t pt-6 text-[.98rem]"><Link prefetch={false} href="/track-order" className="gate-link">Track an order</Link><Link prefetch={false} href="/" className="gate-link">Website</Link></div>
        </div>
      </div>
    </main>
  )
}
function Big({ icon: I, label, error, end, ...props }: { icon: LucideIcon; label: string; error?: string; end?: ReactNode } & React.ComponentProps<'input'>) {
  const id = useId()
  return <div><label htmlFor={id} className="mb-2 block text-[.98rem] font-semibold">{label}</label><div className={cn('gate-in flex h-[3.4rem] items-center rounded-[13px] border border-input pr-1.5 pl-4 transition-colors focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/35', error && 'border-destructive')}><I className="size-[22px] shrink-0 text-[#6a7590]" strokeWidth={1.7} aria-hidden /><input id={id} aria-invalid={!!error} aria-describedby={error ? id + 'e' : undefined} {...props} className={cn('h-full min-w-0 flex-1 rounded-[11px] bg-transparent px-3 text-[1.06rem] outline-none', props.className)} />{end}</div>{error && <p id={id + 'e'} className="mt-1.5 text-[13.5px] text-destructive">{error}</p>}</div>
}
const Go = ({ busy, disabled, children }: { busy: boolean; disabled?: boolean; children: ReactNode }) => <Button type="submit" className="h-[3.4rem] w-full rounded-[13px] text-[1.1rem] font-bold shadow-[0_16px_26px_-14px_var(--glow)]" disabled={busy || disabled}>{busy && <LoaderCircle className="animate-spin" />}{children}</Button>
const Text = ({ children, ...p }: React.ComponentProps<'button'>) => <button type="button" className="gate-link mx-auto block cursor-pointer text-[1.02rem] disabled:cursor-default disabled:opacity-60" {...p}>{children}</button>
/** Digits only, in one field: easier for screen readers, for pasting and for the phone that offers the code by itself. */
const Digits = ({ value, onChange, onFull, error }: { value: string; onChange: (v: string) => void; onFull: (v: string) => void; error?: string }) => { const id = useId(); return <div><label htmlFor={id} className="mb-2 block text-[.98rem] font-semibold">Code</label><input id={id} value={value} onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 6); onChange(v); if (v.length === 6 && value.length < 6) onFull(v) }} autoFocus inputMode="numeric" autoComplete="one-time-code" placeholder="••••••" aria-invalid={!!error} className="h-[4rem] w-full rounded-[13px] border border-input bg-[#f3f7fe] pl-[.5em] text-center text-[1.75rem] font-bold tracking-[.5em] outline-none placeholder:text-[#b7c1d3] focus:border-ring focus:bg-card focus:ring-[3px] focus:ring-ring/35 aria-invalid:border-destructive" /></div> }

type Ways = { code: boolean; mail: boolean }
export function LoginScreen() {
  const { status, user } = useSession(), router = useRouter(), wanted = useSearchParams().get('next')
  const next = wanted?.startsWith('/admin') ? wanted : user?.prefs.start ?? '/admin'
  const [step, setStep] = useState<'login' | 'sent' | 'phone' | 'forgot' | 'mailed'>('login'), [way, setWay] = useState<'password' | 'code'>('password'), [ways, setWays] = useState<Ways>({ code: true, mail: true })
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [show, setShow] = useState(false), [caps, setCaps] = useState(false), [code, setCode] = useState(''), [mfa, setMfa] = useState(''), [sent, setSent] = useState<{ key: string; minutes: number } | null>(null), [left, setLeft] = useState(0)
  const f = useBusy()
  useEffect(() => { if (status === 'in' && user) router.replace(user.must_change_password ? '/admin/account?first=1' : next) }, [status, user, next, router])
  useEffect(() => { call<Ways>('GET', '/auth/ways').then(setWays).catch(() => {}) }, [])
  useEffect(() => { if (left <= 0) return; const t = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(t) }, [left])
  const enter = (r: Session & { mfa_required?: boolean; mfa_token?: string }) => { if (r.mfa_required) { setMfa(r.mfa_token!); setCode(''); setStep('phone') } else accept(r) }
  const login = (e: FormEvent) => { e.preventDefault(); void f.run(async () => enter(await call('POST', '/auth/login', { email, password }))) }
  const send = () => f.run(async () => { setSent(await call('POST', '/auth/code', { email })); setCode(''); setLeft(45); setStep('sent') })
  const use = (v = code) => { void f.run(async () => { try { enter(await call('POST', '/auth/code/use', { key: sent!.key, code: v })) } catch (e) { setCode(''); throw e } }) }
  const second = (e: FormEvent) => { e.preventDefault(); void f.run(async () => accept(await call<Session>('POST', '/auth/2fa', { mfa_token: mfa, code }))) }
  const back = (to: typeof step = 'login') => { setStep(to); setCode(''); void f.run(async () => {}) }
  const mail = (id = 'email') => <Big icon={Mail} label="Email" type="email" name={id} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" placeholder="you@example.com" error={f.fields.email} required />

  if (step === 'phone') return <Gate icon={Smartphone} title="Code from your phone" text="Open your authenticator app, or use one of your recovery codes."><form className="grid gap-5" onSubmit={second}><Big icon={KeyRound} label="Code" value={code} onChange={(e) => setCode(e.target.value)} autoFocus autoComplete="one-time-code" className="font-semibold tracking-[.2em]" required /><Problem text={f.error} /><Go busy={f.busy}>Verify</Go><Text onClick={() => back()}>Back to login</Text></form></Gate>
  if (step === 'sent') return <Gate icon={MailCheck} title="Enter the OTP" text={<>If an account uses <b className="font-semibold text-foreground">{email}</b>, a six-digit code is on its way. It is valid for {sent?.minutes ?? 10} minutes.</>}><form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); use() }}><Digits value={code} onChange={setCode} onFull={use} error={f.error} /><Problem text={f.error} /><Go busy={f.busy} disabled={code.length < 6}>Log in</Go><div className="flex flex-wrap items-center justify-between gap-3"><button type="button" className="gate-link cursor-pointer disabled:cursor-default disabled:no-underline disabled:opacity-70" disabled={left > 0 || f.busy} onClick={send}>{left > 0 ? `Send again in ${left} s` : 'Send the code again'}</button><button type="button" className="gate-link cursor-pointer" onClick={() => { setWay('password'); back() }}>Use the password</button></div></form></Gate>
  if (step === 'mailed') return <Gate icon={MailCheck} title="Check your email" text="If an account uses that address, a link to set a new password is on its way. It works for one hour."><Button className="h-12 w-full rounded-[13px] text-base" variant="outline" onClick={() => back()}>Back to login</Button></Gate>
  if (step === 'forgot') return <Gate icon={KeyRound} title="Forgot your password?" text="We will email you a link to choose a new one."><form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); void f.run(async () => { await call('POST', '/auth/forgot', { email }); setStep('mailed') }) }}>{mail()}<Problem text={f.fields.email ? '' : f.error} /><Go busy={f.busy}>Send the link</Go><Text onClick={() => back()}>Back to login</Text></form></Gate>
  return (
    <Gate title="Admin login" text="For the team of this website only.">
      {ways.code && <div role="group" aria-label="How do you want to log in?" className="relative isolate mb-6 grid grid-cols-2 gap-1 rounded-[14px] bg-[#edf1f8] p-1.5"><GlideMarker className="rounded-[10px] bg-card shadow-[0_6px_14px_-8px_rgb(20_35_59/.6)]" />{([['password', 'Login with password', KeyRound], ['code', 'Login with OTP', MailCheck]] as const).map(([k, l, I]) => <button key={k} type="button" aria-pressed={way === k} onClick={() => { setWay(k); back() }} className={cn('glide-tab flex cursor-pointer items-center justify-center gap-2 rounded-[10px] px-2 py-2.5 text-[.95rem] font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 max-sm:text-[13.5px]', way === k ? 'bg-card text-foreground shadow-[0_6px_14px_-8px_rgb(20_35_59/.6)]' : 'text-[#55617a] hover:text-foreground')}><I className="size-[18px] shrink-0 max-sm:hidden" aria-hidden />{l}</button>)}</div>}
      {way === 'password' || !ways.code ? <form className="grid gap-5" onSubmit={login}>{mail()}
        <div><Big icon={KeyRound} label="Password" name="password" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} onKeyUp={(e) => setCaps(e.getModifierState?.('CapsLock'))} autoComplete="current-password" required end={<button type="button" aria-pressed={show} aria-label={show ? 'Hide the password' : 'Show the password'} onClick={() => setShow(!show)} className="h-[2.6rem] cursor-pointer rounded-[10px] bg-card px-3.5 text-[.95rem] font-semibold text-(--soft-ink) outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50">{show ? 'Hide' : 'Show'}</button>} />{caps && <p role="status" className="mt-1.5 flex items-center gap-1.5 text-[13.5px] text-[#8a4a00]"><TriangleAlert className="size-4" aria-hidden />Caps Lock is on.</p>}</div>
        <Problem text={f.error} /><Go busy={f.busy}>Log in</Go><Text onClick={() => back('forgot')}>Forgot password?</Text></form>
        : <form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); void send() }}>{mail()}
          {ways.mail ? <p className="text-[.98rem] text-muted-foreground">We email you a six-digit code. It works once, so you need no password.</p> : <p role="status" className="flex gap-3 rounded-[13px] bg-[#fdf1dc] px-4 py-3 text-[14.5px] text-[#5f3a00]"><TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />The website cannot send emails yet. Log in with your password and enter the mail server under Settings, Domain &amp; email. After that the OTP works.</p>}
          <Problem text={f.fields.email ? '' : f.error} /><Go busy={f.busy} disabled={!ways.mail}>Send OTP</Go></form>}
    </Gate>
  )
}
export function ResetScreen() {
  const token = useSearchParams().get('token') ?? '', f = useBusy(), [a, setA] = useState(''), [b, setB] = useState(''), [show, setShow] = useState(false), [done, setDone] = useState(false)
  if (done) return <Gate icon={ShieldCheck} title="Password changed" text="All other sessions were signed out."><Button asChild className="h-[3.4rem] w-full rounded-[13px] text-[1.1rem] font-bold"><Link href="/admin/login">Log in</Link></Button></Gate>
  const type = show ? 'text' : 'password'
  return <Gate icon={KeyRound} title="Choose a new password" text="A long one, with letters and numbers."><form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); void f.run(async () => { if (a !== b) throw new ApiError('The two passwords are different.', 422); await call('POST', '/auth/reset', { token, password: a }); setDone(true) }) }}><Big icon={KeyRound} label="New password" type={type} value={a} onChange={(e) => setA(e.target.value)} autoComplete="new-password" error={f.fields.password} required end={<button type="button" onClick={() => setShow(!show)} className="h-[2.6rem] cursor-pointer rounded-[10px] bg-card px-3.5 text-[.95rem] font-semibold text-(--soft-ink) hover:bg-accent">{show ? 'Hide' : 'Show'}</button>} /><Big icon={KeyRound} label="Type it again" type={type} value={b} onChange={(e) => setB(e.target.value)} autoComplete="new-password" required /><Problem text={f.fields.password ? '' : f.error} /><Go busy={f.busy}>Save password</Go></form></Gate>
}
