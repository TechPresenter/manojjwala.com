'use client'
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import { BookOpen, ChevronDown, List, Moon, Pause, Play, Printer, Square, Sun } from 'lucide-react'
import type { Heading } from '@/lib/article'
import { cn } from '@/lib/utils'
import { GlideMarker } from '../fx/glide'
import { useHydrated } from './header'

/* What the reader has chosen: text size and paper. Kept on the device. */
type Choice = { size: number; tone: 'day' | 'sepia' | 'night' }
const KEY = 'mj_read', EVENT = 'mj-read', START: Choice = { size: 100, tone: 'day' }, SIZES = [85, 92, 100, 110, 122, 136, 150]
let raw: string | null = null, now: Choice = START
function read(): Choice {
  let s: string | null = null
  try { s = localStorage.getItem(KEY) } catch {}
  if (s !== raw) { raw = s; try { const v = JSON.parse(s ?? '{}'); now = { size: SIZES.includes(v.size) ? v.size : 100, tone: ['sepia', 'night'].includes(v.tone) ? v.tone : 'day' } } catch { now = START } }
  return now
}
const save = (v: Partial<Choice>) => { try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...v })) } catch {} window.dispatchEvent(new Event(EVENT)) }
const watch = (f: () => void) => { window.addEventListener(EVENT, f); window.addEventListener('storage', f); return () => { window.removeEventListener(EVENT, f); window.removeEventListener('storage', f) } }
const useChoice = () => useSyncExternalStore(watch, read, () => START)

/** The article itself. Everything inside follows the size and paper the reader has chosen, as far as the design offers them. */
export function Reader({ children, sized, toned, style, className, ...rest }: { children: ReactNode; sized: boolean; toned: boolean; style?: CSSProperties; className?: string; 'data-layout'?: string }) {
  const c = useChoice(), tone = toned ? c.tone : 'day'
  return <article {...rest} data-paper={tone} data-tone={tone === 'night' ? 'dark' : undefined} className={cn('article @container', className)} style={{ ...style, '--zoom': sized ? c.size / 100 : 1 } as CSSProperties}>{children}</article>
}

export function Progress({ still }: { still?: boolean }) {
  const bar = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (still) return
    let frame = 0
    const draw = () => { frame = 0; const t = document.getElementById('article-text'); if (!t || !bar.current) return; const r = t.getBoundingClientRect(), way = r.height - innerHeight * 0.75; bar.current.style.transform = `scaleX(${way <= 0 ? (r.top < innerHeight * 0.4 ? 1 : 0) : Math.max(0, Math.min(1, (innerHeight * 0.25 - r.top) / way))})` }
    const ask = () => { frame ||= requestAnimationFrame(draw) }
    draw(); window.addEventListener('scroll', ask, { passive: true }); window.addEventListener('resize', ask)
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', ask); window.removeEventListener('resize', ask) }
  }, [still])
  return <div aria-hidden className={cn('no-print pointer-events-none top-0 right-0 left-0 z-[45] h-[3.5px]', still ? 'absolute' : 'fixed')}><span ref={bar} className="block h-full origin-left bg-flame" style={{ transform: `scaleX(${still ? 0.38 : 0})` }} /></div>
}

