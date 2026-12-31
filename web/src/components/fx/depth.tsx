'use client'
import { Children, useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { calmDevice } from '@/lib/fx'
import { useGsap } from '../blocks/motion-parts'
import { useFx } from '../site/motion'

let layers = 0
/** Put into a dialog: while it is open, the page behind it steps back. On a phone the dialog covers the whole page, so nothing would be seen of it. */
export function Recede() {
  const on = useFx('stack')
  useEffect(() => {
    if (!on || calmDevice() || matchMedia('(max-width: 480px)').matches) return
    const root = document.documentElement, page = document.querySelector<HTMLElement>('.stage'); layers++
    // The page can grow or shrink meanwhile, because filters apply at once.
    const fit = () => { const top = Math.max(0, scrollY - (page?.offsetTop ?? 0)); root.style.setProperty('--eye', `${top + innerHeight / 2}px`); root.style.setProperty('--above', `${top}px`); root.style.setProperty('--below', `${Math.max(0, (page?.offsetHeight ?? 0) - top - innerHeight)}px`) }
    fit(); const size = new ResizeObserver(fit); if (page) size.observe(page); root.dataset.deep = ''
    return () => { size.disconnect(); if (--layers === 0) delete root.dataset.deep }
  }, [on])
  return null
}
/** Panels that lie on each other like sheets of paper: each new one covers the last, and the last steps back. */
export function StackCards({ children }: { children: ReactNode }) {
  const on = useFx('stack'), ref = useRef<HTMLDivElement>(null), list = Children.toArray(children)
  useGsap(ref, (gsap) => {
    if (!on || !matchMedia('(min-width: 820px) and (min-height: 620px)').matches) return
    const cards = gsap.utils.toArray<HTMLElement>('.stack-card')
    cards.forEach((c, i) => { if (i === cards.length - 1) return; gsap.to(c.firstElementChild, { scale: 0.9 + 0.02 * Math.min(i, 3), y: -14, '--dim': 0.5, ease: 'none', scrollTrigger: { trigger: cards[i + 1], start: 'top 88%', end: 'top 18%', scrub: 0.3 } }) })
  }, 'wide')
  return <div ref={ref} className="stack" data-on={on || undefined}>{list.map((c, i) => <div key={i} className="stack-card" style={{ '--i': i } as CSSProperties}><div className="stack-face">{c}</div></div>)}</div>
}
