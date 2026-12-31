'use client'
import Link from 'next/link'
import { useState } from 'react'
import { toast } from 'sonner'
import { CircleCheck, EyeOff, FileQuestion, LoaderCircle, Shuffle, Trash2, Undo2 } from 'lucide-react'
import { del, fail, post, useApi, useCan } from '@/lib/admin'
import { dateEn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, Empty, Pills, Table } from '@/components/ui/display'
import { Dialog, DialogContent, useConfirm } from '@/components/ui/overlay'
import { Loading } from '../content'
import { Row } from '../fields'
import { PageTitle } from '../shell'
import { Note, PagePick, num, refresh, safe, useEdit, useParam, type Page } from './common'

export type Guess = { url: string; title: string } | null
type Item = { path: string; hits: number; referrer: string | null; last_seen: string; guess: Guess }
type Data = { items: Item[]; ignored: Item[]; pages: Page[]; can_redirect: boolean }

/** Sends an address without a page to the right one: with one click when the target is known. */
export function RedirectButton({ path, guess }: { path: string; guess: Guess }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false)
  const go = async (to: string) => { setBusy(true); try { await post('/admin/seo/not-found', { path, action: 'redirect', to }); toast.success('Redirect is set', { description: `${safe(path)} now leads to ${safe(to)}` }); setOpen(false); refresh() } catch (e) { fail(e) } finally { setBusy(false) } }
  return <span className="inline-flex gap-1.5">{guess && <Button size="sm" disabled={busy} onClick={() => go(guess.url)}>{busy ? <LoaderCircle className="animate-spin" /> : <Shuffle />}Redirect</Button>}<Button size="sm" variant="outline" disabled={busy} onClick={() => setOpen(true)}>{guess ? 'Other page' : 'Redirect to…'}</Button>{open && <Target path={path} busy={busy} onClose={() => setOpen(false)} onGo={go} />}</span>
}
function Target({ path, busy, onClose, onGo }: { path: string; busy: boolean; onClose: () => void; onGo: (to: string) => void }) {
  const { data } = useApi<Data>('/admin/seo/not-found'), [to, setTo] = useState('')
  return <Dialog open onOpenChange={(o) => !o && onClose()}><DialogContent title="Where should visitors go?" description={safe(path)}><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); onGo(to) }}><Row label="Page" help="Choose one of your pages, or paste a full address of another website.">{() => <PagePick pages={data?.pages ?? []} value={to} onChange={setTo} label="Page visitors should get" />}</Row><div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={!to.trim() || busy}>{busy && <LoaderCircle className="animate-spin" />}Redirect</Button></div></form></DialogContent></Dialog>
}
export function NotFound() {
  const { data, error } = useApi<Data>('/admin/seo/not-found'), edit = useEdit(), [tab, setTab] = useParam('tab', 'open'), ask = useConfirm(), seeRedirects = useCan()('redirects.view')
  if (error) return <><PageTitle title="Not found" /><Note tone="warn">{error.message}</Note></>
  if (!data) return <Loading />
  const list = tab === 'ignored' ? data.ignored : data.items
  const act = async (path: string, action: 'ignore' | 'restore') => { try { await post('/admin/seo/not-found', { path, action }); refresh() } catch (e) { fail(e) } }
  const clear = async () => { if (!await ask({ title: 'Empty the list?', text: 'Redirects stay. Addresses come back as soon as somebody opens them again.', action: 'Empty list', destructive: true })) return; try { await del('/admin/seo/not-found'); refresh() } catch (e) { fail(e) } }
  return <>
    <PageTitle title="Not found" text="Addresses people opened that have no page">{seeRedirects && <Button asChild variant="outline"><Link href="/admin/content/redirects"><Shuffle />All redirects</Link></Button>}{edit && data.items.length > 0 && <Button variant="outline" onClick={clear}><Trash2 />Empty list</Button>}</PageTitle>
    <div className="mb-4"><Pills label="View" value={tab} onChange={setTab} items={[{ key: 'open', label: 'To look at', count: data.items.length }, { key: 'ignored', label: 'Ignored', count: data.ignored.length }]} /></div>
    <Card>{!list.length ? <Empty icon={tab === 'ignored' ? <FileQuestion /> : <CircleCheck />} title={tab === 'ignored' ? 'Nothing ignored' : 'No missing addresses'} text={tab === 'ignored' ? undefined : 'When a visitor opens an address without a page, it appears here.'} /> : <Table><thead><tr><th>Address</th><th className="text-right">Opened</th><th>Last time</th><th>Came from</th><th>Probably meant</th><th /></tr></thead><tbody>{list.map((n) => <tr key={n.path}><td className="min-w-48 font-medium break-all">{safe(n.path)}</td><td className="text-right tabular-nums">{num(n.hits)}×</td><td className="whitespace-nowrap">{dateEn(n.last_seen)}</td><td className="break-all">{n.referrer || <span className="text-muted-foreground">Not known</span>}</td><td className="min-w-44">{n.guess ? <><span className="block">{n.guess.title}</span><span className="text-[13px] break-all text-muted-foreground">{safe(n.guess.url)}</span></> : <span className="text-muted-foreground">No similar page</span>}</td><td className="text-right whitespace-nowrap">{tab === 'ignored' ? edit && <Button size="sm" variant="outline" onClick={() => act(n.path, 'restore')}><Undo2 />Put back</Button> : <span className="inline-flex items-center gap-1.5">{data.can_redirect && edit && <RedirectButton path={n.path} guess={n.guess} />}{edit && <Button size="sm" variant="ghost" onClick={() => act(n.path, 'ignore')}><EyeOff />Ignore</Button>}</span>}</td></tr>)}</tbody></Table>}</Card>
    <p className="mt-3 text-[13px] text-muted-foreground">Many of these come from robots looking for weak spots. Ignore them; only addresses real readers use need a redirect.</p>
  </>
}
