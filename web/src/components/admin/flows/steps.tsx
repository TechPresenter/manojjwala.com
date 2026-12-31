'use client'
import { createContext, createElement, use, type ReactNode } from 'react'
import { useDraggable, useDroppable } from '@dnd-kit/core'
import { ArrowDown, ArrowUp, Copy, Ellipsis, Flag, GripVertical, Plus, Trash2, TriangleAlert, Users, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { SOFT, type Hue } from '@/components/ui/display'
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/overlay'
import { blank, fits, KINDS, spotKey, spotOf, startIcon, words, type Draft, type FlowFull, type Issue, type Kind, type Spot, type Step } from './model'

/** Everything the drawing of a flow needs to know. "start" stands for the beginning. */
export type Board = { flow: Draft; full: FlowFull; edit: boolean; sel: string; issues: Record<string, Issue>; carried: Step | null; pick: (id: string) => void; add: (spot: Spot, kind: Kind) => void; remove: (id: string) => void; copy: (id: string) => void; shift: (id: string, by: -1 | 1) => void }
const Ctx = createContext<Board | null>(null)
export const BoardProvider = Ctx.Provider
export const useBoard = () => use(Ctx)!

export const Dot = ({ icon: I, hue, className }: { icon: LucideIcon; hue: Hue; className?: string }) => <span className={cn('grid size-9 shrink-0 place-items-center rounded-[10px]', SOFT[hue], className)}><I className="size-[18px]" aria-hidden /></span>
export const StartMark = ({ name, className }: { name: string; className?: string }) => createElement(startIcon(name), { className, 'aria-hidden': true })
const Line = ({ className }: { className?: string }) => <span aria-hidden className={cn('w-0.5 bg-[#c3cddb]', className)} />
export const people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`

/** The line between two steps: the place to add a step, and to drop one. */
function Gap({ spot, waiting = 0, empty, end }: { spot: Spot; waiting?: number; empty?: boolean; end?: boolean }) {
  const b = useBoard(), key = spotKey(spot), s = b.carried
  const home = s ? spotOf(b.flow.steps, s.id) : null, own = !!home && home.of === spot.of && home.side === spot.side && (spot.at === home.at || spot.at === home.at + 1)
  const open = !!s && !own && fits(b.flow.steps, s, spot), { setNodeRef, isOver } = useDroppable({ id: `gap:${key}`, disabled: !open, data: spot })
  return <div ref={setNodeRef} data-gap={key} className="relative flex w-full flex-col items-center">
    <Line className="h-3" />
    {s ? <span className={cn('grid h-8 w-full max-w-[21rem] place-items-center rounded-[9px] text-[12.5px] font-medium', open ? 'border-2 border-dashed' : 'opacity-0', open && (isOver ? 'border-[#FE8007] bg-(--soft) text-(--soft-ink)' : 'border-[#c3cddb] bg-card/60 text-muted-foreground'))}>{open && 'Put it here'}</span>
      : b.edit ? <Menu><MenuTrigger aria-label={empty ? 'Add the first step here' : 'Add a step here'} className="grid size-8 cursor-pointer place-items-center rounded-full border bg-card text-muted-foreground shadow-xs outline-none transition-colors hover:border-[#FE8007] hover:bg-(--soft) hover:text-(--soft-ink) focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[state=open]:border-[#FE8007] data-[state=open]:bg-(--soft)"><Plus className="size-4" /></MenuTrigger>
        <MenuContent align="center" className="w-72">{(Object.keys(KINDS) as Kind[]).map((k) => { const x = KINDS[k], can = fits(b.flow.steps, blank(k), spot); return <MenuItem key={k} disabled={!can} onSelect={() => b.add(spot, k)} className="items-center gap-3 [&_svg]:!text-current"><Dot icon={x.icon} hue={x.hue} className="size-8" /><span className="min-w-0"><span className="block font-medium">{x.label}</span><span className="block text-[12.5px] text-muted-foreground">{can ? x.text : 'Not possible this deep'}</span></span></MenuItem> })}</MenuContent></Menu>
        : <Line className="h-8" />}
    {!s && empty && <span className="mt-1.5 text-[12.5px] text-muted-foreground">Nothing happens here</span>}
    {!s && waiting > 0 && <span className="absolute top-3 left-1/2 ml-6 inline-flex h-8 items-center gap-1.5 text-[12.5px] font-medium whitespace-nowrap text-[#0d61ad]"><Users className="size-3.5" aria-hidden />{waiting} waiting</span>}
    {!end && <Line className="h-3" />}
  </div>
}

function StepCard({ step: s }: { step: Step }) {
  const b = useBoard(), k = KINDS[s.type], w = words(s, b.full), issue = b.issues[s.id], on = b.sel === s.id, { setNodeRef, setActivatorNodeRef, attributes, listeners, isDragging } = useDraggable({ id: s.id, disabled: !b.edit })
  return <div ref={setNodeRef} data-step={s.id} className={cn('w-full max-w-[21rem] scroll-mt-44 rounded-[12px] border bg-card shadow-[0_10px_22px_-20px_rgb(20_35_59/.8)] transition-[border-color,box-shadow]', on ? 'border-[#FE8007] ring-2 ring-[#FE8007]/35' : issue?.stop ? 'border-destructive' : 'hover:border-[#9fb0c8]', isDragging && 'opacity-40')}>
    <div className="flex items-center gap-0.5 p-1.5">
      {b.edit && <button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label={`Drag “${w.title}” to another place`} className="grid h-9 w-6 shrink-0 cursor-grab touch-none place-items-center rounded text-[#8593aa] outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"><GripVertical className="size-4" /></button>}
      <button type="button" aria-pressed={on} onClick={() => b.pick(s.id)} onKeyDown={(e) => { if (b.edit && e.key === 'Delete') b.remove(s.id) }} className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-[8px] p-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"><Dot icon={k.icon} hue={k.hue} /><span className="min-w-0 flex-1"><span className="line-clamp-2 text-sm leading-snug font-semibold">{w.title}</span><span className="block truncate text-[13px] text-muted-foreground">{w.text}</span></span></button>
      {b.edit && <Menu><MenuTrigger aria-label={`More for “${w.title}”`} className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-[8px] text-muted-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"><Ellipsis className="size-4" /></MenuTrigger><MenuContent><MenuItem onSelect={() => b.shift(s.id, -1)}><ArrowUp />Move up</MenuItem><MenuItem onSelect={() => b.shift(s.id, 1)}><ArrowDown />Move down</MenuItem><MenuItem onSelect={() => b.copy(s.id)}><Copy />Duplicate</MenuItem><MenuSeparator /><MenuItem destructive onSelect={() => b.remove(s.id)}><Trash2 />Delete</MenuItem></MenuContent></Menu>}
    </div>
    {issue && <p className={cn('flex items-start gap-1.5 rounded-b-[11px] px-3 py-1.5 text-[12.5px] leading-snug', issue.stop ? 'bg-[#fbdcd7] text-[#8a1c10]' : 'bg-[#fff6e6] text-[#6b3f00]')}><TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden />{issue.text}</p>}
  </div>
}
/** What hangs on the pointer while a step is carried. */
export const Carried = ({ step }: { step: Step }) => { const b = useBoard(), k = KINDS[step.type], w = words(step, b.full); return <div className="flex w-[19rem] max-w-[80vw] rotate-1 cursor-grabbing items-center gap-2.5 rounded-[12px] border border-[#FE8007] bg-card p-2.5 shadow-2xl"><Dot icon={k.icon} hue={k.hue} /><span className="min-w-0"><span className="block truncate text-sm font-semibold">{w.title}</span><span className="block truncate text-[13px] text-muted-foreground">{w.text}</span></span></div> }

/** Lines from the question to both sides, and back together below. */
const Fork = ({ up }: { up?: boolean }) => <div aria-hidden className="relative hidden h-5 @xl:block"><span className={cn('absolute left-1/2 h-1/2 w-0.5 -translate-x-1/2 bg-[#c3cddb]', up ? 'bottom-0' : 'top-0')} /><span className="absolute top-1/2 right-1/4 left-1/4 h-0.5 -translate-y-1/2 bg-[#c3cddb]" /><span className={cn('absolute left-1/4 h-1/2 w-0.5 -translate-x-1/2 bg-[#c3cddb]', up ? 'top-0' : 'bottom-0')} /><span className={cn('absolute right-1/4 h-1/2 w-0.5 translate-x-1/2 bg-[#c3cddb]', up ? 'top-0' : 'bottom-0')} /></div>
function Branches({ step: s }: { step: Step }) {
  const { title } = words(s, useBoard().full)
  const side = (k: 'yes' | 'no', label: string, tone: string, box: string): ReactNode => <section aria-label={`${title} ${label}`} className={cn('flex min-w-0 flex-col items-center rounded-[14px] border px-2.5 pt-0 pb-3', box)}><span className={cn('-mt-3 rounded-full px-3 py-0.5 text-[12.5px] font-semibold', tone)}>{label}</span><Lane steps={s[k] ?? []} of={s.id} side={k} /></section>
  return <div className="@container w-full"><Line className="mx-auto block h-5 @xl:hidden" /><Fork /><div className="grid gap-x-3 gap-y-6 pt-3 @xl:grid-cols-2">{side('yes', 'Yes', 'bg-[#0f7a4d] text-white', 'border-[#bfe3d0] bg-[#f3fbf7]')}{side('no', 'No', 'bg-[#5b6a82] text-white', 'border-[#d5dce6] bg-[#f6f8fb]')}</div><Fork up /></div>
}
const quit = (steps: Step[]): boolean => { const l = steps.at(-1); return !!l && (l.type === 'stop' || (l.type === 'if' && quit(l.yes ?? []) && quit(l.no ?? []))) }
function Lane({ steps, of, side }: { steps: Step[]; of: string | null; side: Spot['side'] }) {
  const { full } = useBoard()
  return <>{steps.map((s, i) => <div key={s.id} className="flex w-full flex-col items-center"><Gap spot={{ of, side, at: i }} waiting={full.at[s.id]} /><StepCard step={s} />{s.type === 'if' && <Branches step={s} />}</div>)}<Gap spot={{ of, side, at: steps.length }} empty={!steps.length && of !== null} end={of !== null} /></>
}
export function Timeline() {
  const b = useBoard(), f = b.flow, on = b.sel === 'start', form = f.trigger_key === 'form_sent' ? f.options.form ? b.full.forms.find((x) => x.slug === f.options.form)?.name ?? f.options.form : 'Any form' : ''
  return <div className="flex flex-col items-center">
    <button type="button" data-step="start" aria-pressed={on} onClick={() => b.pick('start')} className={cn('flex w-full max-w-[21rem] cursor-pointer items-center gap-3 rounded-[12px] border-2 bg-(image:--on) p-3 text-left text-white shadow-[0_14px_26px_-18px_rgb(0_32_76/.9)] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60', on ? 'border-[#FE8007] ring-2 ring-[#FE8007]/35' : 'border-transparent')}><span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-white/15"><StartMark name={f.trigger_key} className="size-5" /></span><span className="min-w-0"><span className="block text-[12.5px] text-white/85">This starts the flow</span><span className="block text-sm leading-snug font-semibold">{b.full.triggers[f.trigger_key]?.label}</span>{form && <span className="block truncate text-[13px] text-white/90">{form}</span>}</span></button>
    <Lane steps={f.steps} of={null} side="" />
    <p className="flex items-center gap-2 rounded-full border bg-card px-3.5 py-1.5 text-[13px] text-muted-foreground"><Flag className="size-3.5" aria-hidden />{!f.steps.length ? 'Add the first step with the plus' : quit(f.steps) ? 'Nobody gets here' : 'The flow is finished'}</p>
  </div>
}
