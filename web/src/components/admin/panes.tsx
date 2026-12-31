'use client'
import { useRef, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

/* Sizes a person gave to panels with the mouse. They fit this screen, so they stay in this browser. */
const KEY = 'mj_panels', EVENT = 'mj:panels'
type Sizes = Record<string, number>
let cache: Sizes | null = null
const load = (): Sizes => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, n]) => typeof n === 'number' && Number.isFinite(n))) as Sizes : {} } catch { return {} } }
const sizes = () => cache ??= load()
const store = (next: Sizes) => { cache = next; try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* private window: the size lasts until the tab closes */ } window.dispatchEvent(new Event(EVENT)) }
const subscribe = (f: () => void) => { const other = (e: StorageEvent) => { if (e.key === KEY) { cache = null; f() } }; window.addEventListener(EVENT, f); window.addEventListener('storage', other); return () => { window.removeEventListener(EVENT, f); window.removeEventListener('storage', other) } }
const keep = (name: string, n: number | null) => { const next = { ...sizes() }; if (n === null) delete next[name]; else next[name] = Math.round(n * 1000) / 1000; store(next) }
export const usePanel = (name: string) => useSyncExternalStore(subscribe, () => sizes()[name] ?? null, () => null)
export const useAnyPanel = () => useSyncExternalStore(subscribe, () => Object.keys(sizes()).length > 0, () => false)
export const resetPanels = () => store({})

type Move = { now: number; min: number; max: number; step: number; /** The size that belongs to this place of the mouse. */ from: (x: number) => number; /** Shows a size at once, without saving it. */ show: (n: number | null) => void; save: (n: number | null) => void; snap?: (n: number) => number }
const fit = (m: Move, n: number) => { const x = Math.min(Math.max(n, m.min), Math.max(m.min, m.max)); return m.snap ? m.snap(x) : x }

