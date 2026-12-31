'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Check, CircleCheck, ImageUp, Lightbulb, LoaderCircle, Save, Search } from 'lucide-react'
import { fail, put, reload, useApi } from '@/lib/admin'
import { sized } from '@/lib/media'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge, Card, CardHead, Empty, Pills, Skeleton } from '@/components/ui/display'
import { Input, Textarea } from '@/components/ui/input'
import { Row } from '../fields'
import { useWarn } from '../settings'
import { PageTitle } from '../shell'
import { Bar, Note, Pager, many, num, useParam } from './common'
import { Panes } from '../panes'

type Text = { alt: string; caption: string }
type Picture = Text & { id: number; url: string; filename: string; folder: string; width: number; height: number; used: { title: string; kind: string; edit: string | null }[] }
type Data = { items: Picture[]; total: number; all: number; missing: number; per_page: number; can_edit: boolean }
const MOST = 125 // screen readers read longer texts in several pieces

export function AltTexts() {
  const [show, setShow] = useParam('show'), [q, setQ] = useState(''), [find, setFind] = useState(''), [page, setPage] = useState(1), [change, setChange] = useState<Record<number, Text>>({}), [busy, setBusy] = useState(false)
  useEffect(() => { const t = setTimeout(() => { setFind(q.trim()); setPage(1) }, 300); return () => clearTimeout(t) }, [q])
  const { data, error, mutate } = useApi<Data>(`/admin/seo/alt?${new URLSearchParams({ show, q: find, page: String(page) })}`), dirty = Object.keys(change).length
  useWarn(dirty > 0)
  if (error) return <><PageTitle title="Picture texts" /><Note tone="warn">{error.message}</Note></>
  /** What is typed while the answer is on its way stays. */
  const drop = (ids: number[], sent?: Record<number, Text>) => setChange((c) => Object.fromEntries(Object.entries(c).filter(([id, v]) => !ids.includes(Number(id)) || (sent && sent[Number(id)] !== v))))
  const save = async (ids = Object.keys(change).map(Number)) => { setBusy(true); try { const r = await put<{ saved: number }>('/admin/seo/alt', { items: ids.map((id) => ({ id, ...change[id] })) }); await mutate(); drop(ids, change); void reload('/admin/media', '/admin/seo'); toast.success(r.saved === 1 ? 'Saved' : `${r.saved} pictures saved`) } catch (e) { fail(e) } finally { setBusy(false) } }
  const set = (p: Picture, v: Text) => setChange((c) => { const rest = Object.fromEntries(Object.entries(c).filter(([id]) => Number(id) !== p.id)); return v.alt === p.alt && v.caption === p.caption ? rest : { ...rest, [p.id]: v } })
  return <>
    <PageTitle title="Picture texts" text="What a picture shows, for screen readers and Google Images" />
    <Panes name="seo-alt" cols={[1, 1.6]} className="mb-5 items-stretch">
      <Card className="grid content-center gap-4 p-5">{data ? <><Bar label={data.missing ? `${many(data.missing, 'picture')} without a text` : 'Every picture has a text'} score={data.all ? Math.round((data.all - data.missing) / data.all * 100) : null} none="No pictures" /><p className="text-[13px] text-muted-foreground">{num(data.all - data.missing)} of {num(data.all)} pictures are described. Pages use the text wherever a picture has none of its own.</p></> : <Skeleton className="h-16" />}</Card>
      <Card><CardHead icon={Lightbulb} tone="orange" title="A good text" /><ul className="grid gap-x-6 gap-y-2 p-5 text-sm sm:grid-cols-2">{['Say who or what is seen, as if you told it on the telephone', 'One sentence is enough, up to about 125 characters', 'Leave out “picture of”; it is known to be one', 'No lists of search words'].map((t) => <li key={t} className="flex gap-2"><CircleCheck className="mt-0.5 size-4 shrink-0 text-[#0c6e46]" aria-hidden />{t}</li>)}</ul></Card>
    </Panes>
    <Card><div className="flex flex-wrap items-center justify-between gap-3 border-b p-4"><Pills label="Which pictures" value={show} onChange={(v) => { setShow(v); setPage(1) }} items={[{ key: '', label: 'All', count: data?.all }, { key: 'missing', label: 'Without a text', count: data?.missing }]} /><div className="relative w-64 max-sm:w-full"><Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" aria-hidden /><Input type="search" className="pl-9" aria-label="Find a picture" placeholder="Find by text, name or folder" value={q} onChange={(e) => setQ(e.target.value)} /></div></div>
      {!data ? <div className="p-5"><Skeleton className="h-64" /></div> : !data.items.length ? <Empty icon={show === 'missing' && !find ? <CircleCheck /> : <ImageUp />} title={find ? 'No picture matches' : show === 'missing' ? 'Every picture has a text' : 'No pictures yet'} /> : <ul className="divide-y">{data.items.map((p) => <Line key={p.id} p={p} v={change[p.id] ?? p} changed={!!change[p.id]} may={data.can_edit} busy={busy} onChange={(v) => set(p, v)} onSave={() => save([p.id])} />)}</ul>}
      {data && <Pager page={page} total={data.total} per={data.per_page} onPage={setPage} />}
      {dirty > 0 && <div className="sticky bottom-0 z-10 flex items-center justify-end gap-2 rounded-b-[14px] border-t bg-card px-5 py-3 max-sm:px-3"><span className="mr-1 min-w-0 text-sm text-muted-foreground max-sm:mr-auto max-sm:text-[13px]">{many(dirty, 'picture')} not saved</span><Button variant="outline" disabled={busy} onClick={() => setChange({})}>Discard</Button><Button disabled={busy} onClick={() => save()}>{busy ? <LoaderCircle className="animate-spin" /> : <Save />}Save all</Button></div>}</Card>
    {data && !data.can_edit && <p className="mt-3 text-[13px] text-muted-foreground">Your role can read these texts. Changing them needs the right to edit the media library as well.</p>}
  </>
}

