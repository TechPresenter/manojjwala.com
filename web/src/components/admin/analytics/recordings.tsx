'use client'
import Link from 'next/link'
import { useState } from 'react'
import { ChevronLeft, ChevronRight, Play, Star, Trash2, Video } from 'lucide-react'
import { fail, post, reload, useApi, useCan } from '@/lib/admin'
import { cn, dateEn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/controls'
import { Badge, Card, Empty } from '@/components/ui/display'
import { useConfirm } from '@/components/ui/overlay'
import { Loading } from '../content'
import { CountLine, FilterCard, usePeriod } from '../filters'
import { PageTitle } from '../shell'
import { address, DEVICES, land, size, times } from './parts'

export type Recording = { id: string; path: string; paths: string[]; device: string; browser: string | null; os: string | null; country: string | null; source: string | null; width: number; height: number; seconds: number; pages: number; clicks: number; rage: number; dead: number; errors: number; bytes: number; first_ms: number; seen: boolean; starred: boolean; live: boolean; created_at: string }
type Data = { items: Recording[]; total: number; page: number; pages: number; per_page: number; on: boolean; stored: { count: number; bytes: number }; choices: { path: string[]; country: string[]; browser: string[] } }
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
export const Trouble = ({ r }: { r: Recording }) => <>{r.rage > 0 && <Badge tone="bad">{r.rage} rage</Badge>}{r.dead > 0 && <Badge tone="warn">{r.dead} dead</Badge>}{r.errors > 0 && <Badge tone="bad">{times(r.errors, 'error')}</Badge>}</>
export function Recordings() {
  const p = usePeriod(), { data: d, error, isValidating } = useApi<Data>(`/admin/analytics/recordings?${p.query()}`, { refreshInterval: 60_000 }), can = useCan(), confirm = useConfirm(), [picked, setPicked] = useState<string[]>([]), edit = can('analytics.edit')
  const pick = (id: string) => setPicked((o) => o.includes(id) ? o.filter((x) => x !== id) : [...o, id])
  const remove = async () => { if (!await confirm({ title: `Delete ${times(picked.length, 'recording')}?`, text: 'This cannot be undone.' })) return; try { await post('/admin/analytics/recordings/delete', { ids: picked }); setPicked([]); await reload('/admin/analytics/recordings') } catch (e) { fail(e) } }
  return (<>
    <PageTitle title="Recordings" text="Visits as a film: the mouse, the clicks and the scrolling. What is typed is never recorded." />
    <div className="mb-4">{p.bar}</div>
    {d && !d.on && <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[14px] border border-[#f0d5a8] bg-[#fff6e6] px-5 py-3.5 text-sm text-[#6b3f00]"><span className="min-w-60 flex-1"><strong>Recording is switched off.</strong> When you turn it on, visitors are asked first, and only those who agree are recorded.</span><Button asChild size="sm" variant="outline"><Link href="/admin/analytics/counting">Open Counting</Link></Button></div>}
    <FilterCard f={p} keep={['days', 'from', 'to']} choices={[{ key: 'with', label: 'Show', any: 'All recordings', options: [['stuck', 'With any trouble'], ['rage', 'With rage clicks'], ['dead', 'With dead clicks'], ['errors', 'With errors'], ['new', 'Not seen yet'], ['starred', 'Kept with a star']] }, { key: 'path', label: 'Page', options: (d?.choices.path ?? []).map((x) => [x, address(x)] as const) }, { key: 'device', label: 'Device', options: [['mobile', 'Phone'], ['desktop', 'Computer'], ['tablet', 'Tablet']] }, { key: 'country', label: 'Country', options: (d?.choices.country ?? []).map((x) => [x, land(x)] as const) }, { key: 'length', label: 'Length', options: [['short', 'Under 30 seconds'], ['mid', '30 seconds to 3 minutes'], ['long', 'Over 3 minutes']] }]} sorts={[['new', 'Newest first'], ['long', 'Longest first'], ['rage', 'Most trouble first'], ['pages', 'Most pages first']]} />
    {error && !d ? <Card><Empty title="The recordings could not be read" text={error.message} /></Card> : !d ? <Loading /> : <Card className={cn('transition-opacity', isValidating && 'opacity-70')}>
      <CountLine total={d.total} page={d.page} per={d.per_page} one="recording" many="recordings">{picked.length > 0 ? <Button size="sm" variant="outline" onClick={remove}><Trash2 />Delete {picked.length}</Button> : <span className="text-[13px] text-muted-foreground">{size(d.stored.bytes)} stored in all</span>}</CountLine>
      {!d.items.length ? <Empty icon={<Video />} title={d.stored.count ? 'No recording matches' : 'No recordings yet'} text={d.stored.count ? 'Change the period or clear the filters.' : d.on ? 'They appear here after a visitor has agreed and looked at a page.' : undefined} /> : <ul className="divide-y">{d.items.map((r) => <li key={r.id} className="flex items-center gap-3 px-4 py-3 text-sm sm:gap-4 sm:px-5">
        {edit && <Checkbox checked={picked.includes(r.id)} onCheckedChange={() => pick(r.id)} aria-label="Choose this recording" />}
        <Link href={`/admin/analytics/recordings/${r.id}`} className="group flex min-w-0 flex-1 items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-4">
          <span className="grid w-[4.6rem] shrink-0 place-items-center gap-0.5 rounded-[10px] bg-(--soft) py-2 text-(--soft-ink) group-hover:brightness-95 max-sm:w-14"><Play className="size-5" aria-hidden /><span className="text-xs font-semibold tabular-nums">{clock(r.seconds)}</span></span>
          <span className="grid min-w-0 flex-1 gap-0.5"><span className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className={cn('min-w-0 truncate', !r.seen && 'font-semibold')}>{address(r.path)}</span>{!r.seen && <Badge tone="info">New</Badge>}{r.live && <Badge tone="good">Running now</Badge>}{r.starred && <Star className="size-4 fill-[#D9A441] text-[#8a6410]" aria-label="Kept" />}<Trouble r={r} /></span>
            <span className="text-[13px] text-muted-foreground">{[r.country && land(r.country), DEVICES[r.device], r.browser, r.source ? `from ${r.source}` : ''].filter(Boolean).join(', ')}</span><span className="text-[13px] text-muted-foreground">{times(r.pages, 'page')}, {times(r.clicks, 'click')}<span className="sm:hidden">, {dateEn(r.created_at, true)}</span></span></span>
          <span className="shrink-0 text-right text-[13px] text-muted-foreground max-sm:hidden">{dateEn(r.created_at, true)}<span className="block">{size(r.bytes)}</span></span>
        </Link></li>)}</ul>}
      {d.pages > 1 && <div className="flex items-center justify-center gap-3 border-t px-5 py-3 text-sm"><Button size="sm" variant="outline" disabled={d.page < 2} onClick={() => p.setPage(d.page - 1)}><ChevronLeft />Newer</Button>Page {d.page} of {d.pages}<Button size="sm" variant="outline" disabled={d.page >= d.pages} onClick={() => p.setPage(d.page + 1)}>Older<ChevronRight /></Button></div>}
    </Card>}
  </>)
}