/** The line between two panels: drag it, use the arrow keys, or double-click for the usual size. */
function Grip({ label, move, className, style }: { label: string; move: (el: HTMLElement) => Move | null; className?: string; style?: CSSProperties }) {
  const held = useRef<{ m: Move; off: number; n: number | null } | null>(null)
  const tell = (el: HTMLElement, m: Move, n = m.now) => { const part = (x: number) => String(Math.round(m.max <= 1 ? x * 100 : x)); el.setAttribute('aria-valuemin', part(m.min)); el.setAttribute('aria-valuemax', part(m.max)); el.setAttribute('aria-valuenow', part(n)) }
  const end = () => { const h = held.current; held.current = null; delete document.documentElement.dataset.resizing; if (h && h.n !== null) h.m.save(h.n) }
  return <div role="separator" aria-orientation="vertical" aria-label={label} aria-valuenow={50} tabIndex={0} title="Drag to change the width. Double-click for the usual width." style={style}
    className={cn('group/grip z-20 flex cursor-col-resize touch-none justify-center outline-none select-none print:hidden', className)}
    onFocus={(e) => { const m = move(e.currentTarget); if (m) tell(e.currentTarget, m) }}
    onPointerDown={(e) => { if (e.button) return; const m = move(e.currentTarget); if (!m) return; e.preventDefault(); e.currentTarget.focus({ preventScroll: true }); e.currentTarget.setPointerCapture(e.pointerId); document.documentElement.dataset.resizing = ''; held.current = { m, off: m.now - m.from(e.clientX), n: null } }}
    onPointerMove={(e) => { const h = held.current; if (!h) return; const n = fit(h.m, h.m.from(e.clientX) + h.off); if (n === h.n || (h.n === null && n === h.m.now)) return; h.n = n; h.m.show(n); tell(e.currentTarget, h.m, n) }}
    onPointerUp={end} onLostPointerCapture={end}
    onDoubleClick={(e) => { const m = move(e.currentTarget); if (m) { m.show(null); m.save(null) } }}
    onKeyDown={(e) => {
      const m = move(e.currentTarget); if (!m) return
      if (e.key === 'Enter') { e.preventDefault(); m.show(null); m.save(null); return }
      // In which direction the panel grows depends on the side it stands on.
      const right = m.from(100) > m.from(0) ? 1 : -1, to = e.key === 'ArrowRight' ? m.now + right * m.step : e.key === 'ArrowLeft' ? m.now - right * m.step : e.key === 'Home' ? m.min : e.key === 'End' ? m.max : null
      if (to === null) return
      e.preventDefault(); let n = fit(m, to); if (n === m.now && m.snap && to !== m.now) n = fit(m, to + (to > m.now ? 1 : -1) * 120); m.show(n); m.save(n); tell(e.currentTarget, m, n)
    }}>
    <span aria-hidden className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-[#FE8007] opacity-0 transition-opacity group-hover/grip:opacity-100 group-focus-visible/grip:opacity-100 group-active/grip:opacity-100" />
    <span aria-hidden className="sticky top-[calc(50vh-1.5rem)] my-6 grid h-12 max-h-[60%] w-2 place-items-center rounded-full bg-[#c3ccda] shadow-[0_0_0_2px_var(--background)] transition-colors group-hover/grip:bg-[#FE8007] group-focus-visible/grip:bg-[#FE8007] group-active/grip:bg-[#c96100]" />
  </div>
}

type Col = number | `${number}rem`
const AT = { 44: '@min-[44rem]/panes:grid-cols-(--cols)', 52: '@min-[52rem]/panes:grid-cols-(--cols)', 60: '@min-[60rem]/panes:grid-cols-(--cols)' }, SEEN = { 44: 'hidden @min-[44rem]/panes:flex', 52: 'hidden @min-[52rem]/panes:flex', 60: 'hidden @min-[60rem]/panes:flex' }, GAP = 20
/** Two panels side by side, with a line between them that can be dragged. Below `at` rem of room they stand one below the other. A number is a share of the room, "20rem" a width. */
export function Panes({ name, label = 'Width of the panels', cols, at = 52, min = [300, 280], off, className, children }: { name: string; label?: string; cols: [Col, Col]; at?: 44 | 52 | 60; min?: [number, number]; /** Only one panel at the moment. */ off?: boolean; className?: string; children: ReactNode }) {
  const saved = usePanel(name), box = useRef<HTMLDivElement>(null), side = typeof cols[0] === 'string' ? 0 : typeof cols[1] === 'string' ? 1 : null, usual = Number(cols[0]) / (Number(cols[0]) + Number(cols[1]))
  const template = (n: number | null) => {
    if (side === null) { const s = Math.min(.9, Math.max(.1, n ?? usual)) * 100; return `minmax(min(${min[0]}px,48%),${s}fr) minmax(min(${min[1]}px,48%),${100 - s}fr)` }
    const w = `min(${n === null ? cols[side] : `${n}px`},100% - ${min[1 - side] + GAP}px)`; return side === 0 ? `${w} minmax(0,1fr)` : `minmax(0,1fr) ${w}`
  }
  const move = (): Move | null => {
    const el = box.current; if (!el) return null
    const r = el.getBoundingClientRect(), [a, b] = getComputedStyle(el).gridTemplateColumns.split(' ').map(parseFloat), room = r.width - GAP, rest = { show: (n: number | null) => el.style.setProperty('--cols', template(n)), save: (n: number | null) => keep(name, n) }
    if (!(a > 0 && b > 0)) return null
    if (side === null) return { now: a / room, min: Math.min(min[0] / room, .5), max: Math.max(1 - min[1] / room, .5), step: 24 / room, from: (x) => (x - r.left) / room, ...rest }
    return side === 0 ? { now: a, min: min[0], max: room - min[1], step: 24, from: (x) => x - r.left, ...rest } : { now: b, min: min[1], max: room - min[0], step: 24, from: (x) => r.right - x, ...rest }
  }
  return <div className="@container/panes min-w-0"><div ref={box} className={cn('relative grid grid-cols-1 items-start gap-5', !off && AT[at], className)} style={{ '--cols': template(saved) } as CSSProperties}>{children}{!off && <Grip label={label} move={move} className={cn('absolute inset-y-0 -right-5 w-5', SEEN[at])} style={{ gridColumn: '1 / 2', gridRow: '1 / 2' }} />}</div></div>
}

/** A panel at the edge of the screen, as in the page builder: `style` and `ref` go on the panel, `grip` inside it. The panel needs "relative" and lg:w-(--w). */
export function useEdge(name: string, { label, side, usual, min, max = .45, snap }: { label: string; side: 'left' | 'right'; usual: number; min: number; /** Share of the room it may take. */ max?: number; snap?: (n: number) => number }) {
  const saved = usePanel(name), width = (n: number | null) => `min(${n ?? usual}px,${max * 100}%)`
  const move = (el: HTMLElement): Move | null => {
    const panel = el.closest<HTMLElement>('[data-edge]'), room = panel?.parentElement?.getBoundingClientRect().width; if (!panel || !room) return null
    const r = panel.getBoundingClientRect()
    return { now: r.width, min, max: Math.floor(room * max), step: 24, snap, from: (x) => side === 'left' ? x - r.left : r.right - x, show: (n) => panel.style.setProperty('--w', width(n)), save: (n) => keep(name, n) }
  }
  return { saved, panel: { 'data-edge': name, style: { '--w': width(saved) } as CSSProperties }, grip: <Grip label={label} move={move} className={cn('absolute inset-y-0 hidden w-3 lg:flex', side === 'left' ? 'left-full' : 'left-0')} /> }
}
