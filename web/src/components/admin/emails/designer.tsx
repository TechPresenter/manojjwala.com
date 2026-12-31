'use client'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { DndContext, closestCenter } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { ArrowLeft, Copy, Eye, FileText, Layers, LoaderCircle, Monitor, MoreHorizontal, Redo2, RotateCcw, Send, SlidersHorizontal, Smartphone, Trash2, Undo2, X } from 'lucide-react'
import { del, fail, get, post, put, reload, useCan } from '@/lib/admin'
import { ApiError } from '@/lib/client'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/controls'
import { Empty, Skeleton } from '@/components/ui/display'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger, useConfirm } from '@/components/ui/overlay'
import { Line, Problem, useBusy } from '../auth'
import { SortRow, useDrag } from '../fields'
import { useWarn } from '../settings'
import { defOf, fits, freshBlock, MAIL, summary, type Look, type Mail } from './blocks'
import { MailFrame } from './frame'
import { BlockPanel, LookPanel, MessagePanel, type Draft } from './panels'
import { useEdge } from '../panes'

const draftOf = (m: Mail, shared: Look): Draft => ({ name: m.name, enabled: m.enabled, subject: m.subject, preheader: m.preheader ?? '', blocks: m.blocks, design: m.design && !Array.isArray(m.design) ? m.design : {}, shared })
const mailOf = (d: Draft) => ({ name: d.name, enabled: d.enabled, subject: d.subject, preheader: d.preheader, blocks: d.blocks, design: d.design })
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)

export function MailDesigner({ id }: { id: string }) {
  const [start, setStart] = useState<{ mail: Mail; shared: Look; n: number } | null>(null), [error, setError] = useState('')
  // Read fresh each time: a newsletter may have been changed in its own form in the meantime.
  const open = useCallback(() => Promise.all([get<Mail>(`/admin/emails/${encodeURIComponent(id)}`), get<Look>('/admin/settings/email_design')]).then(([mail, shared]) => setStart((o) => ({ mail, shared, n: (o?.n ?? 0) + 1 }))).catch((e: Error) => setError(e.message)), [id])
  useEffect(() => { open() }, [open])
  if (error) return <div className="p-10"><Empty title={error}><Button asChild variant="outline"><Link href="/admin/emails">Back to the emails</Link></Button></Empty></div>
  if (!start) return <div className="p-6" role="status" aria-label="Loading"><Skeleton className="h-14" /><Skeleton className="mt-4 h-[75vh]" /></div>
  return <Desk key={`${start.mail.key}-${start.n}`} first={start.mail} shared={start.shared} again={open} />
}

/** The draft with every step that led to it. Typing in one field counts as one step. */
function useSteps(start: Draft) {
  const [h, setH] = useState({ list: [start], at: 0 }), last = useRef({ key: '', time: 0 })
  const write = useCallback((next: (o: Draft) => Draft, key: string) => {
    const t = Date.now(), join = key !== '' && last.current.key === key && t - last.current.time < 800; last.current = { key, time: t }
    setH((o) => { const list = o.list.slice(0, o.at + 1), v = next(list[o.at]); if (join && o.at > 0) list[o.at] = v; else list.push(v); const cut = list.slice(-80); return { list: cut, at: cut.length - 1 } })
  }, [])
  const step = useCallback((n: number) => { last.current.key = ''; setH((o) => ({ ...o, at: Math.max(0, Math.min(o.list.length - 1, o.at + n)) })) }, [])
  return { draft: h.list[h.at], write, undo: h.at > 0 ? () => step(-1) : undefined, redo: h.at < h.list.length - 1 ? () => step(1) : undefined }
}

type Drawn = { subject: string; html: string; text: string; sample: Record<string, string> }
function useDrawn(key: string, d: Draft, edit: boolean) {
  const body = useMemo(() => JSON.stringify({ key, edit, subject: d.subject, preheader: d.preheader, blocks: d.blocks, design: d.design, shared: d.shared }), [key, edit, d.subject, d.preheader, d.blocks, d.design, d.shared])
  const [out, setOut] = useState<Drawn | null>(null), [done, setDone] = useState(''), [error, setError] = useState(''), begun = useRef(false)
  useEffect(() => {
    let live = true
    const t = setTimeout(() => { begun.current = true; post<Drawn>('/admin/emails/look', JSON.parse(body)).then((r) => { if (live) { setOut(r); setDone(body); setError('') } }).catch((e: Error) => { if (live) setError(e.message) }) }, begun.current ? 250 : 0)
    return () => { live = false; clearTimeout(t) }
  }, [body])
  return { out, waiting: done !== body, error }
}

