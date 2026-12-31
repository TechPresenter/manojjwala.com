'use client'
import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { CircleCheck, CircleDashed, CodeXml, ExternalLink, ListChecks, LoaderCircle, Pencil, Plus, UserRound } from 'lucide-react'
import { ApiError } from '@/lib/client'
import { fail, put, reload, useApi, type FieldDef } from '@/lib/admin'
import { aboutLd } from '@/lib/ld'
import { wide } from '@/lib/seo-text'
import type { Site } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Badge, Card, CardHead, Pills, Skeleton } from '@/components/ui/display'
import { NativeSelect, Textarea } from '@/components/ui/input'
import { useSite } from '../canvas'
import { Loading } from '../content'
import { Field, Row } from '../fields'
import { useWarn } from '../settings'
import { PageTitle } from '../shell'
import { Note, useParam } from './common'
import { Code } from './parts'
import { Panes } from '../panes'

type V = Record<string, unknown>
type Data = { fields: Record<string, FieldDef>; values: V; can_edit: boolean; social: { fields: Record<string, FieldDef>; values: V; can_edit: boolean }; contact: { values: Record<'email' | 'phone' | 'address', string>; can_edit: boolean }; pages: { path: string; title: string; hidden: boolean }[]; topics: string[]; life: { period: string; title: string; body: string | null }[] }
const TABS = [['name', 'Name and work'], ['life', 'Life and career'], ['topics', 'Topics'], ['profiles', 'Profiles and identifiers'], ['contact', 'Contact']] as const
type Tab = typeof TABS[number][0]
const HOME: Record<string, Tab> = { person_since: 'life', person_birthplace: 'life', person_languages: 'life', person_schools: 'life', person_worked: 'life', person_topics: 'topics', person_links: 'profiles', person_ids: 'profiles', person_contact: 'contact' }
const HELP: Record<string, string> = {
  person_names: 'Other spellings and names used in print. The Hindi name under Settings, General is added by itself.', person_image: 'A clear photo of the face. For an organisation: the logo.', person_worked: 'One on each line. Only places that can be proved.', person_schools: 'One on each line, with the town.',
  person_links: 'Pages about the person that are not in the list above: Wikipedia, a publisher, the author page of a newspaper. One address on each line.', person_ids: 'Entries in public registers, such as Wikidata or ISNI. One address on each line. Leave it empty when there is none.', person_birthplace: 'Place, district and state.',
}
const list = (v: unknown, by: RegExp = /\n/) => String(v ?? '').split(by).map((x) => x.trim()).filter(Boolean)

