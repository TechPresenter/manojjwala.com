'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { ArchiveRestore, ArrowDown, ArrowUp, CalendarClock, ChartColumn, Check, Copy, Download, ExternalLink, Eye, History, LoaderCircle, MailCheck, MoreHorizontal, PackageSearch, PanelRight, Pencil, Plus, QrCode, Rows3, Settings, Trash2, Users, type LucideIcon } from 'lucide-react'
import { del, download, fail, post, put, reload, useApi, usePrefs, useSchema, type FieldDef, type Listing, type Resource, type Row as Record_ } from '@/lib/admin'
import { ApiError } from '@/lib/client'
import { cn, dateEn, money } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Checkbox, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/controls'
import { Icon } from '@/components/icon'
import { Badge, Card, Empty, Pills, Skeleton, Table, type Tone } from '@/components/ui/display'
import { NativeSelect } from '@/components/ui/input'
import { Dialog, DialogContent, Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger, useConfirm } from '@/components/ui/overlay'
import { Field, SeoFields } from './fields'
import { CountLine, FilterCard, useFilters, useOptions, type Choice } from './filters'
import { CopyLink, QrDialog } from './links'
import { Paging, BookThumb, Thumb } from './media'
import { PreviewPanel, previewKind, useWide } from './preview'
import { PageTitle } from './shell'
import { inFuture, longTime, Moment, ScheduleDialog, StatusBox, StatusMenu, type Plan } from './status'
import { SendNewsletter } from './newsletter'
import { Panes } from './panes'

const TONES: Record<string, Tone> = { published: 'good', draft: 'warn', archived: 'neutral', scheduled: 'info', available: 'good', enquiry: 'info', forthcoming: 'warn', sent: 'good', sending: 'info' }
export function useResource(name: string) { const { data, error } = useSchema(); return { def: data?.[name], missing: !!data && !data[name], error } }
export const Loading = () => <div className="space-y-3"><Skeleton className="h-9 w-64" /><Skeleton className="h-80" /></div>

function Cell({ k, def, row, books }: { k: string; def: Resource; row: Record_; books?: Map<number, string> }): ReactNode {
  const v = k === 'cover' ? row.cover || row.clipping : row[k], f = def.fields[k] as FieldDef | undefined
  if (k === 'status' || k === 'availability') return <Badge tone={TONES[String(v)] ?? 'neutral'}>{f?.options?.[String(v)] ?? String(v)}</Badge>
  if (k === 'rating') return <span className="whitespace-nowrap text-[#b85f00]" aria-label={`${v} of 5 stars`}>{'★'.repeat(Number(v))}<span className="text-[#c9d0dc]">{'★'.repeat(5 - Number(v))}</span></span>
  if (k === 'code' && def.name === 'short_links') return <CopyLink code={String(v)} />
  if (k === 'category_id') return String(row.category_name ?? '') || '–'
  if (k === 'book_id') return books?.get(Number(v)) ?? '–'
  if (k === 'stock') return row.track_stock === false || row.track_stock === 0 ? 'Not tracked' : <span className={Number(v) <= Number(row.low_stock ?? 0) ? 'font-medium text-destructive' : ''}>{String(v ?? 0)}</span>
  if (k === 'cover' && def.name === 'books') return <BookThumb src={v ? String(v) : null} />
  if (v === null || v === undefined || v === '') return <span className="text-muted-foreground">–</span>
  if (f?.type === 'image') return <Thumb src={String(v)} className="h-11 w-14 rounded object-cover object-top" />
  if (k === 'has_ebook') return v ? <Badge tone="info">{money(Number(row.ebook_sale_price || row.ebook_price || 0))}</Badge> : <span className="text-muted-foreground">No</span>
  if (k === 'verified') return v ? <Badge tone="good">Yes</Badge> : <span className="text-muted-foreground">Not known</span>
  if (f?.type === 'bool' || k === 'active') return v ? <Badge tone="good">On</Badge> : <Badge>Off</Badge>
  if (f?.type === 'money') return def.name === 'coupons' && k === 'value' && row.type === 'percent' ? `${v}%` : money(Number(v))
  if (f?.type === 'select') return f.options?.[String(v)] ?? String(v)
  if (k === 'show_on' && v === '*') return 'Every page'
  if (f?.type === 'date' || f?.type === 'datetime' || (!f && /_at$|_on$/.test(k))) return <Moment value={String(v)} />
  return <span className="line-clamp-2">{String(v)}</span>
}

