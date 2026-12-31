'use client'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { ChevronDown, CircleCheck, CircleStop, Download, Eye, EyeOff, FileText, Gauge, LoaderCircle, OctagonAlert, Pencil, Radar, RefreshCw, Search, SlidersHorizontal } from 'lucide-react'
import { download, fail, post, put, reload, useApi } from '@/lib/admin'
import { cn, dateEn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge, Card, CardHead, Empty, Pills, Skeleton, Table } from '@/components/ui/display'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Dialog, DialogContent } from '@/components/ui/overlay'
import { BLUE, DailyChart } from '../charts'
import { Loading } from '../content'
import { Row } from '../fields'
import { PageTitle } from '../shell'
import { Bar, Figure, Note, PageCell, Pager, Ring, SEVERITY, Spark, many, num, safe, useEdit, useParam, type Severity } from './common'

export type AuditRun = { id: number; status: string; origin: string; max_pages: number; pages: number; score: number | null; technology: number | null; content: number | null; important: number; medium: number; small: number; searchable: number; hidden: number; note: string | null; started_at: string; touched_at: string; finished_at: string | null }
export type Problem = { code: string; severity: Severity; area: string; title: string; help: string; places: number; pages: number }
type State = { running: { id: number; done: number; total: number; started_at: string; now: string | null } | null; last: AuditRun | null; problems: Problem[]; history: { id: number; at: string; score: number; pages: number; problems: number }[]; options: { audit_pages: number; audit_every: string; audit_skip: string } }
type Place = { path: string; title: string; detail: string | null; edit: string | null }

/** State of the check. An open screen moves a running check on; without one, the hourly job does it. */
export function useAudit(drive = true) {
  const { data, mutate, error } = useApi<State>('/admin/seo/audit', { refreshInterval: (d) => !drive && d?.running ? 5000 : 0 }), running = !!data?.running, busy = useRef(false)
  useEffect(() => {
    if (!running || !drive) return
    let stop = false
    const go = async () => {
      if (busy.current) return
      busy.current = true
      let misses = 0
      while (!stop) {
        try { const s = await post<State>('/admin/seo/audit/step'); misses = 0; if (stop) break; mutate(s, { revalidate: false }); if (!s.running) { reload('/admin/seo'); break } } catch (e) { if (++misses > 4) { fail(e); break } }
        await new Promise((r) => setTimeout(r, misses ? 4000 : 1200))
      }
      busy.current = false
    }
    void go()
    return () => { stop = true }
  }, [running, drive, mutate])
  return { state: data, error, mutate }
}

export function AuditScreen() {
  const { state, error, mutate } = useAudit(), edit = useEdit(), [view, setView] = useParam('view', 'problems'), [options, setOptions] = useState(false), [busy, setBusy] = useState(false)
  const act = async (path: string) => { setBusy(true); try { mutate(await post<State>(path), { revalidate: false }) } catch (e) { fail(e) } finally { setBusy(false) } }
  if (error) return <><PageTitle title="Site audit" /><Note tone="warn">{error.message}</Note></>
  if (!state) return <Loading />
  const { running, last, problems, history } = state
  return <>
    <PageTitle title="Site audit" text="Opens every public page like a search engine and lists what is in the way">
      {edit && <Button variant="outline" onClick={() => setOptions(true)}><SlidersHorizontal />Options</Button>}
      {edit && (running ? <Button variant="outline" disabled={busy} onClick={() => act('/admin/seo/audit/stop')}><CircleStop />Stop</Button> : <Button disabled={busy} onClick={() => act('/admin/seo/audit')}>{busy ? <LoaderCircle className="animate-spin" /> : last ? <RefreshCw /> : <Radar />}{last ? 'Check again' : 'Check the website'}</Button>)}
    </PageTitle>
    {running && <Progress run={running} />}
    {!last ? !running && <Card><Empty icon={<Radar />} title="Not checked yet" text="The check reads titles, headings, links, pictures, structured data, the sitemap and the feed of every public page. You can leave this page; the check goes on in the background." /></Card> : <>
      <Card className="mb-5 grid items-center gap-x-8 gap-y-5 p-5 lg:grid-cols-[auto_minmax(0,1fr)_minmax(0,1.3fr)]"><div className="flex items-center gap-5"><Ring score={last.score} size={116} /><div className="grid gap-0.5 text-sm"><span className="font-semibold">Last check</span><span className="text-muted-foreground">{dateEn(last.finished_at, true)}</span><span className="text-muted-foreground">{last.origin === 'cron' ? 'Started automatically' : 'Started by hand'}</span></div></div><div className="grid gap-3"><Bar label="Technology" score={last.technology} /><Bar label="Content" score={last.content} /></div><div className="grid grid-cols-2 gap-4"><Figure icon={FileText} hue="navy" value={num(last.pages)} label="Pages read" /><Figure icon={OctagonAlert} hue="pink" value={num(last.important + last.medium + last.small)} label="Places to improve" /><Figure icon={Eye} hue="green" value={num(last.searchable)} label="Searchable" /><Figure icon={EyeOff} hue="violet" value={num(last.hidden)} label="Hidden" /></div></Card>
      {last.note && <Note>{last.note}</Note>}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><Pills label="View" value={view} onChange={setView} items={[{ key: 'problems', label: 'Problems', count: problems.length }, { key: 'pages', label: 'Pages', count: last.pages }, { key: 'history', label: 'Earlier checks', count: history.length }]} /><Button variant="outline" size="sm" onClick={() => download('/admin/seo/audit/csv', 'site-audit.csv').catch(fail)}><Download />Problems as CSV</Button></div>
      {view === 'pages' ? <PagesList key={last.id} /> : view === 'history' ? <History rows={history} /> : <Problems key={last.id} rows={problems} />}
    </>}
    {options && <Options state={state} onClose={() => setOptions(false)} />}
  </>
}

