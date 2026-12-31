'use client'
import { useEffect, useId, useSyncExternalStore, ViewTransition, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { useFx } from '../site/motion'

// The picture that was pressed. Only that one gets the name of its page, because a name may stand only once on a page
// and the same book often appears in several places.
let chosen = ''
const ears = new Set<() => void>(), listen = (f: () => void) => { ears.add(f); return () => ears.delete(f) }, choose = (id: string) => { if (chosen !== id) { chosen = id; ears.forEach((f) => f()) } }
const clean = (path: string) => { try { return decodeURI(path) } catch { return path } }, nameOf = (path: string) => `fly${[...clean(path)].map((c) => /[a-z0-9-]/i.test(c) ? c : `_${c.codePointAt(0)!.toString(36)}`).join('')}`

/** A picture on a card. When its link is pressed, it travels to the page behind it. */
export function Flyer({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  const id = useId(), mine = useSyncExternalStore(listen, () => chosen === id, () => false)
  return <ViewTransition name={mine ? nameOf(to) : undefined} share={mine ? 'fly' : 'none'} default="none"><span data-fly={clean(to)} data-fly-id={id} className={className}>{children}</span></ViewTransition>
}
/** Where it lands. */
export const Landing = ({ at, className, children }: { at: string; className?: string; children: ReactNode }) => <ViewTransition name={nameOf(at)} share="fly" default="none"><span className={className}>{children}</span></ViewTransition>

/** Notices which link is pressed: marks its picture, and shows at the top that the next page is coming. */
export function Travel() {
  const fly = useFx('shared'), path = usePathname()
  useEffect(() => {
    const press = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null
      if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank' || a.origin !== location.origin || a.pathname === location.pathname || a.hasAttribute('download') || /^\/(api|media)\/|\.\w{2,5}$/.test(a.pathname)) return
      document.documentElement.dataset.going = ''; clearTimeout(timer); timer = setTimeout(() => { delete document.documentElement.dataset.going }, 9000)
      if (!fly) return
      const to = clean(a.pathname), all = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('[data-fly]')].find((x) => x.dataset.fly === to && x.getClientRects().length)
      let el = all(a), box: Element | null = a.parentElement
      for (let i = 0; !el && box && i < 6; i++, box = box.parentElement) el = all(box)
      choose(el?.dataset.flyId ?? '')
    }
    let timer: ReturnType<typeof setTimeout> | undefined
    document.addEventListener('click', press, true); return () => { document.removeEventListener('click', press, true); clearTimeout(timer) }
  }, [fly])
  useEffect(() => { delete document.documentElement.dataset.going }, [path])
  return <span className="going no-print" aria-hidden />
}
/** A picture that may travel, land, or simply stand there. */
export const Ride = ({ fly, land, className, children }: { fly?: string; land?: string; className?: string; children: ReactNode }) => fly ? <Flyer to={fly} className={className}>{children}</Flyer> : land ? <Landing at={land} className={className}>{children}</Landing> : <span className={className}>{children}</span>
