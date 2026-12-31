import type { CSSProperties } from 'react'
import { cn } from '@/lib/utils'

/** The globe lines from the logo. Each line has pathLength 1 so it can be drawn in. */
export function Graticule({ className, style, ring = true }: { className?: string; style?: CSSProperties; ring?: boolean }) {
  const lat = [-0.62, -0.31, 0, 0.31, 0.62]
  return (
    <svg viewBox="0 0 600 600" fill="none" stroke="currentColor" strokeWidth="1.4" className={cn('graticule pointer-events-none', className)} style={style} aria-hidden>
      {ring && <circle cx="300" cy="300" r="292" strokeWidth="2.4" pathLength={1} />}
      {[62, 138, 206, 262].map((rx) => <ellipse key={rx} cx="300" cy="300" rx={rx} ry="292" pathLength={1} />)}
      <path d="M300 8V592" pathLength={1} />
      {lat.map((t) => { const y = 300 + t * 292, half = Math.sqrt(1 - t * t) * 292, bend = t * 74; return <path key={t} d={`M${300 - half} ${y}Q300 ${y + bend} ${300 + half} ${y}`} pathLength={1} /> })}
    </svg>
  )
}
/** The nib from the logo, used as a small marker. */
export const Nib = ({ className = 'h-5 w-3.5' }: { className?: string }) => (
  <svg viewBox="0 0 28 40" className={className} aria-hidden><path d="M9 1h10v4H9zM9 7h10c.5 6 4 10 7.5 14.500C22 27 19 31 19.5 36c.2 1.5 1.5 1.5 1.5 3H7c0-1.5 1.3-1.5 1.5-3C9 31 6 27 1.5 21.5 5 17 8.5 13 9 7Z" fill="currentColor" /><path d="M14 21v15" stroke="var(--c-paper)" strokeWidth="1.3" /><circle cx="14" cy="19.5" r="2.3" fill="var(--c-paper)" /></svg>
)
/** Pointed arch: part flame, part nib, part jharokha. Referenced by clip-path: url(#ogee). */
export const Shapes = () => (
  <svg width="0" height="0" className="absolute" aria-hidden><defs>
    <clipPath id="ogee" clipPathUnits="objectBoundingBox"><path d="M0 1V.27C0 .135.33.15.5 0 .67.15 1 .135 1 .27V1Z" /></clipPath>
  </defs></svg>
)
export const OgeeLine = ({ className }: { className?: string }) => <svg viewBox="0 0 100 130" preserveAspectRatio="none" fill="none" stroke="currentColor" className={cn('pointer-events-none', className)} aria-hidden><path d="M.5 129.5V35.1C.5 17.5 33 19.5 50 .7 67 19.5 99.5 17.5 99.5 35.1v94.4" vectorEffect="non-scaling-stroke" strokeWidth="1.5" pathLength={1} /></svg>
export const DrawnGlobe = ({ className }: { className?: string }) => <Graticule className={cn('draw', className)} />
