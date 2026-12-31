'use client'
import { record } from '@rrweb/record'

/** Pages that show something personal: nothing there is recorded, and no click is kept. The server has the same list. */
export const PRIVATE = /^\/(admin|checkout|order|track-order|donate\/thank-you|unsubscribe)(\/|$)/
export type Mark = 'page' | 'click' | 'rage' | 'dead' | 'error' | 'goal'
type Session = { id: string; part: number; until: number }
type Ev = { type: number; data: unknown; timestamp: number }
const KEY = 'mj_rec', ACTIVE = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart'] as const

export function session(share: number, minutes: number): Session | null {
  try {
    const old = sessionStorage.getItem(KEY)
    if (old === 'no') return null
    if (old) { const s = JSON.parse(old) as Session; return s.until > Date.now() ? s : null }
    if (Math.random() * 100 >= share) { sessionStorage.setItem(KEY, 'no'); return null }
    return { id: Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => n.toString(16).padStart(2, '0')).join(''), part: 0, until: Date.now() + minutes * 60_000 }
  } catch { return null }
}
const pack = async (text: string) => typeof CompressionStream === 'undefined' ? new Blob([text]) : new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).blob()

type Node = { tagName?: string; attributes?: Record<string, unknown>; childNodes?: Node[] }

/** Records this visit until it is stopped, the time is over or the server has enough. */
export function startRecording(s: Session) {
  let events: Ev[] = [], marks: { t: number; k: Mark; l: string }[] = [], halt: (() => void) | undefined, over = false, moved = performance.now()
  // Whatever is typed is masked in the field itself; here also where the page repeats it, such as "Results for …".
  let hide: RegExp | null = null
  const typed = new Set<string>(), note = (v: string | null) => { const t = v?.trim(); if (t && t.length > 1 && t.length < 200 && !typed.has(t)) { typed.add(t); hide = null } }
  note(new URLSearchParams(location.search).get('q'))
  // The longest words first: every letter typed makes an entry, and "ra" must not leave "mesh" behind.
  const mask = (t: string) => { if (!typed.size) return t; hide ??= new RegExp([...typed].sort((a, b) => b.length - a.length).map((x) => x.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('|'), 'giu'); return t.replace(hide, (x) => '•'.repeat(Math.min(12, x.length))) }
  /** Addresses lose everything after "?", since a search or a personal link stands there. */
  const scrub = (a: Record<string, unknown>) => { for (const k of ['href', 'action', 'title', 'alt', 'aria-label', 'content', 'placeholder']) if (typeof a[k] === 'string') a[k] = mask(k === 'href' || k === 'action' ? (a[k] as string).replace(/[?].*$/, '') : a[k] as string) }
  const clean = (n?: Node) => { if (!n) return; if (n.attributes) scrub(n.attributes); n.childNodes?.forEach(clean) }
  const keep = () => { try { sessionStorage.setItem(KEY, over ? 'no' : JSON.stringify(s)) } catch { /* private window */ } }
  // Parts still waiting when a private page opens belong to the page before it.
  let at = location.pathname
  const body = (list: Ev[], m: typeof marks) => JSON.stringify({ id: s.id, part: s.part++, path: at, w: innerWidth, h: innerHeight, events: list, marks: m })
  /** Marks travel with events; an empty one carries them when nothing else happened. */
  const carry = () => { if (!events.length && marks.length) events.push({ type: 5, data: { tag: 'mark', payload: {} }, timestamp: Date.now() }) }
  const flush = async () => {
    carry()
    if (!events.length) return
    const text = body(events, marks); events = []; marks = []; keep()
    const data = await pack(text)
    const r = await fetch('/api/v1/public/replay', { method: 'POST', body: data, keepalive: data.size < 60_000, headers: { 'Content-Type': 'application/octet-stream' } }).then((x) => x.ok ? x.json() : { data: { stop: true } }, () => null)
    if (r?.data?.stop) end()
  }
  /** While the page closes there is only time for small parts that need no answer. */
  const last = () => {
    carry(); let part: Ev[] = [], size = 0, m = marks
    const send = () => { if (part.length) navigator.sendBeacon('/api/v1/public/replay', new Blob([body(part, m)], { type: 'application/octet-stream' })); part = []; size = 0; m = [] }
    for (const e of events) { const n = JSON.stringify(e).length; if (size && size + n > 50_000) send(); part.push(e); size += n }
    send(); events = []; marks = []; keep()
  }
  const run = () => {
    if (halt || over || PRIVATE.test(location.pathname)) return
    halt = record({
      emit(e) {
        if (PRIVATE.test(location.pathname)) return pause()
        const ev = e as unknown as Ev
        if (ev.type === 4) { const d = ev.data as { href: string }; d.href = d.href.replace(/[?#].*$/, '') }
        if (ev.type === 2) clean((ev.data as { node: Node }).node)
        else if (ev.type === 3) { const d = ev.data as { source: number; adds?: { node: Node }[]; attributes?: { attributes: Record<string, unknown> }[] }; if (d.source === 0) { d.adds?.forEach((x) => clean(x.node)); d.attributes?.forEach((x) => scrub(x.attributes)) } }
        events.push(ev)
        if (ev.type === 2) setTimeout(flush)
      },
      maskAllInputs: true, maskInputOptions: { password: true, text: true, email: true, tel: true, number: true, search: true, url: true, textarea: true, select: true }, maskTextSelector: '*',
      maskTextFn: mask,
      blockSelector: '[data-private], iframe', slimDOMOptions: 'all', inlineStylesheet: true, recordCanvas: false, collectFonts: false, sampling: { mousemove: 80, scroll: 150, media: 800, input: 'last' }, errorHandler: () => true,
    }) ?? undefined
  }
  const pause = () => { halt?.(); halt = undefined }
  const active = () => { moved = performance.now(); if (!halt && document.visibilityState === 'visible') run() }
  const input = (e: Event) => { const t = e.target as HTMLInputElement; if (t && 'value' in t && typeof t.value === 'string') note(t.value) }
  const hidden = () => { if (document.visibilityState === 'hidden') last() }
  const timer = setInterval(() => { if (Date.now() > s.until) return end(); if (halt && performance.now() - moved > 90_000) pause(); flush() }, 5000)
  function end() { if (over) return; over = true; clearInterval(timer); pause(); keep(); ACTIVE.forEach((x) => removeEventListener(x, active, true)); document.removeEventListener('input', input, true); document.removeEventListener('visibilitychange', hidden); removeEventListener('pagehide', last) }
  ACTIVE.forEach((x) => addEventListener(x, active, { capture: true, passive: true })); document.addEventListener('input', input, true); document.addEventListener('visibilitychange', hidden); addEventListener('pagehide', last)
  keep(); run()
  return {
    mark(k: Mark, l = '') { if (!over && !PRIVATE.test(location.pathname)) marks.push({ t: Date.now(), k, l: (k === 'page' ? l : mask(l)).slice(0, 190) }) },
    page(path: string) { if (PRIVATE.test(path)) { pause(); flush() } else { at = path; note(new URLSearchParams(location.search).get('q')); run(); this.mark('page', path) } },
    /** The visitor took the consent back: what was not sent yet is thrown away. */
    stop() { events = []; marks = []; end(); try { sessionStorage.removeItem(KEY) } catch { /* nothing was kept */ } },
    get on() { return !over },
  }
}
