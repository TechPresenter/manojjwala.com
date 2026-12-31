'use client'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Move } from '@/lib/look'
import { useGsap } from '@/components/blocks/motion-parts'
import { Calm, useStill } from './motion'

const Fx = createContext('')
/** Splits a heading into words, so they can come in one after the other. Letters are never split: Hindi letters join. */
export function Words({ children }: { children?: string | number | null }) {
  const fx = useContext(Fx), text = String(children ?? '')
  if (!fx || ['mark', 'shimmer'].includes(fx) || !text.trim()) return text
  return text.split(/(\s+)/).map((w, i) => /^\s*$/.test(w) ? w : <span key={i} className="w" style={{ '--i': i / 2 } as React.CSSProperties}>{w}</span>)
}

const DIGITS = '०१२३४५६७८९'
/** Counts up to the first number in a text when it comes into view: "350+" or "३५०". */
export function Count({ children, on }: { children?: string | number | null; on?: boolean }) {
  const still = useStill(), text = String(children ?? ''), [shown, setShown] = useState<string | null>(null), ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = ref.current, found = text.match(/[\d०-९][\d०-९,.]*/)
    if (!el || !on || still || !found || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const hindi = /[०-९]/.test(found[0]), goal = Number(found[0].replace(/[०-९]/g, (d) => String(DIGITS.indexOf(d))).replace(/,/g, '')), comma = found[0].includes(',')
    if (!goal || goal > 1e9 || /\./.test(found[0])) return
    let frame = 0
    const write = (n: number) => { const s = comma ? n.toLocaleString('en-IN') : String(n); setShown(text.replace(found[0], hindi ? s.replace(/\d/g, (d) => DIGITS[+d]) : s)) }
    const watch = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; watch.disconnect(); const from = goal > 1500 && goal < 2200 ? goal - 60 : 0, begin = performance.now(); const step = (t: number) => { const k = Math.min(1, (t - begin) / 1400), done = 1 - (1 - k) ** 3; write(Math.round(from + (goal - from) * done)); if (k < 1) frame = requestAnimationFrame(step); else setShown(null) }; frame = requestAnimationFrame(step) }, { threshold: 0.4 })
    watch.observe(el)
    return () => { watch.disconnect(); cancelAnimationFrame(frame) }
  }, [text, on, still])
  return <span ref={ref}>{shown ?? text}</span>
}

/** Asks a section in the builder to show its animation once. */
export const play = (id: string) => window.dispatchEvent(new CustomEvent('mj-play', { detail: id }))

export function MotionBox({ id, move: m = {}, children }: { id: string; move?: Move; children: ReactNode }) {
  const still = useStill(), ref = useRef<HTMLDivElement>(null), [run, setRun] = useState(0), live = !still || run > 0
  const enter = m.enter ? m.what || 'content' : '', watched = !!(enter || m.text)
  useEffect(() => { document.documentElement.dataset.live = '' }, [])
  useEffect(() => { const go = (e: Event) => { if ((e as CustomEvent).detail === id) setRun((n) => n + 1) }; window.addEventListener('mj-play', go); return () => window.removeEventListener('mj-play', go) }, [id])
  useEffect(() => {
    const el = ref.current
    if (!el || !live || !watched) return
    el.classList.remove('seen')
    if (still) { const t = setTimeout(() => el.classList.add('seen'), 90), end = setTimeout(() => setRun(0), 90 + 1000 * ((m.time ?? 0.9) + (m.delay ?? 0) + 14 * (m.gap ?? 0.12) + 1)); return () => { clearTimeout(t); clearTimeout(end) } }
    const watch = new IntersectionObserver(([e]) => {
      // Whatever has already been scrolled past counts as seen.
      if (e.isIntersecting || e.boundingClientRect.bottom < 0) { el.classList.add('seen'); if (!m.again) watch.disconnect() } else if (m.again) el.classList.remove('seen')
    }, { rootMargin: '0px 0px -12% 0px' })
    watch.observe(el)
    return () => watch.disconnect()
  }, [live, watched, still, run, m.again, m.time, m.delay, m.gap])
  useGsap(ref, (gsap) => {
    const el = ref.current!, n = (m.force ?? 50) / 50, scrub = 0.5, st = { trigger: el, start: 'top bottom', end: 'bottom top', scrub }
    const all = (q: string) => [...el.querySelectorAll<HTMLElement>(q)].filter((x) => x.closest('[data-b]') === el), first = (q: string) => all(q)[0]
    if (m.scroll === 'drift' && first('.b-pic, .drift')) gsap.fromTo(first('.b-pic') ?? all('.drift'), { yPercent: -10 * n }, { yPercent: 10 * n, ease: 'none', scrollTrigger: st })
    if (m.scroll === 'rise') gsap.fromTo(el.querySelector(':scope > .fr > *'), { y: 70 * n }, { y: -70 * n, ease: 'none', scrollTrigger: st })
    if (m.scroll === 'grow') gsap.fromTo(el.querySelector(':scope > .fr > *'), { scale: Math.max(0.6, 1 - 0.14 * n), opacity: 0.4 }, { scale: 1, opacity: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'top 35%', scrub } })
    if (m.scroll === 'fade') gsap.fromTo(el.querySelector(':scope > .fr > *'), { opacity: 1, y: 0 }, { opacity: 0.1, y: -40 * n, ease: 'none', scrollTrigger: { trigger: el, start: 'bottom 40%', end: 'bottom top', scrub } })
    if (m.scroll === 'across' && first('h1, h2')) gsap.fromTo(first('h1, h2'), { xPercent: 9 * n }, { xPercent: -5 * n, ease: 'none', scrollTrigger: st })
    if (m.scroll === 'turn') all('img').forEach((i, k) => gsap.fromTo(i, { rotate: (k % 2 ? 4 : -4) * n }, { rotate: (k % 2 ? -3 : 3) * n, ease: 'none', scrollTrigger: { trigger: i, start: 'top bottom', end: 'bottom top', scrub } }))
  }, !!m.scroll && m.scroll !== 'pin')
  return (
    <div ref={ref} data-b={id} className="b" data-in={(live && enter) || undefined} data-text={(live && m.text) || undefined} data-hover={m.hover || undefined} data-loop={(!still && m.loop) || undefined} data-scroll={m.scroll === 'pin' && !still ? 'pin' : undefined}>
      <Calm.Provider value={!!enter}><Fx.Provider value={m.text ?? ''}>{children}</Fx.Provider></Calm.Provider>
    </div>
  )
}
