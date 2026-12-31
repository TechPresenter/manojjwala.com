'use client'
import { useId, type CSSProperties } from 'react'
import { useFx } from '../site/motion'

const HEART = 'M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5Z'
const WAVE = 'M-24 2.4q6-3.4 12 0t12 0 12 0 12 0 12 0 12 0V34H-24Z'
/** Fills with a wave when something is saved, with one soft bounce, and drains when it is taken off again. `beat` counts the presses. */
export function LiquidHeart({ on, beat = 0, className }: { on: boolean; beat?: number; className?: string }) {
  const id = useId(), fx = useFx('heart'), move = fx && beat > 0
  return (
    <span className={className} style={{ display: 'inline-grid', placeItems: 'center', position: 'relative' }} aria-hidden>
      <svg key={move ? beat : 0} viewBox="0 0 24 24" className="liquid" data-on={on || undefined} data-move={move ? (on ? 'in' : 'out') : undefined} fill="none">
        <defs><clipPath id={`${id}c`}><path d={HEART} /></clipPath><linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff6a5c" /><stop offset="1" stopColor="#c81e1e" /></linearGradient></defs>
        <g clipPath={`url(#${id}c)`}><g className="liquid-tide"><path className="liquid-wave liquid-far" d={WAVE} fill="#ff9a8d" /><path className="liquid-wave" d={WAVE} fill={`url(#${id}g)`} /></g></g>
        <path d={HEART} className="liquid-line" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /><path d="M6 7.4c-.9.6-1.4 1.5-1.4 2.6" className="liquid-shine" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      {move && on && <span key={`d${beat}`} className="liquid-drops">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} style={{ '--a': `${i * 60 + 12}deg` } as CSSProperties} />)}</span>}
    </span>
  )
}
