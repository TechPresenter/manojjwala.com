'use client'
import { useState, type ReactNode } from 'react'
import { Archive, CalendarClock, Check, ChevronDown, CircleDot, Globe, LoaderCircle, PenLine, type LucideIcon } from 'lucide-react'
import { fail } from '@/lib/admin'
import { cn, dateEn, hasTime, timeOf, toDate } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/overlay'

const LOOK: Record<string, [LucideIcon, string, string]> = {
  draft: [PenLine, 'bg-[#fdebc8] text-[#6b3f00]', 'Only people in this admin see it'],
  published: [Globe, 'bg-[#d9f0e1] text-[#14532d]', 'On the website now'],
  scheduled: [CalendarClock, 'bg-[#dbe7fb] text-[#123a7a]', 'Goes live by itself at the time you set'],
  archived: [Archive, 'bg-[#e6ebf2] text-[#33415a]', 'Off the website, kept here'],
}
const look = (k: string) => LOOK[k] ?? [CircleDot, 'bg-[#e6ebf2] text-[#33415a]', '']

/** The website runs on India time, whatever the clock of this computer says. */
const india = (ms: number) => new Date(ms + 19_800_000).toISOString().slice(0, 16)
const DAY = 86_400_000, soonest = () => india(Date.now())
function choices(): [string, string][] {
  const now = Date.now(), day = (n: number) => india(now + n * DAY).slice(0, 10), monday = ((8 - new Date(now + 19_800_000).getUTCDay()) % 7) || 7
  return [...(Number(india(now).slice(11, 13)) < 18 ? [['Today, 6 pm', `${day(0)}T18:00`] as [string, string]] : []), ['Tomorrow, 8 am', `${day(1)}T08:00`], ['Tomorrow, 6 pm', `${day(1)}T18:00`], ...(monday > 1 ? [['Monday, 8 am', `${day(monday)}T08:00`] as [string, string]] : [])]
}
export const longTime = (v: string) => new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(toDate(v))
export const inFuture = (v: unknown) => !!v && +toDate(String(v)) > Date.now()

/** Date and time, with the usual moments one click away. */
export function WhenField({ value, onChange, disabled, error }: { value: unknown; onChange: (v: string | null) => void; disabled?: boolean; error?: string }) {
  const [quick] = useState(choices), v = String(value ?? '').replace(' ', 'T').slice(0, 16)
  return <div className="grid gap-2.5"><div className="flex flex-wrap gap-1.5">{quick.map(([l, t]) => <button key={l} type="button" disabled={disabled} aria-pressed={v === t} onClick={() => onChange(t)} className={cn('cursor-pointer rounded-full border px-2.5 py-1 text-[13px] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50', v === t ? 'border-transparent bg-(image:--on) text-white' : 'bg-card hover:bg-accent')}>{l}</button>)}</div>
    <Input type="datetime-local" aria-label="Date and time" min={soonest()} disabled={disabled} value={v} aria-invalid={error ? true : undefined} onChange={(e) => onChange(e.target.value || null)} />
    {error ? <p className="text-[13px] text-destructive" role="alert">{error}</p> : <p className="text-[13px] text-muted-foreground">{v ? inFuture(v) ? `${longTime(v)}, India time` : 'This time has passed. Choose a later one.' : 'India time'}</p>}</div>
}
export type Plan = { title: string; text?: string; start?: unknown; action?: string }
export function ScheduleDialog({ plan, onPick, onClose }: { plan: Plan; onPick: (at: string) => Promise<unknown>; onClose: () => void }) {
  const [at, setAt] = useState<string | null>(() => inFuture(plan.start) ? String(plan.start) : choices().find(([l]) => l.startsWith('Tomorrow'))![1]), [busy, setBusy] = useState(false)
  return <Dialog open onOpenChange={(o) => { if (!o) onClose() }}><DialogContent title={plan.title} description={plan.text} className="max-w-md"><WhenField value={at} onChange={setAt} /><div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={busy || !inFuture(at)} onClick={async () => { setBusy(true); try { await onPick(at!); onClose() } catch (e) { fail(e) } finally { setBusy(false) } }}>{busy ? <LoaderCircle className="animate-spin" /> : <CalendarClock />}{plan.action ?? 'Schedule'}</Button></div></DialogContent></Dialog>
}

