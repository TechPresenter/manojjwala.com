'use client'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { Dialog } from 'radix-ui'
import { X } from 'lucide-react'
import type { Popup, Site } from '@/lib/types'
import { isTeam, publicPost, track } from '@/lib/client'
import { answer as decide, clarityAnswer, googleAnswer, onConsent, watchAnswer, watchQuestion } from '@/lib/consent'
import { forgetCookies, startGoogle } from '@/lib/google'
import { cn } from '@/lib/utils'
import { onPath } from './bars'
import { Clarity } from './clarity'
import { Buttons, Html } from './frame'
import { Img } from './img'
import { NewsletterForm, SiteForm } from './forms'

/** Marks a draft. Inside the admin it also follows the editor beside it, and links stay where they are. */
export function DraftNote() {
  const router = useRouter()
  useEffect(() => {
    if (window.parent === window) return
    document.documentElement.dataset.embedded = ''
    const update = (e: MessageEvent) => { if (e.origin === location.origin && e.data === 'mj-preview') router.refresh() }
    const stay = (e: Event) => { const a = (e.target as Element).closest?.('a[href]'); if (e.type === 'submit' || (a && !a.getAttribute('href')!.startsWith('#'))) { e.preventDefault(); e.stopPropagation() } }
    window.addEventListener('message', update); document.addEventListener('click', stay, true); document.addEventListener('submit', stay, true)
    window.parent.postMessage('mj-preview-ready', location.origin)
    return () => { window.removeEventListener('message', update); document.removeEventListener('click', stay, true); document.removeEventListener('submit', stay, true) }
  }, [router])
  return <p className="not-embedded no-print sticky top-0 z-[60] bg-flame px-4 py-1.5 text-center font-semibold text-deep">Draft preview. Visitors do not see this version.</p>
}
/** Remembers what people look for in the site search. */
export function SearchSeen({ q }: { q: string }) { useEffect(() => { track('search', { label: q.toLowerCase() }) }, [q]); return null }

/** Addresses with a personal link in them. Google never sees these pages. The checkout has no such link: it is where Google counts a sale, without a name or an address. */
const SECRET = /^\/(order|track-order|donate\/thank-you|unsubscribe)(\/|$)/
type Loaded = Window & { dataLayer?: unknown; clarity?: unknown; mjLive?: boolean; mjChoice?: 'yes' | 'no' }
type Asked = 'google' | 'watch' | 'clarity'
const running = () => !!((window as Loaded).dataLayer || (window as Loaded).clarity)
function settle(v: 'yes' | 'no', which: Asked[]) { decide(v, ...which); if (v === 'no') { forgetCookies(); if (running()) location.reload() } }
/** Google Analytics, Tag Manager, Microsoft Clarity and our own recordings start only after the visitor agrees. A link to #privacy-choice asks again. */
export function Consent({ integrations, ask = '' }: { integrations: Site['integrations']; ask?: string }) {
  // The server knows no answers, so the notice is in the page; lib/notice hides it before the first paint from those who answered.
  const answer = useSyncExternalStore(onConsent, googleAnswer, () => ''), watch = useSyncExternalStore(onConsent, watchAnswer, () => ''), question = useSyncExternalStore(onConsent, watchQuestion, () => null) ?? ask
  const { ga4_id: ga, gtm_id: gtm, clarity_id: clarity } = integrations, clear = useSyncExternalStore(onConsent, clarityAnswer, () => ''), closed = SECRET.test(usePathname())
  // A script that is already running can only be left behind by opening the page anew.
  useEffect(() => { if (closed && running()) location.reload() }, [closed])
  // Back to a personal page: the scripts listen for this too and would send the address, so they never get the event.
  useEffect(() => { const back = (e: PopStateEvent) => { if (SECRET.test(location.pathname) && running()) { e.stopImmediatePropagation(); location.reload() } }; window.addEventListener('popstate', back, true); return () => window.removeEventListener('popstate', back, true) }, [])
  useEffect(() => {
    const again = (e: MouseEvent) => { if ((e.target as Element | null)?.closest?.('a[href$="#privacy-choice"]')) { e.preventDefault(); delete document.documentElement.dataset.asked; decide('', 'google', 'watch', 'clarity'); forgetCookies(); if (running()) location.reload() } }
    document.addEventListener('click', again); return () => document.removeEventListener('click', again)
  }, [])
  const google = !!(ga || gtm), run = google && answer === 'yes' && !closed
  useEffect(() => { if (run) startGoogle(ga, gtm, isTeam()) }, [run, ga, gtm])
  const askGoogle = google && !answer, askWatch = !!question && !watch, askClarity = !!clarity && !clear
  const choose = (v: 'yes' | 'no') => settle(v, [...(askGoogle ? ['google' as const] : []), ...(askWatch ? ['watch' as const] : []), ...(askClarity ? ['clarity' as const] : [])])
  // An answer given before the page was ready.
  useEffect(() => {
    const w = window as Loaded, early = w.mjChoice; w.mjLive = true; delete w.mjChoice
    if (early) settle(early, [...(google && !googleAnswer() ? ['google' as const] : []), ...(ask && !watchAnswer() ? ['watch' as const] : []), ...(clarity && !clarityAnswer() ? ['clarity' as const] : [])])
  }, [google, ask, clarity])
  return <>{clarity && clear === 'yes' && <Clarity id={clarity} />}{(askGoogle || askWatch || askClarity) && (
    <div role="region" aria-label="Privacy choice" data-notice data-nosnippet className="not-embedded no-print fixed inset-x-3 bottom-3 z-[55] mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-site border border-line bg-paper px-5 py-4 shadow-2xl">
      <p className="min-w-60 flex-1 text-[.95em]">{[askGoogle && (integrations.cookie_notice || 'May we use Google Analytics to count visits?'), askWatch && question, askClarity && 'May Microsoft Clarity record how our pages are used, so that we can make them easier? What you type is never recorded.'].filter(Boolean).join(' ')}</p>
      <div className="flex gap-2.5"><button type="button" data-choice="no" className="btn btn-sm btn-outline" onClick={() => choose('no')}>No, thanks</button><button type="button" data-choice="yes" className="btn btn-sm btn-navy" onClick={() => choose('yes')}>Allow</button></div>
    </div>
  )}</>
}

