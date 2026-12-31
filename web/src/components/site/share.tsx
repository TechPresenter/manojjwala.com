'use client'
import { useEffect, useState } from 'react'
import { Check, Link2, Mail, Share2 } from 'lucide-react'
import { track } from '@/lib/client'
import { cn } from '@/lib/utils'
import { BrandIcon } from '@/components/icon'
import { useHydrated } from './header'

const NETS: Record<string, [name: string, address: (u: string, t: string) => string]> = {
  whatsapp: ['WhatsApp', (u, t) => `https://wa.me/?text=${t}%20${u}`], facebook: ['Facebook', (u) => `https://www.facebook.com/sharer/sharer.php?u=${u}`], x: ['X', (u, t) => `https://twitter.com/intent/tweet?url=${u}&text=${t}`],
  telegram: ['Telegram', (u, t) => `https://t.me/share/url?url=${u}&text=${t}`], linkedin: ['LinkedIn', (u) => `https://www.linkedin.com/sharing/share-offsite/?url=${u}`], email: ['Email', (u, t) => `mailto:?subject=${t}&body=${u}`],
}
export const SHARE = { ...Object.fromEntries(Object.entries(NETS).map(([k, [name]]) => [k, name])), copy: 'Copy link' } as Record<string, string>
const e = encodeURIComponent

export function ShareBar({ url, title, label, on = ['whatsapp', 'facebook', 'x', 'email', 'copy'], look = 'round', upright, quiet }: { url: string; title: string; label: string; on?: string[]; look?: 'round' | 'square' | 'names'; upright?: boolean; /** Keeps the label for screen readers only. */ quiet?: boolean }) {
  const [done, setDone] = useState(false), ready = useHydrated(), names = look === 'names' && !upright
  const box = cn('share-dot inline-flex cursor-pointer items-center justify-center gap-2 border border-line text-strong', names ? 'h-10 rounded-full px-4 text-[.92em] font-semibold' : 'size-10', !names && (look === 'square' ? 'rounded-site' : 'rounded-full'))
  const said = (net: string) => track('share', { label: net })
  return (
    <div className={cn('no-print flex flex-wrap items-center gap-2.5', upright && 'flex-col')}><span className={cn('mr-1 text-soft', (upright || quiet) && 'sr-only')}>{label}</span>
      {on.map((k) => k === 'copy'
        ? <button key={k} type="button" data-net="copy" className={box} aria-label={names ? undefined : 'Copy link'} title="Copy link" onClick={() => navigator.clipboard?.writeText(url).then(() => { said('copy'); setDone(true); setTimeout(() => setDone(false), 1800) }).catch(() => {})}>{done ? <Check className="size-4" /> : <Link2 className="size-4" />}{names && (done ? 'Copied' : 'Copy link')}</button>
        : NETS[k] && <a key={k} data-net={k} href={NETS[k][1](e(url), e(title))} {...(k !== 'email' && { target: '_blank', rel: 'noopener noreferrer' })} className={box} aria-label={names ? undefined : `${label}: ${NETS[k][0]}`} title={NETS[k][0]} onClick={() => said(k)}>{k === 'email' ? <Mail className="size-4" /> : <BrandIcon name={k} />}{names && NETS[k][0]}</a>)}
      {ready && !upright && 'share' in navigator && <button type="button" className={cn(box, 'md:hidden')} aria-label="More ways to share" onClick={() => navigator.share({ url, title }).then(() => said('phone')).catch(() => {})}><Share2 className="size-4" />{names && 'More'}</button>}
      <span role="status" className="sr-only">{done ? 'Link copied' : ''}</span>
    </div>
  )
}

/** One button for narrow screens: the phone's own share sheet, or the link when there is none. */
export function ShareOne({ url, title, label }: { url: string; title: string; label: string }) {
  const [done, setDone] = useState(false)
  const go = () => typeof navigator.share === 'function' ? navigator.share({ url, title }).then(() => track('share', { label: 'phone' })).catch(() => {}) : navigator.clipboard?.writeText(url).then(() => { track('share', { label: 'copy' }); setDone(true); setTimeout(() => setDone(false), 1800) }).catch(() => {})
  return <button type="button" className="tool-b tool-round" aria-label={label} title={label} onClick={go}>{done ? <Check className="size-[1.1em]" /> : <Share2 className="size-[1.1em]" aria-hidden />}<span role="status" className="sr-only">{done ? 'Link copied' : ''}</span></button>
}

/** Small buttons over a passage the reader has marked. */
export function QuoteShare({ url, title }: { url: string; title: string }) {
  const [q, setQ] = useState<{ text: string; x: number; y: number } | null>(null), [done, setDone] = useState(false)
  useEffect(() => {
    let timer = 0
    const look = () => { clearTimeout(timer); timer = window.setTimeout(() => {
      const s = getSelection(), text = s?.toString().replace(/\s+/g, ' ').trim() ?? '', root = document.getElementById('article-text')
      if (!s?.rangeCount || text.length < 12 || !root?.contains(s.getRangeAt(0).commonAncestorContainer)) return setQ(null)
      const r = s.getRangeAt(0).getBoundingClientRect(); setDone(false)
      setQ({ text: text.length > 280 ? text.slice(0, 280).replace(/\s+\S*$/, '') + '…' : text, x: Math.max(90, Math.min(innerWidth - 90, r.left + r.width / 2)), y: r.top > 130 ? r.top - 58 : r.bottom + 12 })
    }, 220) }
    const away = () => setQ(null)
    document.addEventListener('selectionchange', look); window.addEventListener('scroll', away, { passive: true })
    return () => { clearTimeout(timer); document.removeEventListener('selectionchange', look); window.removeEventListener('scroll', away) }
  }, [])
  if (!q) return null
  const words = `“${q.text}”\n${title}`, box = 'grid size-10 cursor-pointer place-items-center rounded-full text-cream transition-colors hover:bg-flame hover:text-deep'
  return <div role="group" aria-label="Share this passage" className="no-print animate-in fixed z-50 flex -translate-x-1/2 gap-1 rounded-full bg-deep p-1.5 shadow-[0_14px_34px_-12px_rgb(0_20_51/.7)]" style={{ left: q.x, top: q.y }} onPointerDown={(x) => x.preventDefault()}>
    {['whatsapp', 'x', 'telegram'].map((k) => <a key={k} href={NETS[k][1](e(url), e(words))} target="_blank" rel="noopener noreferrer" className={box} aria-label={`Share the passage: ${NETS[k][0]}`} onClick={() => track('share', { label: `passage ${k}` })}><BrandIcon name={k} /></a>)}
    <button type="button" className={box} aria-label={done ? 'Copied' : 'Copy the passage with its link'} onClick={() => navigator.clipboard?.writeText(`${words}\n${url}`).then(() => setDone(true)).catch(() => {})}>{done ? <Check className="size-4" /> : <Link2 className="size-4" />}</button>
  </div>
}
