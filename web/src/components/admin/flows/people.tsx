'use client'
import { useState } from 'react'
import { LoaderCircle, Users } from 'lucide-react'
import { fail, post } from '@/lib/admin'
import { dateEn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge, Card, Empty, Pills } from '@/components/ui/display'
import { useConfirm } from '@/components/ui/overlay'
import { find, words, type FlowFull, type Run } from './model'

const STATE = { waiting: ['info', 'Waiting'], done: ['good', 'Finished'], stopped: ['neutral', 'Ended early'] } as const
const ABOUT: Record<string, string> = { order: 'Order', donation: 'Donation', form: 'Message', subscriber: 'Newsletter' }
export function People({ full, edit, onChange }: { full: FlowFull; edit: boolean; onChange: () => Promise<unknown> }) {
  const [show, setShow] = useState('all'), [busy, setBusy] = useState(0), ask = useConfirm(), list = full.runs.filter((r) => show === 'all' || r.status === show), n = (k: Run['status']) => full.runs.filter((r) => r.status === k).length
  const stop = async (r: Run) => { if (!await ask({ title: `Stop the flow for ${r.name || r.email}?`, text: 'This person gets no more emails from this flow. It cannot be continued later.', action: 'Stop' })) return; setBusy(r.id); try { await post(`/admin/flow-runs/${r.id}/stop`); await onChange() } catch (e) { fail(e) } finally { setBusy(0) } }
  if (!full.runs.length) return <Card><Empty icon={<Users />} title="Nobody has come through yet" text={full.status === 'active' ? `The flow is running. The first person appears here as soon as this happens: ${full.triggers[full.trigger_key]?.label.toLowerCase()}.` : 'Start the flow, then everybody who goes through it appears here.'} /></Card>
  return <Card><div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3"><Pills label="Show" value={show} onChange={setShow} items={[{ key: 'all', label: 'Everybody', count: full.runs.length }, { key: 'waiting', label: 'Waiting', count: n('waiting') }, { key: 'done', label: 'Finished', count: n('done') }, { key: 'stopped', label: 'Ended early', count: n('stopped') }]} />{full.runs.length >= 50 && <p className="text-[13px] text-muted-foreground">The last 50 people</p>}</div>
    {!list.length ? <Empty title="Nobody here" /> : <ul className="divide-y">{list.map((r) => { const [tone, label] = STATE[r.status], s = find(full.steps, r.step_id), [kind, id] = r.subject_key.split(':'); return <li key={r.id} className="grid gap-x-5 gap-y-1.5 px-5 py-3 text-sm md:grid-cols-[minmax(0,1.3fr)_7rem_minmax(0,1.5fr)_5.5rem_5rem] md:items-center">
      <div className="min-w-0"><p className="truncate font-medium">{r.name || r.email}</p><p className="truncate text-[13px] text-muted-foreground">{r.name ? `${r.email}, ` : ''}{ABOUT[kind] ?? kind}{kind !== 'subscriber' && ` ${id}`}</p></div>
      <div><Badge tone={tone}>{label}</Badge></div>
      <div className="min-w-0 text-[13px]">{r.status === 'waiting' ? <><p className="truncate">Next: {s ? words(s, full).title : 'a step that is gone'}</p>{r.next_at && <p className="text-muted-foreground">{dateEn(r.next_at, true)}</p>}</> : null}{r.note && <p className="text-muted-foreground">{r.note}</p>}{r.status !== 'waiting' && <p className="text-muted-foreground">{dateEn(r.updated_at, true)}</p>}</div>
      <div className="text-[13px]">{r.sent} {r.sent === 1 ? 'email' : 'emails'}</div>
      <div className="md:text-right">{r.status === 'waiting' && edit && <Button size="sm" variant="outline" disabled={busy === r.id} onClick={() => stop(r)} aria-label={`Stop the flow for ${r.name || r.email}`}>{busy === r.id && <LoaderCircle className="animate-spin" />}Stop</Button>}</div>
    </li> })}</ul>}</Card>
}
