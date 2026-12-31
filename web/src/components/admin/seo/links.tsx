'use client'
import Link from 'next/link'
import { useState } from 'react'
import { CircleCheck, Link2, Pencil, Search } from 'lucide-react'
import { useApi } from '@/lib/admin'
import { dateEn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge, Card, Empty, Pills, Table } from '@/components/ui/display'
import { Input } from '@/components/ui/input'
import { Loading } from '../content'
import { PageTitle } from '../shell'
import { Note, PageCell, many, num, useParam } from './common'

type Place = { title: string; url: string; edit: string | null; words: string; text: string }
type Item = { path: string; title: string; type: string; edit: string | null; links: number | null; clicks: number | null; places: Place[] }

export function Links() {
  const { data, error } = useApi<{ audit: string | null; items: Item[] }>('/admin/seo/links')
  if (error) return <><PageTitle title="Links" /><Note tone="warn">{error.message}</Note></>
  if (!data) return <Loading />
  return <><PageTitle title="Links" text="Links between your own pages" /><PageLinks {...data} /></>
}
function PageLinks({ audit, items }: { audit: string | null; items: Item[] }) {
  const [q, setQ] = useState(''), [only, setOnly] = useParam('show', 'few'), [open, setOpen] = useState(''), few = items.filter((i) => i.links !== null && i.links < 3), hints = items.filter((i) => i.places.length)
  const list = (only === 'few' && audit ? few : only === 'hints' ? hints : items).filter((i) => !q || `${i.title} ${i.path}`.toLowerCase().includes(q.toLowerCase()))
  return <>{!audit && <Note>The number of links is known after the first <Link className="font-semibold underline" href="/admin/seo/audit">site audit</Link>. Suggestions already work.</Note>}
    <Card><div className="flex flex-wrap items-center justify-between gap-3 border-b p-4"><Pills label="Which pages" value={only} onChange={setOnly} items={[...(audit ? [{ key: 'few', label: 'Fewer than 3 links', count: few.length }] : []), { key: 'hints', label: 'With suggestions', count: hints.length }, { key: 'all', label: 'All', count: items.length }]} /><div className="relative min-w-48 max-sm:w-full"><Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" aria-hidden /><Input type="search" className="pl-9" aria-label="Find a page" placeholder="Find a page" value={q} onChange={(e) => setQ(e.target.value)} /></div></div>
      {!list.length ? <Empty icon={<CircleCheck />} title={only === 'hints' ? 'No suggestions' : 'No pages like this'} text={only === 'hints' ? 'No text mentions the name of another page without linking to it.' : undefined} /> : <Table><thead><tr><th>Page</th><th className="text-right">Links to it</th><th className="text-right">Clicks from home</th><th>Good places for a link</th></tr></thead><tbody>{list.map((i) => <tr key={i.path} className="align-top"><td className="min-w-56"><PageCell title={i.title} path={i.path} /></td><td className="text-right tabular-nums">{i.links === null ? '–' : num(i.links)}{i.links === 0 && <Badge tone="bad" className="ml-2">None</Badge>}</td><td className="text-right tabular-nums">{i.clicks ?? (audit ? <span className="text-[13px] text-muted-foreground">Not reachable</span> : '–')}</td><td className="min-w-72">{!i.places.length ? <span className="text-[13px] text-muted-foreground">{i.type === 'pages' ? 'Add it to the menu, the footer or a text' : 'No text mentions it. Link to it from a page on the same subject.'}</span> : <><button type="button" aria-expanded={open === i.path} onClick={() => setOpen(open === i.path ? '' : i.path)} className="flex cursor-pointer items-center gap-1.5 text-sm font-medium text-primary hover:underline"><Link2 className="size-4" aria-hidden />{many(i.places.length, 'text')} {i.places.length === 1 ? 'mentions' : 'mention'} it</button>{open === i.path && <ul className="mt-2 grid gap-2">{i.places.map((p) => <li key={p.url} className="rounded-[10px] border bg-card p-3 text-[13px]"><span className="flex items-start justify-between gap-3"><span className="font-medium">{p.title}</span>{p.edit && <Button asChild size="sm" variant="outline"><Link href={p.edit}><Pencil />Edit</Link></Button>}</span><Quote text={p.text} words={p.words} /></li>)}</ul>}</>}</td></tr>)}</tbody></Table>}</Card>{audit && <p className="mt-3 text-[13px] text-muted-foreground">Counted in the check of {dateEn(audit, true)}. Menus and the footer count as one link from each page.</p>}</>
}
const Quote = ({ text, words }: { text: string; words: string }) => { const at = text.indexOf(words); return <p className="mt-1 text-muted-foreground" lang="hi">{at < 0 ? text : <>{text.slice(0, at)}<mark className="rounded bg-[#ffe7c2] px-0.5 text-foreground">{words}</mark>{text.slice(at + words.length)}</>}</p> }
