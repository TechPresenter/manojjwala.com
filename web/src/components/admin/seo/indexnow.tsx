'use client'
import { useState } from 'react'
import { toast } from 'sonner'
import { CircleX, Clock, Copy, KeyRound, LoaderCircle, RefreshCw, Send, Sparkles } from 'lucide-react'
import { fail, post, put, reload, useApi } from '@/lib/admin'
import { dateEn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/controls'
import { Badge, Card, CardHead, Empty, Pills, Table, type Tone } from '@/components/ui/display'
import { Input, Textarea } from '@/components/ui/input'
import { Dialog, DialogContent, useConfirm } from '@/components/ui/overlay'
import { Loading } from '../content'
import { Row } from '../fields'
import { PageTitle } from '../shell'
import { Figure, Figures, Note, Offline, PageCell, Pager, many, num, refresh, useEdit, useParam } from './common'

type State = 'sent' | 'waiting' | 'failed' | 'skipped'
type Data = { on: boolean; online: boolean; enabled: boolean; key: string; file: string; month: number; counts: Record<State, number>; changed: string[]; pages: number; items: { id: number; path: string; title: string; state: State; answer: string | null; tries: number; at: string }[]; total: number; per_page: number }
const STATE: Record<State, [string, Tone]> = { sent: ['Sent', 'good'], waiting: ['Waiting', 'info'], failed: ['Failed', 'bad'], skipped: ['Left out', 'neutral'] }
export const copy = async (text: string) => { try { await navigator.clipboard.writeText(text); toast.success('Copied') } catch { toast.error('The browser does not allow copying here.') } }

export function IndexNow() {
  const [state, setState] = useParam('state'), [page, setPage] = useState(1), { data, error } = useApi<Data>(`/admin/seo/indexnow?${new URLSearchParams({ state, page: String(page) })}`), edit = useEdit(), [busy, setBusy] = useState(''), [paths, setPaths] = useState(''), [key, setKey] = useState(false), ask = useConfirm()
  if (error) return <><PageTitle title="IndexNow" /><Note tone="warn">{error.message}</Note></>
  if (!data) return <Loading />
  const send = async (what: string, body: object) => { setBusy(what); try { const r = await post<{ sent: number }>('/admin/seo/indexnow', body); toast.success(`${many(r.sent, 'address', 'addresses')} sent`); setPaths('') } catch (e) { fail(e) } finally { setBusy(''); refresh() } }
  const turn = async (on: boolean) => { setBusy('turn'); try { await put('/admin/integrations', { group: 'seo', values: { indexnow: on } }); await reload('/admin/seo', '/admin/integrations', '/admin/settings'); toast.success(on ? 'IndexNow is on' : 'IndexNow is off') } catch (e) { fail(e) } finally { setBusy('') } }
  const everything = async () => { if (await ask({ title: `Send all ${data.pages} pages?`, text: 'This is useful once, for example after going live. Later, changes are sent by themselves.', action: 'Send all' })) void send('all', { what: 'all' }) }
  const list = paths.split(/\s+/).filter(Boolean), can = data.enabled && edit
  return <>
    <PageTitle title="IndexNow" text="Tells Bing, Yandex, Naver, Seznam and others at once when a page is new or changed" />
    <Card className="mb-5 flex flex-wrap items-center justify-between gap-4 p-5"><label className="flex min-w-0 flex-1 basis-72 items-start gap-3"><Switch className="mt-0.5" checked={data.on} disabled={!edit || !!busy} onCheckedChange={turn} /><span><span className="block font-semibold">{data.on ? 'On' : 'Off'}</span><span className="block text-sm text-muted-foreground">{data.on ? 'Pages you publish, change or remove are sent by themselves.' : 'When this is on, pages you publish, change or remove are sent by themselves.'} Google does not take part; it uses the sitemap.</span></span></label><div className="min-w-0 text-sm"><p className="text-[13px] text-muted-foreground">Key of this website</p><p className="flex flex-wrap items-center gap-1"><code className="break-all">{data.key}</code><Button size="icon-sm" variant="ghost" aria-label="Copy the key" onClick={() => copy(data.key)}><Copy /></Button>{edit && <Button size="sm" variant="ghost" onClick={() => setKey(true)}><KeyRound />Change</Button>}</p><a className="text-[13px] text-primary underline" href={`/${data.key}.txt`} target="_blank" rel="noopener">Open the key file</a></div></Card>
    {data.on && !data.online && <Offline what="IndexNow accepts only public addresses." />}
    <Figures><Figure icon={Send} hue="green" value={num(data.month)} label="Sent in 30 days" /><Figure icon={Clock} hue="blue" value={num(data.counts.waiting)} label="Waiting" /><Figure icon={CircleX} hue="pink" value={num(data.counts.failed)} label="Failed" /><Figure icon={Sparkles} hue="orange" value={num(data.changed.length)} label="Changed this week" /></Figures>
    {edit && <Card className="mb-5"><CardHead title="Send by hand" text={data.enabled ? undefined : data.on ? 'Works once the website is online.' : 'Switch IndexNow on first.'} /><div className="grid gap-5 p-5 lg:grid-cols-2"><form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); void send('paths', { paths: list }) }}><Row label="Addresses" help="One on each line">{(id) => <Textarea id={id} rows={4} value={paths} disabled={!can} placeholder={'/books\n/about'} onChange={(e) => setPaths(e.target.value)} />}</Row><Button type="submit" className="justify-self-start" disabled={!can || !list.length || !!busy}>{busy === 'paths' ? <LoaderCircle className="animate-spin" /> : <Send />}Send {list.length || ''}</Button></form><div className="grid content-start gap-2.5"><Button variant="outline" className="justify-start" disabled={!can || !data.changed.length || !!busy} onClick={() => send('changed', { what: 'changed' })}>{busy === 'changed' ? <LoaderCircle className="animate-spin" /> : <Sparkles />}Send what changed this week ({num(data.changed.length)})</Button><Button variant="outline" className="justify-start" disabled={!can || !!busy} onClick={everything}>{busy === 'all' ? <LoaderCircle className="animate-spin" /> : <Send />}Send all pages ({num(data.pages)})</Button><Button variant="outline" className="justify-start" disabled={!can || !data.counts.waiting || !!busy} onClick={() => send('waiting', { what: 'waiting' })}>{busy === 'waiting' ? <LoaderCircle className="animate-spin" /> : <RefreshCw />}Send the waiting ones now ({num(data.counts.waiting)})</Button></div></div></Card>}
    <Card><div className="border-b p-4"><Pills label="State" value={state} onChange={(v) => { setState(v); setPage(1) }} items={[{ key: '', label: 'All' }, ...(['sent', 'waiting', 'failed', 'skipped'] as const).map((k) => ({ key: k, label: STATE[k][0], count: data.counts[k] }))]} /></div>{!data.items.length ? <Empty icon={<Send />} title={state ? 'Nothing here' : 'Nothing sent yet'} /> : <Table><thead><tr><th>Page</th><th>State</th><th>Answer</th><th className="text-right">Tries</th><th>Time</th></tr></thead><tbody>{data.items.map((x) => <tr key={x.id}><td className="min-w-52"><PageCell title={x.title} path={x.path} /></td><td><Badge tone={STATE[x.state][1]}>{STATE[x.state][0]}</Badge></td><td className="min-w-48">{x.answer ?? '–'}</td><td className="text-right tabular-nums">{x.tries}</td><td className="whitespace-nowrap">{dateEn(x.at, true)}</td></tr>)}</tbody></Table>}<Pager page={page} total={data.total} per={data.per_page} onPage={setPage} /></Card>
    {key && <KeyDialog old={data.key} onClose={() => setKey(false)} />}
  </>
}
export function KeyDialog({ old, onClose }: { old: string; onClose: () => void }) {
  const [v, setV] = useState(''), [busy, setBusy] = useState(false)
  const make = () => setV([...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join(''))
  const save = async () => { setBusy(true); try { await put('/admin/seo/indexnow/key', { key: v.trim() }); await reload('/admin/seo', '/admin/integrations'); toast.success('Key changed'); onClose() } catch (e) { fail(e) } finally { setBusy(false) } }
  return <Dialog open onOpenChange={(o) => !o && onClose()}><DialogContent title="Change the key" description="Only needed when you already use a key from Bing Webmaster Tools. The key is public by design."><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void save() }}><Row label="New key" help="8 to 128 letters, digits or dashes">{(id) => <Input id={id} required pattern="[A-Za-z0-9\-]{8,128}" value={v} placeholder={old} onChange={(e) => setV(e.target.value)} />}</Row><div className="flex flex-wrap justify-end gap-2"><Button variant="ghost" className="mr-auto" onClick={make}><Sparkles />Make a new one</Button><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy || !v.trim()}>{busy && <LoaderCircle className="animate-spin" />}Save</Button></div></form></DialogContent></Dialog>
}
