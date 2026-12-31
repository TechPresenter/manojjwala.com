'use client'
import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { useStill } from '@/components/site/motion'

type Gsap = typeof import('gsap').gsap
/** From this width on, effects may follow the scrolling. ScrollTrigger works in every frame, which a phone should not pay for a small drift. */
export const WIDE = '(min-width: 768px)'
/** Loads GSAP only when a block on the page uses it, and cleans up after itself. With 'wide' the scroll part is left out on phones. */
export function useGsap(ref: RefObject<HTMLElement | null>, work: (gsap: Gsap) => void, scroll: boolean | 'wide' = false) {
  const still = useStill()
  const job = useRef(work)
  useEffect(() => { job.current = work })
  useEffect(() => {
    if (still || !ref.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let ctx: ReturnType<Gsap['context']> | undefined, gone = false
    Promise.all([import('gsap'), scroll === true || (scroll && matchMedia(WIDE).matches) ? import('gsap/ScrollTrigger') : null]).then(([{ gsap }, st]) => {
      if (gone || !ref.current) return
      if (st) gsap.registerPlugin(st.ScrollTrigger)
      ctx = gsap.context(() => job.current(gsap), ref.current)
    }).catch(() => {})
    return () => { gone = true; ctx?.revert() }
  }, [ref, scroll, still])
}

/** Draws the globe lines like ink from a pen, and lets the globe drift a little with the page. */
export function DrawIn({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useGsap(ref, (gsap) => {
    if (ref.current?.querySelector('.draw')) gsap.to('.draw path, .draw ellipse, .draw circle', { strokeDashoffset: 0, duration: 2.2, ease: 'power2.inOut', stagger: 0.09 })
    if (matchMedia(WIDE).matches && ref.current?.querySelector('.drift')) gsap.to('.drift', { yPercent: 14, ease: 'none', scrollTrigger: { trigger: ref.current, start: 'top top', end: 'bottom top', scrub: true } })
  }, 'wide')
  return <div ref={ref} className={className}>{children}</div>
}
/** The line of the timeline fills as the reader moves down. */
export function InkLine({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useGsap(ref, (gsap) => {
    gsap.fromTo('.ink', { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: ref.current, start: 'top 70%', end: 'bottom 60%', scrub: 0.4 } })
  }, true)
  return <div ref={ref} className={className}>{children}</div>
}
