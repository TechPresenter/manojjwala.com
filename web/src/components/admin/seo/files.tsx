'use client'
import { useState } from 'react'
import { toast } from 'sonner'
import useSWR from 'swr'
import { Bot, CircleCheck, Copy, ExternalLink, FileSearch, LoaderCircle, Map as MapIcon, RefreshCw } from 'lucide-react'
import { fail, put, reload, useApi, useCan } from '@/lib/admin'
import { robotsText } from '@/lib/robots'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/controls'
import { Card, CardHead, Empty, Pills, Skeleton } from '@/components/ui/display'
import { Textarea } from '@/components/ui/input'
import { useBusy } from '../auth'
import { Loading } from '../content'
import { Field, Row } from '../fields'
import { useWarn, type SettingsGroup } from '../settings'
import { PageTitle } from '../shell'
import { Note, many, num, useParam } from './common'
import { Code, copy } from './parts'
import { Schema } from './schema'
import { Panes } from '../panes'

type V = Record<string, unknown>
/** Only the SEO settings that were changed are sent, so two people do not undo each other's work. */
function useSeo() {
  const { data } = useApi<SettingsGroup[]>('/admin/settings'), g = data?.find((x) => x.name === 'seo'), [draft, setDraft] = useState<V>({}), dirty = Object.keys(draft).length > 0, f = useBusy()
  useWarn(dirty)
  const save = () => f.run(async () => { try { await put('/admin/settings/seo', draft); await reload('/admin/settings', '/admin/seo', '/public/bootstrap'); setDraft({}); toast.success('Saved') } catch (e) { fail(e); throw e } })
  return { g, loading: !data, v: { ...(g?.values ?? {}), ...draft } as V, set: (k: string, x: unknown) => setDraft((d) => ({ ...d, [k]: x })), dirty, busy: f.busy, errors: f.fields, save, can: !!g?.can_edit }
}
type S = ReturnType<typeof useSeo>
const Fields = ({ s, keys }: { s: S; keys: string[] }) => <>{keys.map((k) => s.g!.fields[k] && <Field key={k} def={s.g!.fields[k]} value={s.v[k]} error={s.errors[k]} disabled={!s.can} compact onChange={(x) => s.set(k, x)} />)}</>
const Bottom = ({ s }: { s: S }) => s.can ? <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-3 rounded-b-[14px] border-t bg-card px-5 py-3">{s.dirty && <span className="text-sm text-muted-foreground">Unsaved changes</span>}<Button type="submit" disabled={!s.dirty || s.busy}>{s.busy && <LoaderCircle className="animate-spin" />}Save</Button></div> : null
/** A file of the public website, read the way a visitor gets it. */
const useFile = (path: string) => useSWR(`file:${path}`, async () => { const r = await fetch(path, { cache: 'no-store' }); return { status: r.status, text: await r.text() } }, { revalidateOnFocus: false })
const TABS = [['schema', 'Structured data'], ['robots', 'robots.txt'], ['sitemap', 'Sitemap'], ['llms', 'llms.txt']] as const

export function Files() {
  const [tab, setTab] = useParam('tab', 'schema'), s = useSeo()
  if (s.loading) return <Loading />
  if (!s.g) return <Empty title="Your role cannot open these settings" />
  return <><PageTitle title="Schema and files" text="What machines read: structured data, rules for robots and the list of pages" /><div className="mb-4"><Pills label="File" value={tab} onChange={setTab} items={TABS.map(([key, label]) => ({ key, label }))} /></div>{tab === 'robots' ? <Robots s={s} /> : tab === 'sitemap' ? <Sitemap s={s} /> : tab === 'llms' ? <Guide s={s} /> : <Schema seo={s.v} />}</>
}

function Robots({ s }: { s: S }) {
  const origin = typeof location === 'undefined' ? '' : location.origin, seo = { indexing: !!s.v.indexing, robots_extra: String(s.v.robots_extra ?? ''), block_ai: !!s.v.block_ai }
  return <>{!seo.indexing && <Note tone="bad">With this setting, no page of the website appears in Google.</Note>}<Panes name="seo-files" cols={[1, 1]}><Card><form onSubmit={(e) => { e.preventDefault(); void s.save() }}><CardHead icon={Bot} title="Rules for robots" text="Good robots follow them; bad ones are stopped under Security" /><div className="grid gap-5 p-5"><Fields s={s} keys={['indexing', 'block_ai']} /><p className="-mt-3 text-[13px] text-muted-foreground">Google, Bing and AI search may still show and link your pages.</p><Row label="Own rules" help="Added after the rules above. One rule on each line, such as Disallow: /old-page">{(id) => <Textarea id={id} rows={5} spellCheck={false} className="font-mono !text-[13px]" value={seo.robots_extra} disabled={!s.can} onChange={(e) => s.set('robots_extra', e.target.value)} />}</Row></div><Bottom s={s} /></form></Card>
    <Card><CardHead icon={FileSearch} tone="violet" title="The file" text={s.dirty ? 'As it will be after saving' : 'As robots get it'} action={<Button asChild size="sm" variant="outline"><a href="/robots.txt" target="_blank" rel="noopener"><ExternalLink />Open</a></Button>} /><div className="p-5"><Code text={robotsText(seo, origin)} label="robots.txt" /></div></Card></Panes></>
}

