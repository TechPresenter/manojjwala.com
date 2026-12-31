'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ChevronRight, CopyPlus, Ellipsis, LoaderCircle, PencilLine, Plus, Trash2, TriangleAlert, Workflow } from 'lucide-react'
import { toast } from 'sonner'
import { del, fail, post, reload, useApi, useCan } from '@/lib/admin'
import { cn, dateEn, toDate } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/controls'
import { Card, Empty, Skeleton, SOFT } from '@/components/ui/display'
import { Dialog, DialogContent, Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger, useConfirm } from '@/components/ui/overlay'
import { NoMail } from '../settings'
import { PageTitle } from '../shell'
import { flat, KINDS, words, type FlowFull, type FlowList, type Mailing, type Step } from './model'
import { people, StartMark } from './steps'

type Words = { emails?: Mailing[]; questions?: FlowFull['questions'] }
/** The steps in one line: Wait 3 days > Introducing the books > … */
function Brief({ steps, words: w, max = 5 }: { steps: Step[]; words: Words; max?: number }) {
  const all = flat(steps)
  if (!all.length) return <p className="text-[13px] text-muted-foreground">No steps yet</p>
  return <ol className="flex flex-wrap items-center gap-x-1 gap-y-1.5">{all.slice(0, max).map((s, i) => { const k = KINDS[s.type], I = k.icon; return <li key={s.id} className="flex max-w-full min-w-0 items-center gap-1">{i > 0 && <ChevronRight className="size-3.5 shrink-0 text-[#9fb0c8]" aria-hidden />}<span className={cn('inline-flex min-w-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[12.5px] font-medium', SOFT[k.hue])}><I className="size-3.5 shrink-0" aria-hidden /><span className="truncate">{s.type === 'if' ? words(s, w).title : s.type === 'email' && !w.emails ? 'Email' : words(s, w).title}</span></span></li> })}{all.length > max && <li className="text-[12.5px] text-muted-foreground">and {all.length - max} more</li>}</ol>
}
const late = (cron: string | null) => !cron || Date.now() - +toDate(cron) > 3 * 3600_000

