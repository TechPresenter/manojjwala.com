'use client'
import { useEffect, useRef } from 'react'
import { animate } from 'framer-motion'
import { calmDevice } from '@/lib/fx'
import { cn } from '@/lib/utils'
import { useFx } from '../site/motion'

const CHOSEN = '[aria-pressed=true],[aria-selected=true],[aria-current]:not([aria-current=false]),[data-on=true]'
/** A marker that glides to the chosen tab. Put it into the box around the tabs, which needs `relative isolate`; the tabs get the class `glide-tab`.
 *  Until it runs, or without it, every tab shows its own background as before. */
export function GlideMarker({ match = CHOSEN, hover, li, className }: { match?: string; /** Follows the pointer over elements like these instead. */ hover?: string; li?: boolean; className?: string }) {
  const on = useFx('glide'), ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = ref.current, box = el?.parentElement
    if (!on || !el || !box) return
    let hot: Element | null = null, there = false, run: { stop: () => void } | undefined, was = ''
    const place = (jump = false) => {
      const to = hover ? hot : box.querySelector(match)
      if (!to || !to.getClientRects().length) { el.style.opacity = '0'; there = false; was = ''; return }
      const a = box.getBoundingClientRect(), b = to.getBoundingClientRect(), k = a.width / (box.offsetWidth || 1) || 1
      const x = (b.left - a.left) / k - box.clientLeft + box.scrollLeft, y = (b.top - a.top) / k - box.clientTop + box.scrollTop, width = b.width / k, height = b.height / k, key = [x, y, width, height].map(Math.round).join()
      if (key === was) return
      was = key; el.style.opacity = '1'; el.style.borderRadius = getComputedStyle(to).borderRadius; run?.stop()
      if (!there || jump || calmDevice()) run = animate(el, { x, y, width, height }, { duration: 0 })
      else run = animate(el, { x, y, width, height }, { type: 'spring', stiffness: 420, damping: 33, mass: 0.85 })
      there = true
    }
    const eye = new MutationObserver(() => place()), size = new ResizeObserver(() => place(true))
    const over = (e: Event) => { const t = (e.target as Element).closest(hover!); if (t && box.contains(t)) { hot = t; place() } }, out = () => { hot = null; place() }
    if (hover) { box.addEventListener('pointerover', over); box.addEventListener('pointerleave', out) } else { eye.observe(box, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed', 'aria-selected', 'aria-current', 'data-on'] }); size.observe(box); box.dataset.glide = '' }
    place(true)
    return () => { run?.stop(); eye.disconnect(); size.disconnect(); box.removeEventListener('pointerover', over); box.removeEventListener('pointerleave', out); if (!hover) delete box.dataset.glide }
  }, [on, match, hover])
  const Tag = (li ? 'li' : 'span') as 'span'
  return <Tag ref={ref as never} aria-hidden role={li ? 'presentation' : undefined} className={cn('glide pointer-events-none absolute top-0 left-0 -z-10 block opacity-0', className)} />
}