const HOURS: Record<string, number> = { always: 0, day: 24, week: 168, once: 24 * 3650 }
function due(p: Popup) {
  try {
    if (p.frequency === 'session') return !sessionStorage.getItem(`mj_pop_${p.id}`)
    const at = Number(localStorage.getItem(`mj_pop_${p.id}`) || 0)
    return Date.now() - at >= HOURS[p.frequency] * 3600_000
  } catch { return false }
}
const mark = (p: Popup) => { try { (p.frequency === 'session' ? sessionStorage : localStorage).setItem(`mj_pop_${p.id}`, String(Date.now())) } catch {} }
const matches = (p: Popup, path: string) => onPath(p.show_on, path)

export function PopupBody({ p }: { p: Popup }) {
  return <>{p.body && <Html html={p.body} className="mt-2 text-[1em]" />}{p.form_slug && <div className="@container mt-5">{p.form_slug === 'newsletter' ? <NewsletterForm source={`Popup: ${p.title ?? "newsletter"}`} /> : <SiteForm slug={p.form_slug} compact />}</div>}{p.button_label && <Buttons className="mt-5" items={[{ label: p.button_label, url: p.button_url || '/' }]} />}</>
}
/** Shows at most one popup and one banner at a time, never during checkout. */
export function Popups({ popups }: { popups: Popup[] }) {
  const path = usePathname()
  const [open, setOpen] = useState<{ id: number; path: string }[]>([])
  useEffect(() => {
    if (/^\/(checkout|cart|order|donate)/.test(path) || new URLSearchParams(location.search).has('preview')) return
    const stops: (() => void)[] = []
    const seen = new Set<string>()
    for (const p of popups) {
      const slot = p.type === 'banner' ? 'banner' : 'box'
      if (seen.has(slot) || !matches(p, path) || !due(p)) continue
      seen.add(slot)
      const show = () => { mark(p); setOpen((o) => o.some((x) => x.id === p.id) ? o.map((x) => x.id === p.id ? { ...x, path } : x) : [...o, { id: p.id, path }]) }
      if (p.trigger_type === 'scroll') { const f = () => { if (scrollY / Math.max(1, document.body.scrollHeight - innerHeight) * 100 >= p.trigger_value) { removeEventListener('scroll', f); show() } }; addEventListener('scroll', f, { passive: true }); stops.push(() => removeEventListener('scroll', f)) }
      else if (p.trigger_type === 'exit') { const f = (e: MouseEvent) => { if (e.clientY <= 0) { document.removeEventListener('mouseout', f); show() } }; document.addEventListener('mouseout', f); stops.push(() => document.removeEventListener('mouseout', f)) }
      else { const t = setTimeout(show, Math.max(0, p.trigger_value) * 1000); stops.push(() => clearTimeout(t)) }
    }
    return () => stops.forEach((f) => f())
  }, [path, popups])
  const close = (id: number) => setOpen((o) => o.filter((x) => x.id !== id))
  return popups.filter((p) => open.some((o) => o.id === p.id && o.path === path)).map((p) => <PopupView key={p.id} p={p} onClose={() => close(p.id)} />)
}
export function PopupView({ p, onClose }: { p: Popup; onClose: () => void }) {
  const x = 'grid size-10 shrink-0 cursor-pointer place-items-center rounded-full transition-colors hover:bg-cream hover:text-deep'
  if (p.type === 'banner') return <div role="region" aria-label={p.title ?? 'Notice'} data-tone="dark" className="no-print fixed inset-x-0 bottom-0 z-[54] bg-navy"><div className="wrap flex flex-wrap items-center gap-x-6 gap-y-2 py-3"><div className="min-w-56 flex-1"><strong className="text-strong">{p.title}</strong>{p.body && <Html html={p.body} className="text-[.95em]" />}</div>{p.button_label && <Buttons items={[{ label: p.button_label, url: p.button_url || '/' }]} />}<button type="button" className={x} onClick={onClose} aria-label="Close"><X className="size-5" /></button></div></div>
  if (p.type === 'slide_in') return <div role="region" aria-label={p.title ?? 'Notice'} className="no-print animate-in fixed right-3 bottom-3 z-[54] w-[min(24rem,calc(100vw-1.5rem))] rounded-site border border-line bg-paper p-6 shadow-2xl"><button type="button" className={cn(x, 'absolute top-2 right-2')} onClick={onClose} aria-label="Close"><X className="size-5" /></button>{p.title && <h2 className="t-3 pr-8">{p.title}</h2>}<PopupBody p={p} /></div>
  return (
    <Dialog.Root open onOpenChange={(o) => { if (!o) onClose() }}><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-[70] bg-[#001433]/70" />
      <Dialog.Content aria-describedby={undefined} className="site animate-in fixed top-1/2 left-1/2 z-[71] max-h-[90dvh] w-[min(34rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-site !bg-paper shadow-2xl outline-none"><ModalCard p={p} live /></Dialog.Content></Dialog.Portal></Dialog.Root>
  )
}
/** The inside of a centre popup; also shown beside its form in the admin. */
export function ModalCard({ p, live }: { p: Popup; live?: boolean }) {
  const close = 'absolute top-2.5 right-2.5 grid size-10 cursor-pointer place-items-center rounded-full bg-paper transition-colors hover:bg-cream hover:text-deep', look = p.title ? 't-2 pr-8' : 'sr-only'
  return <div className={cn('relative', !live && 'w-full max-w-[34rem] overflow-hidden rounded-site bg-paper shadow-2xl')}>{p.image && <Img src={p.image} alt="" sizes="560px" className="max-h-64 w-full object-cover" />}{live ? <Dialog.Close className={close} aria-label="Close"><X className="size-5" /></Dialog.Close> : <span className={close}><X className="size-5" /></span>}<div className="p-7">{live ? <Dialog.Title className={look}>{p.title || 'Notice'}</Dialog.Title> : p.title && <h2 className={look}>{p.title}</h2>}<PopupBody p={p} /></div></div>
}
export function LogMissing() {
  const path = usePathname()
  useEffect(() => { publicPost('/public/not-found', { path, referrer: document.referrer }).catch(() => {}) }, [path])
  return null
}
