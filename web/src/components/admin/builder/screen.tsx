'use client'
import Link from 'next/link'
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Editor, Frame, useEditor, type SerializedNodes } from '@craftjs/core'
import { DndContext, closestCenter } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { ArrowLeft, CalendarClock, ChevronDown, Eye, FileClock, Layers, LoaderCircle, PanelRight, Plus, Redo2, Settings2, Undo2, X } from 'lucide-react'
import { ApiError } from '@/lib/client'
import type { Block, BlockStyle, Page, Props, Seo } from '@/lib/types'
import { fail, post, put, reload, useApi, useCan, type FieldDef } from '@/lib/admin'
import { cn, dateEn, stripHtml } from '@/lib/utils'
import { Icon } from '@/components/icon'
import { BLOCKS, type BlockDef } from '@/components/blocks/registry'
import { cssId } from '@/lib/look'
import { Button } from '@/components/ui/button'
import { Switch, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/controls'
import { Empty, Skeleton } from '@/components/ui/display'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger, useConfirm } from '@/components/ui/overlay'
import { Field, Row, SeoFields, SortRow, useDrag } from '../fields'
import { SiteCanvas, useSite, WIDTHS, Widths } from '../canvas'
import { BlockNode, CanvasEnv, Cell, Root } from './nodes'
import { freshBlock, toBlocks, toNodes } from './convert'
import { useTree } from './tree'
import { ScheduleDialog } from '../status'
import { Problem, useBusy } from '../auth'
import { BlocksPreview, useStored } from '../library'
import { deviceOf, MorePanel, MotionPanel, StylePanel, type Api } from './panel'
import { make, READY, withIds } from './ready'
import { useEdge } from '../panes'

type FullPage = Page & { kind?: 'page' | 'section' | 'template'; used?: { id: number; title: string }[]; draft_blocks: Block[] | null; is_system: boolean; published_at: string | null; publish_at: string | null; _preview: string | null; revisions: { id: number; label: string | null; user_name: string | null; created_at: string }[] }
type Meta = { title: string; slug: string; seo: Seo }

export function BuilderScreen({ id }: { id: string }) {
  const { data, error, mutate } = useApi<FullPage>(`/admin/pages/${id}`, { revalidateOnMount: false, revalidateOnReconnect: false }), site = useSite()
  const [version, setVersion] = useState(0), [fresh, setFresh] = useState(false)
  // Always starts from the page as it is now, never from a copy kept since the last visit.
  useEffect(() => { let on = true; mutate().catch(() => {}).finally(() => { if (on) setFresh(true) }); return () => { on = false } }, [mutate])
  if (error) return <div className="p-10"><Empty title={error.message}><Button asChild variant="outline"><Link href="/admin/pages">Back to pages</Link></Button></Empty></div>
  if (!data || !site || !fresh) return <div className="p-6"><Skeleton className="h-14" /><Skeleton className="mt-4 h-[75vh]" /></div>
  return <Workspace key={`${data.id}-${version}`} page={data} site={site} onPage={(p, fresh) => { mutate(p, { revalidate: false }); reload('/admin/pages?', '/admin/dashboard'); if (fresh) setVersion((v) => v + 1) }} />
}

