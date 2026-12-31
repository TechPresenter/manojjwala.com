'use client'
import { MotionConfig, motion } from 'framer-motion'
import { createContext, useContext, type ReactNode } from 'react'
import type { Fx, FxKey } from '@/lib/fx'

const Still = createContext(false)
/** Set by a section that brings its own entrance, so its parts do not move twice. */
export const Calm = createContext(false)
export type Manner = { enter?: string; time?: number }
const Way = createContext<Manner>({})
const NONE: Manner = {}
const Effects = createContext<Fx>({})
/** Turns all entrance effects off: in the page builder, and when the theme switches motion off. */
export const MotionRoot = ({ still, way, fx, children }: { still?: boolean; way?: Manner; fx?: Fx; children: ReactNode }) => <Still.Provider value={!!still}><Way.Provider value={way ?? NONE}><Effects.Provider value={fx ?? NONE as Fx}><MotionConfig reducedMotion="user">{children}</MotionConfig></Effects.Provider></Way.Provider></Still.Provider>
export const useStill = () => useContext(Still)
/** Whether one of the effects under Theme & style may run here. */
export const useFx = (key: FxKey) => { const still = useContext(Still), fx = useContext(Effects); return !still && fx[key] !== false }

/** Fades in on first sight. Anything already scrolled past counts as seen, so nothing can stay hidden. */
export function Reveal({ children, delay = 0, y = 26, className }: { children: ReactNode; delay?: number; y?: number; className?: string }) {
  const still = useStill(), calm = useContext(Calm), way = useContext(Way)
  if (still || calm) return <div className={className}>{children}</div>
  const from = START[way.enter ?? 'up']?.(y) ?? { opacity: 0, y }
  return <motion.div data-reveal className={className} initial={from} whileInView={END} viewport={{ once: true, margin: '100000px 0px -60px 0px' }} transition={{ duration: way.time ?? 0.7, delay, ease: [0.22, 0.8, 0.3, 1] }}>{children}</motion.div>
}
/** The entrance that the theme gives every section without one of its own. */
const START: Record<string, (y: number) => { opacity: number; x?: number; y?: number; scale?: number; filter?: string }> = { up: (y) => ({ opacity: 0, y }), fade: () => ({ opacity: 0 }), left: (y) => ({ opacity: 0, x: -y * 1.6 }), right: (y) => ({ opacity: 0, x: y * 1.6 }), zoom: () => ({ opacity: 0, scale: 0.93 }), blur: () => ({ opacity: 0, filter: 'blur(10px)' }) }
const END = { opacity: 1, x: 0, y: 0, scale: 1, filter: 'blur(0px)' }