/** Table of contents. It marks the part that is being read. */
export function Contents({ list, title, numbers, fold, className, still }: { list: Heading[]; title: string; numbers: boolean; /** Can be closed; for the box above the text. */ fold?: boolean; className?: string; still?: boolean }) {
  const [at, setAt] = useState(still ? list[0]?.id : ''), box = useRef<HTMLOListElement>(null)
  useEffect(() => {
    if (still) return
    let frame = 0
    const look = () => { frame = 0; let on = ''; for (const h of list) { const el = document.getElementById(h.id); if (el && el.getBoundingClientRect().top < innerHeight * 0.32) on = h.id } setAt(on) }
    const ask = () => { frame ||= requestAnimationFrame(look) }
    look(); window.addEventListener('scroll', ask, { passive: true }); return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', ask) }
  }, [list, still])
  // A long list scrolls along with the text.
  useEffect(() => { const l = box.current, a = l?.querySelector<HTMLElement>('[aria-current]'); if (l && a && l.scrollHeight > l.clientHeight) l.scrollTo({ top: a.offsetTop - l.clientHeight / 2, behavior: 'smooth' }) }, [at])
  // 1, 2, 2.1, 2.2, 3
  const marks: string[] = []; let big = 0, small = 0
  for (const h of list) { if (h.deep && big) small++; else { big++; small = 0 } marks.push(small ? `${big}.${small}` : String(big)) }
  const items = <ol ref={box} className="toc-list">{list.map((h, i) => <li key={h.id} data-deep={h.deep && marks[i].includes('.') ? '' : undefined}><a href={`#${h.id}`} aria-current={at === h.id ? 'location' : undefined} onClick={(e) => { const el = document.getElementById(h.id); if (!el || e.ctrlKey || e.metaKey) return; e.preventDefault(); openAround(el); history.replaceState(null, '', `#${encodeURIComponent(h.id)}`); el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' }); el.tabIndex = -1; el.focus({ preventScroll: true }) }}>{numbers && <span className="toc-no">{marks[i]}</span>}<span>{h.text}</span></a></li>)}</ol>
  const head = <><List className="size-[1.15em] text-mark" aria-hidden />{title}</>
  return fold ? <details open className={cn('toc toc-box group no-print', className)}><summary lang="hi" className="flex cursor-pointer list-none items-center gap-2.5 font-heading text-[1.12em] font-semibold text-strong [&::-webkit-details-marker]:hidden">{head}<ChevronDown className="ml-auto size-5 text-mark transition-transform group-open:rotate-180" aria-hidden /></summary><nav aria-label={title} lang="hi" className="mt-3">{items}</nav></details>
    : <nav aria-label={title} lang="hi" className={cn('toc no-print', className)}><p className="mb-3 flex items-center gap-2.5 font-heading text-[1.12em] font-semibold text-strong">{head}</p>{items}</nav>
}

/** A heading may stand in a part that opens on a click. */
function openAround(el: Element) { for (let d = el.closest('details'); d; d = d.parentElement?.closest('details') ?? null) d.open = true }

/* ---------- Reading aloud ---------- */
type Say = { state: 'off' | 'on' | 'wait'; note: string }
const PACE = [1, 1.25, 1.5, 0.8]
function useVoice() {
  const [say, setSay] = useState<Say>({ state: 'off', note: '' }), [pace, setPace] = useState(1), job = useRef({ id: 0, at: 0, pace: 1, parts: [] as { el: HTMLElement; text: string }[] })
  const mark = (el?: HTMLElement) => { document.querySelectorAll('#article-text .is-read').forEach((x) => x.classList.remove('is-read')); if (!el) return; el.classList.add('is-read'); const r = el.getBoundingClientRect(); if (r.bottom < 90 || r.top > innerHeight * 0.8) el.scrollIntoView({ behavior: 'smooth', block: 'center' }) }
  const stop = () => { job.current.id++; speechSynthesis.cancel(); mark(); setSay({ state: 'off', note: '' }) }
  const next = (id: number, voice: SpeechSynthesisVoice | undefined, lang: string) => {
    const j = job.current
    if (id !== j.id) return
    const part = j.parts[j.at]
    if (!part) return stop()
    const u = new SpeechSynthesisUtterance(part.text); u.lang = lang; u.rate = j.pace; if (voice) u.voice = voice
    u.onend = () => { if (id === j.id) { j.at++; next(id, voice, lang) } }
    u.onerror = (e) => { if (id === j.id && !['interrupted', 'canceled'].includes(e.error)) { stop(); setSay({ state: 'off', note: 'आवाज़ शुरू नहीं हो सकी।' }) } }
    mark(part.el); speechSynthesis.speak(u)
  }
  const voices = () => new Promise<SpeechSynthesisVoice[]>((ok) => { const v = speechSynthesis.getVoices(); if (v.length) return ok(v); const t = setTimeout(() => ok(speechSynthesis.getVoices()), 1500); speechSynthesis.addEventListener('voiceschanged', () => { clearTimeout(t); ok(speechSynthesis.getVoices()) }, { once: true }) })
  const start = async (from = 0) => {
    const root = document.getElementById('article-text'); if (!root) return
    root.querySelectorAll('details').forEach((d) => { d.open = true })
    // Browsers stop after about fifteen seconds in one go, so every sentence is spoken on its own.
    const parts = [...root.querySelectorAll<HTMLElement>('h2,h3,h4,p,li,blockquote,summary')].filter((el) => !el.querySelector('p,li')).flatMap((el) => (el.innerText.match(/[^।.!?\n]+[।.!?]*/g) ?? []).flatMap((s) => s.match(/.{1,190}(?:\s|$)|.{1,190}/gs) ?? []).map((text) => ({ el, text: text.trim() })).filter((x) => /[\p{L}\p{N}]/u.test(x.text)))
    if (!parts.length) return
    const hindi = /[\u0900-\u097F]/.test(root.innerText), lang = hindi ? 'hi-IN' : 'en-IN', id = ++job.current.id
    speechSynthesis.cancel(); setSay({ state: 'on', note: '' })
    const all = await voices(), fit = all.filter((v) => v.lang.toLowerCase().startsWith(hindi ? 'hi' : 'en'))
    if (id !== job.current.id) return
    if (all.length && !fit.length) return setSay({ state: 'off', note: 'इस फ़ोन या कंप्यूटर में हिंदी आवाज़ नहीं है। इसे भाषा की सेटिंग में जोड़ा जा सकता है।' })
    Object.assign(job.current, { at: from, parts }); next(id, fit[0], lang)
  }
  useEffect(() => { const j = job.current; return () => { j.id++; if ('speechSynthesis' in window) speechSynthesis.cancel() } }, []) // also one that is still waiting for its voice
  return { say, pace, stop, start: () => start(), pause: () => { speechSynthesis.pause(); setSay({ state: 'wait', note: '' }) }, go: () => { speechSynthesis.resume(); setSay({ state: 'on', note: '' }) }, faster: () => { const p = PACE[(PACE.indexOf(pace) + 1) % PACE.length]; setPace(p); job.current.pace = p; if (say.state !== 'off') start(job.current.at) } }
}

export function ReaderTools({ size, tone, listen, print, children, still }: { size: boolean; tone: boolean; listen: boolean; print: boolean; children?: ReactNode; still?: boolean }) {
  const c = useChoice(), v = useVoice(), ready = useHydrated(), i = SIZES.indexOf(c.size), talk = listen && (still || !ready || 'speechSynthesis' in window)
  if (!size && !tone && !listen && !print && !children) return null
  const b = 'tool-b', TONES = [['day', 'सफ़ेद पृष्ठ', Sun], ['sepia', 'पीला पृष्ठ', BookOpen], ['night', 'काला पृष्ठ', Moon]] as const
  return (
    <div className="no-print">
      <div lang="hi" role="group" aria-label="पढ़ने के साधन" className="tools">
        {talk && <div className="tool-set" style={ready || still ? undefined : { visibility: 'hidden' }}>{v.say.state === 'off' ? <button type="button" className={cn(b, 'tool-main')} onClick={v.start}><Play className="size-4 fill-current" aria-hidden />लेख सुनें</button> : <><button type="button" className={cn(b, 'tool-main')} onClick={v.say.state === 'on' ? v.pause : v.go}>{v.say.state === 'on' ? <><Pause className="size-4 fill-current" aria-hidden />रोकें</> : <><Play className="size-4 fill-current" aria-hidden />आगे सुनें</>}</button><button type="button" className={b} onClick={v.faster} aria-label={`गति ${v.pace} गुना, बदलें`}>{v.pace}×</button><button type="button" className={b} onClick={v.stop} aria-label="बंद करें"><Square className="size-3.5 fill-current" aria-hidden /></button></>}</div>}
        {size && <div className="tool-set" role="group" aria-label="अक्षरों का आकार"><button type="button" className={b} disabled={i <= 0} aria-label="अक्षर छोटे करें" onClick={() => save({ size: SIZES[i - 1] })}><span className="text-[.86em]">अ−</span></button><button type="button" className={cn(b, 'min-w-13 text-[.86em] tabular-nums')} aria-label={`आकार ${c.size} प्रतिशत, सामान्य करें`} onClick={() => save({ size: 100 })}>{c.size}%</button><button type="button" className={b} disabled={i >= SIZES.length - 1} aria-label="अक्षर बड़े करें" onClick={() => save({ size: SIZES[i + 1] })}><span className="text-[1.18em]">अ+</span></button></div>}
        {tone && <div className="tool-set relative isolate" role="group" aria-label="पृष्ठ का रंग"><GlideMarker className="tool-mark rounded-full" />{TONES.map(([k, name, I]) => <button key={k} type="button" className={cn('glide-tab', b)} aria-pressed={c.tone === k} aria-label={name} title={name} onClick={() => save({ tone: k })}><I className="size-[1.1em]" aria-hidden /></button>)}</div>}
        {print && <div className="tool-set"><button type="button" className={b} aria-label="छापें या PDF बनाएँ" title="छापें या PDF बनाएँ" onClick={() => window.print()}><Printer className="size-[1.1em]" aria-hidden /></button></div>}
        {children && <div className="ml-auto">{children}</div>}
      </div>
      <p role="status" lang="hi" className={v.say.note ? 't-small mt-2 text-soft' : 'sr-only'}>{v.say.note}</p>
    </div>
  )
}
