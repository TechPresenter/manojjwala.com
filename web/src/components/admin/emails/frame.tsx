'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

/** Shows an email as the reader sees it. The frame has no scripts of its own and grows with its content. Later versions are written into the open frame, so nothing flickers while typing. */
export function MailFrame({ html, width, className, selected, onPick, title = 'Email preview' }: { html: string; width?: number; className?: string; selected?: string | null; onPick?: (path: string) => void; title?: string }) {
  const ref = useRef<HTMLIFrameElement>(null), [height, setHeight] = useState(480), [first] = useState(html), live = useRef(false), shown = useRef(first), want = useRef({ html, selected, onPick }), watch = useRef<ResizeObserver>(undefined), at = useRef(selected)
  const fill = useCallback(() => {
    const d = ref.current?.contentDocument, now = want.current
    if (!live.current || !d?.body) return
    if (shown.current !== now.html) { const n = new DOMParser().parseFromString(now.html, 'text/html'); d.head.innerHTML = n.head.innerHTML; d.body.replaceWith(d.adoptNode(n.body)); shown.current = now.html }
    const size = () => { const n = Math.ceil(d.body.getBoundingClientRect().height); if (n > 40) setHeight(n) }
    size(); watch.current?.disconnect(); watch.current = new ResizeObserver(size); watch.current.observe(d.body)
    let st = d.getElementById('mark')
    if (!st) { st = d.createElement('style'); st.id = 'mark'; d.head.append(st) }
    st.textContent = now.onPick ? `[data-i]{cursor:pointer}[data-i]:hover{outline:2px solid #6f97d8;outline-offset:-2px}${now.selected ? `[data-i="${now.selected}"]{outline:3px solid #FE8007!important;outline-offset:-3px}` : ''}` : ''
    // A part chosen in the list beside it comes into view, also one that has just been added.
    if (at.current !== now.selected) { const el = now.selected ? d.querySelector(`[data-i="${now.selected}"]`) : null; if (el || !now.selected) at.current = now.selected; el?.scrollIntoView({ block: 'nearest' }) }
  }, [])
  useEffect(() => { want.current = { html, selected, onPick }; fill() }, [html, selected, onPick, fill])
  useEffect(() => () => watch.current?.disconnect(), [])
  const ready = () => {
    live.current = true; shown.current = first; fill()
    ref.current?.contentDocument?.addEventListener('click', (e) => { e.preventDefault(); const row = (e.target as Element).closest?.('[data-i]'); ref.current?.blur(); window.focus(); if (row) want.current.onPick?.(row.getAttribute('data-i')!) }, true)
  }
  return <div className={cn('overflow-y-auto bg-[#dfe4eb]', className)}><iframe ref={ref} title={title} sandbox="allow-same-origin" srcDoc={first} onLoad={ready} style={{ height, width: width ?? '100%' }} className="mx-auto block max-w-full border-0 bg-white" /></div>
}
/** The upper part of an email as a small picture. */
export const MailThumb = ({ html, className }: { html: string; className?: string }) => <div className={cn('pointer-events-none relative h-44 overflow-hidden bg-[#dfe4eb]', className)} aria-hidden><iframe inert tabIndex={-1} loading="lazy" title="Small preview" sandbox="" srcDoc={html} className="absolute top-0 left-1/2 h-[56rem] w-[40rem] origin-top -translate-x-1/2 scale-[.5] border-0 bg-white" /></div>