type View = 'desktop' | 'phone' | 'text'
type Pane = 'parts' | 'look' | 'edit'
function Desk({ first, shared, again }: { first: Mail; shared: Look; again: () => Promise<unknown> }) {
  const can = useCan(), ask = useConfirm(), router = useRouter(), all = useSearchParams().get('look') === 'all'
  const [mail, setMail] = useState(first), [base, setBase] = useState(() => draftOf(first, shared)), { draft, write, undo, redo } = useSteps(base)
  const [pick, setPick] = useState<number | null>(null), [rev, setRev] = useState(0), [tab, setTab] = useState(all ? 'look' : 'message'), [scope, setScope] = useState<'one' | 'all'>(all ? 'all' : 'one'), [pane, setPane] = useState<Pane>(all ? 'edit' : 'look'), [view, setView] = useState<View>(() => innerWidth < 640 ? 'phone' : 'desktop'), [test, setTest] = useState(false), [busy, setBusy] = useState(false), [errors, setErrors] = useState<Record<string, string>>({})
  const news = mail.campaign, home = news ? `/admin/content/campaigns/${news.id}` : '/admin/emails', gone = !!news && !['draft', 'scheduled'].includes(news.status), locked = !can('emails.edit') || gone || (!!news && !can('campaigns.edit'))
  const mailDirty = !same(mailOf(draft), mailOf(base)), lookDirty = !same(draft.shared, base.shared), dirty = mailDirty || lookDirty
  useWarn(dirty)
  const { out, waiting, error } = useDrawn(mail.key, draft, view !== 'text'), at = pick !== null && pick < draft.blocks.length ? pick : null

  const set = useCallback((k: keyof Draft, v: unknown) => { write((o) => ({ ...o, [k]: v }), k); if (k === 'subject') setErrors({}) }, [write])
  const blocks = (next: (b: Draft['blocks']) => Draft['blocks'], key = '') => write((o) => ({ ...o, blocks: next(o.blocks) }), key)
  const choose = useCallback((i: number | null, show = true) => { setPick(i); setRev((n) => n + 1); if (i !== null) { setTab('block'); if (show) setPane('edit') } }, [])
  const add = (type: string) => { const i = at === null ? draft.blocks.length : at + 1; blocks((b) => b.toSpliced(i, 0, freshBlock(type))); choose(i) }
  const move = (a: number, b: number) => { if (b < 0 || b >= draft.blocks.length || a === b) return; blocks((list) => { const next = [...list], [x] = next.splice(a, 1); next.splice(b, 0, x); return next }); if (at !== null) choose(at === a ? b : a < at && b >= at ? at - 1 : a > at && b <= at ? at + 1 : at, false) }
  const copy = (i: number) => { blocks((b) => b.toSpliced(i + 1, 0, structuredClone(b[i]))); choose(i + 1, false) }
  const remove = (i: number) => { blocks((b) => b.toSpliced(i, 1)); if (at === i) { setPick(null); setRev((n) => n + 1); setPane((p) => p === 'edit' ? 'look' : p) } else if (at !== null && i < at) choose(at - 1, false) }
  const change = (i: number) => (k: string, v: unknown) => blocks((b) => b.map((x, n) => { if (n !== i) return x; const next = { ...x, [k]: v }; if (v === undefined) delete next[k]; return next }), `b${i}-${k}`)

  const save = async () => {
    if (!dirty || locked || busy) return
    setBusy(true); setErrors({})
    try {
      if (mailDirty) { const m = await put<Mail>(`/admin/emails/${mail.key}`, mailOf(draft)); setMail(m); setBase((o) => ({ ...draft, shared: o.shared })) }
      if (lookDirty) { await put('/admin/settings/email_design', draft.shared); setBase((o) => ({ ...o, shared: draft.shared })) }
      await reload('/admin/emails', '/admin/settings', '/admin/content/campaigns', '/admin/website')
      toast.success('Saved', { description: lookDirty ? 'Every email now has this look.' : undefined })
    } catch (e) { if (e instanceof ApiError && e.fields?.subject) { setErrors(e.fields); setTab('message'); setPane('edit') } fail(e) } finally { setBusy(false) }
  }
  const act = { save, undo, redo, remove: () => { if (at !== null && !locked) remove(at) } }, latest = useRef(act)
  useEffect(() => { latest.current = act })
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement, typing = el.closest?.('input:not([type=range]):not([type=color]),textarea,select,[contenteditable=true]'), mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase()
      if (mod && k === 's') { e.preventDefault(); latest.current.save(); return }
      if (typing || el.closest?.('[role=dialog],[role=alertdialog],[role=menu]')) return
      if (mod && k === 'z') { e.preventDefault(); if (e.shiftKey) latest.current.redo?.(); else latest.current.undo?.() }
      else if (mod && k === 'y') { e.preventDefault(); latest.current.redo?.() }
      else if (e.key === 'Delete') latest.current.remove()
    }
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key)
  }, [])

  const leave = async () => { if (!dirty || await ask({ title: 'Leave without saving?', text: 'Your last changes will be lost.', action: 'Leave' })) router.push(home) }
  const back = async () => {
    if (!await ask(news ? { title: 'Go back to the simple text?', text: 'The design of this newsletter is removed. The message written in its form is used again.', action: 'Remove the design' } : { title: 'Go back to the first wording?', text: 'Your changes to this email are removed, also its own look.', action: 'Go back' })) return
    try { if (news) await put(`/admin/emails/${mail.key}`, { ...mailOf(base), blocks: [], design: null }); else await del(`/admin/emails/${mail.key}`); await reload('/admin/emails', '/admin/content/campaigns'); toast.success(news ? 'The simple text is used again' : 'Back to the first wording'); await again() } catch (e) { fail(e) }
  }
  const twin = async () => { if (dirty && !await ask({ title: 'Copy the saved version?', text: 'Your unsaved changes are not in the copy and will be lost here.', action: 'Copy' })) return; try { const m = await post<Mail>('/admin/emails', { name: `${mail.name} (copy)`.slice(0, 160), copy_of: mail.key }); await reload('/admin/emails'); toast.success('Copied', { description: 'You are now working on the copy.' }); router.push(`/admin/emails/${m.key}`) } catch (e) { fail(e) } }
  const drop = async () => { if (!await ask({ title: `Delete “${mail.name}”?`, text: 'This cannot be undone.' })) return; try { await del(`/admin/emails/${mail.key}`); await reload('/admin/emails'); toast.success('Deleted'); router.push('/admin/emails') } catch (e) { fail(e) } }

  const now = { ...draft.shared, ...draft.design }, side = (p: Pane) => pane !== p && 'max-lg:hidden'
  const left = useEdge('email-left', { label: 'Width of the list of parts', side: 'left', usual: 272, min: 220, max: .28 }), right = useEdge('email-right', { label: 'Width of the settings', side: 'right', usual: 336, min: 270, max: .34 })
  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className="flex min-h-14 flex-wrap items-center gap-x-2.5 gap-y-2 border-b bg-card px-3 py-2">
        <Button size="icon" variant="ghost" aria-label={news ? 'Back to the newsletter' : 'Back to the emails'} onClick={leave}><ArrowLeft /></Button>
        <div className="min-w-0 max-sm:flex-1"><h1 className="max-w-72 truncate leading-tight font-semibold">{draft.name || mail.name}</h1><p className="text-[13px] text-muted-foreground">{dirty ? 'Unsaved changes' : gone ? 'Already sent, so it stays as it is' : news ? 'Newsletter' : !draft.enabled ? 'Switched off' : mail.own ? 'Your own email' : mail.changed ? 'Changed by you' : 'First wording'}</p></div>
        <div className="mx-auto flex items-center gap-1.5 max-md:order-last max-md:w-full max-md:justify-between">
          <div role="group" aria-label="Show as" className="flex rounded-md border p-0.5">{([['desktop', 'Computer', Monitor], ['phone', 'Phone', Smartphone], ['text', 'Text only', FileText]] as const).map(([k, l, I]) => <button key={k} type="button" aria-pressed={view === k} onClick={() => { setView(k); setPane('look') }} className={cn('inline-flex h-8 cursor-pointer items-center gap-1.5 rounded px-2.5 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring', view === k ? 'bg-[#00204C] text-white' : 'hover:bg-accent')}><I className="size-4" aria-hidden /><span className="max-xl:sr-only">{l}</span></button>)}</div>
          <div className="flex"><Button size="icon" variant="ghost" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!undo} onClick={undo}><Undo2 /></Button><Button size="icon" variant="ghost" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!redo} onClick={redo}><Redo2 /></Button></div>
        </div>
        {can('emails.edit') && <Button variant="outline" onClick={() => setTest(true)}><Send /><span className="max-sm:sr-only">Send a test</span></Button>}
        <Menu><MenuTrigger asChild><Button size="icon" variant="outline" aria-label="More"><MoreHorizontal /></Button></MenuTrigger><MenuContent>
          <MenuItem disabled={!dirty} onSelect={() => { write(() => base, 'discard'); setPick(null); setRev((n) => n + 1) }}><X />Discard my changes</MenuItem>
          {can('emails.edit') && <MenuItem onSelect={twin}><Copy />Copy as your own email</MenuItem>}
          {!locked && !mail.own && (news || mail.changed) && <MenuItem onSelect={back}><RotateCcw />{news ? 'Go back to the simple text' : 'Go back to the first wording'}</MenuItem>}
          {!locked && mail.own && <><MenuSeparator /><MenuItem destructive onSelect={drop}><Trash2 />Delete</MenuItem></>}
        </MenuContent></Menu>
        {!locked && <Button disabled={!dirty || busy} onClick={save}>{busy && <LoaderCircle className="animate-spin" />}Save</Button>}
      </header>
      <div role="group" aria-label="What to show" className="flex border-b bg-card p-1 lg:hidden">{([['parts', 'Parts', Layers], ['look', 'Preview', Eye], ['edit', 'Edit', SlidersHorizontal]] as const).map(([k, l, I]) => <button key={k} type="button" aria-pressed={pane === k} onClick={() => setPane(k)} className={cn('flex h-9 flex-1 cursor-pointer items-center justify-center gap-2 rounded-md text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring', pane === k ? 'bg-[#dbe7fb] text-[#123a7a]' : 'text-muted-foreground hover:bg-accent')}><I className="size-4" aria-hidden />{l}</button>)}</div>
      <div className="flex min-h-0 flex-1">
        <aside aria-label="Parts of the email" {...left.panel} className={cn('relative w-68 shrink-0 border-r bg-card max-lg:w-full max-lg:border-0 lg:w-(--w)', side('parts'))}><div className="h-full overflow-x-hidden overflow-y-auto">
          <Outline draft={draft} at={at} locked={locked} onPick={choose} onMove={move} onCopy={copy} onRemove={remove} />
          {!locked && <Palette mail={mail} onAdd={add} />}
        </div>{left.grip}</aside>
        <main className={cn('relative min-w-0 flex-1 overflow-y-auto bg-[#dfe4eb] p-3 sm:p-5', side('look'))}>
          {gone && <p className="mx-auto mb-3 max-w-[42rem] rounded-md bg-card px-4 py-2.5 text-sm" role="status">This newsletter has already been sent. You can copy it as your own email and change the copy.</p>}
          <button type="button" onClick={() => { setTab('message'); setPane('edit') }} title="Change the subject" className="mx-auto mb-3 block w-full max-w-[42rem] cursor-pointer rounded-lg border bg-card px-4 py-2.5 text-left outline-none hover:border-[#6f97d8] focus-visible:ring-2 focus-visible:ring-ring"><span className="block truncate text-sm font-semibold">{out?.subject || draft.subject || 'No subject'}</span><span className="block truncate text-[13px] text-muted-foreground">{fill(draft.preheader, out?.sample) || 'No preview line: the inbox shows the first words of the email.'}</span></button>
          {!out ? error ? <Empty title="The preview could not be drawn" text={error} /> : <Skeleton className="mx-auto h-[36rem] max-w-[42rem]" />
            : view === 'text' ? <pre className="mx-auto max-w-[42rem] rounded-md border bg-card p-5 font-mono text-[13px] leading-relaxed break-words whitespace-pre-wrap">{out.text}</pre>
              : <Scaled width={view === 'phone' ? 375 : Math.max(480, Math.min(760, Number(now.width) || 600)) + 48}><MailFrame html={out.html} title="The email" selected={at === null ? null : String(at)} onPick={(i) => choose(Number(i))} /></Scaled>}
          {out && !draft.blocks.length && <p className="mt-4 text-center text-sm">The email is empty. Add a part from the list.</p>}
          {(waiting || error) && out && <span role="status" className="sticky bottom-2 left-full flex w-fit items-center gap-2 rounded-full bg-[#14233b] px-3 py-1.5 text-[13px] text-white shadow-lg">{error ? 'Not updated: no connection' : <><LoaderCircle className="size-3.5 animate-spin" aria-hidden />Updating</>}</span>}
        </main>
        <aside aria-label="Settings" {...right.panel} className={cn('relative w-[21rem] shrink-0 border-l bg-card max-lg:w-full max-lg:border-0 lg:w-(--w)', side('edit'))}><div className="h-full overflow-x-hidden overflow-y-auto">
          <Tabs value={tab} onValueChange={setTab}><TabsList className="sticky top-0 z-20 grid w-full grid-cols-3 rounded-none border-0 border-b shadow-none"><TabsTrigger className="justify-center" value="block">Part</TabsTrigger><TabsTrigger className="justify-center" value="message">Message</TabsTrigger><TabsTrigger className="justify-center" value="look">Design</TabsTrigger></TabsList>
            <TabsContent value="block" className="pt-0"><BlockPanel key={`${at}-${rev}`} block={at === null ? undefined : draft.blocks[at]} onChange={change(at ?? 0)} mail={mail} look={now} disabled={locked} moves={{ up: at ? () => move(at, at - 1) : undefined, down: at !== null && at < draft.blocks.length - 1 ? () => move(at, at + 1) : undefined, copy: () => copy(at!), remove: () => remove(at!) }} /></TabsContent>
            <TabsContent value="message" className="pt-0"><MessagePanel draft={draft} set={set} mail={mail} errors={errors} disabled={locked} /></TabsContent>
            <TabsContent value="look" className="pt-0"><LookPanel draft={draft} write={write} scope={scope} setScope={setScope} disabled={locked} /></TabsContent>
          </Tabs>
        </div>{right.grip}</aside>
      </div>
      {test && <TestDialog mail={mail} draft={draft} onClose={() => setTest(false)} />}
    </div>
  )
}
const fill = (text: string, vars: Record<string, string> = {}) => text.replace(/\{([a-z_]+)\}/g, (_, k: string) => vars[k] ?? '')

