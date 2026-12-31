'use client'
import Link from 'next/link'
import { useRef, useState } from 'react'
import { ArrowRight, Braces, ClipboardPaste, FileSearch, LoaderCircle, Plus, Trash2, UserRoundPen, WandSparkles } from 'lucide-react'
import { fail, post, useApi } from '@/lib/admin'
import type { Site } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Badge, Card, CardHead } from '@/components/ui/display'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { useSite } from '../canvas'
import { Row } from '../fields'
import { Segments } from '../preview'
import { PagePick, safe } from './common'
import { Code, LdResult, type Checked } from './parts'
import { Panes } from '../panes'

type V = Record<string, unknown>
type Entry = { type: string; title: string; url: string; edit: string; shown_description: string; image: string | null }
const PER = 'https://schema.org'

export function Schema({ seo }: { seo: V }) {
  const entries = useApi<{ items: Entry[] }>('/admin/seo/meta').data?.items ?? [], site = useSite(), box = useRef<HTMLDivElement>(null)
  const [code, setCode] = useState(''), [asked, setAsked] = useState(0)
  return <Panes name="seo-schema" cols={[1, 1]}>
    <div className="grid min-w-0 gap-5" ref={box}><Check key={asked} entries={entries} start={code} /><Card className="flex flex-wrap items-center gap-4 p-5"><span className="grid size-11 shrink-0 place-items-center rounded-[11px] bg-(--soft) text-(--soft-ink)"><UserRoundPen className="size-5" aria-hidden /></span><div className="min-w-0 flex-1 basis-48"><p className="flex flex-wrap items-center gap-2 font-semibold">{String(seo.person_name || site?.site.name || 'The author')}<Badge tone={seo.person_schema ? 'good' : 'warn'}>{seo.person_schema ? 'On every page' : 'Switched off'}</Badge></p><p className="text-[13px] text-muted-foreground">Who stands behind the website: name, work, picture and other profiles</p></div><Button asChild variant="outline"><Link href="/admin/seo/author">Author profile<ArrowRight /></Link></Button></Card></div>
    <Make entries={entries} site={site} onCheck={(text) => { setCode(text); setAsked(asked + 1); box.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }} />
  </Panes>
}

/** Checks pasted code, or what stands on one public page of this website. Pages of other websites are never opened. */
function Check({ entries, start }: { entries: Entry[]; start: string }) {
  const [from, setFrom] = useState<'paste' | 'page'>('paste'), [code, setCode] = useState(start), [path, setPath] = useState('/'), [busy, setBusy] = useState(false), [found, setFound] = useState<Checked[] | null>(null), [bad, setBad] = useState('')
  const run = async (work: () => Promise<Checked[]>) => { setBusy(true); setFound(null); setBad(''); try { setFound(await work()) } catch (e) { fail(e) } finally { setBusy(false) } }
  const read = async () => {
    let to: URL
    try { to = new URL(path.trim(), location.origin) } catch { return setBad('This is not an address.') }
    if (to.origin !== location.origin || /^\/(?:\/|(?:admin|api)(?:\/|$))/.test(to.pathname)) return setBad('Only public pages of this website can be read here. For another website, open its page, copy the code and paste it.')
    await run(async () => {
      const r = await fetch(to.href, { cache: 'no-store', credentials: 'omit' })
      if (!r.ok) throw new Error(r.status === 404 ? 'There is no page at this address.' : 'This page does not open.')
      const blocks = [...new DOMParser().parseFromString(await r.text(), 'text/html').querySelectorAll('script[type="application/ld+json"]')].map((e) => e.textContent ?? '')
      return blocks.length ? post<Checked[]>('/admin/seo/check-ld', { blocks }) : []
    })
  }
  return <Card><CardHead icon={FileSearch} tone="green" title="Check structured data" text="By the rules Google publishes" action={<Segments label="Where the code is" value={from} onChange={(x) => { setFrom(x); setFound(null); setBad('') }} items={[['paste', 'Paste', ClipboardPaste], ['page', 'From a page', FileSearch]]} />} /><div className="p-5">
    {from === 'paste' ? <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); void run(() => post<Checked[]>('/admin/seo/check-ld', { code })) }}><Row label="Code, with or without its script tags">{(id) => <Textarea id={id} rows={9} spellCheck={false} className="font-mono !text-[13px]" placeholder={'{\n  "@context": "https://schema.org",\n  "@type": "Person"\n}'} value={code} onChange={(e) => { setCode(e.target.value); setFound(null) }} />}</Row><div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy || !code.trim()}>{busy ? <LoaderCircle className="animate-spin" /> : <FileSearch />}Check</Button>{!!code && <Button variant="ghost" onClick={() => { setCode(''); setFound(null) }}>Clear</Button>}</div></form>
      : <form onSubmit={(e) => { e.preventDefault(); void read() }}><Row label="Page of this website" error={bad}>{() => <div className="flex gap-2"><PagePick pages={entries.map((i) => ({ path: i.url, title: i.title }))} value={path} onChange={(x) => { setPath(x); setBad('') }} label="Page of this website" className="flex-1" /><Button type="submit" disabled={busy || !path.trim()}>{busy ? <LoaderCircle className="animate-spin" /> : <FileSearch />}Read</Button></div>}</Row></form>}
    {found && (!found.length ? <p className="mt-4 text-sm text-muted-foreground" role="status">{from === 'page' ? 'This page has no structured data.' : 'There is no structured data in this text. Look for a script of the type application/ld+json.'}</p> : <ul className="mt-4 grid gap-3" aria-label="Result">{found.map((x, i) => <li key={i}><LdResult x={x} open={from === 'paste' && found.length === 1} /></li>)}</ul>)}
    <p className="mt-4 text-[13px] text-muted-foreground">Once the website is online: <a className="text-primary underline" href="https://search.google.com/test/rich-results" target="_blank" rel="noopener">Google’s own test</a>.</p></div></Card>
}

