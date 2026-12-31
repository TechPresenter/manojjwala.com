'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BookOpen, BookX, Rotate3d } from 'lucide-react'
import { hasGL, whenIdle } from '@/lib/fx'
import { useFx } from '../site/motion'
import type { LiveBook } from './gl/book'

/** The flat cover, until a real book takes its place: drag to turn it, press to open it. On a phone the real book is loaded only when it is asked for. */
export function Book3D({ children, title, author, pages }: { children: ReactNode; title: string; author?: string | null; pages?: number | null }) {
  const on = useFx('book'), box = useRef<HTMLDivElement>(null), host = useRef<HTMLDivElement>(null), live = useRef<LiveBook | null>(null), begin = useRef<(() => Promise<void>) | null>(null), [ready, setReady] = useState(false), [open, setOpen] = useState(false), [busy, setBusy] = useState(false)
  useEffect(() => {
    const cover = box.current, stage = host.current, img = cover?.querySelector('img')
    if (!on || !cover || !stage || !img || !hasGL()) return
    let gone = false
    const start = () => import('./gl/book').then(async (m) => { await Promise.all([img.decode().catch(() => {}), document.fonts.ready]); if (gone || !img.naturalWidth) return; live.current = m.book(stage, cover, { image: img, title, author, pages }, setOpen); setReady(true) }).catch(() => {})
    const end = () => { gone = true; begin.current = null; live.current?.end(); live.current = null; setReady(false); setOpen(false) }
    if (matchMedia('(max-width: 767px)').matches) { begin.current = start; const t = setTimeout(() => setReady(true)); return () => { clearTimeout(t); end() } }
    let wait = () => {}
    // Not before the picture has arrived from the page before.
    const timer = setTimeout(() => { wait = whenIdle(start) }, 700)
    return () => { clearTimeout(timer); wait(); end() }
  }, [on, title, author, pages])
  const press = async (work: (b: LiveBook) => void) => { const first = begin.current; begin.current = null; if (first) { setBusy(true); await first(); setBusy(false) } if (live.current) work(live.current); else begin.current ??= first }
  const small = 'btn btn-sm border border-line text-strong hover:border-strong'
  return (
    <div className="book-live">
      <div className="relative"><div ref={host} aria-hidden className="pointer-events-none absolute -inset-x-[16%] -inset-y-[9%] z-[1] @3xl:-inset-x-[26%]" /><div ref={box} className="book-flat">{children}</div></div>
      {ready && <div className="animate-in mt-9 flex flex-wrap justify-center gap-2.5"><button type="button" className={small} onClick={() => press((b) => b.open(!open))}>{open ? <BookX className="size-[1.1em]" aria-hidden /> : <BookOpen className="size-[1.1em]" aria-hidden />}{busy ? 'One moment …' : open ? 'Close the book' : 'Open the book'}</button><button type="button" className={small} onClick={() => press((b) => b.turn())}><Rotate3d className="size-[1.1em]" aria-hidden />Turn it</button></div>}
    </div>
  )
}