function Line({ p, v, changed, may, busy, onChange, onSave }: { p: Picture; v: Text; changed: boolean; may: boolean; busy: boolean; onChange: (v: Text) => void; onSave: () => void }) {
  const [all, setAll] = useState(false), n = [...v.alt].length, used = all ? p.used : p.used.slice(0, 3)
  return <li className="grid gap-x-5 gap-y-3 px-5 py-4 max-sm:px-4 sm:grid-cols-[8.5rem_minmax(0,1fr)] xl:grid-cols-[8.5rem_minmax(0,1.5fr)_minmax(0,1fr)]">
    <a href={p.url} target="_blank" rel="noopener" aria-label={`Open ${p.filename}`} className="relative block h-28 overflow-hidden rounded-[10px] border bg-[repeating-conic-gradient(#e6eaf0_0_25%,#f6f8fa_0_50%)] bg-[length:16px_16px] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 max-sm:h-40"><img src={sized(p.url, 400)} alt="" loading="lazy" className="absolute inset-0 size-full object-contain" /></a>
    <form className="grid content-start gap-3" onSubmit={(e) => { e.preventDefault(); if (changed) onSave() }}>
      <Row label="Text (ALT)" extra={<span className={cn('text-[12.5px] tabular-nums', !n ? 'text-[#b42318]' : n > MOST ? 'text-[#9a5b00]' : 'text-muted-foreground')}>{!n ? 'Missing' : n > MOST ? `${n} characters, long` : `${n} characters`}</span>}>{(id) => <Textarea id={id} lang="hi" rows={2} className="min-h-14" maxLength={255} value={v.alt} disabled={!may} placeholder="What does the picture show?" onChange={(e) => onChange({ alt: e.target.value, caption: v.caption })} />}</Row>
      <Row label="Caption">{(id) => <Input id={id} lang="hi" maxLength={500} value={v.caption} disabled={!may} placeholder="Place, date or source, if you want one" onChange={(e) => onChange({ alt: v.alt, caption: e.target.value })} />}</Row>
      {changed && <Button type="submit" size="sm" variant="outline" className="justify-self-start" disabled={busy}>{busy ? <LoaderCircle className="animate-spin" /> : <Check />}Save</Button>}
    </form>
    <div className="min-w-0 text-[13px] sm:col-start-2 xl:col-start-3"><p className="truncate font-medium" title={p.filename}>{p.filename}</p><p className="text-muted-foreground">{p.width} × {p.height}, folder {p.folder}</p>{!p.used.length ? <Badge className="mt-2">Not used</Badge> : <><p className="mt-2 text-muted-foreground">Used in</p><ul className="mt-0.5 grid gap-0.5">{used.map((u, i) => <li key={i} className="flex min-w-0 gap-1.5"><span className="shrink-0 text-muted-foreground">{u.kind}:</span>{u.edit ? <Link href={u.edit} className="truncate text-primary hover:underline" title={u.title}>{u.title}</Link> : <span className="truncate">{u.title}</span>}</li>)}</ul>{p.used.length > 3 && <button type="button" onClick={() => setAll(!all)} className="mt-1 cursor-pointer rounded font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">{all ? 'Show fewer' : `Show ${p.used.length - 3} more`}</button>}</>}</div>
  </li>
}
