'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import useSWR from 'swr'
import { toast } from 'sonner'
import { Blocks, Copy, LayoutTemplate, MoreHorizontal, PencilLine, Plus, Trash2 } from 'lucide-react'
import type { Block, Page } from '@/lib/types'
import { del, fail, post, reload, useApi, useCan } from '@/lib/admin'
import { publicGet } from '@/lib/client'
import { cn } from '@/lib/utils'
import { loadBlocks } from '@/components/blocks/data'
import { BlockTree } from '@/components/blocks/views'
import { Button } from '@/components/ui/button'
import { Card, Empty, Pills, Skeleton } from '@/components/ui/display'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger, useConfirm } from '@/components/ui/overlay'
import { Line, Problem, useBusy } from './auth'
import { SiteCanvas, useSite } from './canvas'
import { READY, READY_PAGES, withIds } from './builder/ready'
import { PageTitle } from './shell'

/** Blocks drawn with the website's own components, once they scroll into view. */
export function BlocksPreview({ blocks, width = 1240, className }: { blocks: Block[]; width?: number; className?: string }) {
  const site = useSite(), box = useRef<HTMLDivElement>(null), [near, setNear] = useState(false)
  useEffect(() => { const el = box.current; if (!el) return; const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); o.disconnect() } }, { rootMargin: '300px' }); o.observe(el); return () => o.disconnect() }, [])
  const { data } = useSWR(near ? `preview:${JSON.stringify(blocks.map((b) => [b.id, b.type, b.props, b.children]))}` : null, () => loadBlocks(blocks, <T,>(p: string) => publicGet<T>(p).catch(() => null), {}), { revalidateOnFocus: false })
  return <div ref={box} className={cn('overflow-hidden bg-[#eef1f6]', className)}>{site && data ? <SiteCanvas theme={site.theme} width={width} inert><BlockTree blocks={blocks} data={data} env={{ site, editing: true, sp: {}, path: '/' }} /></SiteCanvas> : <Skeleton className="h-full min-h-32 rounded-none" />}</div>
}
export type Stored = Pick<Page, 'id' | 'title' | 'slug' | 'status' | 'updated_at'> & { kind: string; has_draft: boolean; blocks: Block[]; draft_blocks: Block[] | null; used?: { id: number; title: string }[] }
export const useStored = (kind: 'section' | 'template') => useApi<Stored[]>(`/admin/pages?kind=${kind}`).data
const Tile = ({ blocks, name, text, children, tall }: { blocks: Block[]; name: string; text?: ReactNode; children: ReactNode; tall?: boolean }) => <Card className="flex flex-col overflow-hidden"><BlocksPreview blocks={blocks} className={tall ? 'h-80 border-b' : 'h-52 border-b'} /><div className="flex flex-1 items-start justify-between gap-3 p-4"><div className="min-w-0"><h3 className="truncate font-semibold">{name}</h3>{text && <div className="text-[13px] text-muted-foreground">{text}</div>}</div><div className="flex shrink-0 items-center gap-1">{children}</div></div></Card>

