'use client'
import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import { onConsent, setQuestion, watchAnswer } from '@/lib/consent'
import { isTeam, onTrack, track, type Watch } from '@/lib/client'
import { address, words } from '@/lib/element'
import type { Mark, startRecording } from '@/lib/recorder'

/*
 * The website's own statistics: page views, time on the page, how far it is read, clicks for the heatmaps, clicks that
 * do nothing, errors on the page and, only when it is switched on and the visitor agreed, a recording of the visit.
 */
type Click = { k: 'click' | 'rage' | 'dead'; s: string; l: string; ox: number; oy: number; x: number; y: number }
const PRIVATE = /^\/(admin|checkout|order|track-order|donate\/thank-you|unsubscribe)(\/|$)/ // as in lib/recorder, which is loaded only when it is needed
const PRESS = 'a,button,summary,label,input,select,textarea,[role=button],[role=tab],[role=menuitem],video,audio,iframe', FIELD = 'label,input,select,textarea,video,audio,iframe'

let rules: Watch | null = null, tape: ReturnType<typeof startRecording> | null = null, loading = false, first = true
const mark = (k: Mark, l = '') => tape?.mark(k, l)
/** Loads the recorder only when recording is on, the visitor agreed and this visit was drawn. */
async function mayRecord() {
  if (tape || loading || !rules?.replay || watchAnswer() !== 'yes' || PRIVATE.test(location.pathname) || isTeam()) return
  try { if (sessionStorage.getItem('mj_rec') === 'no') return } catch { return }
  loading = true
  try { const m = await import('@/lib/recorder'), s = m.session(rules.replay.share, rules.replay.minutes); if (s && watchAnswer() === 'yes') { tape = m.startRecording(s); tape.mark('page', location.pathname) } } catch { /* the page works without it */ }
  loading = false
}
/** Known only after the visitor agreed: whether this browser was here before. */
function back(): boolean | undefined {
  if (watchAnswer() !== 'yes') return undefined
  try { let b = sessionStorage.getItem('mj_back'); if (!b) { b = localStorage.getItem('mj_seen') ? 'yes' : 'no'; sessionStorage.setItem('mj_back', b); localStorage.setItem('mj_seen', '1') } return b === 'yes' } catch { return undefined }
}

/** What was pressed. A button that repeats the search words is noted without them. */
const said = (el: Element) => { const t = words(el), q = new URLSearchParams(location.search).get('q')?.trim().toLowerCase(); return q && q.length > 1 && t.toLowerCase().includes(q) ? '' : t }

const permille = (v: number, of: number) => Math.round(Math.max(0, Math.min(1, of ? v / of : .5)) * 1000)