/** Shrinks the email to the room there is, so a computer view stays a computer view on a small screen. */
function Scaled({ width, children }: { width: number; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [room, setRoom] = useState(0)
  useEffect(() => { const el = box.current; if (!el) return; const o = new ResizeObserver(([e]) => setRoom(e.contentRect.width)); o.observe(el); return () => o.disconnect() }, [])
  return <div ref={box}><div className="mx-auto overflow-hidden rounded-md shadow-[0_12px_32px_-18px_#0014337a]" style={{ width, zoom: room ? Math.min(1, room / width) : 1 }}>{children}</div></div>
}

function Outline({ draft, at, locked, onPick, onMove, onCopy, onRemove }: { draft: Draft; at: number | null; locked: boolean; onPick: (i: number) => void; onMove: (a: number, b: number) => void; onCopy: (i: number) => void; onRemove: (i: number) => void }) {
  const { sensors, ids, onDragEnd } = useDrag(draft.blocks.length, onMove, useId())
  return <section className="border-b p-3"><h2 className="mb-1.5 px-1 text-[13px] font-semibold text-muted-foreground">In this email</h2>
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}><SortableContext items={ids} strategy={verticalListSortingStrategy}><div className="grid grid-cols-1 gap-0.5">{draft.blocks.map((b, i) => { const d = defOf(b), I = d.icon; return <SortRow key={ids[i]} id={ids[i]} disabled={locked} className="bg-card">{(handle) => <div className={cn('group flex items-center rounded-md', at === i ? 'bg-[#ffe7cf]' : 'hover:bg-accent')}>{handle}<button type="button" aria-current={at === i || undefined} onClick={() => onPick(i)} className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 px-1 py-1.5 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"><I className="size-4 shrink-0 text-muted-foreground" aria-hidden /><span className="min-w-0"><span className="block leading-tight">{d.label}</span>{summary(b) && <span className="block truncate text-[12.5px] text-muted-foreground">{summary(b)}</span>}</span></button>
      {!locked && <span className={cn('flex pr-1 lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100', at === i && 'lg:opacity-100')}><button type="button" aria-label={`Duplicate ${d.label}`} title="Duplicate" onClick={() => onCopy(i)} className="grid size-7 cursor-pointer place-items-center rounded text-muted-foreground outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-ring"><Copy className="size-3.5" /></button><button type="button" aria-label={`Remove ${d.label}`} title="Remove" onClick={() => onRemove(i)} className="grid size-7 cursor-pointer place-items-center rounded text-muted-foreground outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-ring"><Trash2 className="size-3.5" /></button></span>}</div>}</SortRow> })}</div></SortableContext></DndContext>
    {!draft.blocks.length && <p className="px-1 py-2 text-sm text-muted-foreground">Nothing yet.</p>}</section>
}
function Palette({ mail, onAdd }: { mail: Mail; onAdd: (type: string) => void }) {
  const list = Object.entries(MAIL).filter(([, d]) => fits(d, mail)), groups = [...new Set(list.map(([, d]) => d.group))]
  return <section className="p-3"><h2 className="px-1 text-[13px] font-semibold text-muted-foreground">Add a part</h2><p className="mb-2 px-1 text-[12.5px] text-muted-foreground">It goes below the chosen one, or to the end.</p>{groups.map((g) => <div key={g} className="mb-3"><h3 className="mb-1 px-1 text-[12.5px] text-muted-foreground">{g}</h3><div className="grid grid-cols-2 gap-1.5 max-lg:sm:grid-cols-4">{list.filter(([, d]) => d.group === g).map(([type, { icon: I, label, text }]) => <button key={type} type="button" title={text} onClick={() => onAdd(type)} className="flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border bg-card px-1.5 py-2.5 text-center text-[12.5px] leading-tight outline-none hover:border-[#6f97d8] hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"><I className="size-[18px] text-[#00204C]" aria-hidden />{label}</button>)}</div></div>)}</section>
}