function Workspace({ page, site, onPage }: { page: FullPage; site: NonNullable<ReturnType<typeof useSite>>; onPage: (p: FullPage, fresh?: boolean) => void }) {
  const can = useCan(), edit = can('pages.edit')
  const [start] = useState(() => toNodes(page.draft_blocks ?? page.blocks ?? []))
  const [width, setWidth] = useState(() => window.innerWidth < 900 ? WIDTHS[2].width : WIDTHS[0].width), [meta, setMeta] = useState<Meta>({ title: page.title, slug: page.slug, seo: page.seo ?? {} }), [dirty, setDirty] = useState(false), [panel, setPanel] = useState<'' | 'left' | 'right'>('')
  const first = useRef(JSON.stringify(toBlocks(JSON.parse(start))))
  const env = useMemo(() => ({ site, editing: true, sp: {}, path: page.slug === 'home' ? '/' : `/${page.slug}` }), [site, page.slug])
  const changed = useCallback((q: { getSerializedNodes: () => SerializedNodes }) => { const map = q.getSerializedNodes(); if (map.ROOT) setTimeout(() => setDirty(JSON.stringify(toBlocks(map)) !== first.current)) }, [])
  const changedMeta = meta.title !== page.title || meta.slug !== page.slug || JSON.stringify(meta.seo) !== JSON.stringify(page.seo ?? {})
  const saved = (now: string) => { first.current = now; setDirty(false) }
  const left = useEdge('builder-left', { label: 'Width of the block list', side: 'left', usual: 288, min: 230, max: .28 }), right = useEdge('builder-right', { label: 'Width of the settings', side: 'right', usual: 320, min: 260, max: .34 })
  return (
    <Editor resolver={{ BlockNode, Cell, Root }} enabled={edit} onNodesChange={changed} indicator={{ success: '#FE8007', error: '#c43a26', thickness: 4 }}>
      <div className="flex h-dvh flex-col overflow-hidden">
        <TopBar page={page} meta={meta} metaDirty={changedMeta} dirty={dirty} onSaved={saved} onPage={onPage} width={width} setWidth={setWidth} panel={panel} setPanel={setPanel} />
        <div className="relative flex min-h-0 flex-1">
          <aside {...left.panel} className={cn('relative w-72 shrink-0 border-r bg-card max-lg:absolute max-lg:inset-y-0 max-lg:left-0 max-lg:z-40 max-lg:shadow-xl lg:w-(--w)', panel !== 'left' && 'max-lg:hidden')}><div className="h-full overflow-y-auto"><LeftPanel page={page} meta={meta} setMeta={setMeta} edit={edit} onPage={onPage} dirty={dirty || changedMeta} onAdded={() => setPanel('')} /></div>{left.grip}</aside>
          <div className="min-w-0 flex-1 overflow-y-auto bg-[#dfe4eb] p-3 sm:p-5" id="canvas-scroll">
            <SiteCanvas theme={site.theme} width={width}><CanvasEnv.Provider value={env}><Frame data={start} /></CanvasEnv.Provider></SiteCanvas>
          </div>
          <aside {...right.panel} className={cn('relative w-80 shrink-0 border-l bg-card max-lg:absolute max-lg:inset-y-0 max-lg:right-0 max-lg:z-40 max-lg:max-w-[90vw] max-lg:shadow-xl lg:w-(--w)', panel !== 'right' && 'max-lg:hidden')}><div className="h-full overflow-y-auto"><RightPanel edit={edit} width={width} setWidth={setWidth} /></div>{right.grip}</aside>
        </div>
      </div>
    </Editor>
  )
}

/** Asks first when somebody else has saved the page since it was opened here. */
async function careful(ask: ReturnType<typeof useConfirm>, page: FullPage, send: (body: object) => Promise<FullPage>) {
  try { return await send({ seen: page.updated_at }) }
  catch (e) { if (e instanceof ApiError && e.fields?.seen && await ask({ title: 'This page was changed meanwhile', text: 'Somebody else, or another tab, saved it after you opened it here. Their draft is lost if you go on.', action: 'Go on' })) return send({}); throw e }
}