function watchPage(path: string) {
  const key = Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) => (n % 36).toString(36)).join(''), closed = PRIVATE.test(path), stops: (() => void)[] = []
  let ready = false, seconds = 0, depth = 0, touched = performance.now(), moves = 0, waiting = 0, was = '', clicks: Click[] = []
  const errors: string[] = []
  let burst: { n: number; last: number; x: number; y: number; done: number; quiet: number } | null = null
  const on = (t: EventTarget, type: string, f: (e: Event) => void) => { t.addEventListener(type, f, { capture: true, passive: true }); stops.push(() => t.removeEventListener(type, f, true)) }
  const measure = () => { const h = document.documentElement.scrollHeight; depth = Math.max(depth, Math.min(100, Math.round((scrollY + innerHeight) / Math.max(1, h) * 100))) }
  const send = () => {
    if (!ready) return
    const now = `${seconds}/${depth}`
    if (now === was && !clicks.length && !errors.length) return
    const body = JSON.stringify({ view: key, seconds, scroll: depth, ...(rules?.heat ? { clicks: clicks.splice(0, 60) } : {}), errors: errors.splice(0, 3), ...(isTeam() ? { staff: 1 } : {}) })
    clicks = []; was = now
    if (!navigator.sendBeacon?.('/api/v1/public/leave', new Blob([body], { type: 'application/json' }))) fetch('/api/v1/public/leave', { method: 'POST', body, keepalive: true }).catch(() => {})
  }
  const near = (n: Node, el: Element) => n.contains(el) || !!el.closest('section,header,footer,nav,article,form,dialog,[role=dialog]')?.contains(n)
  const click = (e: MouseEvent) => {
    const t = e.target as Element | null
    if (!e.isTrusted || !t?.closest || closed || t === document.documentElement || t.closest('[aria-label="Privacy choice"]')) return
    const el = t.closest(PRESS) ?? t, box = el.getBoundingClientRect(), keyed = !e.detail && !e.clientX, cx = keyed ? box.left + box.width / 2 : e.clientX, cy = keyed ? box.top + box.height / 2 : e.clientY
    const hit: Click = { k: 'click', s: address(el), l: said(el), ox: permille(cx - box.left, box.width), oy: permille(cy - box.top, box.height), x: permille(cx, document.documentElement.clientWidth), y: Math.round(cy + scrollY) }
    clicks.push(hit); mark('click', hit.l)
    if (clicks.length > 30) send()
    const link = el.closest('a[href]') as HTMLAnchorElement | null, leaves = !!link && link.href.replace(/#$/, '') !== location.href.replace(/#.*$/, '')
    if (el.matches(FIELD) || leaves) return
    // Something should happen now. If nothing on the page moves within a second, the click was in vain.
    const before = moves, b = burst && e.timeStamp - burst.last < 900 && Math.hypot(cx - burst.x, cy - burst.y) < 30 ? burst : (burst = { n: 0, last: 0, x: cx, y: cy, done: 0, quiet: 0 })
    b.n++; b.last = e.timeStamp
    const clickable = el.matches(PRESS) || getComputedStyle(t).cursor === 'pointer' || t.matches('img,picture,svg,svg *,h2,h3,h4,figure')
    if (!waiting++) seen.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true })
    setTimeout(() => {
      if (!--waiting) { seen.takeRecords(); seen.disconnect() }
      b.done++; if (moves === before && !getSelection()?.toString()) b.quiet++
      if (b.done < b.n || location.pathname !== path) return
      const k = b.n > 2 && b.quiet ? 'rage' : clickable && b.quiet === b.n ? 'dead' : null
      if (k) { clicks.push({ ...hit, k }); mark(k, hit.l) }
    }, 1000)
    last = el
  }
  let last: Element | null = null
  // A style that changes far away is an animation, not an answer to the click.
  const seen = new MutationObserver((list) => { for (const m of list) if (m.attributeName !== 'style' || (last && near(m.target, last))) { moves++; return } })
  const error = (text: string) => { const s = text.replace(/\?[^\s):]*/g, '').slice(0, 180); if (s && errors.length < 3 && !/ResizeObserver loop|^Script error|extension:\/\//.test(s)) { errors.push(s); mark('error', s) } }

  on(document, 'click', (e) => click(e as MouseEvent))
  on(window, 'scroll', () => { moves++; touched = performance.now(); measure() })
  for (const x of ['pointermove', 'pointerdown', 'keydown', 'touchstart']) on(window, x, () => { touched = performance.now() })
  for (const x of ['focusin', 'play', 'hashchange', 'toggle']) on(window, x, (e) => { if (x !== 'focusin' || (e.target as Element).matches?.('input,textarea,select')) moves++ })
  on(window, 'error', (e) => { const x = e as ErrorEvent; if (x.message) error(`${x.message}${x.filename ? ` (${x.filename.split('/').pop()}:${x.lineno})` : ''}`) })
  on(window, 'unhandledrejection', (e) => { const r = (e as PromiseRejectionEvent).reason; error(r instanceof Error ? r.message : String(r ?? '')) })
  on(document, 'visibilitychange', () => { if (document.visibilityState === 'hidden') send() }); on(window, 'pagehide', send)
  const tick = setInterval(() => { if (document.visibilityState === 'visible' && performance.now() - touched < 120_000) seconds++; if (seconds % 20 === 0 && clicks.length) send() }, 1000)
  const count = setTimeout(async () => {
    const q = new URLSearchParams(location.search), utm = (k: string) => q.get(`utm_${k}`) ?? '', known = back(); measure()
    // Only the first page of a tab tells where the visitor came from.
    const r = await track('pageview', { view: key, title: document.title, referrer: first ? document.referrer : '', utm_source: utm('source'), utm_medium: utm('medium'), utm_campaign: utm('campaign'), lang: navigator.language, screen: innerWidth, ...(known === undefined ? {} : { back: known }) })
    first = false; setQuestion(r?.ask ?? '')
    if (!r?.ok) return
    ready = true; rules = r; mayRecord()
  }, 1200)
  if (tape) tape.page(path)
  else if (rules) mayRecord()
  return () => { clearTimeout(count); clearInterval(tick); stops.forEach((f) => f()); seen.disconnect(); send() }
}

export function PageView() {
  const path = usePathname()
  useEffect(() => watchPage(path), [path])
  useEffect(() => {
    const click = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!a || a.dataset.net) return // sharing counts itself
      if (/^(tel|mailto):/.test(a.href) || /\b(wa\.me|api\.whatsapp\.com\/send)/.test(a.href)) track('contact_click', { label: a.protocol === 'tel:' ? 'Phone' : a.protocol === 'mailto:' ? 'Email' : 'WhatsApp' })
      else if (/^https?:$/.test(a.protocol) && a.host !== location.host) track('outbound', { label: a.host.replace(/^www\./, '') })
    }
    const stop = [onConsent(() => { if (watchAnswer() === 'yes') mayRecord(); else { tape?.stop(); tape = null } }), onTrack((type, label) => { if (type !== 'pageview') mark('goal', type === 'search' ? type : `${type}: ${label}`) })]
    document.addEventListener('click', click, true); return () => { document.removeEventListener('click', click, true); stop.forEach((f) => f()) }
  }, [])
  return null
}