/* ---------- Making code from fields ---------- */

type Kind = 'text' | 'area' | 'time' | 'day' | 'number' | 'lines'
type Part = [key: string, label: string, kind: Kind, need?: boolean, help?: string]
type Recipe = { label: string; help?: string; parts: Part[]; rows?: { label: string; one: [string, string]; two: [string, string] }; /** What a chosen page fills in. */ from: Record<string, 'title' | 'url' | 'image' | 'text' | 'person' | 'home'>; build: (v: V, rows: [string, string][]) => V }
const text = (x: unknown) => String(x ?? '').trim() || undefined
/** The time field gives an Indian time without its zone. */
const time = (x: unknown) => text(x) && `${text(x)}:00+05:30`
const lines = (x: unknown) => { const all = String(x ?? '').split('\n').map((l) => l.trim()).filter(Boolean); return all.length ? all : undefined }
const person = (name: unknown, url?: unknown) => text(name) ? { '@type': 'Person', name: text(name), url: text(url) } : undefined
const RECIPES: Record<string, Recipe> = {
  Person: { label: 'Person', from: { url: 'url', name: 'person' }, parts: [['name', 'Name', 'text', true], ['alternateName', 'Other names, one on each line', 'lines'], ['jobTitle', 'Occupation', 'text'], ['description', 'About', 'area'], ['url', 'Page about the person', 'text'], ['image', 'Picture', 'text'], ['sameAs', 'Profiles elsewhere, one address on each line', 'lines']], build: (v) => ({ name: text(v.name), alternateName: lines(v.alternateName), jobTitle: text(v.jobTitle), description: text(v.description), url: text(v.url), image: text(v.image), sameAs: lines(v.sameAs) }) },
  Book: { label: 'Book', from: { name: 'title', url: 'url', image: 'image', description: 'text', author: 'person' }, parts: [['name', 'Title', 'text', true], ['author', 'Author', 'text', true], ['description', 'About the book', 'area'], ['isbn', 'ISBN', 'text', false, 'Only when it is printed in the book.'], ['publisher', 'Publisher', 'text'], ['inLanguage', 'Language code', 'text', false, 'hi for Hindi, en for English.'], ['numberOfPages', 'Pages', 'number'], ['url', 'Page of the book', 'text'], ['image', 'Cover', 'text']], build: (v) => ({ name: text(v.name), author: person(v.author), description: text(v.description), isbn: text(v.isbn), publisher: text(v.publisher) ? { '@type': 'Organization', name: text(v.publisher) } : undefined, inLanguage: text(v.inLanguage), numberOfPages: Number(v.numberOfPages) || undefined, url: text(v.url), image: text(v.image) }) },
  Article: { label: 'Article', from: { headline: 'title', url: 'url', image: 'image', description: 'text', author: 'person', authorUrl: 'home' }, parts: [['headline', 'Heading', 'text', true], ['author', 'Author', 'text', true], ['authorUrl', 'Page about the author', 'text'], ['datePublished', 'Published', 'time', true], ['dateModified', 'Changed', 'time'], ['image', 'Picture', 'text', true, 'At least 1200 pixels wide.'], ['description', 'Short text', 'area'], ['url', 'Page of the article', 'text']], build: (v) => ({ headline: text(v.headline), author: person(v.author, v.authorUrl), datePublished: time(v.datePublished), dateModified: time(v.dateModified), image: text(v.image), description: text(v.description), url: text(v.url) }) },
  Event: { label: 'Event', from: { name: 'title', url: 'url', image: 'image', description: 'text' }, parts: [['name', 'Name', 'text', true], ['startDate', 'Begins', 'time', true], ['endDate', 'Ends', 'time'], ['place', 'Place', 'text', true, 'Name of the hall or institution.'], ['address', 'Town and address', 'text', true], ['organizer', 'Organised by', 'text'], ['description', 'What happens there', 'area'], ['url', 'Page of the event', 'text'], ['image', 'Picture', 'text']], build: (v) => ({ name: text(v.name), startDate: time(v.startDate), endDate: time(v.endDate), eventStatus: `${PER}/EventScheduled`, eventAttendanceMode: `${PER}/OfflineEventAttendanceMode`, location: text(v.place) || text(v.address) ? { '@type': 'Place', name: text(v.place), address: text(v.address) } : undefined, organizer: text(v.organizer) ? { '@type': 'Organization', name: text(v.organizer) } : undefined, description: text(v.description), url: text(v.url), image: text(v.image) }) },
  FAQPage: { label: 'Questions and answers', help: 'The same questions and answers have to stand on the page. Google stopped showing them in its results in 2026; other search engines still read them.', from: {}, parts: [], rows: { label: 'Question', one: ['Question', 'text'], two: ['Answer', 'area'] }, build: (_, rows) => ({ mainEntity: rows.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }) },
  VideoObject: { label: 'Video', from: { name: 'title', url: 'url', thumbnailUrl: 'image', description: 'text' }, parts: [['name', 'Title', 'text', true], ['description', 'What it is about', 'area'], ['thumbnailUrl', 'Preview picture', 'text', true], ['uploadDate', 'Published', 'time', true], ['minutes', 'Length in minutes', 'number'], ['embedUrl', 'Address of the player', 'text', false, 'Such as https://www.youtube.com/embed/…'], ['url', 'Page of the video', 'text']], build: (v) => ({ name: text(v.name), description: text(v.description), thumbnailUrl: text(v.thumbnailUrl), uploadDate: time(v.uploadDate), duration: Number(v.minutes) > 0 ? `PT${Math.round(Number(v.minutes))}M` : undefined, embedUrl: text(v.embedUrl), url: text(v.url) }) },
  BreadcrumbList: { label: 'Breadcrumb', help: 'The way from the home page to this page, step by step.', from: {}, parts: [], rows: { label: 'Step', one: ['Name', 'text'], two: ['Address', 'text'] }, build: (_, rows) => ({ itemListElement: rows.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item: item || undefined })) }) },
}
const whole = (path: string) => /^https?:/i.test(path) ? path : location.origin + path