function Sitemap({ s }: { s: S }) {
  const meta = useApi<{ kinds: Record<string, string>; items: { type: string; url: string; seo: { noindex: boolean } }[] }>('/admin/seo/meta').data, file = useFile('/sitemap.xml'), can = useCan()('seo.edit'), skip = Array.isArray(s.v.sitemap_skip) ? s.v.sitemap_skip as string[] : []
  const count = file.data ? (file.data.text.match(/<loc>/g) ?? []).length : null, address = (typeof location === 'undefined' ? '' : location.origin) + '/sitemap.xml'
  const kinds = meta ? Object.entries(meta.kinds).map(([k, l]) => ({ k, l, n: meta.items.filter((i) => i.type === k && !i.seo.noindex).length })).filter((x) => x.n || skip.includes(x.k)) : null
  return <Panes name="seo-files-2" cols={[1, 1]}><Card><form onSubmit={(e) => { e.preventDefault(); void s.save().then(() => file.mutate()).catch(() => {}) }}><CardHead icon={MapIcon} title="What stands in it" text="New pages are added by themselves, hidden ones are left out" />{!kinds ? <div className="p-5"><Skeleton className="h-40" /></div> : <ul className="divide-y">{kinds.map(({ k, l, n }) => <li key={k}><label className="flex items-center gap-3 px-5 py-3 text-sm"><Switch checked={!skip.includes(k)} disabled={!s.can} onCheckedChange={(on) => s.set('sitemap_skip', on ? skip.filter((x) => x !== k) : [...skip, k])} /><span className="flex-1 font-medium">{l}</span><span className="text-muted-foreground tabular-nums">{many(n, 'page')}</span></label></li>)}</ul>}<Bottom s={s} /></form></Card>
    <Card><CardHead icon={CircleCheck} tone="green" title="The file" text={count === null ? 'Reading' : file.data!.status === 200 ? `${many(count, 'address', 'addresses')} at the moment` : 'It does not open'} action={<Button size="sm" variant="ghost" onClick={() => file.mutate()}><RefreshCw />Read again</Button>} /><div className="grid gap-4 p-5 text-sm"><div className="flex flex-wrap items-center gap-2"><code className="min-w-0 flex-1 basis-56 rounded-[8px] bg-muted px-3 py-2 break-all">{address}</code><Button variant="outline" onClick={() => copy(address)}><Copy />Copy</Button><Button asChild variant="outline"><a href="/sitemap.xml" target="_blank" rel="noopener"><ExternalLink />Open</a></Button></div><p className="text-muted-foreground">Tell Google once: in <a className="text-primary underline" href="https://search.google.com/search-console/sitemaps" target="_blank" rel="noopener">Search Console, Sitemaps</a>, enter this address and press Submit. Bing has the same page in its Webmaster Tools. Both read it again by themselves.</p>{count !== null && meta && <p className="text-muted-foreground">{num(meta.items.filter((i) => i.seo.noindex).length)} pages are hidden from search engines and do not stand in it.</p>}{!can && <p>Your role can only look.</p>}</div></Card></Panes>
}

function Guide({ s }: { s: S }) {
  const file = useFile('/llms.txt'), on = !!(s.v.llms ?? true)
  return <Panes name="seo-files-3" cols={[1, 1]}><Card><form onSubmit={(e) => { e.preventDefault(); void s.save().then(() => file.mutate()).catch(() => {}) }}><CardHead icon={Bot} title="Guide for AI assistants" text="A short list of your texts and books in plain text" /><div className="grid gap-5 p-5"><Fields s={s} keys={['llms', 'llms_intro']} /><p className="text-[13px] text-muted-foreground">Some assistants read this file, Google does not. The list of books, articles, news and recordings is made by itself.</p></div><Bottom s={s} /></form></Card>
    <Card><CardHead icon={FileSearch} tone="violet" title="The file" text={s.dirty ? 'Before your changes' : on ? 'As assistants get it' : 'Switched off'} action={<Button asChild size="sm" variant="outline"><a href="/llms.txt" target="_blank" rel="noopener"><ExternalLink />Open</a></Button>} /><div className="p-5">{!file.data ? <Skeleton className="h-64" /> : file.data.status !== 200 ? <Empty title="The file is switched off" text="Its address answers “not found”." /> : <Code text={file.data.text} label="llms.txt" />}</div></Card></Panes>
}
