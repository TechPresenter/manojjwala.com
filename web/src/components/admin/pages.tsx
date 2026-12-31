'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import { Copy, ExternalLink, House, LayoutTemplate, MoreHorizontal, Plus, Trash2, X } from 'lucide-react'
import type { Block, Page } from '@/lib/types'
import { del, fail, post, put, reload, useApi, useCan } from '@/lib/admin'
import { Button } from '@/components/ui/button'
import { Badge, Card, Skeleton, Table } from '@/components/ui/display'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger, useConfirm } from '@/components/ui/overlay'
import { Line, Problem, useBusy } from './auth'
import { StartPicker } from './library'
import { PageTitle } from './shell'
import { longTime, Moment, ScheduleDialog, StatusMenu } from './status'

type Entry = Pick<Page, 'id' | 'title' | 'slug' | 'status' | 'updated_at'> & { is_system: boolean; has_draft: boolean; publish_at: string | null; published_at: string | null }
export function PagesScreen() {
  const { data } = useApi<Entry[]>('/admin/pages?list'), can = useCan(), ask = useConfirm(), [copy, setCopy] = useState<number | '' | null>(() => typeof location !== 'undefined' && new URLSearchParams(location.search).has('new') ? '' : null), [plan, setPlan] = useState<Entry | null>(null)
  const change = async (p: Entry, body: Record<string, unknown>, done: string) => { try { await put(`/admin/pages/${p.id}`, body); await reload('/admin/pages', '/admin/dashboard'); toast.success(done) } catch (e) { fail(e) } }
  const pick = async (p: Entry, status: string) => {
    if (status === 'scheduled') return setPlan(p)
    if (status === 'published') return change(p, { publish: true }, 'On the website now')
    if (p.status !== 'published' || await ask({ title: `Take “${p.title}” off the website?`, text: 'Visitors will see “page not found”. You can publish it again.', action: 'Move to drafts' })) change(p, { status: 'draft' }, 'Moved to drafts')
  }
  return (<>
    <PageTitle title="Pages & builder" text="Open a page to change its sections, text and pictures.">{can('pages.edit') && <Button onClick={() => setCopy('')}><Plus />New page</Button>}</PageTitle>
    <Card>{!data ? <div className="p-4"><Skeleton className="h-96" /></div> : <Table><thead><tr><th>Page</th><th>Address</th><th>Status</th><th>Edited</th><th /></tr></thead><tbody>{data.map((p) => <tr key={p.id}>
      <td className="font-medium"><Link href={`/admin/builder/${p.id}`} className="inline-flex items-center gap-2 hover:underline">{p.slug === 'home' ? <House className="size-4" /> : <LayoutTemplate className="size-4 text-muted-foreground" />}{p.title}</Link></td><td className="text-muted-foreground">/{p.slug === 'home' ? '' : p.slug}</td>
      <td className="space-x-1.5 whitespace-nowrap"><StatusMenu name={p.title} value={p.publish_at ? 'scheduled' : p.status === 'published' ? 'published' : 'draft'} options={p.slug === 'home' ? { published: 'Published', scheduled: 'Scheduled' } : { draft: 'Draft', published: 'Published', scheduled: 'Scheduled' }} at={p.publish_at ?? p.published_at} publish={can('pages.publish')} disabled={!can('pages.edit')} onPick={(x) => pick(p, x)} extra={p.publish_at && can('pages.publish') ? <><MenuSeparator /><MenuItem onSelect={() => change(p, { unschedule: true }, 'Schedule removed')}><X />Cancel the schedule</MenuItem></> : undefined} />{p.has_draft && <Badge tone="info">Draft changes</Badge>}</td><td className="whitespace-nowrap"><Moment value={p.updated_at} /></td>
      <td className="text-right whitespace-nowrap"><Button asChild size="sm" variant="outline"><Link href={`/admin/builder/${p.id}`}>Edit</Link></Button> <Menu><MenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label={`Actions for ${p.title}`}><MoreHorizontal /></Button></MenuTrigger><MenuContent>{p.status === 'published' && <MenuItem onSelect={() => window.open(p.slug === 'home' ? '/' : `/${p.slug}`, '_blank', 'noopener')}><ExternalLink />View on website</MenuItem>}{can('pages.edit') && <MenuItem onSelect={() => setCopy(p.id)}><Copy />Duplicate</MenuItem>}{!p.is_system && can('pages.delete') && <><MenuSeparator /><MenuItem destructive onSelect={async () => { if (await ask({ title: `Delete “${p.title}”?`, text: 'The page leaves the website.' })) try { await del(`/admin/pages/${p.id}`); reload('/admin/pages'); toast.success('Page deleted') } catch (e) { fail(e) } }}><Trash2 />Delete</MenuItem></>}</MenuContent></Menu></td></tr>)}</tbody></Table>}</Card>
    {plan && <ScheduleDialog plan={{ title: `Schedule “${plan.title}”`, text: plan.status === 'published' ? 'The page stays as it is until then. Your saved changes replace it at this time.' : 'The page goes on the website by itself at this time.', start: plan.publish_at }} onClose={() => setPlan(null)} onPick={(at) => put(`/admin/pages/${plan.id}`, { publish_at: at }).then(() => { toast.success('Scheduled', { description: `Goes live ${longTime(at)}` }); return reload('/admin/pages', '/admin/dashboard') })} />}
    {copy !== null && data && <NewPage pages={data} from={copy} onClose={() => setCopy(null)} />}
  </>)
}
/** The ready-made pages are shown with their real forms, and a form may not stand inside another one. */
function NewPage({ pages, from, onClose }: { pages: Entry[]; from: number | ''; onClose: () => void }) {
  const [title, setTitle] = useState(from ? `${pages.find((p) => p.id === from)?.title} (copy)` : ''), [slug, setSlug] = useState(''), [start, setStart] = useState<{ key: string; blocks?: Block[] }>({ key: String(from) }), f = useBusy(), router = useRouter()
  return <Dialog open onOpenChange={(o) => { if (!o) onClose() }}><DialogContent title="New page" className="sm:max-w-3xl"><div className="grid gap-4"><form id="new-page" className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); f.run(async () => { const p = await post<Page>('/admin/pages', { title, slug, ...(start.blocks ? { blocks: start.blocks } : { copy_of: start.key || null }) }); reload('/admin/pages'); router.push(`/admin/builder/${p.id}`) }) }}><Line label="Name" error={f.fields.title}>{(id) => <Input id={id} value={title} onChange={(e) => setTitle(e.target.value)} autoFocus required />}</Line><Line label="Address" error={f.fields.slug} help="Leave empty to make it from the name.">{(id) => <Input id={id} value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="press-kit" />}</Line></form><div><p className="mb-1.5 text-sm font-medium">Start from</p><StartPicker value={start.key} onChange={(key, blocks) => setStart({ key, blocks })} pages={pages} /></div>{!Object.keys(f.fields).length && <Problem text={f.error} />}<div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" form="new-page" disabled={f.busy}>Create page</Button></div></div></DialogContent></Dialog>
}