export function FlowsScreen() {
  const { data, error, mutate } = useApi<FlowList>('/admin/flows', { refreshInterval: 60_000 }), { data: mails } = useApi<{ items: Mailing[] }>('/admin/emails'), first = data?.items[0]?.id, { data: any } = useApi<FlowFull>(first ? `/admin/flows/${first}` : null), can = useCan(), ask = useConfirm(), router = useRouter()
  const [busy, setBusy] = useState(''), [fresh, setFresh] = useState(false), edit = can('emails.edit'), w: Words = { emails: mails?.items, questions: any?.questions }
  const act = async (key: string, work: () => Promise<unknown>) => { setBusy(key); try { await work() } catch (e) { fail(e) } finally { setBusy('') } }
  const make = (ready: string) => act(`new:${ready}`, async () => { const r = await post<{ id: number }>('/admin/flows', { ready }); void reload('/admin/flows'); router.push(`/admin/flows/${r.id}`) })
  const waits = data?.items.some((f) => f.status === 'active' && flat(f.steps).some((s) => s.type === 'wait')) || data?.items.some((f) => f.waiting)
  return <>
    <PageTitle title="Email flows" text="Emails that follow by themselves after somebody joins, orders, donates or writes.">{edit && <Button onClick={() => setFresh(true)}><Plus />New flow</Button>}</PageTitle>
    {data && !data.connected && <NoMail>No mail server is connected yet, so no flow can run. You can already prepare them.</NoMail>}
    {data?.connected && waits && late(data.cron) && <div role="status" className="mb-5 flex gap-3 rounded-[14px] border border-[#f0d5a8] bg-[#fff6e6] px-5 py-3.5 text-sm text-[#6b3f00]"><TriangleAlert className="size-5 shrink-0" aria-hidden /><p>The cron job of the server {data.cron ? `last ran on ${dateEn(data.cron, true)}` : 'has never run'}. Without it nobody gets past a “Wait” step. It should call <code>api/bin/cron.php</code> every five minutes.</p></div>}
    {error && !data ? <Card><Empty icon={<Workflow />} title="The flows could not be loaded" text={error.message} /></Card> : !data ? <div className="grid gap-5 lg:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-56" />)}</div>
      : !data.items.length ? <Card><Empty icon={<Workflow />} title="No flows yet" text="Begin with a ready-made one. It stays paused until you start it.">{edit && <Button onClick={() => setFresh(true)}><Plus />New flow</Button>}</Empty></Card>
        : <ul className="grid gap-5 lg:grid-cols-2">{data.items.map((f) => { const on = f.status === 'active'; return <li key={f.id} className="min-w-0"><Card className="relative flex h-full flex-col transition-shadow hover:shadow-[0_18px_36px_-24px_rgb(20_35_59/.6)]" data-flow={f.id}>
          <div className="flex items-start gap-3 p-5 pb-3"><span className={cn('grid size-11 shrink-0 place-items-center rounded-[12px]', on ? 'bg-(image:--on) text-white' : SOFT.navy)}><StartMark name={f.trigger_key} className="size-5" /></span>
            <div className="min-w-0 flex-1"><h2 className="text-[15.5px] leading-snug font-semibold"><Link href={`/admin/flows/${f.id}`} className="outline-none after:absolute after:inset-0 after:rounded-[14px] hover:underline focus-visible:after:ring-[3px] focus-visible:after:ring-ring/60">{f.name}</Link></h2><p className="text-[13px] text-muted-foreground">{data.triggers[f.trigger_key]?.label}</p></div>
            <div className="relative z-10 flex shrink-0 items-center gap-1"><label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium"><span className="max-sm:sr-only">{on ? 'Running' : 'Paused'}</span>{busy === `on:${f.id}` ? <LoaderCircle className="mx-3 size-4 animate-spin" aria-label="Changing" /> : <Switch aria-label={`Run “${f.name}”`} checked={on} disabled={!edit || !!busy} onCheckedChange={(active) => act(`on:${f.id}`, async () => { await post(`/admin/flows/${f.id}/status`, { active }); await mutate(); void reload(`/admin/flows/${f.id}`); toast.success(active ? `“${f.name}” is running.` : `“${f.name}” is paused.`) })} />}</label>
              {edit && <Menu><MenuTrigger aria-label={`More for “${f.name}”`} className="grid size-8 cursor-pointer place-items-center rounded-[8px] text-muted-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"><Ellipsis className="size-4" /></MenuTrigger><MenuContent><MenuItem onSelect={() => router.push(`/admin/flows/${f.id}`)}><PencilLine />Open</MenuItem><MenuItem onSelect={() => act(`copy:${f.id}`, async () => { await post('/admin/flows', { copy_of: f.id }); await mutate(); toast.success('Copied. The copy is paused.') })}><CopyPlus />Copy</MenuItem><MenuSeparator /><MenuItem destructive onSelect={async () => { if (await ask({ title: `Delete “${f.name}”?`, text: f.waiting ? `${people(f.waiting)} ${f.waiting === 1 ? 'is' : 'are'} still waiting in it. They get nothing more.` : 'The emails themselves stay under Email templates.' })) await act(`del:${f.id}`, async () => { await del(`/admin/flows/${f.id}`); await mutate(); toast.success('Flow deleted') }) }}><Trash2 />Delete</MenuItem></MenuContent></Menu>}</div></div>
          <div className="flex-1 px-5 pb-4"><Brief steps={f.steps} words={w} /></div>
          <dl className="grid grid-cols-3 divide-x border-t text-center">{[['Waiting', f.waiting], ['Finished', f.total - f.waiting], ['Emails sent', f.sent]].map(([l, n]) => <div key={l} className="px-2 py-2.5"><dd className="text-lg leading-tight font-bold tabular-nums">{new Intl.NumberFormat('en-IN').format(Number(n))}</dd><dt className="text-[12.5px] text-muted-foreground">{l}</dt></div>)}</dl>
        </Card></li> })}</ul>}
    <Dialog open={fresh} onOpenChange={setFresh}><DialogContent title="New flow" description="Every flow begins paused. You can change all of it before you start it." className="sm:max-w-3xl"><ul className="grid gap-3 sm:grid-cols-2">{data?.ready.map((r) => <li key={r.key} className="min-w-0"><button type="button" disabled={!!busy} onClick={() => make(r.key)} className={cn('flex h-full w-full cursor-pointer flex-col gap-3 rounded-[12px] border p-4 text-left outline-none hover:border-[#FE8007] hover:bg-(--soft)/40 focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-60', r.key === 'blank' && 'border-dashed')}><span className="flex items-start gap-3"><span className={cn('grid size-9 shrink-0 place-items-center rounded-[10px]', SOFT.navy)}>{busy === `new:${r.key}` ? <LoaderCircle className="size-[18px] animate-spin" /> : r.key === 'blank' ? <Plus className="size-[18px]" /> : <StartMark name={r.trigger} className="size-[18px]" />}</span><span className="min-w-0"><span className="block text-sm font-semibold">{r.key === 'blank' ? 'Empty flow' : r.name}</span><span className="block text-[13px] text-muted-foreground">{r.text}</span></span></span>{r.key !== 'blank' && <Brief steps={r.steps} words={w} max={4} />}</button></li>)}</ul></DialogContent></Dialog>
  </>
}