function TopBar({ page, meta, metaDirty, dirty, onSaved, onPage, width, setWidth, panel, setPanel }: { page: FullPage; meta: Meta; metaDirty: boolean; dirty: boolean; onSaved: (now: string) => void; onPage: (p: FullPage, fresh?: boolean) => void; width: number; setWidth: (n: number) => void; panel: string; setPanel: (p: '' | 'left' | 'right') => void }) {
  const { actions, query, undo, redo } = useEditor((_, q) => ({ undo: q.history.canUndo(), redo: q.history.canRedo() }))
  const seen = useRef(page.updated_at) // what this editor started from; the page itself is read again in the background
  const [busy, setBusy] = useState(''), [plan, setPlan] = useState(false), can = useCan(), ask = useConfirm(), edit = can('pages.edit'), router = useRouter(), unsaved = dirty || metaDirty, whole = (page.kind ?? 'page') === 'page', home = whole ? '/admin/pages' : '/admin/sections'
  const running = useRef<Promise<unknown>>(Promise.resolve())
  const store = useCallback(async (extra: Record<string, unknown> = {}, note = 'Draft saved') => {
    const blocks = toBlocks(query.getSerializedNodes()), now = JSON.stringify(blocks)
    setBusy(extra.publish ? 'publish' : 'save')
    const send = (over = false) => put<FullPage>(`/admin/pages/${page.id}`, { title: meta.title, ...(page.is_system ? {} : { slug: meta.slug }), seo: meta.seo, ...(extra.status ? {} : { blocks }), ...(over ? {} : { seen: seen.current }), ...extra })
    try {
      const p = await send().catch(async (e) => { if (e instanceof ApiError && e.fields?.seen && await ask({ title: 'This page was changed meanwhile', text: 'Somebody else, or another tab, saved it after you opened it here. Saving now replaces that version with yours.', action: 'Save mine' })) return send(true); throw e })
      seen.current = p.updated_at
      if (!extra.status) onSaved(now) // taking a page offline saves nothing of what is on the canvas
      onPage(p); toast.success(note); return p
    } catch (e) { fail(e); return null } finally { setBusy('') }
  }, [query, page.id, page.is_system, meta, onSaved, onPage, ask])
  // One after the other: a second save starts from what the first one left.
  const save = useCallback((extra?: Record<string, unknown>, note?: string) => { const next = running.current.then(() => store(extra, note)); running.current = next; return next }, [store])
  useEffect(() => { if (!unsaved) return; const warn = (e: BeforeUnloadEvent) => e.preventDefault(); window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn) }, [unsaved])
  const tree = useTree()
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest('input,textarea,select,[contenteditable=true]'), mod = e.ctrlKey || e.metaKey
      if (mod && e.key === 's') { e.preventDefault(); if (edit && !e.repeat) save() }
      if (typing || !edit) return
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) { if (query.history.canRedo()) actions.history.redo() } else if (query.history.canUndo()) actions.history.undo() }
      if (e.key === 'Delete') { const [id] = query.getEvent('selected').all(); if (id && query.node(id).get()?.data.name === 'BlockNode') tree.remove(id) }
    }
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key)
  }, [actions, query, save, tree, edit])
  const leave = async () => { if (!unsaved || await ask({ title: 'Leave without saving?', text: 'Your last changes will be lost.', action: 'Leave' })) router.push(home) }
  const live = page.status === 'published', pending = page.draft_blocks !== null
  return (
    <header className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 border-b bg-card px-3 py-2">
      <Button size="icon" variant="ghost" aria-label={whole ? "Back to pages" : "Back to the section library"} onClick={leave}><ArrowLeft /></Button>
      <div className="min-w-0"><h1 className="max-w-56 truncate leading-tight font-semibold">{meta.title}</h1><p className="flex items-center gap-1.5 text-[13px] text-muted-foreground">{unsaved ? 'Unsaved changes' : page.publish_at ? `Goes live ${dateEn(page.publish_at, true)}` : pending ? 'Draft waiting to be published' : live ? 'Live' : 'Not published'}</p></div>
      <Button size="sm" variant={panel === 'left' ? 'secondary' : 'outline'} className="lg:hidden" onClick={() => setPanel(panel === 'left' ? '' : 'left')}><Layers />Blocks</Button><Button size="sm" variant={panel === 'right' ? 'secondary' : 'outline'} className="lg:hidden" onClick={() => setPanel(panel === 'right' ? '' : 'right')}><PanelRight />Edit</Button>
      <div className="mx-auto flex items-center gap-2 max-md:order-last"><Widths value={width} onChange={setWidth} /><Button size="icon" variant="ghost" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!undo} onClick={() => actions.history.undo()}><Undo2 /></Button><Button size="icon" variant="ghost" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!redo} onClick={() => actions.history.redo()}><Redo2 /></Button></div>
      {whole && <Button variant="outline" onClick={async () => { const w = window.open('', '_blank'); const p = unsaved && edit ? await save() : page; if (w) { if (p?._preview) w.location.href = p._preview; else w.close() } }}><Eye />Preview</Button>}
      {edit && <Button variant="outline" disabled={!!busy || !unsaved} onClick={() => save()}>{busy === 'save' && <LoaderCircle className="animate-spin" />}Save draft</Button>}
      {can('pages.publish') && <div className="flex"><Button className="rounded-r-none" disabled={!!busy || (live && !pending && !unsaved)} onClick={() => save({ publish: true }, whole ? 'Published. The website now shows this version.' : page.kind === 'section' ? 'Published on every page that uses this section' : 'Template saved')}>{busy === 'publish' && <LoaderCircle className="animate-spin" />}Publish</Button><Menu><MenuTrigger asChild><Button className="rounded-l-none border-l border-white/25 px-2" aria-label="More publishing options"><ChevronDown /></Button></MenuTrigger><MenuContent>
        <MenuItem onSelect={() => setPlan(true)}><CalendarClock />{page.publish_at ? 'Change the time…' : 'Schedule…'}</MenuItem>
        {page.publish_at && <MenuItem onSelect={() => save({ unschedule: true }, 'Schedule removed')}><X />Cancel the schedule</MenuItem>}
        {live && whole && <MenuItem onSelect={() => window.open(page.slug === 'home' ? '/' : `/${page.slug}`, '_blank', 'noopener')}><Eye />View live page</MenuItem>}
        {(pending || dirty) && <MenuItem onSelect={async () => { if (await ask({ title: 'Discard the draft?', text: 'The page goes back to the live version.', action: 'Discard' })) try { onPage(await careful(ask, page, (seen) => post<FullPage>(`/admin/pages/${page.id}/discard`, seen)), true); toast.success('Draft discarded') } catch (e) { fail(e) } }}><X />Discard draft</MenuItem>}
        {live && whole && page.slug !== 'home' && <><MenuSeparator /><MenuItem destructive onSelect={async () => { if (await ask({ title: 'Take this page off the website?', text: 'Visitors will see “page not found”. You can publish it again.', action: 'Unpublish' })) save({ status: 'draft' }, 'Page unpublished') }}>Unpublish</MenuItem></>}
      </MenuContent></Menu></div>}
      {plan && <ScheduleDialog plan={{ title: 'Schedule this page', text: live ? 'The page stays as it is until then. Your changes replace it at this time.' : 'It is saved now and goes on the website by itself at this time.', start: page.publish_at }} onClose={() => setPlan(false)} onPick={(at) => save({ publish_at: at }, `Scheduled for ${dateEn(at, true)}`)} />}
    </header>
  )
}

