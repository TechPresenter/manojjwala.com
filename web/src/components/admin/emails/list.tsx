'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import { Copy, LoaderCircle, MailPlus, MoreVertical, Palette, PencilLine, Plus, RotateCcw, Search, Trash2 } from 'lucide-react'
import { del, fail, post, reload, useApi, useCan } from '@/lib/admin'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/controls'
import { Badge, Card, Empty, Pills, Skeleton } from '@/components/ui/display'
import { Input, NativeSelect } from '@/components/ui/input'
import { Dialog, DialogContent, Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger, useConfirm } from '@/components/ui/overlay'
import { Line, Problem, useBusy } from '../auth'
import { NoMail } from '../settings'
import { PageTitle } from '../shell'
import type { Mail } from './blocks'
import { MailThumb } from './frame'

type Item = Pick<Mail, 'key' | 'name' | 'category' | 'to' | 'own' | 'changed' | 'can_turn_off' | 'enabled' | 'subject'> & { html: string; sent: number; failed: number }
type Listing = { connected: boolean; items: Item[] }
const LIST = '/admin/emails?looks=1', GROUP: Record<string, string> = { Bookshop: 'To customers, about their orders', Donations: 'To people who contribute', Forms: 'To people who write to you', Newsletter: 'To subscribers, through email flows', Accounts: 'To everyone who can sign in here', 'For you and your team': 'Alerts. Choose which ones you get under Email alerts', 'Your own': 'Written by you, for email flows' }

