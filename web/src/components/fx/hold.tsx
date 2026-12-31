'use client'
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useFx } from '../site/motion'

/** A button for things that should not happen by accident: it fills while it is held, and acts when it is full.
 *  Two short presses do the same, for those who cannot hold. A screen reader's press counts at once. */
export function HoldButton({ children, hint = 'Hold to confirm', onConfirm, ms = 900, className, disabled, always }: { children: ReactNode; hint?: string; onConfirm: () => void; ms?: number; className?: string; disabled?: boolean; /** In the admin, where the website's effects do not apply. */ always?: boolean }) {
  const fx = useFx('hold') || !!always, [held, setHeld] = useState(false), [tip, setTip] = useState(false), [done, setDone] = useState(false), timer = useRef<ReturnType<typeof setTimeout>>(undefined), tipTimer = useRef<ReturnType<typeof setTimeout>>(undefined), touched = useRef(false)
  useEffect(() => () => { clearTimeout(timer.current); clearTimeout(tipTimer.current) }, [])
  const finish = () => { clearTimeout(timer.current); setHeld(false); setTip(false); setDone(true); navigator.vibrate?.(18); setTimeout(() => setDone(false), 900); onConfirm() }
  const start = () => { if (disabled || held || done) return; setHeld(true); timer.current = setTimeout(finish, ms) }
  const stop = (short = true) => { if (!held) return; clearTimeout(timer.current); setHeld(false); if (!short) return; if (tip) finish(); else { setTip(true); clearTimeout(tipTimer.current); tipTimer.current = setTimeout(() => setTip(false), 3500) } }
  if (!fx) return <button type="button" disabled={disabled} className={className} onClick={onConfirm}>{children}</button>
  const key = (e: KeyboardEvent) => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); touched.current = true; if (!e.repeat) start() }
  return (
    <button type="button" disabled={disabled} data-held={held || undefined} className={cn('hold', className)} style={{ '--hold': `${ms}ms` } as CSSProperties} title={hint}
      onPointerDown={(e: PointerEvent<HTMLButtonElement>) => { if (e.button) return; if (e.pointerType !== 'touch' && e.pointerType !== 'pen' && !e.pressure && !e.detail) { touched.current = false; return } // a screen reader's press: only the click counts
        touched.current = true; e.currentTarget.setPointerCapture(e.pointerId); start() }} onPointerUp={() => stop()} onPointerCancel={() => stop(false)} onContextMenu={(e) => { if (held) e.preventDefault() }}
      onKeyDown={key} onKeyUp={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); stop(); touched.current = false } }} onBlur={() => stop(false)} onClick={() => { if (touched.current) touched.current = false; else finish() }}>
      <span className="hold-fill" aria-hidden />{done && <Check className="size-[1.1em]" aria-hidden />}<span className="hold-words"><span className={cn('hold-word', (tip || held) && 'is-off')}>{children}</span><span className={cn('hold-word', !(tip || held) && 'is-off')} aria-hidden={!tip && !held} role="status">{tip || held ? hint : ''}</span></span>
    </button>
  )
}
