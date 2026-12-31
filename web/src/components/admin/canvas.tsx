'use client'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Site, Theme } from '@/lib/types'
import { themeCss } from '@/lib/theme'
import { useApi } from '@/lib/admin'
import { cn } from '@/lib/utils'
import { GlideMarker } from '@/components/fx/glide'
import { Shapes } from '@/components/site/art'
import { MotionRoot } from '@/components/site/motion'

export const useSite = () => useApi<Site>('/public/bootstrap', { revalidateIfStale: false }).data
const Scale = createContext(1)
export const useScale = () => useContext(Scale)
/** The website's own look inside the admin: real theme, real components, shrunk to fit the space. */
export function SiteCanvas({ theme, width, children, className, inert }: { theme: Theme; width: number; children: ReactNode; className?: string; inert?: boolean }) {
  const box = useRef<HTMLDivElement>(null), [room, setRoom] = useState(0)
  useEffect(() => { const el = box.current; if (!el) return; const o = new ResizeObserver(([e]) => setRoom(e.contentRect.width)); o.observe(el); return () => o.disconnect() }, [])
  const scale = room ? Math.min(1, room / width) : 1
  const css = themeCss({ ...theme, custom_css: theme.custom_css ? `@scope(.site){${theme.custom_css}}` : '' }, '.site')
  return (
    <div ref={box} className={cn('min-w-0', className)}>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      {room > 0 && <div className="site page-room still relative mx-auto overflow-hidden shadow-[0_1px_0_#0001,0_12px_32px_-18px_#0014337a]" style={{ width, zoom: scale }} inert={inert}><Shapes /><Scale.Provider value={scale}><MotionRoot still>{children}</MotionRoot></Scale.Provider></div>}
    </div>
  )
}
export function Widths({ value, onChange, options = WIDTHS }: { value: number; onChange: (n: number) => void; options?: { label: string; width: number }[] }) {
  return <div role="group" aria-label="Screen size" className="relative isolate flex rounded-md border bg-card p-0.5"><GlideMarker className="rounded bg-[#00204C]" />{options.map((o) => <button key={o.width} type="button" aria-pressed={value === o.width} onClick={() => onChange(o.width)} className={cn('glide-tab h-8 cursor-pointer rounded px-3 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring', value === o.width ? 'bg-[#00204C] text-white' : 'hover:bg-accent')}>{o.label}</button>)}</div>
}
export const WIDTHS = [{ label: 'Desktop', width: 1240 }, { label: 'Tablet', width: 800 }, { label: 'Phone', width: 390 }]