function Make({ entries, site, onCheck }: { entries: Entry[]; site?: Site; onCheck: (code: string) => void }) {
  const [kind, setKind] = useState('Person'), [v, setV] = useState<V>({}), [rows, setRows] = useState<[string, string][]>([['', '']]), [path, setPath] = useState('')
  const r = RECIPES[kind], page = entries.find((e) => e.url === path), author = site?.seo.person_name || site?.site.name || ''
  const pick = (to: string, k = kind) => {
    setPath(to); const e = entries.find((x) => x.url === to); if (!e) return
    const know = { title: e.title, url: whole(e.url), image: e.image ? whole(e.image) : '', text: e.shown_description, person: author, home: site ? whole(site.seo.person_page || '/biography') : '' }
    setV((o) => ({ ...o, ...Object.fromEntries(Object.entries(RECIPES[k].from).map(([key, what]) => [key, know[what]])) }))
    if (k === 'BreadcrumbList') { const up = '/' + e.url.split('/')[1], list = entries.find((x) => x.url === up); setRows([['Home', whole('/')], ...(list && list.url !== e.url ? [[list.title, whole(list.url)]] : []), ...(e.url === '/' ? [] : [[e.title, whole(e.url)]])] as [string, string][]) }
  }
  const choose = (k: string) => { setKind(k); setV({}); setRows([['', '']]); if (page) pick(path, k) }
  const full = rows.filter((x) => x[0].trim()).map(([a, b]) => [a.trim(), b.trim()] as [string, string]), missing = r.rows ? (full.length ? [] : [r.rows.label]) : r.parts.filter(([k, , , need]) => need && !text(v[k])).map(([, l]) => l)
  const code = JSON.stringify({ '@context': PER, '@type': kind, ...r.build(v, full) }, null, 2)
  const input = ([k, , type]: Part, id: string) => { const all = { id, value: String(v[k] ?? ''), onChange: (e: { target: { value: string } }) => setV((o) => ({ ...o, [k]: e.target.value })) }; return type === 'area' || type === 'lines' ? <Textarea {...all} rows={3} lang="hi" /> : <Input {...all} type={type === 'time' ? 'datetime-local' : type === 'number' ? 'number' : 'text'} min={type === 'number' ? 1 : undefined} lang="hi" /> }
  return <Card><CardHead icon={WandSparkles} tone="violet" title="Make structured data" text="Fill in what is true, copy the code" /><div className="grid gap-5 p-5">
    <div className="grid gap-4 sm:grid-cols-2"><Row label="What is it?">{(id) => <NativeSelect id={id} value={kind} onChange={(e) => choose(e.target.value)}>{Object.entries(RECIPES).map(([k, x]) => <option key={k} value={k}>{x.label}</option>)}</NativeSelect>}</Row><Row label="Take the details from a page">{() => <PagePick pages={entries.map((i) => ({ path: i.url, title: i.title }))} value={path} onChange={pick} label="Take the details from a page" placeholder="/books/…" />}</Row></div>
    {r.help && <p className="-mt-1 text-[13px] text-muted-foreground">{r.help}</p>}
    {r.parts.length > 0 && <div className="grid gap-4 sm:grid-cols-2">{r.parts.map((p) => <div key={kind + p[0]} className={p[2] === 'area' || p[2] === 'lines' ? 'sm:col-span-2' : ''}><Row label={p[1]} required={p[3]} help={p[4]}>{(id) => input(p, id)}</Row></div>)}</div>}
    {r.rows && <div className="grid gap-3">{rows.map((x, i) => { const set = (at: 0 | 1, to: string) => setRows(rows.map((y, j) => j === i ? (at ? [y[0], to] : [to, y[1]]) : y)); return <div key={i} className="flex gap-2 rounded-[10px] border p-3"><div className="grid min-w-0 flex-1 gap-2"><Input lang="hi" aria-label={`${r.rows!.one[0]} ${i + 1}`} placeholder={r.rows!.one[0]} value={x[0]} onChange={(e) => set(0, e.target.value)} />{r.rows!.two[1] === 'area' ? <Textarea lang="hi" rows={2} aria-label={`${r.rows!.two[0]} ${i + 1}`} placeholder={r.rows!.two[0]} value={x[1]} onChange={(e) => set(1, e.target.value)} /> : <Input aria-label={`${r.rows!.two[0]} ${i + 1}`} placeholder="https://" value={x[1]} onChange={(e) => set(1, e.target.value)} />}</div><Button size="icon-sm" variant="ghost" aria-label={`Remove ${r.rows!.label.toLowerCase()} ${i + 1}`} disabled={rows.length < 2} onClick={() => setRows(rows.filter((_, j) => j !== i))}><Trash2 /></Button></div> })}<Button size="sm" variant="outline" className="justify-self-start" onClick={() => setRows([...rows, ['', '']])}><Plus />Add {r.rows.label.toLowerCase()}</Button></div>}
    {missing.length > 0 && <p className="text-[13px] text-[#6b3f00]">Still needed: {missing.join(', ')}.</p>}
    <Code text={code} label="Code" />
    <div className="flex flex-wrap items-center gap-2"><Button variant="outline" onClick={() => onCheck(code)}><FileSearch />Check it</Button>{page && <Button asChild variant="ghost"><Link href={page.edit}><Braces />Open the editor of {safe(page.url)}</Link></Button>}</div>
    <p className="text-[13px] text-muted-foreground">To put it on a page: open the page, SEO, For specialists, and paste it into “Own structured data”. The website already describes its articles, books, events, videos and the way to each page by itself, so own code is needed only for something else.</p></div></Card>
}
