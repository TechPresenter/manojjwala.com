'use client'
import { useState } from 'react'
import { ChevronDown, Globe, KeyRound, LogIn, LogOut, PencilLine, Plus, ShieldAlert, Trash2, type LucideIcon } from 'lucide-react'
import { cn, dateEn } from '@/lib/utils'
import { SOFT, type Hue } from '@/components/ui/display'
import { BLUE, DailyChart, ORANGE, type Day } from './charts'

/** "Chrome on Windows" out of what the browser says about itself. */
export const device = (ua: string | null) => { const s = ua ?? '', b = /Edg\//.test(s) ? 'Edge' : /OPR\//.test(s) ? 'Opera' : /Chrome\//.test(s) ? 'Chrome' : /Firefox\//.test(s) ? 'Firefox' : /Safari\//.test(s) ? 'Safari' : 'Browser', o = /Windows/.test(s) ? 'Windows' : /Android/.test(s) ? 'Android' : /iPhone|iPad/.test(s) ? 'iPhone or iPad' : /Mac OS/.test(s) ? 'Mac' : /Linux/.test(s) ? 'Linux' : ''; return o ? `${b} on ${o}` : b }

export type Month = { days: Day[]; signs: number; changes: number; failed: number }
export const MonthChart = ({ m, height = 220 }: { m: Month; height?: number }) => <DailyChart data={m.days} height={height} series={[{ key: 'changes', label: 'Changes', color: BLUE }, { key: 'sign', label: 'Logins', color: ORANGE }]} label="Changes and logins per day" />

export type LogEntry = { id: number; user_name?: string | null; action: string; summary: string; ip: string | null; user_agent?: string | null; created_at: string; changes: Record<string, unknown> | null }
const show = (v: unknown) => v === null || v === undefined || v === '' ? 'empty' : typeof v === 'object' ? JSON.stringify(v) : String(v)
function sign(action: string): [LucideIcon, Hue] {
  if (/failed|locked|blocked/.test(action)) return [ShieldAlert, 'pink']
  if (/^auth\.login/.test(action)) return [LogIn, 'green']
  if (/logout|session_end/.test(action)) return [LogOut, 'navy']
  if (/^auth\./.test(action)) return [KeyRound, 'violet']
  if (/delete|trash/.test(action)) return [Trash2, 'pink']
  if (/create|upload/.test(action)) return [Plus, 'green']
  return [PencilLine, 'blue']
}
/** Entries of the audit log. "own" leaves out who did it, because it is always the reader. */
export function LogRows({ items, own, tight }: { items: LogEntry[]; own?: boolean; tight?: boolean }) {
  const [open, setOpen] = useState<number | null>(null)
  return <ul className="divide-y">{items.map((e) => {
    const changes = Object.entries(e.changes ?? {}), [I, hue] = sign(e.action), where = [!own && (e.user_name ?? 'System'), e.ip, own && e.user_agent && device(e.user_agent)].filter(Boolean).join(', ')
    return <li key={e.id} className={cn('text-sm', tight ? 'px-4 py-2.5' : 'px-5 py-3')}>
      <div className="flex items-start gap-3.5"><span className={cn('mt-0.5 grid shrink-0 place-items-center rounded-[9px]', tight ? 'size-8' : 'size-9', SOFT[hue])}><I className="size-[17px]" aria-hidden /></span>
        <div className="min-w-0 flex-1"><p className="font-medium break-words">{e.summary}</p><p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[13px] text-muted-foreground"><time dateTime={e.created_at.replace(' ', 'T')}>{dateEn(e.created_at, true)}</time>{where && <span className="flex items-center gap-1.5"><Globe className="size-3.5" aria-hidden />{where}</span>}</p></div>
        {changes.length > 0 && <button type="button" aria-expanded={open === e.id} onClick={() => setOpen(open === e.id ? null : e.id)} className="flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[13px] font-semibold text-(--soft-ink) outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50">Details<ChevronDown className={cn('size-4 transition-transform', open === e.id && 'rotate-180')} aria-hidden /></button>}</div>
      {open === e.id && <dl className="mt-2.5 grid gap-2 rounded-[10px] bg-muted p-3.5 text-[13px]">{changes.map(([k, c]) => { const [from, to] = Array.isArray(c) ? c : c && typeof c === 'object' && 'from' in c ? [(c as { from: unknown }).from, (c as { to?: unknown }).to] : [undefined, c]; return <div key={k}><dt className="font-medium">{k.replace(/_/g, ' ')}</dt><dd className="line-clamp-4 break-words">{from !== undefined && <><span className="text-[#8a1c10]">{show(from)}</span> → </>}<span className="text-[#14532d]">{show(to)}</span></dd></div> })}</dl>}</li>
  })}</ul>
}