export function EmailsScreen() {
  const { data, mutate } = useApi<Listing>(LIST), can = useCan(), ask = useConfirm(), edit = can('emails.edit'), [group, setGroup] = useState(''), [q, setQ] = useState(''), [make, setMake] = useState<string | null>(null)
  const groups = [...new Set(data?.items.map((i) => i.category))], hit = (i: Item) => (!group || i.category === group) && `${i.name} ${i.subject}`.toLowerCase().includes(q.trim().toLowerCase()), shown = data?.items.filter(hit) ?? []
  const change = (key: string, more: Partial<Item>) => mutate((o) => o && { ...o, items: o.items.map((i) => i.key === key ? { ...i, ...more } : i) }, { revalidate: false })
  const flip = async (i: Item, enabled: boolean) => { change(i.key, { enabled }); try { await post(`/admin/emails/${i.key}/enabled`, { enabled }); toast.success(`${i.name}: ${enabled ? 'switched on' : 'switched off'}`) } catch (e) { change(i.key, { enabled: !enabled }); fail(e) } }
  const drop = async (i: Item) => { if (!await ask(i.own ? { title: `Delete “${i.name}”?`, text: 'This cannot be undone.' } : { title: 'Go back to the first wording?', text: `Your changes to “${i.name}” are removed, also its own look.`, action: 'Go back' })) return; try { await del(`/admin/emails/${i.key}`); await reload('/admin/emails'); toast.success(i.own ? 'Deleted' : 'Back to the first wording') } catch (e) { fail(e) } }
  return (<>
    <PageTitle title="Email templates" text="Every email the website sends. Open one to change its words and its look."><Button asChild variant="outline"><Link href="/admin/emails/order_paid?look=all"><Palette />Look of all emails</Link></Button>{edit && <Button onClick={() => setMake('')}><Plus />New email</Button>}</PageTitle>
    {data && !data.connected && <NoMail />}
    {!data ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-72 rounded-[14px]" />)}</div> : <>
      <div className="mb-5 flex flex-wrap items-center gap-3"><Pills label="Group" value={group} onChange={setGroup} items={[{ key: '', label: 'All', count: data.items.length }, ...groups.map((g) => ({ key: g, label: g, count: data.items.filter((i) => i.category === g).length }))]} /><span className="relative ml-auto block w-full sm:w-64"><Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" aria-hidden /><Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find an email" aria-label="Find an email" className="pl-9" /></span></div>
      {!shown.length && <Card><Empty icon={<MailPlus />} title="No email found" text="Try another word or group." /></Card>}
      {groups.map((g) => { const items = shown.filter((i) => i.category === g); return items.length > 0 && <section key={g} className="mb-7"><h2 className="font-semibold">{g}</h2><p className="mb-3 text-[13px] text-muted-foreground">{GROUP[g]}</p><ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">{items.map((i) => <li key={i.key}><Card className="group flex h-full flex-col overflow-hidden">
        <Link href={`/admin/emails/${i.key}`} aria-label={`Open ${i.name}`} className={cn('relative block border-b outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset', !i.enabled && 'opacity-45 grayscale')}><MailThumb html={i.html} /><span className="absolute inset-0 grid place-items-center bg-[#001433]/0 opacity-0 transition group-hover:bg-[#001433]/35 group-hover:opacity-100" aria-hidden><span className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold"><PencilLine className="size-4" />Open</span></span></Link>
        <div className="flex flex-1 items-start gap-2 p-3.5"><div className="min-w-0 flex-1"><h3 className="text-sm leading-snug font-semibold"><Link href={`/admin/emails/${i.key}`} className="outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">{i.name}</Link></h3><p className="mt-0.5 truncate text-[13px] text-muted-foreground" title={i.subject}>{i.subject}</p>
          <p className="mt-2 flex min-h-5 flex-wrap items-center gap-1.5 text-[12.5px] text-muted-foreground">{i.changed && <Badge tone="info">Changed</Badge>}{!i.enabled && <Badge>Off</Badge>}{i.failed > 0 && <Link href={`/admin/email-log?status=failed&template=${i.key}`}><Badge tone="bad">{i.failed} failed</Badge></Link>}{i.sent > 0 && <Link href={`/admin/email-log?template=${i.key}`} className="hover:underline">{i.sent} sent in 30 days</Link>}</p></div>
          <div className="flex shrink-0 flex-col items-end gap-2.5">{i.can_turn_off ? <Switch aria-label={`Send ${i.name}`} disabled={!edit} checked={i.enabled} onCheckedChange={(v) => flip(i, v)} /> : <span className="text-[12.5px] text-muted-foreground" title="The website needs this email.">Always on</span>}
            {edit && <Menu><MenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label={`More for ${i.name}`}><MoreVertical /></Button></MenuTrigger><MenuContent><MenuItem asChild><Link href={`/admin/emails/${i.key}`}><PencilLine />Open</Link></MenuItem><MenuItem onSelect={() => setMake(i.key)}><Copy />Copy as your own</MenuItem>{i.changed && <MenuItem onSelect={() => drop(i)}><RotateCcw />Go back to the first wording</MenuItem>}{i.own && <><MenuSeparator /><MenuItem destructive onSelect={() => drop(i)}><Trash2 />Delete</MenuItem></>}</MenuContent></Menu>}</div></div>
      </Card></li>)}</ul></section> })}</>}
    {make !== null && data && <NewMail items={data.items} from={make} onClose={() => setMake(null)} />}
  </>)
}
function NewMail({ items, from, onClose }: { items: Item[]; from: string; onClose: () => void }) {
  const source = items.find((i) => i.key === from), [name, setName] = useState(source ? `${source.name} (copy)` : ''), [copy, setCopy] = useState(from), f = useBusy(), router = useRouter()
  return <Dialog open onOpenChange={(o) => { if (!o) onClose() }}><DialogContent title={source ? 'Copy as your own email' : 'New email'} description="Your own emails go out through email flows, for example a week after an order."><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); f.run(async () => { const m = await post<Mail>('/admin/emails', { name, copy_of: copy || undefined }); await reload('/admin/emails'); router.push(`/admin/emails/${m.key}`) }) }}>
    <Line label="Name" error={f.fields.name} help="Only you see it.">{(id) => <Input id={id} value={name} maxLength={160} autoFocus required onChange={(e) => setName(e.target.value)} />}</Line>
    <Line label="Begin with">{(id) => <NativeSelect id={id} value={copy} onChange={(e) => setCopy(e.target.value)}><option value="">A heading and an empty text</option>{items.map((i) => <option key={i.key} value={i.key}>{i.name} ({i.category})</option>)}</NativeSelect>}</Line>
    <Problem text={f.fields.name ? undefined : f.error} /><div className="flex justify-end"><Button type="submit" disabled={f.busy}>{f.busy && <LoaderCircle className="animate-spin" />}Create and open</Button></div></form></DialogContent></Dialog>
}
