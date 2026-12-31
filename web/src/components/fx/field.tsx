'use client'
import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import { hasGL, whenWanted } from '@/lib/fx'
import { cn } from '@/lib/utils'
import { useFx } from '../site/motion'

/** Living silk behind a dark section. Without a graphics chip, or with the effect off, the plain colour stays. */
export function Silk({ className }: { className?: string }) {
  const on = useFx('webgl'), ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const host = ref.current
    if (!on || !host || !hasGL()) return
    let end: (() => void) | undefined, gone = false, wait = () => {}
    const eye = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; eye.disconnect(); wait = whenWanted(host, () => import('./gl/field').then((m) => { if (!gone) end = m.silk(host) }).catch(() => {})) }, { rootMargin: '160px' })
    eye.observe(host); return () => { gone = true; eye.disconnect(); wait(); end?.() }
  }, [on])
  return <div ref={ref} aria-hidden className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)} />
}

export type SweepHandle = { run: (way: number) => void }
/** A line of embers across the banners when one gives way to the next. */
export function Sweep({ ref }: { ref: Ref<SweepHandle> }) {
  const on = useFx('webgl'), box = useRef<HTMLDivElement>(null), live = useRef<{ run: (way: number) => void; end: () => void } | null>(null)
  useImperativeHandle(ref, () => ({ run: (way) => live.current?.run(way) }), [])
  useEffect(() => {
    const host = box.current
    if (!on || !host || !hasGL()) return
    let gone = false
    const wait = whenWanted(host, () => import('./gl/field').then((m) => { if (!gone) live.current = m.sweep(host) }).catch(() => {}))
    return () => { gone = true; wait(); live.current?.end(); live.current = null }
  }, [on])
  return <div ref={box} aria-hidden className="pointer-events-none absolute inset-0 z-[5] overflow-hidden" />
}
