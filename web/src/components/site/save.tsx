'use client'
import { useEffect, useState } from 'react'
import { gaEvent } from '@/lib/google'
import { recent, saved } from '@/lib/shelf'
import { worth, type bookItem } from '@/lib/shop'
import { cn } from '@/lib/utils'
import { LiquidHeart } from '../fx/heart'

/** Puts a book on the visitor's own list. Kept in this browser, without an account. */
export function SaveButton({ id, title, label, className }: { id: number; title: string; label?: boolean; className?: string }) {
  const on = saved.use().includes(id), [beat, setBeat] = useState(0)
  return <button type="button" aria-pressed={on} aria-label={label ? undefined : `Save ${title}`} title={on ? 'Saved' : 'Save for later'} onClick={() => { saved.toggle(id); setBeat(beat + 1) }} className={cn(label ? 'btn btn-outline' : 'grid size-11 cursor-pointer place-items-center rounded-full bg-surface text-strong shadow-[0_6px_18px_-8px_rgb(0_20_51/.55)] transition-transform hover:scale-110', className)}><LiquidHeart on={on} beat={beat} />{label && (on ? 'Saved' : 'Save for later')}</button>
}
/** Remembers which books were opened, for "Recently viewed" in the shop. */
export function Seen({ id, item }: { id: number; item: ReturnType<typeof bookItem> }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { recent.push(id); gaEvent('view_item', { ...worth(item), items: [item] }) }, [id])
  return null
}
