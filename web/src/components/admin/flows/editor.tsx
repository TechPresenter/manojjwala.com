'use client'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, closestCenter, pointerWithin, useSensor, useSensors, type CollisionDetection } from '@dnd-kit/core'
import { CopyPlus, Ellipsis, LoaderCircle, Mail, Redo2, Route, Send, Trash2, Undo2, Users, Workflow } from 'lucide-react'
import { toast } from 'sonner'
import { del, fail, post, put, reload, useApi, useCan } from '@/lib/admin'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger, Switch } from '@/components/ui/controls'
import { Card, Empty, Skeleton } from '@/components/ui/display'
import { Dialog, DialogContent, Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger, SheetContent, useConfirm } from '@/components/ui/overlay'
import { useWide } from '../preview'
import { NoMail, useWarn } from '../settings'
import { PageTitle } from '../shell'
import { blank, change, check, copyOf, drop, find, flat, insert, move, nudge, spotOf, walk, words, type Draft, type FlowFull, type Kind, type Spot, type Step } from './model'
import { Inspector } from './panel'
import { People } from './people'
import { BoardProvider, Carried, people, Timeline, type Board } from './steps'
import { Walk } from './walk'
import { Panes } from '../panes'

type History = { list: Draft[]; at: number; saved: number }
const draftOf = (f: FlowFull): Draft => ({ name: f.name, trigger_key: f.trigger_key, options: { form: f.options.form ?? '' }, steps: f.steps })
/** The flow on the desk, with every change kept for undo and redo. */
function useDraft(data?: FlowFull) {
  const [h, setH] = useState<History | null>(null), last = useRef({ key: '', time: 0 }), first = useMemo(() => data ? draftOf(data) : null, [data])
  const value = h ? h.list[h.at] : first, dirty = !!h && h.at !== h.saved
  const write = (next: Draft, key = '') => {
    const t = Date.now(), same = !!key && last.current.key === key && t - last.current.time < 800; last.current = { key, time: t }
    setH((old) => {
      const o = old ?? { list: [first!], at: 0, saved: 0 }, list = o.list.slice(0, o.at + 1)
      if (same && o.at > 0 && o.at !== o.saved) list[o.at] = next; else list.push(next)
      const over = Math.max(0, list.length - 80); return { list: list.slice(over), at: list.length - over - 1, saved: (o.saved > o.at ? -1 : o.saved) - over }
    })
  }
  const step = useCallback((by: -1 | 1) => { last.current.key = ''; setH((o) => o && o.list[o.at + by] ? { ...o, at: o.at + by } : o) }, [])
  const saved = (sent: Draft) => setH((o) => o && { ...o, saved: o.list.indexOf(sent) })
  return { value, dirty, write, undo: h && h.at > 0 ? () => step(-1) : undefined, redo: h && h.at < h.list.length - 1 ? () => step(1) : undefined, step, saved, reset: () => setH(null) }
}
/** Asks before a link inside the admin takes unsaved work away. */
function useLeave(on: boolean) {
  const ask = useConfirm(), router = useRouter()
  useWarn(on)
  useEffect(() => {
    if (!on) return
    const h = async (e: MouseEvent) => { const a = (e.target as Element).closest?.('a[href^="/"]') as HTMLAnchorElement | null; if (!a || a.target === '_blank' || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); e.stopPropagation(); if (await ask({ title: 'Leave without saving?', text: 'Your last changes to this flow will be lost.', action: 'Leave' })) router.push(a.getAttribute('href')!) }
    document.addEventListener('click', h, true)
    return () => document.removeEventListener('click', h, true)
  }, [on, ask, router])
}
const typing = (t: EventTarget | null) => !!(t as HTMLElement | null)?.closest?.('input:not([type=radio]):not([type=range]),textarea,select,[contenteditable=true]')
/** The place under the pointer; with the keyboard, the nearest one. */
const nearest: CollisionDetection = (a) => { const hit = pointerWithin(a); return hit.length ? hit : closestCenter(a) }