function Progress({ run }: { run: NonNullable<State['running']> }) {
  const { done, total: all } = run, part = all ? Math.min(99, Math.round(done / all * 100)) : 0
  return <Card className="mb-5 p-5" role="status"><div className="flex flex-wrap items-center justify-between gap-2 text-sm"><span className="flex items-center gap-2 font-semibold"><LoaderCircle className="size-4 animate-spin" aria-hidden />Checking the website</span><span className="text-muted-foreground tabular-nums">{all ? `${num(done)} of about ${num(all)} pages` : 'Starting'}</span></div><div className="mt-3 h-2 rounded-full bg-[#e8ecf2]"><div className="h-full rounded-full transition-[width]" style={{ width: `${Math.max(3, part)}%`, background: BLUE }} /></div><p className="mt-2 truncate text-[13px] text-muted-foreground">{run.now ? safe(run.now) : 'Working out the result'}</p><p className="text-[13px] text-muted-foreground">You can work on something else meanwhile. The check goes on by itself.</p></Card>
}

function Problems({ rows }: { rows: Problem[] }) {
  const [only, setOnly] = useParam('severity'), [open, setOpen] = useParam('problem'), shown = rows.filter((p) => !only || p.severity === only), box = useRef<HTMLLIElement>(null)
  useEffect(() => { box.current?.scrollIntoView({ block: 'nearest' }) }, [])
  if (!rows.length) return <Card><Empty icon={<CircleCheck />} title="No problems found" text="Every page passed all checks." /></Card>
  return <><div className="mb-4"><Pills label="Severity" value={only} onChange={setOnly} items={[{ key: '', label: 'All', count: rows.length }, ...(['important', 'medium', 'small'] as const).map((s) => ({ key: s, label: SEVERITY[s].label, count: rows.filter((r) => r.severity === s).length, dot: SEVERITY[s].dot }))]} /></div>
    {open && !rows.some((r) => r.code === open) && <Note>This problem was not found in the last check.</Note>}
    <Card>{!shown.length ? <Empty icon={<CircleCheck />} title="Nothing here" /> : <ul className="divide-y">{shown.map((p) => { const on = p.code === open; return <li key={p.code} ref={on ? box : undefined}><button type="button" aria-expanded={on} onClick={() => setOpen(on ? '' : p.code)} className="flex w-full cursor-pointer items-center gap-3 px-5 py-3.5 text-left outline-none hover:bg-accent/60 focus-visible:bg-accent"><Badge tone={SEVERITY[p.severity].tone} className="w-[82px] justify-center max-sm:w-auto">{SEVERITY[p.severity].label}</Badge><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{p.title}</span><span className="block text-[13px] text-muted-foreground">{p.help}</span></span><span className="text-sm whitespace-nowrap text-muted-foreground max-sm:hidden">{many(p.places, 'place')}</span><ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', on && 'rotate-180')} aria-hidden /></button>{on && <Places code={p.code} />}</li> })}</ul>}</Card></>
}
function Places({ code }: { code: string }) {
  const { data } = useApi<Place[]>(`/admin/seo/audit/places?code=${code}`), [n, setN] = useState(25)
  if (!data) return <div className="px-5 pb-4"><Skeleton className="h-24" /></div>
  return <div className="border-t bg-[#fafbfe] px-5 py-3"><ul className="divide-y">{data.slice(0, n).map((x, i) => <li key={x.path + i} className="flex flex-wrap items-start gap-x-4 gap-y-2 py-2.5 text-sm"><span className="min-w-0 flex-1 basis-56"><PageCell title={x.title} path={x.path} />{x.detail && <span className="mt-0.5 block text-[13px] break-words">{safe(x.detail)}</span>}</span><Fix code={code} place={x} /></li>)}</ul>{data.length > n && <Button size="sm" variant="ghost" onClick={() => setN(n + 100)}>Show more ({num(data.length - n)})</Button>}</div>
}
/** Problems that are solved on a screen of their own, not in the page editor. */
const HELP: Record<string, [string, string]> = { alt_missing: ['/admin/seo/alt', 'Describe pictures'], ld_broken: ['/admin/seo/files', 'Structured data'], ld_reference: ['/admin/seo/files', 'Structured data'] }
const META = /^(title_|text_|noindex)/
function Fix({ code, place }: { code: string; place: Place }) {
  const edit = useEdit()
  if (!edit) return null
  if (code === 'http_error') return <Button asChild size="sm" variant="outline"><Link href="/admin/seo/not-found">Redirect</Link></Button>
  if (code === 'site_hidden') return <Button asChild size="sm" variant="outline"><Link href="/admin/seo/files?tab=robots">Open setting</Link></Button>
  if (code === 'orphan') return <Button asChild size="sm" variant="outline"><Link href="/admin/seo/links">Find places</Link></Button>
  // The Discover screen has these four kinds. Other pages take their picture from the page editor.
  if (code.startsWith('share_') && /^\/(articles|news|events|books)\/./.test(place.path)) return <Button asChild size="sm" variant="outline"><Link href={`/admin/seo/discover?find=${encodeURIComponent(place.path)}`}>Choose a picture</Link></Button>
  if (HELP[code]) return <Button asChild size="sm" variant="outline"><Link href={HELP[code][0]}>{HELP[code][1]}</Link></Button>
  if (META.test(code)) return <Button asChild size="sm" variant="outline"><Link href={`/admin/seo/meta?open=${encodeURIComponent(place.path)}`}><Pencil />Edit</Link></Button>
  return place.edit ? <Button asChild size="sm" variant="outline"><Link href={place.edit}><Pencil />Edit page</Link></Button> : null
}

type PageRow = { path: string; title: string | null; location: string | null; noindex: boolean; in_sitemap: boolean; depth: number | null; edit: string | null; status: number; ms: number; bytes: number; words: number; links_in: number; problems: number }
const KINDS = [['', 'All pages'], ['error', 'Do not open'], ['redirect', 'Redirects'], ['hidden', 'Hidden from search'], ['slow', 'Slow answer'], ['far', 'Far from the home page'], ['few', 'Few links to them']]
function PagesList() {
  const [q, setQ] = useState(''), [find, setFind] = useState(''), [kind, setKind] = useParam('kind'), [page, setPage] = useState(1)
  useEffect(() => { const t = setTimeout(() => { setFind(q.trim()); setPage(1) }, 300); return () => clearTimeout(t) }, [q])
  const { data } = useApi<{ items: PageRow[]; total: number; per_page: number }>(`/admin/seo/audit/pages?${new URLSearchParams({ q: find, kind, page: String(page) })}`)
  return <Card><div className="flex flex-wrap items-center gap-2 border-b p-4"><div className="relative min-w-48 flex-1"><Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" aria-hidden /><Input type="search" className="pl-9" placeholder="Find a page" aria-label="Find a page" value={q} onChange={(e) => setQ(e.target.value)} /></div><NativeSelect className="w-auto" aria-label="Which pages" value={kind} onChange={(e) => { setKind(e.target.value); setPage(1) }}>{KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect></div>
    {!data ? <div className="p-5"><Skeleton className="h-64" /></div> : !data.items.length ? <Empty title="No pages like this" /> : <Table><thead><tr><th>Page</th><th>Answer</th><th className="text-right">Time</th><th className="text-right">Words</th><th className="text-right">Links to it</th><th className="text-right">Clicks from home</th><th className="text-right">Problems</th><th /></tr></thead><tbody>{data.items.map((p) => <tr key={p.path}><td className="min-w-60"><PageCell title={p.title} path={p.path} /></td><td className="whitespace-nowrap"><Badge tone={p.status === 0 || p.status >= 400 ? 'bad' : p.status >= 300 ? 'warn' : 'good'}>{p.status === 0 ? 'No answer' : p.status}</Badge>{p.noindex && <Badge className="ml-1.5">Hidden</Badge>}{p.location && <span className="block text-[13px] text-muted-foreground">to {safe(p.location)}</span>}</td><td className={cn('text-right whitespace-nowrap tabular-nums', p.ms > 1500 && 'text-[#9a5b00]')}>{num(p.ms / 1000, 1)} s</td><td className="text-right tabular-nums">{num(p.words)}</td><td className="text-right tabular-nums">{num(p.links_in)}</td><td className="text-right tabular-nums">{p.depth ?? 'Not reachable'}</td><td className="text-right tabular-nums">{num(p.problems)}</td><td className="text-right">{p.edit && <Button asChild size="icon-sm" variant="ghost"><Link href={p.edit} aria-label={`Edit ${p.title ?? p.path}`}><Pencil /></Link></Button>}</td></tr>)}</tbody></Table>}
    {data && <Pager page={page} total={data.total} per={data.per_page} onPage={setPage} />}</Card>
}
function History({ rows }: { rows: State['history'] }) {
  const newest = [...rows].reverse(), line = rows
  return <Card><CardHead title="Score of earlier checks" action={line.length > 1 ? <Spark values={line.map((r) => r.score)} label={`Score from ${line[0].score} to ${line[line.length - 1].score}`} /> : undefined} />{line.length > 2 && <div className="p-5"><DailyChart data={line.map((r) => ({ day: r.at.slice(0, 10), score: r.score }))} series={[{ key: 'score', label: 'Score', color: BLUE }]} height={200} label="Score of each check" /></div>}<Table><thead><tr><th>Check</th><th className="text-right">Score</th><th className="text-right">Pages</th><th className="text-right">Places to improve</th></tr></thead><tbody>{newest.map((r) => <tr key={r.id}><td>{dateEn(r.at, true)}</td><td className="text-right font-semibold tabular-nums"><span className="inline-flex items-center gap-1.5"><Gauge className="size-3.5 text-muted-foreground" aria-hidden />{r.score}</span></td><td className="text-right tabular-nums">{num(r.pages)}</td><td className="text-right tabular-nums">{num(r.problems)}</td></tr>)}</tbody></Table></Card>
}
function Options({ state, onClose }: { state: State; onClose: () => void }) {
  const [v, setV] = useState(state.options), [busy, setBusy] = useState(false)
  const save = async () => { setBusy(true); try { await put('/admin/integrations', { group: 'seo_tools', values: v }); await reload('/admin/seo'); toast.success('Saved'); onClose() } catch (e) { fail(e) } finally { setBusy(false) } }
  return <Dialog open onOpenChange={(o) => !o && onClose()}><DialogContent title="Options of the check"><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void save() }}>
    <Row label="Pages at most" help="10 to 2,000. The home page and the sitemap come first.">{(id) => <Input id={id} type="number" min={10} max={2000} value={v.audit_pages} onChange={(e) => setV({ ...v, audit_pages: Number(e.target.value) })} />}</Row>
    <Row label="Check automatically" help="Needs the hourly job on the server.">{(id) => <NativeSelect id={id} value={v.audit_every} onChange={(e) => setV({ ...v, audit_every: e.target.value })}><option value="off">Never</option><option value="week">Every week</option><option value="month">Every month</option></NativeSelect>}</Row>
    <Row label="Leave out these addresses" help="One on each line, for example /archive/*">{(id) => <Textarea id={id} rows={4} value={v.audit_skip} onChange={(e) => setV({ ...v, audit_skip: e.target.value })} />}</Row>
    <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>{busy && <LoaderCircle className="animate-spin" />}Save</Button></div></form></DialogContent></Dialog>
}
