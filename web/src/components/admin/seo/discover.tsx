'use client'
import Link from 'next/link'
import { useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react'
import useSWR from 'swr'
import { toast } from 'sonner'
import { ChevronDown, CircleCheck, CircleX, Crop, ExternalLink, ImageIcon, ImageUp, LoaderCircle, Newspaper, Pencil, Search, Smartphone, Sparkles, TriangleAlert, Undo2 } from 'lucide-react'
import { fail, put, reload, useApi } from '@/lib/admin'
import { sized } from '@/lib/media'
import type { ShareCuts } from '@/lib/types'
import { cn, dateEn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge, Card, CardHead, Empty, Pills } from '@/components/ui/display'
import { Input, NativeSelect } from '@/components/ui/input'
import { Dialog, DialogContent } from '@/components/ui/overlay'
import { Loading } from '../content'
import { MediaDialog } from '../media'
import { PageTitle } from '../shell'
import { Note, Offline, Ring, many, safe, useParam } from './common'
import { Panes } from '../panes'

type Check = { code: string; state: 'ok' | 'hint' | 'fix'; label: string; text: string }
type Focus = { x: number; y: number }
type Item = { type: string; id: number; title: string; name: string; url: string; edit: string; description: string; author: string; date: string | null; may: boolean; waiting: boolean; /** A book: the whole cover on a wide background, nothing to cut. */ whole: boolean; image: { url: string; from: 'og_image' | 'cover' | 'clipping'; width: number; height: number } | null; cuts: ShareCuts | null; focus: Focus | null; checks: Check[]; ready: boolean }
type Data = { items: Item[]; ready: number; total: number; waiting: number; kinds: Record<string, string>; site: string; indexing: boolean; online: boolean; connected: boolean; report: string }
const LOOK = { ok: [CircleCheck, 'text-[#0c6e46]', 'Fine'], hint: [TriangleAlert, 'text-[#b86a00]', 'Could be better'], fix: [CircleX, 'text-[#b42318]', 'Stands in the way'] } as const
const FEED = 30 // so many of the newest texts are in the feed at most

/** Addresses in the feed, read the way a feed reader gets them. */
const useFeed = () => useSWR('feed:links', async () => {
  const r = await fetch('/feed.xml', { cache: 'no-store' })
  if (!r.ok) return null
  return [...new DOMParser().parseFromString(await r.text(), 'text/xml').querySelectorAll('item > link')].map((l) => { try { return decodeURIComponent(new URL(l.textContent ?? '').pathname) } catch { return '' } })
}, { revalidateOnFocus: false }).data
function feedCheck(i: Item, links?: string[] | null): Check[] {
  if (links === undefined || !['articles', 'news'].includes(i.type)) return []
  const c = { code: 'feed', label: 'In the feed' }
  if (!links) return [{ ...c, state: 'hint', text: 'The feed at /feed.xml did not open.' }]
  if (links.includes(i.url)) return [{ ...c, state: 'ok', text: 'People who follow the website find it there.' }]
  return links.some((l) => l.startsWith(`/${i.type}/`)) ? [links.length >= FEED ? { ...c, state: 'ok', text: 'Not among the newest texts any more, which is fine.' } : { ...c, state: 'hint', text: 'It is not in /feed.xml yet. The feed is renewed every few minutes.' }] : []
}

export function Discover() {
  const { data, error, mutate } = useApi<Data>('/admin/seo/discover', { refreshInterval: (d) => d?.waiting ? 1500 : 0 }), feed = useFeed()
  const [show, setShow] = useParam('show'), [kind, setKind] = useParam('kind'), [asked] = useParam('find'), [typed, setQ] = useState<string | null>(null), q = typed ?? asked, [n, setN] = useState(12), [picking, setPicking] = useState<Item | null>(null), [cutting, setCutting] = useState<Item | null>(null), [busy, setBusy] = useState('')
  if (error) return <><PageTitle title="Google Discover" /><Note tone="warn">{error.message}</Note></>
  if (!data) return <Loading />
  const save = async (i: Item, change: { og_image?: string; share_focus?: Focus | null }, say: string) => { setBusy(i.type + i.id); try { await mutate(put<Data>('/admin/seo/discover', { type: i.type, id: i.id, ...change }), { revalidate: false }); void reload(`/admin/content/${i.type}`); toast.success(say); return true } catch (e) { fail(e); return false } finally { setBusy('') } }
  const some = data.items.filter((i) => (!kind || i.type === kind) && (!q || `${i.title} ${i.name} ${i.url}`.toLowerCase().includes(q.toLowerCase()))), list = some.filter((i) => !show || i.ready === (show === 'ready'))
  return <>
    <PageTitle title="Google Discover" text="The feed Google shows on phones, without a search"><Button asChild variant="outline"><a href={data.report} target="_blank" rel="noopener"><ExternalLink />Report at Google</a></Button></PageTitle>
    {!data.indexing && <Note tone="bad">The whole website is hidden from search engines, so nothing can appear. <Link className="font-semibold underline" href="/admin/seo/files?tab=robots">Open the setting</Link></Note>}
    {!data.online && <Offline what="Discover shows only pages that are in Google." />}
    <Panes name="seo-discover" cols={[5, 7]} className="mb-5 items-stretch">
      <Card className="flex flex-wrap items-center gap-5 p-5"><Ring score={data.total ? Math.round(data.ready / data.total * 100) : null} size={104} /><div className="min-w-0 flex-1 basis-44"><h2 className="text-lg font-semibold">{data.ready} of {data.total} ready</h2><p className="mt-1 text-sm text-muted-foreground">{data.ready === data.total ? 'Nothing stands in the way of any page.' : `${many(data.total - data.ready, 'page')} cannot appear with a large picture yet. Most of them only need another photo.`}</p>{data.waiting > 0 && <p className="mt-2 flex items-center gap-2 text-[13px] text-muted-foreground" role="status"><LoaderCircle className="size-3.5 animate-spin" aria-hidden />Cutting {many(data.waiting, 'picture')}</p>}</div></Card>
      <Card><CardHead icon={Sparkles} tone="orange" title="What helps" text="Nobody can promise a place in Discover. Google chooses for every reader." /><ul className="grid gap-x-6 gap-y-2 p-5 text-sm sm:grid-cols-2">{['A photo of the subject, at least 1,200 pixels wide, in landscape format', 'A title that says what the text is about, without exaggeration', 'The name of the author and the date on the page', 'New texts of your own, on subjects you know well'].map((t) => <li key={t} className="flex gap-2"><CircleCheck className="mt-0.5 size-4 shrink-0 text-[#0c6e46]" aria-hidden />{t}</li>)}</ul><p className="border-t px-5 py-3 text-[13px] text-muted-foreground">There is nothing to apply for. Once the website is online and in Google, the first figures appear in the {data.connected ? <Link className="font-medium text-primary underline" href="/admin/seo/search?type=discover">Discover part of Search Console</Link> : <a className="font-medium text-primary underline" href={data.report} target="_blank" rel="noopener">Discover report of Search Console</a>}, as soon as a page was shown there.</p></Card>
    </Panes>
    <div className="mb-4 flex flex-wrap items-center gap-3"><Pills label="Which pages" value={show} onChange={(v) => { setShow(v); setN(12) }} items={[{ key: '', label: 'All', count: some.length }, { key: 'work', label: 'To improve', count: some.filter((i) => !i.ready).length }, { key: 'ready', label: 'Ready', count: some.filter((i) => i.ready).length }]} /><NativeSelect className="ml-auto w-auto max-sm:ml-0" aria-label="Kind of page" value={kind} onChange={(e) => { setKind(e.target.value); setN(12) }}><option value="">All kinds</option>{Object.entries(data.kinds).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect><div className="relative w-56 max-sm:min-w-40 max-sm:flex-1"><Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" aria-hidden /><Input type="search" className="pl-9" aria-label="Find a page" placeholder="Find a page" value={q} onChange={(e) => setQ(e.target.value)} /></div></div>
    {!list.length ? <Card><Empty icon={<Newspaper />} title={data.total ? 'No pages like this' : 'Nothing published yet'} text={data.total ? undefined : 'Articles, news, events and books appear here once they are published.'} /></Card> : <ul className="grid gap-5 2xl:grid-cols-2">{list.slice(0, n).map((i) => <Entry key={i.type + i.id} item={i} kind={data.kinds[i.type]} site={data.site} extra={feedCheck(i, feed)} busy={busy === i.type + i.id} onPick={() => setPicking(i)} onCut={() => setCutting(i)} onUsual={() => save(i, { og_image: '' }, 'The page uses its own picture again')} />)}</ul>}
    {list.length > n && <div className="mt-4 text-center"><Button variant="outline" onClick={() => setN(n + 24)}>Show more ({list.length - n})</Button></div>}
    {picking && <MediaDialog kind="image" onClose={() => setPicking(null)} onChoose={([f]) => void save(picking, { og_image: f.url }, 'Picture for sharing saved')} />}
    {cutting?.image && <CutDialog item={cutting} busy={!!busy} onClose={() => setCutting(null)} onSave={async (focus) => { if (await save(cutting, { share_focus: focus }, focus ? 'Cut saved' : 'The website finds the place by itself again')) setCutting(null) }} />}
  </>
}

function Entry({ item: i, kind, site, extra, busy, onPick, onCut, onUsual }: { item: Item; kind: string; site: string; extra: Check[]; busy: boolean; onPick: () => void; onCut: () => void; onUsual: () => void }) {
  const [open, setOpen] = useState(false), checks = [...i.checks, ...extra], work = checks.filter((c) => c.state !== 'ok').sort((a, b) => Number(b.state === 'fix') - Number(a.state === 'fix')), fine = checks.filter((c) => c.state === 'ok')
  return <li className="min-w-0"><Card className="grid h-full content-start gap-5 p-5 max-sm:p-4 md:grid-cols-[17rem_minmax(0,1fr)]">
    <div className="mx-auto w-full max-w-[17rem]"><PhoneCard item={i} site={site} /><p className="mt-2 flex items-center justify-center gap-1.5 text-[12.5px] text-muted-foreground"><Smartphone className="size-3.5" aria-hidden />How it may look on a phone</p></div>
    <div className="flex min-w-0 flex-col"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="line-clamp-2 text-[15px] font-semibold" lang="hi">{i.name}</h2><p className="text-[13px] text-muted-foreground">{kind}, <a className="break-all hover:underline" href={i.url} target="_blank" rel="noopener">{safe(i.url)}</a></p></div><Badge tone={i.ready ? 'good' : 'warn'}>{i.ready ? 'Ready' : 'To improve'}</Badge></div>
      {work.length > 0 && <Checks rows={work} className="mt-3" />}
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="mt-3 flex cursor-pointer items-center gap-1.5 self-start rounded text-[13px] font-medium text-[#0c6e46] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"><CircleCheck className="size-4" aria-hidden />{many(fine.length, 'check')} passed<ChevronDown className={cn('size-3.5 transition-transform', open && 'rotate-180')} aria-hidden /></button>
      {open && <Checks rows={fine} className="mt-2" />}
      <div className="mt-auto flex flex-wrap gap-2 pt-4">{i.may && <Button size="sm" disabled={busy} onClick={onPick}>{busy ? <LoaderCircle className="animate-spin" /> : <ImageUp />}{i.image ? 'Another picture' : 'Choose a picture'}</Button>}{i.may && i.cuts && !i.whole && <Button size="sm" variant="outline" disabled={busy} onClick={onCut}><Crop />Set the cut</Button>}{i.may && i.image?.from === 'og_image' && <Button size="sm" variant="ghost" disabled={busy} onClick={onUsual}><Undo2 />Use the picture of the page</Button>}<Button asChild size="sm" variant="ghost"><Link href={i.edit}><Pencil />Edit page</Link></Button></div></div>
  </Card></li>
}
const Checks = ({ rows, className }: { rows: Check[]; className?: string }) => <ul className={cn('grid gap-2 text-[13.5px]', className)}>{rows.map((c) => { const [I, ink, say] = LOOK[c.state]; return <li key={c.code} className="flex gap-2"><I className={cn('mt-0.5 size-4 shrink-0', ink)} aria-hidden /><span className="min-w-0"><span className="sr-only">{say}: </span><span className="font-medium">{c.label}.</span> <span className="text-muted-foreground">{c.text}</span></span></li> })}</ul>

/** Discover shows a wide card for large pictures, and a small square beside the title for others. */
function PhoneCard({ item: i, site }: { item: Item; site: string }) {
  const foot = <span className="flex items-center gap-1.5 text-[12px] text-[#5f6368]"><span className="grid size-4 shrink-0 place-items-center rounded-full bg-[#00204C] text-[9px] font-bold text-white" aria-hidden>{site[0]}</span><span className="truncate">{site}{i.date && ` · ${dateEn(i.date)}`}</span></span>
  if (i.cuts) return <div className="overflow-hidden rounded-[16px] border bg-white shadow-[0_10px_24px_-18px_rgb(20_35_59/.6)]"><img src={i.cuts.wide.url} alt="" loading="lazy" width={i.cuts.wide.width} height={i.cuts.wide.height} className="aspect-video w-full bg-muted object-cover" /><div className="grid gap-2 px-3.5 py-3"><p className="line-clamp-3 text-[15px] leading-snug font-medium text-[#202124]" lang="hi">{i.title}</p>{foot}</div></div>
  return <div className="rounded-[16px] border bg-white p-3.5 shadow-[0_10px_24px_-18px_rgb(20_35_59/.6)]"><div className="flex gap-3"><p className="line-clamp-4 min-w-0 flex-1 text-[14px] leading-snug font-medium text-[#202124]" lang="hi">{i.title}</p>{i.image && i.image.width > 0 ? <img src={sized(i.image.url, 400)} alt="" loading="lazy" className="size-20 shrink-0 rounded-[10px] bg-muted object-cover" /> : <span className="grid size-20 shrink-0 place-items-center rounded-[10px] bg-[#eef1f5] text-[#8a94a6]"><ImageIcon className="size-6" aria-hidden /></span>}</div><div className="mt-3">{foot}</div></div>
}

const SHAPES = [['wide', '16:9', 'Discover and links', 16 / 9], ['four', '4:3', 'Google News', 4 / 3], ['square', '1:1', 'Small previews', 1]] as const
/** A click names what has to stay in the picture. The place works like object-position, here and on the server. */
function CutDialog({ item: i, busy, onClose, onSave }: { item: Item; busy: boolean; onClose: () => void; onSave: (f: Focus | null) => void }) {
  const [at, setAt] = useState<Focus | null>(i.focus), pic = i.image!, wide = pic.width / pic.height > 16 / 9, part = wide ? pic.height * 16 / 9 / pic.width : pic.width * 9 / 16 / pic.height, limit = (n: number) => Math.round(Math.min(100, Math.max(0, n)) * 10) / 10
  const click = (e: MouseEvent<HTMLButtonElement>) => { const b = e.currentTarget.getBoundingClientRect(); if (e.detail) setAt({ x: limit((e.clientX - b.x) / b.width * 100), y: limit((e.clientY - b.y) / b.height * 100) }) }
  const move = (e: KeyboardEvent) => { const d = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.key]; if (!d) return; e.preventDefault(); const f = at ?? { x: 50, y: 50 }; setAt({ x: limit(f.x + d[0]), y: limit(f.y + d[1]) }) }
  const frame: CSSProperties | undefined = at ? wide ? { width: `${part * 100}%`, height: '100%', top: 0, left: `${(1 - part) * at.x}%` } : { height: `${part * 100}%`, width: '100%', left: 0, top: `${(1 - part) * at.y}%` } : undefined
  return <Dialog open onOpenChange={(o) => !o && onClose()}><DialogContent title="Set the cut" description="Click what must not be cut off, such as a face." className="max-w-4xl"><div className="grid gap-6 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
    <div className="min-w-0 text-center"><button type="button" onClick={click} onKeyDown={move} aria-label={at ? `Place of the cut: ${at.x}% from the left, ${at.y}% from the top. Move it with the arrow keys.` : 'The place is found automatically. Choose one by clicking or with the arrow keys.'} className="relative inline-block max-w-full cursor-crosshair overflow-hidden rounded-[10px] align-top outline-none focus-visible:ring-[3px] focus-visible:ring-ring"><img src={sized(pic.url, 800)} alt="" draggable={false} width={pic.width} height={pic.height} className="block h-auto max-h-[52vh] w-auto max-w-full" />{at && <><span className="pointer-events-none absolute border-2 border-white shadow-[0_0_0_9999px_rgb(0_20_51/.55)]" style={frame} aria-hidden /><span className="pointer-events-none absolute size-5 -translate-1/2 rounded-full border-[3px] border-white bg-[#FE8007] shadow-[0_1px_5px_rgb(0_0_0/.6)]" style={{ left: `${at.x}%`, top: `${at.y}%` }} aria-hidden /></>}</button></div>
    <div className="min-w-0"><p className="mb-3 text-sm text-muted-foreground">{at ? 'The light part is the wide cut.' : 'The website looks for faces by itself. Choose a place only when the cut is not good.'}</p><ul className="grid grid-cols-[1.78fr_1.33fr_1fr] items-end gap-3 md:grid-cols-1 md:gap-4">{SHAPES.map(([k, l, use, ratio]) => <li key={k} className="min-w-0"><img src={at ? sized(pic.url, 800) : i.cuts![k].url} alt={`Cut ${l}`} style={{ aspectRatio: ratio, objectPosition: at ? `${at.x}% ${at.y}%` : undefined }} className="w-full rounded-[8px] border bg-muted object-cover md:h-28 md:w-auto" /><span className="mt-1 block text-[12.5px]"><b className="font-semibold">{l}</b> <span className="text-muted-foreground">{use}</span></span></li>)}</ul></div>
  </div><div className="sticky -bottom-4 -mx-5 mt-5 -mb-4 flex items-center justify-end gap-2 rounded-b-[14px] border-t bg-card px-5 py-3 max-sm:px-3">{at && <Button variant="ghost" className="mr-auto max-sm:px-2" title="The website finds the place by itself" onClick={() => setAt(null)}><Sparkles />Automatic</Button>}<Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={busy || JSON.stringify(at) === JSON.stringify(i.focus)} onClick={() => onSave(at)}>{busy && <LoaderCircle className="animate-spin" />}Save</Button></div></DialogContent></Dialog>
}
