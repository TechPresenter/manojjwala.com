'use client'
import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import { Nib } from './art'

const TIME: Record<string, number> = { slow: 70, normal: 46, fast: 28 }
/** Names that pass by without a break. They hurry a little while the page is scrolled and stop under the pointer. */
export function Ticker({ names, label, look = 'press', speed = 'normal', rows = 1, still }: { names: string[]; label?: string; look?: string; speed?: string; rows?: number; still?: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = box.current
    if (!el || still || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let last = scrollY, rate = 1, frame = 0, seen = false
    const moves = () => [...el.querySelectorAll('.ticker-row')].flatMap((r) => r.getAnimations())
    const step = () => { rate += (1 - rate) * 0.06; if (Math.abs(rate - 1) < 0.02) { rate = 1; frame = 0 } moves().forEach((a) => { a.playbackRate = rate }); if (frame) frame = requestAnimationFrame(step) }
    const scroll = () => { const d = Math.abs(scrollY - last); last = scrollY; if (!seen) return; rate = Math.min(5, Math.max(rate, 1 + d / 22)); if (!frame) frame = requestAnimationFrame(step) }
    const eye = new IntersectionObserver(([e]) => { seen = e.isIntersecting; el.classList.toggle('is-away', !seen) }); eye.observe(el)
    addEventListener('scroll', scroll, { passive: true })
    return () => { removeEventListener('scroll', scroll); eye.disconnect(); cancelAnimationFrame(frame) }
  }, [still])
  if (!names.length) return null
  const times = Math.max(1, Math.ceil(9 / names.length)), list = Array.from({ length: times }, () => names).flat()
  const half = (hidden: boolean, row: number) => <ul aria-hidden={hidden || undefined} className="ticker-half">{list.map((name, i) => <li key={i} aria-hidden={i >= names.length || undefined} lang="hi" className="ticker-item" style={{ '--i': i % 9 } as React.CSSProperties}><span className={cn('ticker-name', (i + row) % 2 === 1 && 'alt')}>{name}</span><span className="ticker-mark" aria-hidden><Nib className="h-[1.1em] w-[.75em]" /></span></li>)}</ul>
  return (
    <div ref={box} className={cn('ticker', still && 'is-still')} data-look={look}>
      {label && <p lang="hi" className="ticker-label"><Nib className="h-5 w-3.5 shrink-0 text-flame" />{label}</p>}
      <div className="ticker-view">{Array.from({ length: rows === 2 ? 2 : 1 }, (_, r) => <div key={r} aria-hidden={r > 0 || undefined} className="ticker-row" data-back={r === 1 || undefined} style={{ '--time': `${Math.round((TIME[speed] ?? TIME.normal) * list.length / 9)}s` } as React.CSSProperties}>{half(false, r)}{half(true, r)}</div>)}</div>
    </div>
  )
}