export function Author() {
  const { data, mutate } = useApi<Data>('/admin/seo/author'), site = useSite(), [tab, setTab] = useParam('tab', 'name') as [Tab, (t: string) => void]
  const [draft, setDraft] = useState<V>({}), [links, setLinks] = useState<V>({}), [busy, setBusy] = useState(false), [errors, setErrors] = useState<Record<string, string>>({}), dirty = Object.keys(draft).length + Object.keys(links).length > 0
  useWarn(dirty)
  if (!data) return <Loading />
  const v: V = { ...data.values, ...draft }, social: V = { ...data.social.values, ...links }, locked = !data.can_edit, set = (k: string, x: unknown) => setDraft((d) => ({ ...d, [k]: x }))
  const save = async () => {
    setBusy(true); setErrors({})
    // What is typed while the answer is on its way stays.
    const rest = (sent: V) => (now: V) => Object.fromEntries(Object.entries(now).filter(([k, x]) => !(k in sent) || sent[k] !== x))
    try { mutate(await put<Data>('/admin/seo/author', { values: draft, ...(Object.keys(links).length ? { social: links } : {}) }), { revalidate: false }); setDraft(rest(draft)); setLinks(rest(links)); toast.success('Saved'); await reload('/admin/settings', '/admin/seo', '/public/bootstrap') }
    catch (e) { if (e instanceof ApiError && Object.keys(e.fields).length) { setErrors(e.fields); const first = Object.keys(e.fields)[0]; setTab(data.social.fields[first] ? 'profiles' : HOME[first] ?? 'name') } fail(e) } finally { setBusy(false) }
  }
  const field = (k: string, more: Partial<FieldDef> = {}) => data.fields[k] && <Field key={k} def={{ ...data.fields[k], ...(HELP[k] ? { help: HELP[k] } : {}), ...more }} value={v[k]} error={errors[k]} disabled={locked} compact onChange={(x) => set(k, x)} />
  const about = String(v.person_about ?? ''), page = String(v.person_page ?? ''), topics = list(v.person_topics, /,/), n = wide(about.trim()), one = data.pages.find((p) => p.path === page)
  const wrong = (t: Tab) => Object.keys(errors).some((k) => (data.social.fields[k] ? 'profiles' : HOME[k] ?? 'name') === t)
  return <>
    <PageTitle title="Author profile" text="Who stands behind the website, for Google, Bing and AI assistants">{one && <Button asChild variant="outline"><a href={one.path} target="_blank" rel="noopener"><ExternalLink />Open the profile page</a></Button>}</PageTitle>
    <div className="mb-4"><Pills label="Part of the profile" value={tab} onChange={setTab} items={TABS.map(([key, label]) => ({ key, label, ...(wrong(key) ? { dot: '#b42318' } : {}) }))} /></div>
    <Panes name="seo-author" cols={[1, 1]}>
      <Card><form onSubmit={(e) => { e.preventDefault(); void save() }}><div className="grid gap-5 p-5">
        {tab === 'name' && <>{field('person_schema')}<div className="grid gap-5 sm:grid-cols-2">{field('person_type')}{field('person_name', { placeholder: site?.site.name })}</div>{field('person_names')}{field('person_job', { placeholder: site?.site.tagline, help: 'Empty: the tagline of the website.' })}
          <Row label="About, in a few sentences" error={errors.person_about} help="Facts only, as they also stand on the profile page." extra={<span className={n >= 80 ? 'text-[12.5px] text-[#0c6e46]' : 'text-[12.5px] text-[#9a5b00]'}>{n} letters{n < 80 ? ', a little short' : ''}</span>}>{(id) => <Textarea id={id} lang="hi" rows={4} maxLength={600} disabled={locked} value={about} onChange={(e) => set('person_about', e.target.value)} />}</Row>
          {field('person_image')}
          <Row label="Page about the person" error={errors.person_page} help="Search engines are told that this is the profile page. It should be about this person only.">{(id) => <NativeSelect id={id} disabled={locked} value={page} onChange={(e) => set('person_page', e.target.value)}><option value="">The usual page (/biography)</option>{page && !one && <option value={page}>{page} (does not exist)</option>}{data.pages.map((p) => <option key={p.path} value={p.path}>{p.title} ({p.path})</option>)}</NativeSelect>}</Row></>}
        {tab === 'life' && <><div className="grid gap-5 sm:grid-cols-2">{field('person_since', { placeholder: '1987' })}{field('person_languages')}</div>{field('person_birthplace')}{field('person_schools')}{field('person_worked')}
          {data.life.length > 0 && <details className="rounded-[10px] border"><summary className="cursor-pointer px-4 py-3 text-sm font-medium">What the timeline of the website says</summary><ul className="grid gap-3 border-t px-4 py-3 text-[13.5px]" lang="hi">{data.life.map((x, i) => <li key={i}><span className="font-semibold">{x.period}: {x.title}</span>{x.body && <span className="block text-muted-foreground">{x.body}</span>}</li>)}</ul><p className="border-t px-4 py-2.5 text-[13px]"><Link className="text-primary underline" href="/admin/content/timeline">Change the timeline</Link></p></details>}</>}
        {tab === 'topics' && <><Field def={{ type: 'tags', label: 'Topics the person writes and speaks about', help: 'Five to ten are enough. Choose subjects that really have texts or books on this website.' }} value={topics} error={errors.person_topics} disabled={locked} onChange={(x) => set('person_topics', (x as string[]).join(', '))} />
          {!locked && data.topics.some((t) => !topics.includes(t)) && <div><p className="mb-2 text-sm font-medium">From the categories of the website</p><div className="flex flex-wrap gap-2" lang="hi">{data.topics.filter((t) => !topics.includes(t)).map((t) => <Button key={t} size="sm" variant="outline" onClick={() => set('person_topics', [...topics, t].join(', '))}><Plus />{t}</Button>)}</div></div>}</>}
        {tab === 'profiles' && <><div><h2 className="text-sm font-semibold">Social profiles</h2><p className="mt-0.5 text-[13px] text-muted-foreground">They also appear as signs in the header and footer. Leave out what does not exist.</p></div>{!data.social.can_edit && <p className="text-[13px] text-muted-foreground">Your role can look at these, but not change them.</p>}
          <div className="grid gap-5 sm:grid-cols-2">{Object.entries(data.social.fields).map(([k, d]) => <Field key={k} def={{ ...d, placeholder: 'https://' }} value={social[k]} error={errors[k]} disabled={!data.social.can_edit || locked} onChange={(x) => setLinks((o) => ({ ...o, [k]: x }))} />)}</div>{field('person_links')}{field('person_ids')}</>}
        {tab === 'contact' && <>{field('person_contact', { help: 'Then email address, phone number and postal address stand in the details for search engines too.' })}<dl className="grid gap-x-6 gap-y-3 rounded-[10px] border p-4 text-sm sm:grid-cols-[7rem_1fr]">{([['Email', data.contact.values.email], ['Phone', data.contact.values.phone], ['Address', data.contact.values.address]] as const).map(([l, x]) => <div key={l} className="contents"><dt className="text-muted-foreground max-sm:-mb-2.5">{l}</dt><dd className="whitespace-pre-line [overflow-wrap:anywhere]">{x || <span className="text-muted-foreground">Not given</span>}</dd></div>)}</dl><p className="text-[13px] text-muted-foreground">These are the public contact details of the website.{data.contact.can_edit && <> <Link className="text-primary underline" href="/admin/settings/contact">Change them under Settings</Link></>}</p></>}
      </div>{!locked && <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-3 rounded-b-[14px] border-t bg-card px-5 py-3">{dirty && <span className="text-sm text-muted-foreground">Unsaved changes</span>}<Button type="submit" disabled={!dirty || busy}>{busy && <LoaderCircle className="animate-spin" />}Save</Button></div>}</form></Card>
      <div className="grid gap-5">{!site ? <Card className="p-5"><Skeleton className="h-52" /></Card> : <Read site={site} v={v} social={social} on={!!v.person_schema} />}
        <Complete onOpen={setTab} items={[
          [!!v.person_schema, 'The details are switched on', 'name'], [!!String(v.person_job ?? '').trim(), 'Occupation in your own words', 'name'], [n >= 80, 'A description of at least 80 letters', 'name'], [!!v.person_image, 'A picture', 'name'],
          [!!one && !one.hidden, one?.hidden ? 'A profile page that is not hidden from search engines' : 'A profile page on this website', 'name'], [!!v.person_birthplace || !!v.person_since, 'Birthplace or beginning of the work', 'life'], [list(v.person_schools).length + list(v.person_worked).length > 0, 'Schools or places of work', 'life'],
          [topics.length >= 3, 'At least three topics', 'topics'], [[...Object.values(social), ...list(v.person_links)].some((x) => /^https?:\/\//.test(String(x).trim())), 'At least one profile elsewhere', 'profiles'],
        ]} /></div>
    </Panes></>
}

function Complete({ items, onOpen }: { items: [boolean, string, Tab][]; onOpen: (t: string) => void }) {
  const done = items.filter(([ok]) => ok).length
  return <Card><CardHead icon={ListChecks} tone="green" title="What is there, and what is missing" text={done === items.length ? 'Everything is filled in' : `${done} of ${items.length}. Fill in only what is true`} /><ul className="divide-y">{items.map(([ok, text, tab]) => <li key={text} className="flex min-h-11 items-center gap-3 px-5 py-1.5 text-sm">{ok ? <CircleCheck className="size-[18px] shrink-0 text-[#0c6e46]" aria-hidden /> : <CircleDashed className="size-[18px] shrink-0 text-[#b86a00]" aria-hidden />}<span className="min-w-0 flex-1"><span className="sr-only">{ok ? 'There: ' : 'Missing: '}</span>{text}</span>{!ok && <Button size="sm" variant="ghost" aria-label={`Fill in: ${text}`} onClick={() => { onOpen(tab); scrollTo({ top: 0, behavior: 'smooth' }) }}><Pencil />Fill in</Button>}</li>)}</ul></Card>
}

/** Turns a detail of the structured data back into words, whatever shape it has. */
function words(x: unknown): string[] {
  if (Array.isArray(x)) return x.flatMap(words)
  if (x && typeof x === 'object') { const o = x as V; return words(o.name ?? (o.propertyID ? `${o.propertyID}: ${o.value}` : o.value) ?? [o.streetAddress, o.postalCode].filter(Boolean).join(' ')) }
  return typeof x === 'string' && x ? [x] : typeof x === 'number' ? [String(x)] : []
}
const language = (code: string) => { try { return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? code } catch { return code } }
/** The person as machines see them: made from the same code that stands on the website, before it is saved. */
function Read({ site, v, social, on }: { site: Site; v: V; social: V; on: boolean }) {
  const [show, setShow] = useState(false), origin = location.origin, abs = (p?: string | null) => p ? (/^https?:/.test(p) ? p : origin + p) : undefined
  const ld: V = { '@context': 'https://schema.org', ...aboutLd({ site: site.site, contact: site.contact, social: social as Record<string, string>, seo: { ...site.seo, ...v } as Site['seo'] }, origin, abs) }, text = JSON.stringify(ld, null, 2)
  const since = (ld.hasOccupation as V | undefined)?.startDate, facts: [string, ReactNode][] = ([
    ['Other names', words(ld.alternateName).join(', ')], ['Active since', words(since)[0]], ['Born in', words(ld.birthPlace)[0]], ['Languages', words(ld.knowsLanguage).map(language).join(', ')], ['Studied at', words(ld.alumniOf).join(', ')], ['Profile page', words(ld.mainEntityOfPage)[0]?.replace(origin, '')],
    ['Contact', [...words(ld.email), ...words(ld.telephone), ...words(ld.address)].join(', ')], ['Registers', words(ld.identifier).join(', ')],
  ] as [string, string | undefined][]).filter((f): f is [string, string] => !!f[1])
  return <Card><CardHead icon={UserRound} tone="violet" title="How search engines read it" text={on ? 'Stands on every page, with your changes' : 'Switched off at the moment'} action={<Button size="sm" variant="outline" aria-expanded={show} onClick={() => setShow(!show)}><CodeXml />{show ? 'Hide the code' : 'Show the code'}</Button>} />
    {!on && <div className="px-5 pt-5 [&>*]:mb-0"><Note tone="warn">Search engines get none of this until the first switch is on.</Note></div>}
    <div className="grid gap-4 p-5"><div className="flex items-start gap-4">{typeof ld.image === 'string' ? <img src={ld.image} alt="" className="size-20 shrink-0 rounded-[10px] border object-cover object-top" /> : <span className="grid size-20 shrink-0 place-items-center rounded-[10px] border border-dashed text-muted-foreground"><UserRound className="size-7" aria-hidden /><span className="sr-only">No picture</span></span>}<div className="min-w-0"><p className="text-lg leading-tight font-semibold" lang="hi">{words(ld.name)[0]}</p>{!!ld.jobTitle && <p className="text-sm text-muted-foreground" lang="hi">{words(ld.jobTitle)[0]}</p>}{!!ld.description && <p className="mt-1.5 text-sm" lang="hi">{words(ld.description)[0]}</p>}</div></div>
      <dl className="grid gap-x-5 gap-y-2 text-[13.5px] sm:grid-cols-[7rem_1fr]">{facts.map(([l, x]) => <div key={l} className="contents"><dt className="text-muted-foreground max-sm:-mb-1.5">{l}</dt><dd className="[overflow-wrap:anywhere]" lang="hi">{x}</dd></div>)}</dl>
      {Array.isArray(ld.knowsAbout) && <p className="flex flex-wrap gap-1.5" lang="hi">{words(ld.knowsAbout).map((t) => <Badge key={t}>{t}</Badge>)}</p>}
      {Array.isArray(ld.sameAs) ? <ul className="grid gap-1 text-[13px]">{words(ld.sameAs).map((l) => <li key={l} className="break-all text-muted-foreground">{l}</li>)}</ul> : <p className="text-[13px] text-muted-foreground">No profiles elsewhere yet. They help search engines to tell people of the same name apart.</p>}
      {show && <Code text={text} label="Structured data" />}</div></Card>
}
