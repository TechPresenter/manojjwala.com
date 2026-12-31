'use client'
import Link from 'next/link'
import { useState } from 'react'
import useSWR from 'swr'
import { MailCheck, PencilLine, TriangleAlert } from 'lucide-react'
import { post, useApi, useCan } from '@/lib/admin'
import { dateEn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge, Card, Empty, Pills, Skeleton, Table, type Tone } from '@/components/ui/display'
import { Dialog, DialogContent } from '@/components/ui/overlay'
import { CountLine, FilterCard, useFilters } from '../filters'
import { Paging } from '../media'
import { NoMail } from '../settings'
import { PageTitle } from '../shell'
import { MailFrame } from './frame'

type Entry = { id: number; to_email: string; subject: string; template: string | null; name: string | null; flow: string | null; status: 'sent' | 'failed' | 'stored'; error: string | null; created_at: string }
type Log = { connected: boolean; items: Entry[]; total: number; page: number; pages: number; counts: Record<string, number>; names: Record<string, string>; stops: number }
const STATUS: Record<Entry['status'], [string, Tone]> = { sent: ['Sent', 'good'], failed: ['Failed', 'bad'], stored: ['Not sent', 'neutral'] }
const WHY: Record<Entry['status'], string> = { sent: 'The mail server took the email. If it does not arrive, look in the spam folder, then check the domain under Settings, Domain & email.', failed: 'The mail server refused the email.', stored: 'No mail server was connected at that time, so this email was never sent.' }

export function EmailLogScreen() {
  const f = useFilters(), { data } = useApi<Log>(`/admin/email-log?${f.query()}`), [open, setOpen] = useState<Entry | null>(null), any = ['q', 'status', 'template'].some((k) => f.v[k]), n = data?.counts ?? {}
  return (<>
    <PageTitle title="Email log" text="What the website has sent, for the last six months." />
    {data && !data.connected && <NoMail />}
    <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2"><Pills label="Result" value={f.v.status ?? ''} onChange={(status) => f.set({ status })} items={[{ key: '', label: 'All' }, { key: 'sent', label: 'Sent' }, { key: 'failed', label: 'Failed' }, { key: 'stored', label: 'Not sent' }]} />{data && <p className="text-[13px] text-muted-foreground">Last 30 days: {n.sent ?? 0} sent, {n.failed ?? 0} failed{data.stops > 0 && `. ${data.stops} ${data.stops === 1 ? 'person has' : 'people have'} unsubscribed`}.</p>}</div>
    <FilterCard f={f} placeholder="Address or subject" keep={['status']} choices={[{ key: 'template', label: 'Email', any: 'All emails', options: Object.entries(data?.names ?? {}) }]} />
    <Card className="overflow-hidden">{!data ? <div className="p-5"><Skeleton className="h-80" /></div> : !data.items.length ? <Empty icon={<MailCheck />} title={any ? 'Nothing found' : 'No email yet'} text={any ? 'Try another word, or clear the filters.' : 'Each email appears here as soon as the website sends it.'} /> : <>
      <CountLine total={data.total} page={data.page} per={30} one="email" many="emails" />
      <Table className="max-md:hidden"><thead><tr><th>When</th><th>To</th><th>Subject</th><th>Email</th><th>Result</th></tr></thead><tbody>{data.items.map((i) => <tr key={i.id} className="cursor-pointer" onClick={() => setOpen(i)}><td className="whitespace-nowrap text-muted-foreground">{dateEn(i.created_at, true)}</td><td className="max-w-60 truncate">{i.to_email}</td><td className="max-w-80"><button type="button" onClick={(e) => { e.stopPropagation(); setOpen(i) }} className="block max-w-full cursor-pointer truncate text-left font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">{i.subject}</button>{i.error && <span className="block truncate text-[13px] text-destructive">{i.error}</span>}</td><td className="text-muted-foreground">{i.name ?? '–'}{i.flow && <span className="block text-[13px]">Flow: {i.flow}</span>}</td><td><Badge tone={STATUS[i.status][1]}>{STATUS[i.status][0]}</Badge></td></tr>)}</tbody></Table>
      <ul className="divide-y md:hidden">{data.items.map((i) => <li key={i.id}><button type="button" onClick={() => setOpen(i)} className="block w-full cursor-pointer px-4 py-3 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"><span className="flex items-start justify-between gap-3"><span className="min-w-0 text-sm font-medium break-words">{i.subject}</span><Badge tone={STATUS[i.status][1]}>{STATUS[i.status][0]}</Badge></span><span className="mt-0.5 block truncate text-[13px] text-muted-foreground">{i.to_email}</span><span className="block text-[13px] text-muted-foreground">{dateEn(i.created_at, true)}</span>{i.error && <span className="mt-1 block text-[13px] break-words text-destructive">{i.error}</span>}</button></li>)}</ul></>}</Card>
    {data && data.pages > 1 && <div className="mt-4 flex justify-end"><Paging page={data.page} pages={data.pages} onPage={f.setPage} /></div>}
    {open && <Detail i={open} onClose={() => setOpen(null)} />}
  </>)
}
/** The email itself is not kept, because it holds private data. The template shows what it looked like. */
function Detail({ i, onClose }: { i: Entry; onClose: () => void }) {
  const can = useCan(), own = i.template && i.template !== 'newsletter' ? i.template : null, { data, error } = useSWR(own ? ['mail-look', own] : null, () => post<{ html: string }>('/admin/emails/look', { key: own }), { revalidateOnFocus: false, shouldRetryOnError: false })
  return <Dialog open onOpenChange={(o) => { if (!o) onClose() }}><DialogContent title={i.subject || 'No subject'} className="max-w-3xl"><dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-sm [&_dd]:min-w-0 [&_dd]:break-words [&_dt]:text-muted-foreground"><dt>To</dt><dd>{i.to_email}</dd><dt>When</dt><dd>{dateEn(i.created_at, true)}</dd><dt>Email</dt><dd>{i.name ?? 'No template'}</dd>{i.flow && <><dt>Flow</dt><dd>{i.flow}</dd></>}<dt>Result</dt><dd><Badge tone={STATUS[i.status][1]}>{STATUS[i.status][0]}</Badge></dd></dl>
    {i.error ? <div className="mt-4 rounded-md bg-[#fbdcd7] px-4 py-3 text-sm text-[#8a1c10]" role="alert"><p className="flex items-center gap-2 font-semibold"><TriangleAlert className="size-4" aria-hidden />What the mail server said</p><p className="mt-1 break-words">{i.error}</p></div> : <p className="mt-4 text-[13px] text-muted-foreground">{WHY[i.status]}</p>}
    {own && !error && <section className="mt-5"><div className="mb-2 flex flex-wrap items-end justify-between gap-2"><div><h3 className="text-sm font-semibold">How this email looks today</h3><p className="text-[13px] text-muted-foreground">With example names and numbers. The website does not keep the text that was sent.</p></div>{can('emails.view') && <Button asChild size="sm" variant="outline"><Link href={`/admin/emails/${own}`}><PencilLine />Open the template</Link></Button>}</div>{data ? <MailFrame html={data.html} className="max-h-[50vh] rounded-md border" /> : <Skeleton className="h-72" />}</section>}
  </DialogContent></Dialog>
}