const GROUPS: BlockDef['group'][] = ['Page', 'Content', 'Interactive', 'Library', 'Forms', 'Layout']
function LeftPanel({ page, meta, setMeta, edit, onPage, dirty, onAdded }: { page: FullPage; meta: Meta; setMeta: (m: Meta) => void; edit: boolean; onPage: (p: FullPage, fresh?: boolean) => void; dirty: boolean; onAdded: () => void }) {
  const ask = useConfirm()
  return (
    <Tabs defaultValue="add"><TabsList className="sticky top-0 z-10 grid grid-cols-3 bg-card px-2 pt-1"><TabsTrigger value="add"><Plus className="mr-1 inline size-4" />Add</TabsTrigger><TabsTrigger value="outline"><Layers className="mr-1 inline size-4" />Outline</TabsTrigger><TabsTrigger value="page"><Settings2 className="mr-1 inline size-4" />Page</TabsTrigger></TabsList>
      <TabsContent value="add" className="p-3 pt-2">{edit ? <Palette onAdded={onAdded} /> : <p className="p-2 text-sm text-muted-foreground">Your role can view pages but not change them.</p>}</TabsContent>
      <TabsContent value="outline" className="p-3 pt-2"><Outline /></TabsContent>
      <TabsContent value="page" className="grid gap-5 p-4 pt-2">
        <Row label="Name">{(id) => <Input id={id} value={meta.title} disabled={!edit} onChange={(e) => setMeta({ ...meta, title: e.target.value })} />}</Row>
        {(page.kind ?? 'page') === 'page' ? <>
        <Row label="Address" help={page.is_system ? 'This page belongs to the website, so its address is fixed.' : undefined}>{(id) => <Input id={id} value={meta.slug} disabled={!edit || page.is_system} onChange={(e) => setMeta({ ...meta, slug: e.target.value })} />}</Row>
        <div className="[&>div]:!grid-cols-1"><SeoFields value={meta.seo} onChange={(seo) => setMeta({ ...meta, seo: seo as Seo })} disabled={!edit} title={meta.title} url={typeof location === 'undefined' ? '' : `${location.host}/${meta.slug === 'home' ? '' : meta.slug}`} /></div>
        </> : page.kind === 'section' && <div className="text-sm"><h2 className="mb-1 font-semibold">Used on</h2>{page.used?.length ? <ul className="grid gap-1">{page.used.map((u) => <li key={u.id}><Link className="underline underline-offset-2" href={`/admin/builder/${u.id}`}>{u.title}</Link></li>)}</ul> : <p className="text-muted-foreground">No page yet. Add it from a page: Add, Whole sections.</p>}</div>}
        <div><h2 className="mb-2 flex items-center gap-2 text-sm font-semibold"><FileClock className="size-4" />Published versions</h2>{!page.revisions.length ? <p className="text-sm text-muted-foreground">Earlier versions appear here after you publish changes.</p> : <ul className="divide-y rounded-md border">{page.revisions.map((r) => <li key={r.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm"><span>{dateEn(r.created_at, true)}<span className="block text-[13px] text-muted-foreground">{r.user_name}</span></span>{edit && <Button size="sm" variant="outline" onClick={async () => { if ((dirty || page.draft_blocks !== null) && !await ask({ title: 'Load this version?', text: dirty ? 'Your unsaved changes will be lost, and a saved draft is replaced.' : 'The saved draft of this page is replaced by it.', action: 'Load' })) return; try { onPage(await careful(ask, page, (seen) => post<FullPage>(`/admin/pages/${page.id}/revisions/${r.id}`, seen)), true); toast.success('Version loaded as a draft', { description: 'Publish to make it live.' }) } catch (e) { fail(e) } }}>Load</Button>}</li>)}</ul>}</div>
      </TabsContent>
    </Tabs>
  )
}
function Palette({ onAdded }: { onAdded: () => void }) {
  const { connectors } = useEditor(), tree = useTree(), [q, setQ] = useState(''), [mode, setMode] = useState('blocks'), own = useStored('section'), hit = (t: string) => t.toLowerCase().includes(q.trim().toLowerCase())
  const tile = (key: string, name: string, text: string, blocks: Block[], add: () => void, copy?: () => void) => <div key={key} className="overflow-hidden rounded-lg border"><button type="button" onClick={() => { add(); onAdded() }} className="block w-full cursor-pointer text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"><BlocksPreview blocks={blocks} className="h-28 border-b" /><span className="block px-2.5 pt-1.5 text-sm font-medium">{name}</span><span className="block px-2.5 pb-2 text-[13px] text-muted-foreground">{text}</span></button>{copy && <button type="button" onClick={() => { copy(); onAdded() }} className="w-full cursor-pointer border-t px-2.5 py-1.5 text-left text-[13px] font-medium outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">Add as a copy instead</button>}</div>
  return <div><div role="group" aria-label="What to add" className="mb-3 flex rounded-md border p-0.5">{[['blocks', 'Blocks'], ['sections', 'Whole sections']].map(([k, l]) => <button key={k} type="button" aria-pressed={mode === k} onClick={() => setMode(k)} className={cn('h-8 flex-1 cursor-pointer rounded text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring', mode === k ? 'bg-[#00204C] text-white' : 'hover:bg-accent')}>{l}</button>)}</div>
    <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={mode === 'blocks' ? 'Find a block' : 'Find a section'} aria-label="Find" className="mb-3" />
    {mode === 'blocks' ? GROUPS.map((g) => { const list = Object.entries(BLOCKS).filter(([, d]) => d.group === g && hit(`${d.label} ${d.text}`)); return list.length > 0 && <div key={g} className="mb-4"><h2 className="mb-1.5 text-[13px] font-medium text-muted-foreground">{g}</h2><div className="grid gap-1">{list.map(([type, d]) => <button key={type} type="button" ref={(el) => { if (el) connectors.create(el, () => freshBlock(type)) }} onClick={() => { tree.append(type); onAdded() }} className="flex cursor-grab items-center gap-3 rounded-md border border-transparent px-2 py-1.5 text-left outline-none hover:border-border hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"><span className="grid size-8 shrink-0 place-items-center rounded bg-[#e8eef8] text-[#00204C]"><Icon name={d.icon} className="size-4" /></span><span className="min-w-0 leading-tight"><span className="block text-sm font-medium">{d.label}</span><span className="block truncate text-[13px] text-muted-foreground">{d.text}</span></span></button>)}</div></div> })
      : <div className="grid gap-2.5">{!!own?.length && <h2 className="text-[13px] font-medium text-muted-foreground">Your library</h2>}{own?.filter((o) => hit(o.title)).map((o) => tile(`o${o.id}`, o.title, 'Linked: changes with the library', o.blocks ?? [], () => tree.append([make('shared', { section_id: o.id })]), () => tree.append(o.blocks ?? [])))}{[...new Set(READY.map((r) => r.group))].map((g) => { const rows = READY.filter((r) => r.group === g && hit(`${r.name} ${r.text}`)); return rows.length > 0 && <div key={g} className="grid gap-2.5"><h2 className="mt-2 text-[13px] font-medium text-muted-foreground">{g}</h2>{rows.map((r) => tile(r.key, r.name, r.text, withIds(r.blocks, `p-${r.key}`), () => tree.append(r.blocks)))}</div> })}</div>}</div>
}
const summary = (p: Props) => stripHtml(String(p?.title || p?.quote || p?.html || p?.label || p?.kicker || '')).slice(0, 60)
function Outline() {
  const { nodes, selected } = useEditor((s) => ({ nodes: s.nodes, selected: [...s.events.selected][0] })), tree = useTree(), prefix = useId()
  const root = nodes.ROOT?.data.nodes ?? []
  const { sensors, ids, onDragEnd } = useDrag(root.length, (a, b) => tree.moveTo(root[a], b), prefix)
  const line = (id: string, handle: ReactNode) => { const n = nodes[id], d = BLOCKS[n?.data.props.block]; return d && <div className={cn('flex items-center rounded-md', selected === id ? 'bg-[#ffe7cf]' : 'hover:bg-accent')}>{handle}<button type="button" onClick={() => tree.select(id)} className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 px-1.5 py-1.5 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"><Icon name={d.icon} className="size-4 shrink-0 text-muted-foreground" /><span className="min-w-0"><span className="block leading-tight">{d.label}</span><span className="block truncate text-[13px] text-muted-foreground">{summary(n.data.props.p)}</span></span></button></div> }
  if (!root.length) return <p className="p-2 text-sm text-muted-foreground">No blocks yet.</p>
  return <DndContext id={prefix} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}><SortableContext items={ids} strategy={verticalListSortingStrategy}>{root.map((id, i) => <SortRow key={ids[i]} id={ids[i]} className="bg-card">{(h) => <>{line(id, h)}{nodes[id]?.data.nodes.map((c, k) => <div key={c} className="ml-6 border-l pl-2"><p className="px-1.5 pt-1 text-[13px] text-muted-foreground">Column {k + 1}</p>{nodes[c]?.data.nodes.map((x) => <div key={x}>{line(x, null)}</div>)}</div>)}</>}</SortRow>)}</SortableContext></DndContext>
}

const clock = () => Date.now()
function RightPanel({ edit, width, setWidth }: { edit: boolean; width: number; setWidth: (n: number) => void }) {
  const { actions, node, id } = useEditor((s) => { const sel = [...s.events.selected][0]; return { id: sel, node: sel ? s.nodes[sel]?.data : undefined } }), tree = useTree(), last = useRef<{ key: string; at: number; value: unknown }>({ key: '', at: 0, value: null }), [tab, setTab] = useState('content'), [saving, setSaving] = useState(false)
  if (!id || !node || node.name !== 'BlockNode') return <div className="p-6 text-center text-sm text-muted-foreground"><p className="mt-10">Click a block on the page to edit its text, pictures, style and movement.</p></div>
  const { block, p, s } = node.props as { block: string; p: Props; s: BlockStyle }, def = BLOCKS[block]
  // Typing in one field is one undo step. Everything else starts a new one, so Undo never takes back two things at once.
  const step = (key: string, now: unknown, v: unknown, write: (x: Props) => void) => {
    const l = last.current, k = `${id}.${key}`, same = l.key === k && clock() - l.at < 900 && Object.is(now, l.value);
    (same ? actions.history.merge() : actions).setProp(id, write); last.current = { key: k, at: clock(), value: v }
  }
  const set = (k: string, v: unknown) => block === 'columns' && k === 'layout' ? tree.columns(id, String(v)) : step(`p.${k}`, p[k], v, (x) => { x.p[k] = v })
  const api: Api = { id: cssId(id), s, off: !edit, device: deviceOf(width), setDevice: (d) => setWidth(WIDTHS[{ d: 0, t: 1, m: 2 }[d]].width), set: (v, key) => step(`s.${key}`, s, v, (x) => { x.s = v }) }
  return (
    <div key={id}><div className="border-b px-4 py-3"><h2 className="flex items-center gap-2 font-semibold"><Icon name={def.icon} className="size-4" />{def.label}</h2><p className="text-[13px] text-muted-foreground">{def.text}</p></div>
      <Tabs value={tab} onValueChange={setTab}><TabsList className="sticky top-0 z-10 w-full bg-card px-2">{[['content', 'Content'], ['style', 'Style'], ['motion', 'Animate'], ['more', 'Advanced']].map(([k, l]) => <TabsTrigger key={k} value={k} className="flex-1 px-1.5">{l}</TabsTrigger>)}</TabsList>
        <TabsContent value="content" className="grid gap-5 p-4 pt-3">{Object.entries(def.fields).filter(([, f]) => !f.when || f.when(p)).map(([k, f]) => <Field key={k} def={f as FieldDef} value={p[k]} disabled={!edit} compact onChange={(v) => set(k, v)} />)}</TabsContent>
        {block === 'shared' ? ['style', 'motion', 'more'].map((k) => <TabsContent key={k} value={k} className="p-4 text-sm text-muted-foreground">A section from the library brings its own style. Open the section to change it.</TabsContent>) : <><TabsContent value="style" className="pt-1"><StylePanel {...api} /></TabsContent><TabsContent value="motion" className="pt-1"><MotionPanel {...api} /></TabsContent><TabsContent value="more" className="pt-1"><MorePanel {...api} onSave={() => setSaving(true)} /></TabsContent></>}</Tabs>
      {saving && <SaveSection onClose={() => setSaving(false)} name={summary(p) || def.label} blocks={[tree.block(id)]} onSaved={(section, linked) => { if (linked) tree.swap(id, section) }} linkable={node.parent === 'ROOT'} />}</div>
  )
}
function SaveSection({ name: start, blocks, onClose, onSaved, linkable }: { name: string; blocks: Block[]; onClose: () => void; onSaved: (id: number, linked: boolean) => void; linkable: boolean }) {
  const [name, setName] = useState(start), [linked, setLinked] = useState(linkable), f = useBusy()
  return <Dialog open onOpenChange={(o) => { if (!o) onClose() }}><DialogContent title="Save as a section"><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); f.run(async () => { const p = await post<Page>('/admin/pages', { title: name, kind: 'section', blocks }); reload('/admin/pages'); toast.success('Saved in the section library'); onClose(); onSaved(p.id, linked) }) }}><Row label="Name" error={f.fields.title}>{(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} autoFocus required />}</Row>{linkable && <label className="flex items-start gap-2.5 text-sm"><Switch checked={linked} onCheckedChange={setLinked} className="mt-0.5" /><span>Link this place to it<span className="block text-[13px] text-muted-foreground">A later change in the library then changes this page too.</span></span></label>}<Problem text={f.fields.title ? '' : f.error} /><div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={f.busy || !name.trim()}>Save</Button></div></form></DialogContent></Dialog>
}