type Naming = { title: string; name: string; send: (name: string) => Promise<Page>; go?: boolean }
function NameDialog({ of, onClose }: { of: Naming; onClose: () => void }) {
  const [name, setName] = useState(of.name), f = useBusy(), router = useRouter()
  return <Dialog open onOpenChange={(o) => { if (!o) onClose() }}><DialogContent title={of.title}><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); f.run(async () => { const p = await of.send(name); reload('/admin/pages'); if (of.go !== false) router.push(`/admin/builder/${p.id}`); else { toast.success('Saved'); onClose() } }) }}><Line label="Name" error={f.fields.title}>{(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} autoFocus required />}</Line>{!f.fields.title && <Problem text={f.error} />}<div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={f.busy || !name.trim()}>Save</Button></div></form></DialogContent></Dialog>
}
export function SectionsScreen() {
  const [tab, setTab] = useState('own'), own = useStored('section'), templates = useStored('template'), can = useCan(), ask = useConfirm(), [naming, setNaming] = useState<Naming | null>(null), [q, setQ] = useState('')
  const edit = can('pages.edit'), hit = (s: string) => s.toLowerCase().includes(q.trim().toLowerCase())
  const create = (kind: string, title: string, name: string, blocks?: Block[], copy?: number, go?: boolean) => setNaming({ title, name, go, send: (n) => post<Page>('/admin/pages', { title: n, kind, ...(copy ? { copy_of: copy } : { blocks: blocks ?? [] }) }) })
  const remove = async (s: Stored) => { if (await ask({ title: `Delete “${s.title}”?`, text: s.kind === 'section' ? 'It leaves the library.' : 'Pages made from it stay as they are.' })) try { await del(`/admin/pages/${s.id}`); reload('/admin/pages'); toast.success('Deleted') } catch (e) { fail(e) } }
  const actions = (s: Stored) => <><Button asChild size="sm" variant="outline"><Link href={`/admin/builder/${s.id}`}><PencilLine />Edit</Link></Button><Menu><MenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label={`Actions for ${s.title}`}><MoreHorizontal /></Button></MenuTrigger><MenuContent>{s.kind === 'template' && edit && <MenuItem onSelect={() => create('page', 'New page from this template', s.title, undefined, s.id)}><LayoutTemplate />Make a page</MenuItem>}{edit && <MenuItem onSelect={() => create(s.kind, 'Copy', `${s.title} (copy)`, undefined, s.id, false)}><Copy />Duplicate</MenuItem>}{can('pages.delete') && <><MenuSeparator /><MenuItem destructive onSelect={() => remove(s)}><Trash2 />Delete</MenuItem></>}</MenuContent></Menu></>
  const list = (rows: Stored[] | undefined, empty: ReactNode) => !rows ? <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-72" />)}</div> : !rows.length ? empty : <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">{rows.filter((s) => hit(s.title)).map((s) => <Tile key={s.id} name={s.title} blocks={s.draft_blocks ?? s.blocks ?? []} tall={s.kind === 'template'} text={<>{s.kind === 'section' && (s.used?.length ? <>On {s.used.slice(0, 3).map((u, i) => <span key={u.id}>{i > 0 && ', '}<Link className="underline-offset-2 hover:underline" href={`/admin/builder/${u.id}`}>{u.title}</Link></span>)}{s.used.length > 3 && ` and ${s.used.length - 3} more`}</> : 'Not on a page yet')}{s.has_draft && <span className="block text-[#a64c00]">Changes not published yet</span>}</>}>{actions(s)}</Tile>)}</div>
  return (<>
    <PageTitle title="Section library" text="Build a section once and use it on many pages. Change it here, and it changes everywhere.">{edit && <><Button variant="outline" onClick={() => create('template', 'New page template', '')}><LayoutTemplate />New template</Button><Button onClick={() => create('section', 'New section', '')}><Plus />New section</Button></>}</PageTitle>
    <div className="mb-5 flex flex-wrap items-center gap-3"><Pills label="Library" value={tab} onChange={setTab} items={[{ key: 'own', label: 'My sections', count: own?.length }, { key: 'ready', label: 'Ready-made', count: READY.length }, { key: 'templates', label: 'Page templates', count: (templates?.length ?? 0) + READY_PAGES.length }]} /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find by name" aria-label="Find by name" className="w-56" /></div>
    {tab === 'own' && list(own, <Card><Empty icon={<Blocks />} title="No sections of your own yet" text="Start with a ready-made one, or save any block of a page as a section from its Advanced tab.">{edit && <Button variant="outline" onClick={() => setTab('ready')}>See the ready-made sections</Button>}</Empty></Card>)}
    {tab === 'ready' && [...new Set(READY.map((r) => r.group))].map((g) => { const rows = READY.filter((r) => r.group === g && hit(`${r.name} ${r.text}`)); return rows.length > 0 && <section key={g} className="mb-8"><h2 className="mb-3 font-semibold">{g}</h2><div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">{rows.map((r) => <Tile key={r.key} name={r.name} text={r.text} blocks={withIds(r.blocks, r.key)}>{edit && <Button size="sm" variant="outline" onClick={() => create('section', 'Add to my sections', r.name, withIds(r.blocks))}><Plus />Use</Button>}</Tile>)}</div></section> })}
    {tab === 'templates' && <>{!!templates?.length && <section className="mb-8"><h2 className="mb-3 font-semibold">Your templates</h2>{list(templates, null)}</section>}<h2 className="mb-3 font-semibold">Ready-made</h2><div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">{READY_PAGES.filter((r) => hit(r.name)).map((r) => <Tile key={r.key} tall name={r.name} text={r.text} blocks={withIds(r.blocks, r.key)}>{edit && <Button size="sm" variant="outline" onClick={() => create('page', 'New page from this template', r.name, withIds(r.blocks))}><Plus />Make a page</Button>}</Tile>)}</div></>}
    {naming && <NameDialog key={naming.title + naming.name} of={naming} onClose={() => setNaming(null)} />}
  </>)
}
/** Choosing what a new page starts with, by looking at it. */
export function StartPicker({ value, onChange, pages }: { value: string; onChange: (key: string, blocks?: Block[]) => void; pages: { id: number; title: string }[] }) {
  const templates = useStored('template'), ready = useMemo(() => READY_PAGES.map((r) => ({ key: r.key, name: r.name, blocks: withIds(r.blocks, r.key) })), [])
  const box = (key: string, name: string, blocks?: Block[], fresh?: boolean) => <div key={key} className={cn('relative overflow-hidden rounded-lg border bg-card text-sm', value === key ? 'border-[#FE8007] ring-2 ring-[#FE8007]' : 'hover:border-[#9db0cc]')}>{blocks ? <BlocksPreview blocks={blocks} className="h-36" /> : <span className="grid h-36 place-items-center bg-[#eef1f6]"><Plus className="size-6 text-muted-foreground" /></span>}<button type="button" aria-pressed={value === key} onClick={() => onChange(key, fresh ? blocks : undefined)} className="block w-full cursor-pointer truncate border-t px-2.5 py-2 text-left font-medium outline-none after:absolute after:inset-0 focus-visible:underline">{name}</button></div>
  return <div><div className="grid max-h-[23rem] grid-cols-2 gap-2.5 overflow-y-auto p-0.5 sm:grid-cols-3">{box('', 'Empty page')}{(templates ?? []).map((t) => box(String(t.id), t.title, t.draft_blocks ?? t.blocks))}{ready.map((r) => box(r.key, r.name, r.blocks, true))}</div>{pages.length > 0 && <label className="mt-3 flex items-center gap-2 text-sm">Or a copy of <select value={pages.some((p) => String(p.id) === value) ? value : ''} onChange={(e) => onChange(e.target.value)} className="h-9 min-w-0 flex-1 rounded-md border border-input bg-card px-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"><option value="">Choose a page</option>{pages.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>}</div>
}