/** A date with its time under it; days without a time, such as print dates, stay plain. */
export const Moment = ({ value }: { value: string }) => <span className="whitespace-nowrap">{dateEn(value)}{hasTime(value) && <span className="block text-[12.5px] leading-snug text-muted-foreground">{timeOf(value)}</span>}</span>

/** The status of a row, and the way to change it. */
export function StatusMenu({ name, value, options, at, publish, disabled, onPick, extra }: { name: string; value: string; options: Record<string, string>; at?: unknown; publish: boolean; disabled?: boolean; onPick: (status: string) => void; extra?: ReactNode }) {
  const [, tone] = look(value), when = ['scheduled', 'published'].includes(value) && at ? <span className="mt-1 block text-[12.5px] leading-snug whitespace-nowrap text-muted-foreground" title={value === 'scheduled' ? 'Goes live at this time' : 'Went live at this time'}>{dateEn(String(at), true)}</span> : null
  const chip = cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap', tone)
  if (disabled) return <span className="inline-block"><span className={chip}>{options[value] ?? value}</span>{when}</span>
  return <span className="inline-block"><Menu><MenuTrigger className={cn(chip, 'cursor-pointer pr-1.5 outline-none hover:brightness-95 focus-visible:ring-[3px] focus-visible:ring-ring/50')} aria-label={`Status of ${name}: ${options[value] ?? value}. Change it`}>{options[value] ?? value}<ChevronDown className="size-3.5" aria-hidden /></MenuTrigger>
    <MenuContent align="start" className="w-72">{Object.entries(options).map(([k, l]) => { const [I, , text] = look(k); return <MenuItem key={k} disabled={!publish && ['published', 'scheduled'].includes(k)} onSelect={() => { if (k !== value || k === 'scheduled') onPick(k) }} className="items-start"><I className="mt-0.5" aria-hidden /><span className="flex-1"><span className="block font-medium">{k === 'scheduled' ? value === k ? 'Change the time…' : 'Schedule…' : l}</span><span className="block text-[12.5px] text-muted-foreground">{text}</span></span>{k === value && <Check className="mt-0.5" aria-label="Current" />}</MenuItem> })}{extra}</MenuContent></Menu>{when}</span>
}

/** Status in the editor: every choice in sight, and the time when it is scheduled. */
export function StatusBox({ value, options, at, publish, disabled, error, onStatus, onAt }: { value: string; options: Record<string, string>; at: unknown; publish: boolean; disabled?: boolean; error?: string; onStatus: (v: string) => void; onAt: (v: string | null) => void }) {
  return <fieldset disabled={disabled} className="min-w-0"><legend className="mb-1.5 text-sm font-medium">Status</legend><div className="grid gap-1 rounded-[11px] border p-1">{Object.entries(options).map(([k, l]) => { const [I, tone, text] = look(k), off = !publish && ['published', 'scheduled'].includes(k) && k !== value; return <label key={k} className={cn('flex items-center gap-2.5 rounded-[8px] px-2 py-1.5 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50', value === k ? 'bg-(--soft)' : 'hover:bg-accent', off || disabled ? 'opacity-55' : 'cursor-pointer')}><input type="radio" name="status" value={k} className="sr-only" disabled={off} checked={value === k} onChange={() => { onStatus(k); if (k === 'scheduled' && !inFuture(at)) onAt(choices().find(([x]) => x.startsWith('Tomorrow'))![1]) }} /><span className={cn('grid size-7 shrink-0 place-items-center rounded-full', tone)}><I className="size-4" aria-hidden /></span><span className="min-w-0 flex-1 leading-tight"><span className="block text-sm font-medium">{l}</span><span className="block text-[12.5px] text-muted-foreground">{text}</span></span>{value === k && <Check className="size-4 shrink-0 text-(--soft-ink)" aria-hidden />}</label> })}</div>
    {value === 'published' && !!at && !inFuture(at) && <p className="mt-2 text-[13px] text-muted-foreground">Went live {longTime(String(at))}</p>}
    {value === 'scheduled' && <div className="mt-3"><WhenField value={at} onChange={onAt} disabled={disabled} error={error} /></div>}</fieldset>
}