function TestDialog({ mail, draft, onClose }: { mail: Mail; draft: Draft; onClose: () => void }) {
  const [to, setTo] = useState(mail.me), f = useBusy(), { subject, preheader, blocks, design, shared } = draft
  return <Dialog open onOpenChange={(o) => { if (!o) onClose() }}><DialogContent title="Send a test" description="The email as it stands on your screen, with example names and numbers.">{!mail.connected ? <div className="grid justify-items-start gap-4 py-1 text-sm"><p>No mail server is connected yet, so nothing can be sent. Connect it once and all emails work.</p><Button asChild><Link href="/admin/settings/email">Connect the mail server</Link></Button></div>
    : <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); f.run(async () => { const r = await post<{ to: string }>('/admin/emails/test', { key: mail.key, to, subject, preheader, blocks, design, shared }); toast.success(`Test sent to ${r.to}`, { description: 'Look in the spam folder too if it does not arrive.' }); reload('/admin/email-log'); onClose() }) }}><Line label="Send it to" error={f.fields.to}>{(id) => <Input id={id} type="email" required value={to} onChange={(e) => setTo(e.target.value)} />}</Line><Problem text={f.fields.to ? undefined : f.error} /><div className="flex justify-end"><Button type="submit" disabled={f.busy}>{f.busy ? <LoaderCircle className="animate-spin" /> : <Send />}Send</Button></div></form>}</DialogContent></Dialog>
}
