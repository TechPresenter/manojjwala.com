'use client'
import { useState } from 'react'
import { ChevronLeft, FileChartColumn, Pencil, Plus, Save, Table2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { del, download, fail, post, put, reload, useApi, useCan } from '@/lib/admin'
import { cn, dateEn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Checkbox, Label } from '@/components/ui/controls'
import { Card, CardHead, Empty } from '@/components/ui/display'
import { Input, NativeSelect } from '@/components/ui/input'
import { Dialog, DialogContent, useConfirm } from '@/components/ui/overlay'
import { useBusy } from '../auth'
import { Loading } from '../content'
import { usePeriod } from '../filters'
import { PageTitle } from '../shell'
import { Csv, Figures, FilterFields, FILTERS, name, type Group, type Head } from './parts'
import { Panes } from '../panes'

type Config = { by: string; figures: string[]; filters?: Record<string, string>; sort?: string }
type Ready = { key: string; name: string; text: string; config: Config }
type Saved = { id: number; name: string; config: Config; created_by: string | null; updated_at: string }
type Opt = { value: string; label: string }
type Data = { ready: Ready[]; saved: Saved[]; by: Opt[]; figures: Opt[]; page_figures: Opt[] }
type Draft = { id?: number; name: string; config: Config }

function Editor({ draft, d, onClose, onSaved }: { draft: Draft; d: Data; onClose: () => void; onSaved: (id: number) => void }) {
  const [x, setX] = useState(draft), f = useBusy(), c = x.config, list = c.by === 'page' ? d.page_figures : d.figures
  const set = (change: Partial<Config>) => setX((o) => ({ ...o, config: { ...o.config, ...change } })), flip = (k: string) => set({ figures: c.figures.includes(k) ? c.figures.filter((y) => y !== k) : [...c.figures, k] })
  const save = () => f.run(async () => { try { const r = x.id ? await put<Saved>(`/admin/analytics/reports/${x.id}`, x) : await post<Saved>('/admin/analytics/reports', x); await reload('/admin/analytics/reports'); toast.success('Report saved'); onSaved(r.id) } catch (e) { fail(e); throw e } })
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose() }}><DialogContent title={x.id ? 'Change the report' : 'New report'} className="max-w-2xl">
      <form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); save() }}>
        <label className="block"><span className="mb-1 block text-sm font-medium">Name</span><Input value={x.name} maxLength={160} required onChange={(e) => setX({ ...x, name: e.target.value })} placeholder="Phones from Bihar" aria-invalid={!!f.fields.name} /></label>
        <div className="grid gap-3 sm:grid-cols-2"><label className="block"><span className="mb-1 block text-sm font-medium">One row for each</span><NativeSelect value={c.by} onChange={(e) => { const by = e.target.value, all = (by === 'page' ? d.page_figures : d.figures).map((o) => o.value), kept = c.figures.filter((y) => all.includes(y)); set({ by, figures: kept.length ? kept : all.slice(0, 3) }) }}>{d.by.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</NativeSelect></label><label className="block"><span className="mb-1 block text-sm font-medium">Largest first by</span><NativeSelect value={c.sort ?? c.figures[0]} onChange={(e) => set({ sort: e.target.value })}>{list.filter((o) => c.figures.includes(o.value)).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}<option value="label">In their own order</option></NativeSelect></label></div>
        <fieldset><legend className="mb-2 text-sm font-medium">Columns</legend><div className="grid gap-2 sm:grid-cols-2">{list.map((o) => <Label key={o.value} className="font-normal"><Checkbox checked={c.figures.includes(o.value)} onCheckedChange={() => flip(o.value)} />{o.label}</Label>)}</div></fieldset>
        <fieldset><legend className="mb-2 text-sm font-medium">Only visits with</legend><div className="grid gap-3 sm:grid-cols-3"><FilterFields v={c.filters ?? {}} set={(y) => set({ filters: { ...c.filters, ...y } })} /></div></fieldset>
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={f.busy || !c.figures.length}><Save />Save</Button></div>
      </form></DialogContent></Dialog>
  )
}
export function Reports() {
  const p = usePeriod(), { data: d, error } = useApi<Data>('/admin/analytics/reports'), [draft, setDraft] = useState<Draft | null>(null), can = useCan()('analytics.edit'), confirm = useConfirm(), key = p.v.report
  const ready = d?.ready.find((r) => r.key === key), saved = d?.saved.find((r) => String(r.id) === key), open = ready ?? saved, c = open?.config
  const q = new URLSearchParams(Object.entries(p.v).filter(([k]) => ['days', 'from', 'to'].includes(k))); if (!q.has('from') && !q.has('days')) q.set('days', '30')
  if (c) { q.set('by', c.by); q.set('figures', c.figures.join(',')); q.set('sort', c.sort ?? ''); Object.entries(c.filters ?? {}).forEach(([k, v]) => { if (v) q.set(k, v) }) }
  const run = useApi<Head & { rows: Group[] }>(c ? `/admin/analytics/reports/run?${q}` : null, { keepPreviousData: false }), used = Object.entries(c?.filters ?? {}).filter(([, v]) => v)
  const remove = async (r: Saved) => { if (!await confirm({ title: `Delete the report “${r.name}”?`, text: 'The statistics themselves stay.' })) return; try { await del(`/admin/analytics/reports/${r.id}`); p.set({ report: '' }); await reload('/admin/analytics/reports') } catch (e) { fail(e) } }
  const row = 'flex w-full cursor-pointer items-center gap-3 px-5 py-3.5 text-left text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset'
  return (<>
    <PageTitle title="Reports" text="Ready-made tables and your own, for any period.">{can && d && <Button onClick={() => setDraft({ name: '', config: { by: 'source', figures: ['visits', 'orders', 'revenue'], filters: {}, sort: 'visits' } })}><Plus />New report</Button>}</PageTitle>
    {error && !d ? <Card><Empty title="The reports could not be read" text={error.message} /></Card> : !d ? <Loading /> : !open ? (
      <Panes name="analytics-reports" cols={[1, 1]}>
        <Card><CardHead icon={FileChartColumn} title="Ready-made" /><ul className="divide-y">{d.ready.map((r) => <li key={r.key}><button type="button" onClick={() => p.set({ report: r.key })} className={row}><span className="min-w-0"><span className="block font-semibold">{r.name}</span><span className="block text-[13px] text-muted-foreground">{r.text}</span></span></button></li>)}</ul></Card>
        <Card><CardHead icon={Table2} title="Saved reports" />{!d.saved.length ? <Empty icon={<Table2 />} title="None yet" text="Choose what each row stands for, the columns and the visits, and save it under a name." /> : <ul className="divide-y">{d.saved.map((r) => <li key={r.id}><button type="button" onClick={() => p.set({ report: String(r.id) })} className={row}><span className="min-w-0"><span className="block font-semibold">{r.name}</span><span className="block text-[13px] text-muted-foreground">{[`By ${(d.by.find((o) => o.value === r.config.by)?.label ?? r.config.by).toLowerCase()}`, r.created_by, dateEn(r.updated_at)].filter(Boolean).join(', ')}</span></span></button></li>)}</ul>}</Card>
      </Panes>
    ) : <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-3"><Button variant="ghost" onClick={() => p.set({ report: '' })}><ChevronLeft />All reports</Button>{p.bar}</div>
      <Card className={cn('transition-opacity', run.isValidating && 'opacity-70')}><CardHead icon={Table2} title={open.name} text={ready?.text ?? (used.length ? `Only visits with ${used.map(([k, v]) => `${(FILTERS.find((f) => f[0] === k)?.[1] ?? k).toLowerCase()} ${name(k, v)}`).join(', ')}` : 'All visits')} action={<span className="flex flex-wrap gap-2">{can && (saved ? <><Button size="sm" variant="outline" onClick={() => setDraft(saved)}><Pencil />Change</Button><Button size="sm" variant="outline" onClick={() => remove(saved)}><Trash2 />Delete</Button></> : <Button size="sm" variant="outline" onClick={() => setDraft({ name: `${open.name} (my copy)`, config: { filters: {}, ...open.config } })}><Pencil />Copy and change</Button>)}<Csv onClick={() => { download(`/admin/analytics/reports/run?${q}&export=csv`, `${open.name}.csv`).catch(fail) }} /></span>} />
        {run.error ? <Empty title={run.error.message} /> : !run.data ? <div className="p-5"><Loading /></div> : <Figures key={key} rows={run.data.rows} by={c!.by} first={d.by.find((o) => o.value === c!.by)?.label ?? ''} cols={c!.figures} few limit={50} />}</Card>
    </div>}
    {draft && d && <Editor draft={draft} d={d} onClose={() => setDraft(null)} onSaved={(id) => { setDraft(null); p.set({ report: String(id) }) }} />}
  </>)
}
