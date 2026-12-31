'use client'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { calmDevice } from '@/lib/fx'
import { cn } from '@/lib/utils'
import { useFx } from '../site/motion'

const HINDI = '०१२३४५६७८९'
/** A number whose digits roll to their new value. The digits are drawn by CSS; readers and search engines get the plain text. */
export function Roll({ value, say, className }: { value: string | number; /** What is read aloud when the picture is only on its way there. */ say?: string; className?: string }) {
  const on = useFx('rolls'), text = String(value), parts = text.split(/([\d०-९])/).filter(Boolean), n = parts.length
  if (!on) return <span className={className}>{text}</span>
  return <span className={cn('roll', className)}><span className="sr-only">{say ?? text}</span><span aria-hidden className="roll-in">{parts.map((c, i) => { const h = HINDI.indexOf(c), d = c.length === 1 && c >= '0' && c <= '9' ? +c : h; return d >= 0 && c.length === 1 ? <i key={n - i} className="roll-d" data-hi={h >= 0 ? '' : undefined} style={{ '--d': d, '--i': Math.min(n - i, 8) } as CSSProperties} /> : <i key={`${n - i}t`} className="roll-c" data-c={c} /> })}</span></span>
}
/** Figures in a text start at zero and roll up when they are first seen. */
export function RollUp({ children, on }: { children?: string | number | null; on?: boolean }) {
  const text = String(children ?? ''), ref = useRef<HTMLSpanElement>(null), rolls = useFx('rolls'), [zero, setZero] = useState(false), go = !!on && rolls && /[\d०-९]/.test(text)
  useEffect(() => {
    const el = ref.current
    if (!el || !go || calmDevice() || el.getBoundingClientRect().top < innerHeight) return
    const eye = new IntersectionObserver(([e]) => { if (e.isIntersecting) { eye.disconnect(); setZero(false) } }, { threshold: 0.6 })
    const frame = requestAnimationFrame(() => { setZero(true); eye.observe(el) })
    return () => { cancelAnimationFrame(frame); eye.disconnect() }
  }, [go])
  return <span ref={ref}>{go ? <Roll className="roll-slow" say={text} value={zero ? text.replace(/\d/g, '0').replace(/[०-९]/g, '०') : text} /> : text}</span>
}
