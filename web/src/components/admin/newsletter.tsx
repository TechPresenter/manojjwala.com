'use client'
import Link from 'next/link'
import { useState } from 'react'
import { toast } from 'sonner'
import { CalendarClock, Download, Mail, MailCheck, PencilRuler, Send, Trash2 } from 'lucide-react'
import { del, download, fail, post, reload, useApi, useCan, useSession } from '@/lib/admin'
import { dateEn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge, Card, Empty, Pills, Skeleton, Table } from '@/components/ui/display'
import { useConfirm } from '@/components/ui/overlay'
import { FilterCard, useFilters } from './filters'
import { Paging } from './media'
import { PageTitle } from './shell'
import { longTime, ScheduleDialog } from './status'

type Sent = { done: boolean; sent: number; failed: number }
export function SendNewsletter({ id, status, at, sent, dirty, made }: { id: number; status: string; at?: unknown; sent: number; dirty: boolean; made?: boolean }) {
  const { user } = useSession(), { data } = useApi<{ active: number }>('/admin/subscribers?per_page=1'), ask = useConfirm()
  const [progress, setProgress] = useState<number | null>(null), [plan, setPlan] = useState(false)
  if (status === 'sent') return <Card className="mb-5 px-5 py-3.5 text-sm">Sent to {sent} subscribers.</Card>
  const time = async (send_at: string | null) => { await post(`/admin/campaigns/${id}/schedule`, { send_at }); await reload('/admin/content/campaigns', '/admin/dashboard') }
  const send = async () => {
    if (!await ask({ title: `Send to ${data?.active ?? 0} subscribers?`, text: 'Emails cannot be called back once sent.', action: 'Send now', destructive: false })) return
    try { let r: Sent, total = 0, failed = 0; do { r = await post<Sent>(`/admin/campaigns/${id}/send`); const more = r.sent > total; total = r.sent ?? total; failed = r.failed ?? failed; setProgress(total); if (!r.done && !more) await new Promise((ok) => setTimeout(ok, 1500)) } while (!r.done); toast.success(`Sent to ${total}`, { description: failed ? `${failed} could not be delivered.` : undefined }); reload('/admin/content/campaigns') } catch (e) { fail(e) } finally { setProgress(null) }
  }
  return <Card className="mb-5 flex flex-wrap items-center gap-3 px-5 py-3.5"><Button variant="outline" disabled={dirty} onClick={async () => { try { await post(`/admin/campaigns/${id}/send`, { test: true }); toast.success(`Test sent to ${user?.email}`) } catch (e) { fail(e) } }}><Mail />Send me a test</Button>{status !== 'sending' && <Button asChild variant="outline"><Link href={`/admin/emails/campaign-${id}`}><PencilRuler />{made ? 'Open the designer' : 'Design with blocks'}</Link></Button>}{made && <p className="order-last w-full text-[13px] text-muted-foreground">This newsletter was made in the designer. The message field below is not used.</p>}{status === 'scheduled' && <span className="flex items-center gap-2 text-sm font-medium"><CalendarClock className="size-4 text-[#0d61ad]" aria-hidden />Goes out {longTime(String(at))}</span>}<span className="flex-1" />{dirty && <span className="text-sm text-muted-foreground">Save first, then send.</span>}{status === 'scheduled' && <Button variant="ghost" onClick={() => time(null).then(() => toast.success('Schedule removed')).catch(fail)}>Cancel schedule</Button>}{status !== 'sending' && <Button variant="outline" disabled={dirty || !data?.active} onClick={() => setPlan(true)}><CalendarClock />{status === 'scheduled' ? 'Change the time' : 'Schedule'}</Button>}{plan && <ScheduleDialog plan={{ title: 'Schedule the newsletter', text: `It goes to everyone subscribed at that time, ${data?.active ?? 0} people now.`, start: at }} onClose={() => setPlan(false)} onPick={(x) => time(x).then(() => toast.success('Scheduled', { description: `Goes out ${longTime(x)}` }))} />}<Button  disabled={dirty || progress !== null || !data?.active} onClick={send}><Send />{progress === null ? status === 'sending' ? 'Continue sending' : `Send to ${data?.active ?? 0} subscribers` : `Sending… ${progress}`}</Button></Card>
}
type Subscriber = { id: number; email: string; name: string | null; status: string; source: string | null; created_at: string }
export function Subscribers() {
  const f = useFilters(), can = useCan(), ask = useConfirm(), any = Object.keys(f.v).some((k) => k !== 'page')
  const { data } = useApi<{ items: Subscriber[]; total: number; page: number; pages: number; active: number }>(`/admin/subscribers?${f.query()}`)
  return (<>
    <PageTitle title="Subscribers" text={data ? `${data.active} people receive the newsletter` : undefined}>{can('settings.edit') && <Button asChild variant="outline"><Link href="/admin/flows"><MailCheck />Automatic emails</Link></Button>}{can('subscribers.export') && <Button variant="outline" onClick={() => download('/admin/subscribers?export=csv', 'subscribers.csv').catch(fail)}><Download />Export CSV</Button>}{can('campaigns.edit') && <Button asChild><Link href="/admin/content/campaigns/new"><Send />Write a newsletter</Link></Button>}</PageTitle>
    <div className="mb-4"><Pills label="Status" value={f.v.status ?? ''} onChange={(k) => f.set({ status: k })} items={[{ key: '', label: 'Everyone' }, { key: 'active', label: 'Subscribed', dot: '#0f8455' }, { key: 'unsubscribed', label: 'Unsubscribed', dot: '#8a94a8' }]} /></div>
    <FilterCard f={f} placeholder="Email or name" dates="Joined" keep={['status']} />
    <Card>
      {!data ? <div className="p-4"><Skeleton className="h-52" /></div> : !data.items.length ? <Empty icon={<Mail />} title={any ? 'Nobody matches' : 'No subscribers yet'} text={any ? undefined : 'People who use the newsletter form on the website appear here.'} /> : <Table><thead><tr><th>Email</th><th>Name</th><th>Status</th><th>From</th><th>Joined</th><th /></tr></thead><tbody>{data.items.map((s) => <tr key={s.id}><td className="font-medium">{s.email}</td><td>{s.name ?? '–'}</td><td><Badge tone={s.status === 'active' ? 'good' : 'neutral'}>{s.status === 'active' ? 'Subscribed' : 'Unsubscribed'}</Badge></td><td>{s.source ?? '–'}</td><td>{dateEn(s.created_at)}</td><td className="text-right">{can('subscribers.edit') && <Button size="icon-sm" variant="ghost" aria-label={`Delete ${s.email}`} onClick={async () => { if (await ask({ title: `Delete ${s.email}?`, text: 'The address is removed completely.' })) try { await del(`/admin/subscribers/${s.id}`); reload('/admin/subscribers') } catch (e) { fail(e) } }}><Trash2 /></Button>}</td></tr>)}</tbody></Table>}
      {data && data.pages > 1 && <div className="flex justify-end border-t p-3"><Paging page={data.page} pages={data.pages} onPage={f.setPage} /></div>}</Card>
  </>)
}
