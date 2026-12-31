import type { ReactNode } from 'react'
import type { BlockStyle } from '@/lib/types'
import { blockCss, cssId, EDGES, type Edge } from '@/lib/look'
import { MotionBox } from './motion-box'

const Divider = ({ edge, at }: { edge?: Edge; at: 'top' | 'bottom' }) => {
  const e = edge?.shape ? EDGES[edge.shape] : undefined
  return e ? <span className={`b-${at}`} aria-hidden><svg viewBox="0 0 1200 100" preserveAspectRatio="none" style={edge?.flip ? { transform: 'scaleX(-1)' } : undefined}>{e.more && <path d={e.more} opacity=".4" />}<path d={e.d} /></svg></span> : null
}
/** The room around one section: its own background, shapes, spacing and movement. A section without a look of its own stays as it is. */
export function BlockShell({ id, style, editing, children }: { id: string; style?: BlockStyle; editing?: boolean; children: ReactNode }) {
  const x = style?.x
  if (!x || !Object.keys(x).length) return children
  const b = x.back, css = blockCss(id, x, editing), video = b?.kind === 'video' && b.video && /^(\/media\/|https:\/\/)/.test(b.video) ? b.video : ''
  return (
    <MotionBox id={cssId(id)} move={x.move}>
      {css && <style dangerouslySetInnerHTML={{ __html: css }} />}
      {b?.kind && <span className="b-back" aria-hidden>
        {video ? <video className="b-pic" src={video} poster={b.image || undefined} autoPlay={!editing} muted loop playsInline preload="metadata" tabIndex={-1} /> : ['image', 'pattern', 'video'].includes(b.kind) && <span className="b-pic" />}
        {['image', 'video'].includes(b.kind) && <span className="b-veil" />}
      </span>}
      {children}
      <Divider edge={x.top} at="top" /><Divider edge={x.bottom} at="bottom" />
    </MotionBox>
  )
}
