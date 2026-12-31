'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { useFx } from '../site/motion'

/** One grey bar of an outline. */
export const Bone = ({ className }: { className?: string }) => <span className={cn('bone block', className)} aria-hidden />
/** The outline stays where it is while the real thing takes its place, so nothing jumps. */
export function Handoff({ ready, outline, children, label = 'Loading', className }: { ready: boolean; outline: ReactNode; children?: ReactNode; label?: string; className?: string }) {
  const fx = useFx('handoff'), waited = useRef(!ready), [leaving, setLeaving] = useState(false), [was, setWas] = useState(ready)
  if (was !== ready) { setWas(ready); setLeaving(ready && fx) }
  useEffect(() => { if (!ready) waited.current = true }, [ready])
  useEffect(() => { if (!leaving) return; const t = setTimeout(() => setLeaving(false), 520); return () => clearTimeout(t) }, [leaving])
  return <div className={cn('relative', className)} data-handoff={leaving ? 'now' : undefined}>{!ready ? <div role="status"><span className="sr-only">{label}</span>{outline}</div> : <>{leaving && <div className="handoff-old" aria-hidden>{outline}</div>}<div className={leaving ? 'handoff-new' : undefined}>{children}</div></>}</div>
}
/** Lies over a picture that is still on its way, and dissolves when it is there. Pictures that are already there never get one. */
export function PictureVeil() {
  const fx = useFx('handoff'), ref = useRef<HTMLSpanElement>(null), [state, setState] = useState<'' | 'wait' | 'gone'>('')
  useEffect(() => {
    const img = ref.current?.parentElement?.querySelector('img')
    if (!fx || !img || img.complete || img.loading !== 'lazy') return
    // Only near the screen: further down nothing is loading yet, and nobody would see it.
    const eye = new IntersectionObserver(([e]) => { if (e.isIntersecting) { eye.disconnect(); if (!img.complete) setState('wait') } }, { rootMargin: '200px' }), done = () => setState((s) => s && 'gone')
    eye.observe(img); img.addEventListener('load', done); img.addEventListener('error', done); return () => { eye.disconnect(); img.removeEventListener('load', done); img.removeEventListener('error', done) }
  }, [fx])
  return <span ref={ref} aria-hidden className="picture-veil" data-state={state || undefined} />
}