export function FlowEditor({ id }: { id: string }) {
  const { data, error, mutate } = useApi<FlowFull>(`/admin/flows/${id}`, { refreshInterval: 30_000 }), { data: mails, mutate: again } = useApi<{ items: { key: string; enabled: boolean }[] }>('/admin/emails'), d = useDraft(data), router = useRouter(), ask = useConfirm(), can = useCan(), edit = can('emails.edit'), wide = useWide(1180)
  const [tab, setTab] = useState('steps'), [picked, setPicked] = useState('start'), [open, setOpen] = useState(false), [carried, setCarried] = useState<string | null>(null), [busy, setBusy] = useState(''), [trying, setTrying] = useState(false)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor)), flow = d.value, issues = flow && data ? check(flow, data, Object.fromEntries((mails?.items ?? []).map((m) => [m.key, m.enabled]))) : {}
  useLeave(d.dirty && !busy.startsWith('gone'))
  const keys = useRef<(e: KeyboardEvent) => void>(() => {})

  const show = (step: string, open = true) => { setTab('steps'); setPicked(step); setOpen(open); setTimeout(() => document.querySelector(`[data-step="${step}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60) }
  const save = async (): Promise<boolean> => {
    if (!flow) return false
    const bad = flat(flow.steps).find((s) => issues[s.id]?.stop)
    if (bad) { show(bad.id); toast.error('One step is not complete yet.', { description: issues[bad.id].text }); return false }
    setBusy('save')
    try { await mutate(await put<FlowFull>(`/admin/flows/${id}`, flow), { revalidate: false }); d.saved(flow); void reload('/admin/flows'); return true } catch (e) { fail(e); return false } finally { setBusy('') }
  }
  useEffect(() => { keys.current = (e) => { if (!(e.ctrlKey || e.metaKey)) return; const k = e.key.toLowerCase(); if (k === 's') { e.preventDefault(); if (edit && d.dirty && !busy) void save().then((ok) => { if (ok) toast.success('Saved') }) } else if ((k === 'z' || k === 'y') && edit && !typing(e.target)) { e.preventDefault(); d.step(k === 'y' || e.shiftKey ? 1 : -1) } } })
  useEffect(() => { const h = (e: KeyboardEvent) => keys.current(e); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h) }, [])

  if (error && !data) return <Card><Empty icon={<Workflow />} title="This flow cannot be opened" text={error.message}><Button variant="outline" onClick={() => router.push('/admin/flows')}>All flows</Button></Empty></Card>
  if (!data || !flow) return <div className="grid gap-5"><Skeleton className="h-12 w-80 max-w-full" /><Skeleton className="h-[30rem]" /></div>

  const sel = picked !== 'start' && !find(flow.steps, picked) ? 'start' : picked, set = (steps: Step[], key?: string) => d.write({ ...flow, steps }, key), waiting = (s: Step) => flat([s]).reduce((n, x) => n + (data.at[x.id] ?? 0), 0)
  const remove = async (step: string) => {
    const s = find(flow.steps, step); if (!s) return
    const n = waiting(s), inside = flat([s]).length - 1
    if ((n > 0 || inside > 0) && !await ask({ title: `Delete “${words(s, data).title}”?`, text: [inside > 0 && `The ${inside === 1 ? 'step' : `${inside} steps`} under yes and no ${inside === 1 ? 'goes' : 'go'} with it.`, n > 0 && `${people(n)} ${n === 1 ? 'waits' : 'wait'} here. Once you save, the flow ends for them.`].filter(Boolean).join(' ') })) return
    set(drop(flow.steps, step)); setPicked('start'); setOpen(false)
  }
  const board: Board = {
    flow, full: data, edit, sel: wide || open ? sel : '', issues, carried: carried ? find(flow.steps, carried) ?? null : null, pick: (x) => { setPicked(x); setOpen(true) }, remove,
    add: (spot: Spot, kind: Kind) => { const s = blank(kind); set(insert(flow.steps, spot, s)); show(s.id, kind !== 'stop') },
    copy: (x) => { const s = find(flow.steps, x), at = spotOf(flow.steps, x); if (!s || !at) return; const c = copyOf(s); set(insert(flow.steps, { ...at, at: at.at + 1 }, c)); show(c.id, wide) },
    shift: (x, by) => { const next = nudge(flow.steps, x, by); if (next !== flow.steps) set(next) },
  }
  const turn = async (active: boolean) => {
    if (active && d.dirty && !await save()) return
    setBusy('status')
    try { await post(`/admin/flows/${id}/status`, { active }); await mutate(); void reload('/admin/flows'); toast.success(active ? 'The flow is running.' : 'The flow is paused.', { description: active ? 'Everybody goes through it from now on.' : 'Nobody new comes in, and everybody who waits stays where they are.' }) } catch (e) { fail(e) } finally { setBusy('') }
  }
  const sendTry = async () => {
    if (d.dirty && !await save()) return
    setBusy('try')
    try { const r = await post<{ sent: number; to: string }>(`/admin/flows/${id}/test`); toast.success(`${r.sent} ${r.sent === 1 ? 'email' : 'emails'} sent to ${r.to}`); setTrying(false) } catch (e) { fail(e) } finally { setBusy('') }
  }
  const copy = async () => { if (d.dirty && !await save()) return; try { const r = await post<{ id: number }>('/admin/flows', { copy_of: Number(id) }); void reload('/admin/flows'); router.push(`/admin/flows/${r.id}`); toast.success('Copied. The copy is paused.') } catch (e) { fail(e) } }
  const gone = async () => { const n = Object.values(data.at).reduce((a, b) => a + b, 0); if (!await ask({ title: `Delete “${data.name}”?`, text: n ? `${people(n)} ${n === 1 ? 'is' : 'are'} still waiting in it. They get nothing more.` : 'The emails themselves stay under Email templates.' })) return; setBusy('gone'); try { await del(`/admin/flows/${id}`); router.push('/admin/flows'); void reload('/admin/flows'); toast.success('Flow deleted') } catch (e) { setBusy(''); fail(e) } }
  const active = data.status === 'active', mailSteps = flat(flow.steps).filter((s) => s.type === 'email'), stops = Object.values(issues).filter((x) => x.stop).length
  const inspector = <Inspector onStep={(step, part, key) => set(change(flow.steps, step, part), key && `${key}:${step}`)} onStart={(part) => d.write({ ...flow, ...part })} onOwn={() => Promise.all([mutate(), again()])} onClose={wide ? undefined : () => setOpen(false)} />

  return <BoardProvider value={board}><Tabs value={tab} onValueChange={setTab}>
    <PageTitle sticky back={{ href: '/admin/flows', label: 'Email flows' }} title={<input aria-label="Name of the flow" disabled={!edit} maxLength={160} value={flow.name} onChange={(e) => d.write({ ...flow, name: e.target.value }, 'name')} className="relative -left-2 field-sizing-content max-w-full min-w-40 rounded-[9px] border border-transparent bg-transparent px-2 py-0.5 font-bold outline-none hover:border-input focus:border-ring focus:bg-card max-sm:w-full" />} text={active ? data.triggers[data.trigger_key]?.label : 'Paused: nobody new comes in'}>
      <label className="flex h-9 cursor-pointer items-center gap-2 rounded-[9px] border bg-card px-3 text-sm font-medium">{busy === 'status' ? <LoaderCircle className="size-4 animate-spin" /> : <span className={`size-2 rounded-full ${active ? 'bg-[#0f8455]' : 'bg-[#a9b4c4]'}`} />}{active ? 'Running' : 'Paused'}<Switch aria-label="Run this flow" checked={active} disabled={!edit || !!busy} onCheckedChange={turn} /></label>
      {edit && <><Button size="icon" variant="ghost" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!d.undo} onClick={d.undo}><Undo2 /></Button><Button size="icon" variant="ghost" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!d.redo} onClick={d.redo}><Redo2 /></Button>
        <Button variant="outline" onClick={() => setTrying(true)}><Send /><span className="max-sm:sr-only">Try it</span></Button><Button disabled={!d.dirty || !!busy} onClick={async () => { if (await save()) toast.success('Saved') }} className="max-lg:hidden">{busy === 'save' && <LoaderCircle className="animate-spin" />}Save</Button>
        <Menu><MenuTrigger asChild><Button size="icon" variant="ghost" aria-label="More"><Ellipsis /></Button></MenuTrigger><MenuContent><MenuItem disabled={!d.dirty} onSelect={d.reset}><Undo2 />Discard the changes</MenuItem><MenuItem onSelect={copy}><CopyPlus />Copy the flow</MenuItem><MenuSeparator /><MenuItem destructive onSelect={gone}><Trash2 />Delete the flow</MenuItem></MenuContent></Menu></>}
    </PageTitle>
    {!data.connected && <NoMail>No mail server is connected yet, so this flow cannot run. You can already prepare it.</NoMail>}
    <TabsList><TabsTrigger value="steps"><Workflow />Steps{stops > 0 && <span className="rounded-full bg-destructive px-1.5 text-xs font-semibold text-white" title="Steps that are not complete">{stops}</span>}</TabsTrigger><TabsTrigger value="walk"><Route />Preview</TabsTrigger><TabsTrigger value="people"><Users />People{data.runs.length > 0 && <span className="opacity-80">{data.runs.length >= 50 ? '50+' : data.runs.length}</span>}</TabsTrigger></TabsList>
    <TabsContent value="steps"><Panes name="flow" label="Width of the steps and their settings" cols={[1, '25rem']} at={44} min={[340, 280]} off={!wide} className={wide ? undefined : 'grid-cols-[minmax(0,1fr)]'}>
      <DndContext id="flow" sensors={sensors} collisionDetection={nearest} onDragStart={(e) => setCarried(String(e.active.id))} onDragCancel={() => setCarried(null)} onDragEnd={({ active: a, over }) => { setCarried(null); if (over) { const next = move(flow.steps, String(a.id), over.data.current as Spot); if (next !== flow.steps) { set(next); setPicked(String(a.id)) } } }}>
        <div className="rounded-[14px] border bg-[#eef2f8] bg-[radial-gradient(#d3dce9_1px,transparent_1px)] [background-size:18px_18px] px-3 py-7 sm:px-6"><Timeline /></div>
        <DragOverlay dropAnimation={null}>{board.carried && <Carried step={board.carried} />}</DragOverlay>
      </DndContext>
      {wide && <Card className="sticky top-[150px] max-h-[calc(100vh-170px)] overflow-y-auto">{inspector}</Card>}
    </Panes></TabsContent>
    <TabsContent value="walk"><Walk flow={flow} full={data} /></TabsContent>
    <TabsContent value="people"><People full={data} edit={edit} onChange={() => mutate()} /></TabsContent>
    {!wide && <Dialog open={open && tab === 'steps'} onOpenChange={setOpen}><SheetContent title="Settings of the step" className="admin w-[min(26rem,calc(100%-1.5rem))]">{inspector}</SheetContent></Dialog>}
    {edit && d.dirty && <div className="sticky bottom-3 z-30 mt-5 flex items-center justify-between gap-3 rounded-[14px] border bg-card py-2.5 pr-2.5 pl-4 shadow-[0_16px_34px_-16px_rgb(20_35_59/.6)] lg:hidden"><span className="text-sm">Unsaved changes</span><Button disabled={!!busy} onClick={async () => { if (await save()) toast.success('Saved') }}>{busy === 'save' && <LoaderCircle className="animate-spin" />}Save</Button></div>}
    <Dialog open={trying} onOpenChange={setTrying}><DialogContent title="Try this flow" description="Every email of the flow comes to your own address at once, filled with example data. Nobody else gets anything.">
      {!mailSteps.length ? <p className="text-sm">This flow has no email yet.</p> : <ol className="grid gap-2">{mailSteps.slice(0, 10).map((s, i) => { const w = words(s, data), when = walk(flow.steps, yesTo(flow.steps, s.id)).find((b) => b.step.id === s.id)?.when; return <li key={s.id} className="flex items-center gap-3 rounded-[11px] border px-3 py-2"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-(--soft) text-[13px] font-semibold text-(--soft-ink)">{i + 1}</span><span className="min-w-0"><span className="block truncate text-sm font-medium">{w.text}</span><span className="block text-[13px] text-muted-foreground">{w.title}{when && `. In the flow: ${when.toLowerCase()}`}</span></span></li> })}</ol>}
      {mailSteps.length > 10 && <p className="mt-2 text-[13px] text-muted-foreground">Only the first ten are sent.</p>}{!data.connected && <p className="mt-3 rounded-[9px] bg-[#fff6e6] px-3 py-2 text-[13px] text-[#6b3f00]">Connect the mail server first.</p>}
      <div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={() => setTrying(false)}>Cancel</Button><Button disabled={!mailSteps.length || !data.connected || !!busy} onClick={sendTry}>{busy === 'try' ? <LoaderCircle className="animate-spin" /> : <Mail />}{d.dirty ? 'Save and send to me' : 'Send to me'}</Button></div>
    </DialogContent></Dialog>
  </Tabs></BoardProvider>
}
/** The answers that lead to a step. */
function yesTo(steps: Step[], id: string): Record<string, boolean> { const out: Record<string, boolean> = {}; for (let s = spotOf(steps, id); s?.of; s = spotOf(steps, s.of)) out[s.of] = s.side === 'yes'; return out }