const DOTS: Record<string, string> = { scheduled: '#1a76c9', published: '#0f8455', draft: '#d98200', archived: '#8a94a8', sending: '#1a76c9', sent: '#0f8455' }, ONOFF = [['1', 'Yes'], ['0', 'No']] as const
export function ContentList({ resource }: { resource: string }) {
  const { def, missing } = useResource(resource), router = useRouter(), ask = useConfirm(), f = useFilters()
  const [chosen, setChosen] = useState<number[]>([]), [busy, setBusy] = useState(false), [qr, setQr] = useState<Record_ | null>(null), [plan, setPlan] = useState<(Plan & { ids: number[] }) | null>(null), [prefs, choose] = usePrefs(), tight = !!prefs.compact, setTight = (v: boolean) => choose({ compact: v || null })
  const trash = f.v.trash === '1', per = Number(f.v.per_page) || (def?.defaultSort === 'sort' ? 100 : 25) // a list with its own order is moved about as a whole
  const { data, error, isLoading } = useApi<Listing>(def ? `/admin/content/${resource}?${f.query({ per_page: String(per) })}` : null)
  const relations = def ? Object.entries(def.fields).filter(([k, x]) => x.type === 'relation' && (def.list.includes(k) || def.filters.includes(k))) : []
  const books = useOptions(relations.some(([, x]) => x.resource === 'books') ? '/admin/options/books' : null), names = useMemo(() => new Map(books.map(([id, l]) => [Number(id), l])), [books])
  const topics = useOptions(def?.fields.category_id ? `/admin/options/categories${def.fields.category_id.categoryType ? `?type=${def.fields.category_id.categoryType}` : ''}` : null)
  if (missing) return <Empty title="Nothing here" text="This section does not exist, or your role cannot open it." />
  if (!def) return <Loading />
  const act = async (action: string, ids: number[], done: string, extra: Record<string, unknown> = {}, undo?: () => void) => { setBusy(true); try { await post(`/admin/content/${resource}/bulk`, { ids, action, ...extra }); toast.success(done, undo && { action: { label: 'Undo', onClick: undo } }); setChosen([]); reload(`/admin/content/${resource}`, '/admin/dashboard', '/admin/alerts') } catch (e) { fail(e) } finally { setBusy(false) } }
  const remove = async (ids: number[]) => { const n = ids.length === 1 ? def.singular.toLowerCase() : `${ids.length} entries`; const soft = def.softDelete && !trash; if (await ask({ title: soft ? `Move ${n} to the trash?` : `Delete ${n} for good?`, text: soft ? 'You can restore it later.' : 'This cannot be undone.', action: soft ? 'Move to trash' : 'Delete for good' })) act(trash ? 'purge' : 'delete', ids, soft ? 'Moved to trash' : 'Deleted') }
  // Status from the table: at once, with a way back; a schedule asks for the time first.
  const setStatus = (row: Record_, status: string) => {
    const was = String(row.status), name = String(row[def.title])
    if (status === 'scheduled') return setPlan({ ids: [row.id], title: was === 'scheduled' ? 'Change the time' : `Schedule “${name}”`, text: was === 'published' ? 'It is on the website now. It will be hidden until this time.' : 'It appears on the website by itself at this time.', start: row.publish_at })
    act(status, [row.id], ({ published: 'On the website now', draft: 'Moved to drafts', archived: 'Archived' } as Record<string, string>)[status] ?? 'Status changed', {}, was === 'scheduled' && !inFuture(row.publish_at) ? undefined : () => act(was, [row.id], 'Changed back', { publish_at: row.publish_at }))
  }
  const items = data?.items ?? [], filtered = Object.keys(f.v).some((k) => !['page', 'per_page', 'trash', 'sort'].includes(k)), sort = f.v.sort || def.defaultSort
  const orderable = !trash && !filtered && sort === 'sort' && !!def.fields.sort && def.can.edit && (!def.fields.status || def.readonly.includes('status') || def.can.publish) && (data?.pages ?? 1) === 1
  const move = async (i: number, d: number) => { const ids = items.map((r) => r.id); [ids[i], ids[i + d]] = [ids[i + d], ids[i]]; try { await post(`/admin/content/${resource}/reorder`, { ids }); reload(`/admin/content/${resource}`) } catch (e) { fail(e) } }
  const hasStatus = !!def.fields.status && !def.readonly.includes('status'), canSet = hasStatus && def.can.edit && !trash, states = Object.entries(def.fields.status?.options ?? {}), counts = data?.counts ?? {}
  const label = (k: string) => k === 'category_id' ? 'Category' : def.fields[k]?.label ?? ({ views: 'Views', used: 'Used', hits: 'Hits', updated_at: 'Edited', sent_count: 'Sent', sent_at: 'Sent on', status: 'Status' } as Record<string, string>)[k] ?? k
  const choices: Choice[] = [...(def.fields.category_id ? [{ key: 'category_id', label: 'Category', options: topics }] : []), ...def.filters.flatMap((k): Choice[] => { const x = def.fields[k]; return !x ? [] : x.options ? [{ key: k, label: SHORT[k] ?? x.label, options: Object.entries(x.options) }] : x.type === 'bool' ? [{ key: k, label: SHORT[k] ?? x.label, options: ONOFF }] : x.resource === 'books' ? [{ key: k, label: x.label, options: books }] : [] })]
  const dated = def.fields.starts_at ? 'Date' : def.fields.published_at ? 'Published' : def.fields.created_at ? 'Added' : undefined
  const sorts = Object.entries(def.sort).flatMap(([k, l]): [string, string][] => { const number = /views|used|hits|clicks|rating|price|stock/.test(k), date = /_at$|_on$|^id$/.test(k); return number ? [[`-${k}`, `${l}, highest first`], [k, `${l}, lowest first`]] : date ? [[`-${k}`, k === 'id' ? 'Newest first' : `${l}, newest first`], [k, k === 'id' ? 'Oldest first' : `${l}, oldest first`]] : [[k, k === 'sort' ? 'Own order' : l], [`-${k}`, k === 'sort' ? 'Own order, reversed' : `${l}, reversed`]] })
  return (<>
    <PageTitle title={def.label} text={data ? `${data.total} ${data.total === 1 ? 'entry' : 'entries'}` : undefined}>{LINKS[resource]?.map(([href, l, I]) => <Button key={href} asChild variant="outline"><Link href={href}><I />{l}</Link></Button>)}{def.can.edit && <Button asChild><Link href={`/admin/content/${resource}/new`}><Plus />New {def.singular.toLowerCase()}</Link></Button>}</PageTitle>
    {(states.length > 0 || def.softDelete) && <div className="mb-4"><Pills label="Status" value={trash ? 'trash' : f.v.status ?? ''} onChange={(k) => { setChosen([]); f.set(k === 'trash' ? { trash: '1', status: '' } : { trash: '', status: k }) }} items={[{ key: '', label: 'All', count: trash ? undefined : Object.values(counts).reduce((n, c) => n + c, 0) }, ...states.map(([k, l]) => ({ key: k, label: l, count: trash ? undefined : counts[k] ?? 0, dot: DOTS[k] ?? '#8a94a8' })), ...(def.softDelete ? [{ key: 'trash', label: 'Trash', count: data?.trash_count ?? 0, dot: '#b42318' }] : [])]} /></div>}
    <FilterCard f={f} placeholder={`Search ${def.label.toLowerCase()}`} choices={choices} dates={dated} sorts={sorts} defaultSort={def.defaultSort} keep={['trash', 'status', 'per_page']} />
    <Card>
      {chosen.length > 0 ? <div className="flex min-h-14 flex-wrap items-center gap-2 border-b bg-(--soft) px-5 py-2.5 text-sm"><span className="mr-2 font-semibold">{chosen.length} selected</span>{trash ? <Button size="sm" variant="outline" disabled={busy} onClick={() => act('restore', chosen, 'Restored')}><ArchiveRestore />Restore</Button> : hasStatus && def.can.publish && <><Button size="sm" variant="outline" disabled={busy} onClick={() => act('published', chosen, 'Published')}>Publish</Button>{def.fields.publish_at && <Button size="sm" variant="outline" disabled={busy} onClick={() => setPlan({ ids: chosen, title: `Schedule ${chosen.length} ${chosen.length === 1 ? 'entry' : 'entries'}`, text: 'They appear on the website by themselves at this time.' })}><CalendarClock />Schedule</Button>}<Button size="sm" variant="outline" disabled={busy} onClick={() => act('draft', chosen, 'Moved to drafts')}>Move to drafts</Button></>}{def.can.delete && <Button size="sm" variant="outline" className="text-destructive" disabled={busy} onClick={() => remove(chosen)}><Trash2 />Delete</Button>}<Button size="sm" variant="ghost" onClick={() => setChosen([])}>Clear</Button></div>
        : !!items.length && data && <CountLine total={data.total} page={data.page} per={per} one="entry" many="entries"><NativeSelect aria-label="Entries per page" className="h-8 w-auto text-sm" value={String(per)} onChange={(e) => f.set({ per_page: e.target.value === '25' ? '' : e.target.value })}>{[25, 50, 100].map((n) => <option key={n} value={n}>{n} per page</option>)}</NativeSelect><Button size="sm" variant="outline" aria-pressed={tight} onClick={() => setTight(!tight)}><Rows3 />{tight ? 'Roomy' : 'Compact'}</Button>{!trash && <Button size="sm" variant="outline" onClick={() => download(`/admin/content/${resource}?${f.query({ export: 'csv' })}`, `${resource}.csv`).catch(fail)}><Download />CSV</Button>}</CountLine>}
      {error ? <Empty title={error.message} /> : isLoading && !data ? <div className="p-4"><Skeleton className="h-64" /></div> : !items.length ? <Empty icon={<Icon name={def.icon} className="size-8" />} title={trash ? 'The trash is empty' : filtered ? 'Nothing matches' : `No ${def.label.toLowerCase()} yet`} text={trash || filtered ? undefined : EMPTY[resource] ?? 'What you add here appears on the website once it is published.'}>{def.can.edit && !trash && !filtered && <Button asChild><Link href={`/admin/content/${resource}/new`}><Plus />New {def.singular.toLowerCase()}</Link></Button>}</Empty> : (
        <Table className={tight ? '[&_td]:py-1! [&_img]:h-7! [&_img]:w-9!' : ''}><thead><tr><th className="w-8"><Checkbox aria-label="Select all" checked={chosen.length === items.length ? true : chosen.length ? 'indeterminate' : false} onCheckedChange={(v) => setChosen(v === true ? items.map((i) => i.id) : [])} /></th>{def.list.map((k) => <th key={k}>{SHORT[k] ?? label(k)}</th>)}<th className="text-right"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{items.map((row, i) => <tr key={row.id} className={cn(chosen.includes(row.id) && 'bg-(--soft)/50')}><td><Checkbox aria-label={`Select ${row[def.title]}`} checked={chosen.includes(row.id)} onCheckedChange={(v) => setChosen(v ? [...chosen, row.id] : chosen.filter((x) => x !== row.id))} /></td>
            {def.list.map((k) => <td key={k} className={k === def.title ? 'min-w-56 font-medium' : ''}>{k === def.title && !trash ? <Link href={`/admin/content/${resource}/${row.id}`} className="line-clamp-2 hover:underline">{String(row[k])}</Link> : k === 'status' && hasStatus ? <StatusMenu name={String(row[def.title])} value={String(row.status)} options={def.fields.status.options ?? {}} at={row.publish_at} publish={def.can.publish} disabled={!canSet || busy || (!def.can.publish && ['published', 'scheduled'].includes(String(row.status)))} onPick={(x) => setStatus(row, x)} /> : <Cell k={k} def={def} row={row} books={names} />}</td>)}
            <td className="text-right whitespace-nowrap">{orderable && <><Button size="icon-sm" variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button><Button size="icon-sm" variant="ghost" aria-label="Move down" disabled={i === items.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button></>}
              {resource === 'short_links' && <Button size="sm" variant="outline" onClick={() => setQr(row)}><QrCode />QR code</Button>}
              {resource === 'book_reviews' && row.status === 'draft' && def.can.publish && !trash && <Button size="sm" variant="outline" disabled={busy} onClick={() => act('published', [row.id], 'The review is on the website now')}><Check />Approve</Button>}
              <Menu><MenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label={`Actions for ${row[def.title]}`}><MoreHorizontal /></Button></MenuTrigger><MenuContent>{trash ? <><MenuItem onSelect={() => act('restore', [row.id], 'Restored')}><ArchiveRestore />Restore</MenuItem>{def.can.delete && <MenuItem destructive onSelect={() => remove([row.id])}><Trash2 />Delete for good</MenuItem>}</> : <><MenuItem onSelect={() => router.push(`/admin/content/${resource}/${row.id}`)}><Pencil />Edit</MenuItem>{def.path && row.status === 'published' && <MenuItem onSelect={() => window.open(def.path!.replace('{slug}', String(row.slug)), '_blank', 'noopener')}><ExternalLink />View on website</MenuItem>}{def.can.edit && resource !== 'book_reviews' && <MenuItem onSelect={async () => { try { const r = await post<Record_>(`/admin/content/${resource}/${row.id}/duplicate`); reload(`/admin/content/${resource}`); toast.success(hasStatus ? 'Copied as a draft' : 'Copied'); router.push(`/admin/content/${resource}/${r.id}`) } catch (e) { fail(e) } }}><Copy />Duplicate</MenuItem>}{def.can.delete && <><MenuSeparator /><MenuItem destructive onSelect={() => remove([row.id])}><Trash2 />Delete</MenuItem></>}</>}</MenuContent></Menu></td></tr>)}</tbody></Table>
      )}
      {data && data.pages > 1 && <div className="flex justify-end border-t p-3"><Paging page={data.page} pages={data.pages} onPage={f.setPage} /></div>}
    </Card>
    {plan && <ScheduleDialog key={plan.ids.join()} plan={plan} onClose={() => setPlan(null)} onPick={(at) => post(`/admin/content/${resource}/bulk`, { ids: plan.ids, action: 'scheduled', publish_at: at }).then(() => { toast.success('Scheduled', { description: `Goes live ${longTime(at)}` }); setChosen([]); return reload(`/admin/content/${resource}`, '/admin/dashboard', '/admin/alerts') })} />}
    {qr && <QrDialog link={{ code: String(qr.code), title: String(qr.title) }} onClose={() => setQr(null)} />}
  </>)
}
const SHORT: Record<string, string> = { has_print: 'Printed copy', has_ebook: 'eBook', featured: 'Featured', availability: 'Availability', to_url: 'Opens', verified: 'Bought here', send_at: 'Goes out', sent_count: 'Delivered', sent_at: 'Sent on' }
const EMPTY: Record<string, string> = { coupons: 'Make a code for a percentage, an amount or free shipping, for printed books, eBooks or both.', short_links: 'Share a short address in WhatsApp, on a poster or as a QR code, and see how many visits, orders and donations it brought.', book_reviews: 'Reviews that readers write on the book pages wait here until you approve them.', campaigns: 'Write an email once and send it to all subscribers.', redirects: 'Send an old or misspelt address to the right page.', forms: 'Make a form and place it on any page with the builder.' }
const LINKS: Record<string, [string, string, LucideIcon][]> = { short_links: [['/admin/analytics', 'Campaign results', ChartColumn]], campaigns: [['/admin/newsletter', 'Subscribers', Users], ['/admin/flows', 'Automatic emails', MailCheck]], books: [['/admin/inventory', 'Inventory', PackageSearch]], book_reviews: [['/admin/settings/shop', 'Review settings', Settings]] }
export function ContentForm({ resource, id }: { resource: string; id: string }) {
  const { def, missing } = useResource(resource), fresh = id === 'new', [own, setOwn] = useState<Record<string, string>>({})
  const { data, error } = useApi<Record_ & { _preview?: string }>(def && !fresh ? `/admin/content/${resource}/${id}` : null, { revalidateOnMount: true })
  if (missing || error) return <Empty title={error?.message ?? 'Nothing here'}><Button asChild variant="outline"><Link href={`/admin/content/${resource}`}>Back to the list</Link></Button></Empty>
  if (!def || (!fresh && !data)) return <Loading />
  const given = fresh && typeof location !== 'undefined' ? new URLSearchParams(location.search) : null // e.g. ?from_path=/old from the list of broken addresses
  const start = fresh ? Object.fromEntries(Object.entries(def.fields).map(([k, f]) => [k, given?.get(k) ?? f.default ?? null])) : data!
  const stamp = String(data?.updated_at ?? ''), round = own[stamp] ?? stamp // an editor's own save keeps it open as it is; any other change opens it afresh
  return <Editor key={fresh ? 'new' : `${data!.id}-${round}`} def={def} start={start} id={fresh ? null : data!.id} preview={data?._preview} onSaved={(r) => setOwn((o) => ({ ...o, [String(r.updated_at)]: round }))} />
}
function Editor({ def, start, id, preview, onSaved }: { def: Resource; start: Record<string, unknown>; id: number | null; preview?: string; onSaved: (r: Record_) => void }) {
  const [v, setV] = useState(start), [errors, setErrors] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false), [history, setHistory] = useState(false), [saved, setSaved] = useState(true), [tab, setTab] = useState('Main'), [plan, setPlan] = useState(false), [full, setFull] = useState(false), [prefs, choose] = usePrefs(), beside = prefs.beside !== false, setBeside = (v: boolean) => choose({ beside: v ? null : false }), wide = useWide(1280), now = useRef(v)
  const kind = previewKind(def), split = !!kind && wide && beside
  useEffect(() => { now.current = v }, [v])
  const router = useRouter(), ask = useConfirm(), stock = useRef(false)
  // What visitors can see is changed only by roles that may publish; the server says the same.
  const online = !!id && !!def.fields.status && !def.readonly.includes('status') && ['published', 'scheduled'].includes(String(start.status)) && !def.can.publish, locked = !def.can.edit || online
  const entries = Object.entries(def.fields).filter(([k]) => !def.readonly.includes(k)), side = entries.filter(([k, f]) => f.side && k !== 'status' && k !== 'publish_at')
  const tabs = ['Main', ...new Set(entries.filter(([, f]) => f.tab && !f.side).map(([, f]) => f.tab!))]
  useEffect(() => { if (saved) return; const warn = (e: BeforeUnloadEvent) => e.preventDefault(); window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn) }, [saved])
  const set = (k: string, value: unknown) => { if (k === 'stock') stock.current = true; setV((o) => ({ ...o, [k]: value })); setSaved(false) }
  const save = async (extra: Record<string, unknown> = {}) => {
    setBusy(true); setErrors({})
    const body = Object.fromEntries(entries.map(([k]) => [k, { ...now.current, ...extra }[k] ?? null])), typed = now.current
    // Copies may have been sold while this was open, so the count is sent only when it was changed here.
    const counted = stock.current; if (id && !counted) delete body.stock
    stock.current = false
    try { const r = id ? await put<Record_>(`/admin/content/${def.name}/${id}`, body) : await post<Record_>(`/admin/content/${def.name}`, body); onSaved(r); const same = now.current === typed; if (same) setSaved(true)
      // What was typed while it was being saved stays, with the status that was saved.
      setV((o) => same && o === typed ? { ...o, ...r } : { ...o, status: r.status, publish_at: r.publish_at, updated_at: r.updated_at, ...(o.published_at === typed.published_at ? { published_at: r.published_at } : {}), ...(o.slug === typed.slug ? { slug: r.slug } : {}) }); toast.success(r.status === 'scheduled' ? `Scheduled for ${dateEn(String(r.publish_at), true)}` : id ? 'Saved' : `${def.singular} created`); await reload(`/admin/content/${def.name}`, '/admin/options', '/admin/dashboard'); if (!id) router.replace(`/admin/content/${def.name}/${r.id}`); return true }
    catch (e) { stock.current ||= counted; if (e instanceof ApiError && e.fields) { setErrors(e.fields); const first = Object.keys(e.fields)[0], t = def.fields[first]; if (t && !t.side) setTab(t.tab ?? 'Main') } fail(e); return false } finally { setBusy(false) }
  }
  useEffect(() => { const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); document.getElementById('save-record')?.click() } }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key) }, [])
  const field = ([k, f]: [string, FieldDef]) => f.type === 'seo' ? <SeoFields key={k} values={v} plain={split} value={v[k]} onChange={(x) => set(k, x)} disabled={locked} title={String(v[def.title] ?? '')} text={String(v.excerpt ?? '')} url={`${location.host}${(def.path ?? '').replace('{slug}', String(v.slug ?? ''))}`} /> : <Field key={k} def={f} value={v[k]} onChange={(x) => set(k, x)} error={errors[k]} disabled={locked} />
  const status = def.fields.status && !def.readonly.includes('status'), live = v.status === 'published', timed = !!def.fields.publish_at
  const body = (name: string) => entries.filter(([, f]) => !f.side && (f.tab ?? 'Main') === name)
  const small = (f: FieldDef) => ['text', 'slug', 'int', 'money', 'select', 'bool', 'url', 'date', 'datetime', 'email', 'relation', 'category'].includes(f.type)
  const grid = (list: [string, FieldDef][]) => <div className="@container/form"><div className="grid gap-5 @min-[26rem]/form:grid-cols-2">{list.map((e, i) => <div key={e[0]} className={cn('min-w-0', (!small(e[1]) || (i === 0 && e[0] === def.title)) && '@min-[26rem]/form:col-span-2')}>{field(e)}</div>)}</div></div>
  return (
    <>
      <PageTitle sticky back={{ href: `/admin/content/${def.name}`, label: def.label }} title={<><span className="line-clamp-1">{String(v[def.title] || `New ${def.singular.toLowerCase()}`)}</span>{status && <Badge tone={TONES[String(start.status)] ?? 'neutral'}>{def.fields.status.options?.[String(start.status)]}</Badge>}</>} text={saved ? id ? [start.status === 'published' && !!start.publish_at && `Published ${dateEn(String(start.publish_at), true)}`, `Last saved ${dateEn(String(start.updated_at ?? ''), true)}`].filter(Boolean).join('. ') : undefined : 'Unsaved changes'}>
        {kind ? <Button variant="outline" aria-pressed={wide ? beside : full} onClick={() => wide ? setBeside(!beside) : setFull(true)}><PanelRight />{split ? 'Hide preview' : 'Preview'}</Button> : id && preview && <Button variant="outline" asChild><a href={preview} target="_blank" rel="noopener"><Eye />Preview</a></Button>}
        {id && def.revisions && <Button variant="outline" onClick={() => setHistory(true)}><History />History</Button>}
        {id && def.can.delete && <Button size="icon" variant="ghost" aria-label="Delete" onClick={async () => { if (await ask({ title: `Delete this ${def.singular.toLowerCase()}?`, text: def.softDelete ? 'It moves to the trash and can be restored.' : 'This cannot be undone.' })) try { await del(`/admin/content/${def.name}/${id}`); setSaved(true); await reload(`/admin/content/${def.name}`); toast.success('Deleted'); router.push(`/admin/content/${def.name}`) } catch (e) { fail(e) } }}><Trash2 /></Button>}
        {!locked && <><Button id="save-record" type="submit" form="record" variant={status && !live && def.can.publish ? 'outline' : 'default'} disabled={busy}>{busy && <LoaderCircle className="animate-spin" />}Save</Button>{status && !live && def.can.publish && <>{timed && start.status !== 'scheduled' && <Button variant="outline" disabled={busy} onClick={() => setPlan(true)}><CalendarClock />Schedule</Button>}<Button disabled={busy} onClick={() => save({ status: 'published' })}>{start.status === 'scheduled' ? 'Publish now' : 'Publish'}</Button></>}</>}
      </PageTitle>
      {online && def.can.edit && <p className="mb-4 rounded-lg border bg-(--soft) px-4 py-3 text-sm" role="note">This is on the website. Your role writes drafts, so somebody who can publish has to change it.</p>}
      {def.name === 'campaigns' && id && <SendNewsletter id={id} status={String(start.status)} at={start.send_at} sent={Number(start.sent_count ?? 0)} dirty={!saved} made={!!start.blocks} />}
      <Panes name="entry" label="Width of the form and the preview" cols={[1, 1.05]} at={44} min={[320, 300]} off={!split}>
        {/* The preview stays outside: it may contain forms of the website itself. */}
        <form id="record" noValidate onSubmit={(e) => { e.preventDefault(); save() }} className="min-w-0"><Panes name="entry-side" label="Width of the form and the side" cols={[1, '20rem']} at={44} min={[320, 240]} off={split || !(side.length > 0 || status)}>
          <Card className="min-w-0 p-5">{tabs.length > 1 ? <Tabs value={tab} onValueChange={setTab}><TabsList>{tabs.map((t) => <TabsTrigger key={t} value={t}>{t}{entries.some(([k, f]) => errors[k] && !f.side && (f.tab ?? 'Main') === t) && <span className="ml-1.5 inline-block size-2 rounded-full bg-destructive" aria-label="has errors" />}</TabsTrigger>)}</TabsList>{tabs.map((t) => <TabsContent key={t} value={t}>{grid(body(t))}</TabsContent>)}</Tabs> : grid(body('Main'))}</Card>
          {(side.length > 0 || status) && <Card className={cn('@container/form p-5', !split && 'lg:sticky lg:top-[142px]')}><div className={cn('grid gap-5', split && '@min-[26rem]/form:grid-cols-2')}>{status && <div className={cn('min-w-0', split && '@min-[26rem]/form:col-span-2')}><StatusBox value={String(v.status ?? 'draft')} options={def.fields.status.options ?? {}} at={v.publish_at} publish={def.can.publish} disabled={locked} error={errors.publish_at} onStatus={(x) => set('status', x)} onAt={(x) => set('publish_at', x)} /></div>}{side.map((e) => <div key={e[0]} className={cn('min-w-0', split && ['image', 'tags', 'gallery'].includes(e[1].type) && '@min-[26rem]/form:col-span-2')}>{field(e)}</div>)}</div></Card>}
        </Panes></form>
        {split && <PreviewPanel def={def} id={id} values={v} seoOpen={tab === 'SEO'} className="sticky top-[142px] h-[calc(100dvh-158px)]" />}
      </Panes>
      {full && !wide && <Dialog open onOpenChange={setFull}><DialogContent title="Preview" className="h-[92dvh] max-w-3xl"><PreviewPanel def={def} id={id} values={v} seoOpen={tab === 'SEO'} className="h-[calc(92dvh-6.5rem)]" /></DialogContent></Dialog>}
      {plan && <ScheduleDialog plan={{ title: `Schedule this ${def.singular.toLowerCase()}`, text: 'It is saved now and appears on the website by itself at this time.', start: v.publish_at }} onClose={() => setPlan(false)} onPick={(at) => save({ status: 'scheduled', publish_at: at })} />}
      {history && id && <Revisions resource={def.name} id={id} onClose={() => setHistory(false)} />}
    </>
  )
}
type Revision = { id: number; user_name: string | null; note?: string | null; created_at: string }
function Revisions({ resource, id, onClose }: { resource: string; id: number; onClose: () => void }) {
  const { data } = useApi<Revision[]>(`/admin/content/${resource}/${id}/revisions`), ask = useConfirm()
  return <Dialog open onOpenChange={(o) => { if (!o) onClose() }}><DialogContent title="Earlier versions" description="A copy is kept each time this entry is saved.">{!data ? <Skeleton className="h-32" /> : !data.length ? <p className="py-6 text-center text-sm text-muted-foreground">No earlier versions yet.</p> : <ul className="divide-y">{data.map((r) => <li key={r.id} className="flex items-center justify-between gap-4 py-2.5 text-sm"><span>{dateEn(r.created_at, true)}<span className="block text-muted-foreground">{r.user_name}</span></span><Button size="sm" variant="outline" onClick={async () => { if (await ask({ title: 'Bring back this version?', text: 'The present version stays in the history.', action: 'Bring back', destructive: false })) try { await post(`/admin/content/${resource}/${id}/revisions/${r.id}`); await reload(`/admin/content/${resource}`); toast.success('Version restored'); onClose() } catch (e) { fail(e) } }}>Restore</Button></li>)}</ul>}</DialogContent></Dialog>
}
