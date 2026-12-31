'use client'
import Link from 'next/link'
import { useState } from 'react'
import { toast } from 'sonner'
import { CircleCheck, CircleHelp, CircleX, EyeOff, FileQuestion, LoaderCircle, Pencil, RefreshCw, ScanSearch, Search } from 'lucide-react'
import { fail, post, useApi } from '@/lib/admin'
import { dateEn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge, Card, Empty, Pills, Table, type Tone } from '@/components/ui/display'
import { Input } from '@/components/ui/input'
import { Loading } from '../content'
import { PageTitle } from '../shell'
import { CONSOLE_STEPS, Figure, Figures, NotConnected, Note, Offline, PageCell, num, useEdit, useParam } from './common'

type Item = { path: string; title: string; edit: string | null; state: 'in' | 'out' | 'hidden' | 'unknown'; say: string; do: string | null; google: string | null; crawled_at: string | null; other: string | null; checked_at: string | null }
type Data = { connected: boolean; online: boolean; daily: number; today: number; counts: Record<Item['state'], number>; items: Item[] }
const STATE: Record<Item['state'], [string, Tone]> = { in: ['In Google', 'good'], out: ['Not in Google', 'bad'], hidden: ['Hidden by you', 'neutral'], unknown: ['Not asked yet', 'info'] }

export function Indexing() {
  const { data, error, mutate } = useApi<Data>('/admin/seo/indexing'), edit = useEdit(), [only, setOnly] = useParam('state'), [q, setQ] = useState(''), [busy, setBusy] = useState('')
  if (error) return <><PageTitle title="Indexing" /><Note tone="warn">{error.message}</Note></>
  if (!data) return <Loading />
  const ask = async (path?: string) => { setBusy(path ?? 'next'); try { const d = await post<Data>('/admin/seo/indexing', path ? { path } : { count: 5 }); mutate(d, { revalidate: false }); if (path) toast.success(d.items.find((i) => i.path === path)?.say ?? 'Asked') } catch (e) { fail(e) } finally { setBusy('') } }
  const list = data.items.filter((i) => (!only || i.state === only) && (!q || `${i.title} ${i.path}`.toLowerCase().includes(q.toLowerCase()))), left = Math.max(0, data.daily - data.today), ready = data.connected && data.online
  return <>
    <PageTitle title="Indexing" text="Which pages Google has in its list, and why others are missing">{ready && edit && <Button disabled={!!busy || !left} onClick={() => ask()}>{busy === 'next' ? <LoaderCircle className="animate-spin" /> : <RefreshCw />}Ask about the next 5 pages</Button>}</PageTitle>
    {!data.connected ? <NotConnected title="Google Search Console is not connected" text="Google tells only the owner of a website which pages are in its list. With the connection, a few pages are asked about every day." shows={[[CircleCheck, 'In Google', 'The page can be found'], [CircleX, 'Not in Google', 'With the reason in plain words and what helps'], [FileQuestion, 'Other address', 'Google chose another page as the real one']]} steps={CONSOLE_STEPS} /> : <>
      {!data.online && <Offline what="Google can only answer for a public website." />}
      <Figures><Figure icon={CircleCheck} hue="green" value={num(data.counts.in)} label="In Google" /><Figure icon={CircleX} hue="pink" value={num(data.counts.out)} label="Not in Google" /><Figure icon={EyeOff} hue="violet" value={num(data.counts.hidden)} label="Hidden by you" /><Figure icon={CircleHelp} hue="blue" value={num(data.counts.unknown)} label="Not asked yet" /></Figures>
      <Card><div className="flex flex-wrap items-center justify-between gap-3 border-b p-4"><Pills label="State" value={only} onChange={setOnly} items={[{ key: '', label: 'All', count: data.items.length }, ...(['in', 'out', 'hidden', 'unknown'] as const).map((k) => ({ key: k, label: STATE[k][0], count: data.counts[k] }))]} /><div className="relative min-w-48 max-sm:w-full"><Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" aria-hidden /><Input type="search" className="pl-9" aria-label="Find a page" placeholder="Find a page" value={q} onChange={(e) => setQ(e.target.value)} /></div></div>
        <p className="border-b px-5 py-2.5 text-[13px] text-muted-foreground">Asked about {num(data.today)} of {num(data.daily)} pages today. The oldest answers are asked again first. The daily number is set under <Link className="text-primary underline" href="/admin/settings/integrations">Integrations</Link>.</p>
        {!list.length ? <Empty icon={<ScanSearch />} title="No pages like this" /> : <Table><thead><tr><th>Page</th><th>State</th><th>What Google says</th><th>Last visit of Google</th><th>Asked</th><th /></tr></thead><tbody>{list.map((i) => <tr key={i.path} className="align-top"><td className="min-w-56"><PageCell title={i.title} path={i.path} /></td><td><Badge tone={STATE[i.state][1]}>{STATE[i.state][0]}</Badge></td><td className="min-w-64"><span className="block">{i.say}</span>{i.do && <span className="block text-[13px] text-muted-foreground">{i.do}</span>}{i.other && <span className="block text-[13px] break-all">Google prefers {i.other}</span>}</td><td className="whitespace-nowrap">{i.crawled_at ? dateEn(i.crawled_at) : '–'}</td><td className="whitespace-nowrap">{i.checked_at ? dateEn(i.checked_at) : '–'}</td><td className="text-right whitespace-nowrap">{ready && edit && <Button size="sm" variant="outline" disabled={!!busy || !left} onClick={() => ask(i.path)}>{busy === i.path && <LoaderCircle className="animate-spin" />}Ask</Button>}{i.edit && edit && <Button asChild size="icon-sm" variant="ghost"><Link href={i.edit} aria-label={`Edit ${i.title}`}><Pencil /></Link></Button>}</td></tr>)}</tbody></Table>}</Card></>}
  </>
}
