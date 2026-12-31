'use client'
import Link from 'next/link'
import { useId, useState, type ReactNode } from 'react'
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ChevronDown, Copy, GripVertical, ImagePlus, Laptop, Plus, Share2, Smartphone, Trash2, X } from 'lucide-react'
import type { LinkButton, Seo } from '@/lib/types'
import { fail, post, useApi, useCan, type FieldDef, type Listing } from '@/lib/admin'
import { SCHEMA_TYPES } from '@/lib/ld'
import { STATES } from '@/lib/states'
import { cn } from '@/lib/utils'
import { ICONS, Icon } from '@/components/icon'
import { Button } from '@/components/ui/button'
import { Checkbox, Switch } from '@/components/ui/controls'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/overlay'
import { Fold } from './kit'
import { FileField, ImageField, MediaDialog, Thumb } from './media'
import { PhoneInput } from './phone'
import { GoogleLook, Segments, ShareLook, useShown } from './preview'
import { RichText } from './richtext'
import { FocusChecks, LdResult, Room, useOpened, type Checked } from './seo/parts'

type V = Record<string, unknown>
export type FieldProps = { def: FieldDef; value: unknown; onChange: (v: unknown) => void; error?: string; disabled?: boolean; name?: string; compact?: boolean; siteUrl?: string }

/** Drag handle list used by repeaters, menus, footers and galleries. */
export function useDrag(count: number, move: (from: number, to: number) => void, prefix: string) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))
  const ids = Array.from({ length: count }, (_, i) => `${prefix}${i}`)
  const onDragEnd = ({ active, over }: DragEndEvent) => { if (over && active.id !== over.id) move(ids.indexOf(String(active.id)), ids.indexOf(String(over.id))) }
  return { sensors, ids, onDragEnd }
}
export function SortRow({ id, children, className, disabled }: { id: string; children: (handle: ReactNode) => ReactNode; className?: string; disabled?: boolean }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id, disabled })
  const handle = disabled ? null : <button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label="Drag to reorder" className="grid size-7 shrink-0 cursor-grab touch-none place-items-center rounded text-muted-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"><GripVertical className="size-4" /></button>
  return <div ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} className={cn(className, isDragging && 'relative z-10 shadow-lg')}>{children(handle)}</div>
}

export function Repeater({ fields, value, onChange, disabled, itemLabel, addLabel = 'Add', max = 60 }: { fields: Record<string, FieldDef>; value: unknown; onChange: (v: V[]) => void; disabled?: boolean; itemLabel?: string; addLabel?: string; max?: number }) {
  const rows = Array.isArray(value) ? value as V[] : [], prefix = useId(), [open, setOpen] = useState<number | null>(null)
  const { sensors, ids, onDragEnd } = useDrag(rows.length, (a, b) => { onChange(arrayMove(rows, a, b)); setOpen(null) }, prefix)
  const key = itemLabel ?? (fields.label ? 'label' : Object.keys(fields)[0])
  const flat = Object.keys(fields).length <= 2 && Object.values(fields).every((f) => ['text', 'url'].includes(f.type))
  const blank = () => Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, f.default ?? (f.type === 'bool' ? false : f.type === 'select' ? Object.keys(f.options ?? {})[0] ?? '' : '')]))
  return (
    <div>
      <DndContext id={prefix} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}><SortableContext items={ids} strategy={verticalListSortingStrategy}><div className="space-y-1.5">
        {rows.map((row, i) => <SortRow key={ids[i]} id={ids[i]} disabled={disabled} className="rounded-md border bg-card">{(handle) => { const set = (k: string, v: unknown) => onChange(rows.map((r, j) => j === i ? { ...r, [k]: v } : r)); const drop = !disabled && <Button size="icon-sm" variant="ghost" aria-label="Remove" onClick={() => { onChange(rows.filter((_, j) => j !== i)); setOpen(null) }}><Trash2 /></Button>
          return flat ? <div className="flex items-center gap-1.5 p-1.5">{handle}{Object.entries(fields).map(([k, f]) => <Input key={k} value={String(row[k] ?? '')} disabled={disabled} aria-label={f.label} placeholder={f.label} onChange={(e) => set(k, e.target.value)} className="h-8 min-w-0 flex-1" />)}{drop}</div>
            : <><div className="flex items-center gap-1 p-1.5">{handle}<button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)} className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 rounded px-1.5 py-1 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="truncate">{String(row[key] ?? '') || <span className="text-muted-foreground">Untitled</span>}</span><ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', open === i && 'rotate-180')} /></button>{!disabled && <Button size="icon-sm" variant="ghost" aria-label="Duplicate" onClick={() => onChange([...rows.slice(0, i + 1), { ...row }, ...rows.slice(i + 1)])}><Copy /></Button>}{drop}</div>{open === i && <div className="grid gap-4 border-t p-3">{Object.entries(fields).map(([k, f]) => <Field key={k} def={f} value={row[k]} onChange={(v) => set(k, v)} disabled={disabled} compact />)}</div>}</> }}</SortRow>)}
      </div></SortableContext></DndContext>
      {!disabled && rows.length < max && <Button size="sm" variant="outline" className={rows.length ? 'mt-2' : ''} onClick={() => { onChange([...rows, blank()]); setOpen(rows.length) }}><Plus />{addLabel}</Button>}
    </div>
  )
}
const BUTTON_FIELDS: Record<string, FieldDef> = { label: { type: 'text', label: 'Text' }, url: { type: 'url', label: 'Link' }, style: { type: 'select', label: 'Style', options: { flame: 'Orange', navy: 'Navy', outline: 'Outline', link: 'Text link' }, default: 'flame' }, icon: { type: 'icon', label: 'Icon' } }

function Gallery({ value, onChange, disabled }: { value: unknown; onChange: (v: string[]) => void; disabled?: boolean }) {
  const list = Array.isArray(value) ? value as string[] : [], prefix = useId(), [open, setOpen] = useState(false)
  const { sensors, ids, onDragEnd } = useDrag(list.length, (a, b) => onChange(arrayMove(list, a, b)), prefix)
  return <div><DndContext id={prefix} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}><SortableContext items={ids} strategy={rectSortingStrategy}><div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{list.map((src, i) => <SortRow key={ids[i]} id={ids[i]} disabled={disabled} className="relative overflow-hidden rounded-md border bg-muted">{(handle) => <><Thumb src={src} className="aspect-square w-full object-cover" /><span className="absolute inset-x-1 top-1 flex justify-between [&_button]:bg-card/90">{handle}{!disabled && <Button size="icon-sm" variant="ghost" className="size-7" aria-label="Remove image" onClick={() => onChange(list.filter((_, j) => j !== i))}><X /></Button>}</span></>}</SortRow>)}</div></SortableContext></DndContext>{!disabled && <Button size="sm" variant="outline" className={list.length ? 'mt-2' : ''} onClick={() => setOpen(true)}><ImagePlus />Add images</Button>}{open && <MediaDialog kind="image" multiple onClose={() => setOpen(false)} onChoose={(f) => onChange([...list, ...f.map((x) => x.url).filter((u) => !list.includes(u))])} />}</div>
}
function Tags({ id, value, onChange, disabled }: { id: string; value: unknown; onChange: (v: string[]) => void; disabled?: boolean }) {
  const list = Array.isArray(value) ? value as string[] : [], [text, setText] = useState('')
  const add = () => { const v = text.split(',').map((t) => t.trim()).filter((t) => t && !list.includes(t)); if (v.length) onChange([...list, ...v]); setText('') }
  return <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-input bg-card p-1.5 focus-within:ring-[3px] focus-within:ring-ring/40">{list.map((t) => <span key={t} className="inline-flex items-center gap-1 rounded bg-secondary px-2 py-0.5 text-sm">{t}{!disabled && <button type="button" aria-label={`Remove ${t}`} className="cursor-pointer" onClick={() => onChange(list.filter((x) => x !== t))}><X className="size-3.5" /></button>}</span>)}<input id={id} value={text} disabled={disabled} onChange={(e) => setText(e.target.value)} onBlur={add} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add() } if (e.key === 'Backspace' && !text && list.length) onChange(list.slice(0, -1)) }} className="min-w-24 flex-1 bg-transparent px-1.5 py-0.5 text-sm outline-none" placeholder={list.length ? '' : 'Type and press Enter'} /></div>
}
function Options({ id, path, value, onChange, disabled, by = 'id', empty = 'None' }: { id: string; path: string; value: unknown; onChange: (v: unknown) => void; disabled?: boolean; by?: string; empty?: string }) {
  const { data } = useApi<{ id: number; label: string; slug?: string }[]>(path)
  return <NativeSelect id={id} value={String(value ?? '')} disabled={disabled} onChange={(e) => onChange(e.target.value === '' ? null : by === 'id' ? Number(e.target.value) : e.target.value)}><option value="">{empty}</option>{data?.map((o) => <option key={o.id} value={by === 'id' ? o.id : o.slug ?? ''}>{o.label}</option>)}</NativeSelect>
}
/** Categories and forms are stored by slug inside page blocks. */
function SlugOptions({ id, resource, filter, value, onChange, disabled, empty }: { id: string; resource: string; filter?: string; value: unknown; onChange: (v: unknown) => void; disabled?: boolean; empty: string }) {
  const { data } = useApi<Listing<{ id: number; name: string; slug: string }>>(`/admin/content/${resource}?per_page=100${filter ?? ''}`)
  return <NativeSelect id={id} value={String(value ?? '')} disabled={disabled} onChange={(e) => onChange(e.target.value)}><option value="">{empty}</option>{data?.items.map((o) => <option key={o.id} value={o.slug}>{o.name}</option>)}</NativeSelect>
}
function SectionOptions({ id, value, onChange, disabled }: { id: string; value: unknown; onChange: (v: unknown) => void; disabled?: boolean }) {
  const { data } = useApi<{ id: number; title: string }[]>('/admin/pages?kind=section')
  return <><NativeSelect id={id} value={String(value ?? '')} disabled={disabled} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}><option value="">Choose…</option>{data?.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}</NativeSelect>{value ? <Link href={`/admin/builder/${value}`} target="_blank" className="mt-2 inline-block text-sm underline underline-offset-2">Edit this section</Link> : <Link href="/admin/sections" target="_blank" className="mt-2 inline-block text-sm underline underline-offset-2">Open the section library</Link>}</>
}
export function IconPicker({ value, onChange, disabled, id }: { value: unknown; onChange: (v: string) => void; disabled?: boolean; id?: string }) {
  const [open, setOpen] = useState(false), v = String(value ?? '')
  return <Popover open={open} onOpenChange={setOpen}><PopoverTrigger asChild><Button id={id} variant="outline" disabled={disabled}>{v ? <><Icon name={v} className="size-4" />{v}</> : 'No icon'}</Button></PopoverTrigger><PopoverContent className="w-80"><div className="grid max-h-64 grid-cols-7 gap-1 overflow-y-auto"><button type="button" className="grid size-9 cursor-pointer place-items-center rounded text-xs hover:bg-accent" aria-label="No icon" onClick={() => { onChange(''); setOpen(false) }}><X className="size-4" /></button>{Object.keys(ICONS).map((n) => <button key={n} type="button" aria-label={n} title={n} className={cn('grid size-9 cursor-pointer place-items-center rounded hover:bg-accent', n === v && 'bg-[#dbe7fb]')} onClick={() => { onChange(n); setOpen(false) }}><Icon name={n} className="size-[18px]" /></button>)}</div></PopoverContent></Popover>
}
export function ColorField({ value, onChange, label, disabled, id }: { value: string; onChange: (v: string) => void; label: string; disabled?: boolean; id?: string }) {
  return <div className="flex items-center gap-2"><input type="color" aria-label={`${label}: pick a colour`} disabled={disabled} value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'} onChange={(e) => onChange(e.target.value.toUpperCase())} className="h-9 w-12 shrink-0 cursor-pointer rounded-md border border-input bg-card p-1" /><Input id={id} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className="font-mono" maxLength={9} /></div>
}
/** What a page or a text may be for machines, in plain words. Books and recordings are described by their own fields, so there is nothing to choose. */
const PLAIN: Record<string, string> = {
  WebPage: 'Ordinary page', AboutPage: 'About a person or an organisation', ProfilePage: 'Profile of the author', ContactPage: 'Contact page', CollectionPage: 'List of entries', FAQPage: 'Questions and answers', ImageGallery: 'Pictures',
  Article: 'Article', NewsArticle: 'News report', OpinionNewsArticle: 'Opinion', AnalysisNewsArticle: 'Analysis', BlogPosting: 'Blog post', ReviewNewsArticle: 'Review', ScholarlyArticle: 'Research article',
  Event: 'Event', EducationEvent: 'Lecture or course', LiteraryEvent: 'Reading or literary evening', SocialEvent: 'Social gathering', ExhibitionEvent: 'Exhibition', Festival: 'Festival',
}
const CHOICE: Record<string, readonly string[]> = { pages: SCHEMA_TYPES.page, articles: SCHEMA_TYPES.article, news: SCHEMA_TYPES.article, interviews: SCHEMA_TYPES.article, activities: SCHEMA_TYPES.article, events: SCHEMA_TYPES.event }
/** Structured data is often copied together with its script tag; only the code belongs here. */
const unwrap = (v: string) => { const found = [...v.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)].map((m) => m[1].trim()); return !found.length ? v : found.length === 1 ? found[0] : `[${found.join(',\n')}]` }
/** Everything search engines and shared links use. "values" is the whole entry as it is being typed; without it, texts and pictures are judged as they were saved last. */
export function SeoFields({ value, onChange, disabled, title, text, url, plain, values }: { plain?: boolean; value: unknown; onChange: (v: V) => void; disabled?: boolean; title: string; text?: string; url: string; values?: V }) {
  const s = (value ?? {}) as Seo, set = (k: keyof Seo, v: unknown) => onChange({ ...s, [k]: v }), may = useCan()('seo.view'), entry = useOpened(values)
  const [look, setLook] = useState<'computer' | 'phone' | 'share'>('computer'), [busy, setBusy] = useState(false), [checked, setChecked] = useState<{ code: string; list: Checked[] } | null>(null)
  const at = url.indexOf('/'), path = at < 0 ? '/' : url.slice(at), kind = path.split('/').filter(Boolean).length > 1 ? path.split('/')[1] : 'pages'
  const first = ((entry?.draft_blocks ?? entry?.blocks) as { props?: V }[] | undefined)?.[0]?.props ?? {}
  const base = { title, text: text || String(entry?.excerpt || first.text || entry?.content || ''), path, image: (entry?.cover || entry?.clipping || first.image) as string }, shown = useShown(s, base), auto = useShown({}, base)
  const code = s.jsonld ?? '', readable = !code.trim() || (() => { try { return typeof JSON.parse(code) === 'object' } catch { return false } })(), choices = (CHOICE[kind] ?? []).filter((k) => PLAIN[k] || k === s.schema)
  const check = async () => { setBusy(true); try { setChecked({ code, list: await post<Checked[]>('/admin/seo/check-ld', { code }) }) } catch (e) { fail(e) } finally { setBusy(false) } }
  return (
    <div className={cn('grid gap-6', !plain && 'lg:grid-cols-2')}>
      <div className="grid min-w-0 content-start gap-4">
        <Row label="Focus keyword" help={s.focus?.trim() ? undefined : 'The words people should find this page with, such as the subject of the text.'}>{(id) => <Input id={id} lang="hi" disabled={disabled} maxLength={120} value={s.focus ?? ''} onChange={(e) => set('focus', e.target.value)} />}</Row>
        {!!s.focus?.trim() && <div className="-mt-1.5"><FocusChecks word={s.focus} title={shown.title} text={shown.text} path={path} values={values} /></div>}
        <Row label="Title in search results" extra={<Room text={shown.title} of="title" auto={!s.title} />}>{(id) => <Input id={id} lang="hi" disabled={disabled} maxLength={200} placeholder={auto.title} value={s.title ?? ''} onChange={(e) => set('title', e.target.value)} />}</Row>
        <Row label="Description" extra={<Room text={shown.text} of="description" auto={!s.description} />}>{(id) => <Textarea id={id} lang="hi" rows={3} disabled={disabled} maxLength={400} placeholder={auto.text} value={s.description ?? ''} onChange={(e) => set('description', e.target.value)} />}</Row>
        <Row label="Further keywords" help="With commas. Google does not read them, some other search engines do.">{(id) => <Input id={id} lang="hi" disabled={disabled} maxLength={500} value={s.keywords ?? ''} onChange={(e) => set('keywords', e.target.value)} />}</Row>
        <label className="flex items-center gap-2.5 text-sm"><Switch checked={!!s.noindex} disabled={disabled} onCheckedChange={(v) => set('noindex', v)} />Hide from search engines</label>
        <div className="rounded-[12px] border">
          <Fold title="When the link is shared" changed={!!(s.og_title || s.og_description || s.og_image)}>
            <Row label="Title when shared" help="Empty: the title above.">{(id) => <Input id={id} lang="hi" disabled={disabled} maxLength={200} placeholder={shown.title} value={s.og_title ?? ''} onChange={(e) => set('og_title', e.target.value)} />}</Row>
            <Row label="Text when shared" help="Empty: the description above.">{(id) => <Textarea id={id} lang="hi" rows={2} disabled={disabled} maxLength={300} placeholder={shown.text} value={s.og_description ?? ''} onChange={(e) => set('og_description', e.target.value)} />}</Row>
            <Row label="Sharing picture" help="1200 × 630 works best. The cover is used when this is empty.">{() => <ImageField label="sharing picture" value={s.og_image} disabled={disabled} onChange={(v) => set('og_image', v)} compact />}</Row>
          </Fold>
          <Fold title="For specialists" changed={!!(s.canonical || s.schema || code.trim())}>
            <Row label="Canonical address" help="Only when the same text first appeared at another address.">{(id) => <Input id={id} disabled={disabled} value={s.canonical ?? ''} onChange={(e) => set('canonical', e.target.value)} />}</Row>
            {choices.length > 0 && <Row label="What this page is, for machines" help={s.schema === 'FAQPage' ? 'Works when questions with answers stand on the page.' : undefined}>{(id) => <NativeSelect id={id} disabled={disabled} value={s.schema ?? ''} onChange={(e) => set('schema', e.target.value)}><option value="">As usual for this page</option>{choices.map((k) => <option key={k} value={k}>{PLAIN[k] ?? k}{PLAIN[k] !== k && ` (${k})`}</option>)}</NativeSelect>}</Row>}
            <Row label="Own structured data (JSON-LD)" help="Added to what the website writes by itself." error={readable ? undefined : 'This code cannot be read yet.'} extra={may && !!code.trim() && <button type="button" disabled={busy} onClick={check} className="cursor-pointer rounded text-[13px] font-medium text-primary underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">{busy ? 'Checking' : 'Check the code'}</button>}>{(id) => <Textarea id={id} rows={5} spellCheck={false} className="font-mono !text-[13px]" disabled={disabled} maxLength={20000} placeholder={'{ "@context": "https://schema.org", "@type": … }'} value={code} onChange={(e) => set('jsonld', unwrap(e.target.value))} />}</Row>
            {checked && checked.code === code && checked.list.map((x, i) => <LdResult key={i} x={x} open />)}
          </Fold>
        </div>
      </div>
      {!plain && <div className="min-w-0"><div className="mb-3 flex items-center justify-between gap-3"><p className="text-sm font-medium">How it may look</p><Segments bare label="Where" value={look} onChange={setLook} items={[['computer', 'Google on a computer', Laptop], ['phone', 'Google on a phone', Smartphone], ['share', 'WhatsApp, Facebook, X', Share2]]} /></div>{look === 'share' ? <ShareLook s={shown} /> : s.noindex ? <p className="rounded-[12px] border bg-card p-5 text-sm text-muted-foreground">Search engines do not show this page.</p> : <GoogleLook s={shown} phone={look === 'phone'} bare />}</div>}
    </div>
  )
}
export function Row({ label, help, error, extra, required, children }: { label: string; help?: string; error?: string; extra?: ReactNode; required?: boolean; children: (id: string) => ReactNode }) {
  const id = useId()
  return <div className="min-w-0"><div className="mb-1 flex items-baseline justify-between gap-3"><label htmlFor={id} className="text-sm font-medium">{label}{required && <span className="text-destructive" aria-hidden> *</span>}</label>{extra}</div>{children(id)}{error ? <p className="mt-1 text-[13px] text-destructive" role="alert">{error}</p> : help && <p className="mt-1 text-[13px] text-muted-foreground">{help}</p>}</div>
}

const dateIn = (v: unknown, time: boolean) => { const s = String(v ?? ''); return time ? s.replace(' ', 'T').slice(0, 16) : s.slice(0, 10) }
/** Draws any field the API describes. The same component serves records, settings and page blocks. */
export function Field({ def, value, onChange, error, disabled, compact }: FieldProps) {
  const text = String(value ?? '')
  if (def.type === 'bool') return <div><label className="flex items-center gap-2.5 text-sm font-medium"><Switch checked={!!value} disabled={disabled} onCheckedChange={onChange} />{def.label}</label>{def.help && <p className="mt-1 text-[13px] text-muted-foreground">{def.help}</p>}</div>
  const input = (id: string) => {
    const common = { id, disabled, 'aria-invalid': error ? true : undefined, placeholder: def.placeholder }
    switch (def.type) {
      case 'textarea': case 'json': return <Textarea {...common} rows={def.rows ?? 3} value={text} onChange={(e) => onChange(e.target.value)} />
      case 'code': return <Textarea {...common} rows={def.rows ?? 6} value={text} onChange={(e) => onChange(e.target.value)} className="font-mono !text-[13px]" spellCheck={false} />
      case 'richtext': return <RichText label={def.label} value={text} onChange={onChange} disabled={disabled} compact={compact} />
      case 'select': return <NativeSelect {...common} value={text} onChange={(e) => onChange(e.target.value)}>{Object.entries(def.options ?? {}).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect>
      case 'image': return <ImageField label={def.label} value={value as string} onChange={onChange} disabled={disabled} compact={compact || def.side} />
      case 'gallery': return <Gallery value={value} onChange={onChange} disabled={disabled} />
      case 'audio': return <><FileField value={value as string} onChange={onChange} disabled={disabled} kind="audio" />{!!value && <audio controls preload="none" src={text} className="mt-2 w-full" />}</>
      case 'file': return <FileField value={value as string} onChange={onChange} disabled={disabled} />
      case 'media': return <FileField byId value={value as number} onChange={onChange} disabled={disabled} />
      case 'category': return def.categoryType ? <Options id={id} path={`/admin/options/categories?type=${def.categoryType}`} value={value} onChange={onChange} disabled={disabled} /> : <SlugOptions id={id} resource="categories" value={value} onChange={onChange} disabled={disabled} empty="All" />
      case 'relation': return def.resource === 'forms' ? <SlugOptions id={id} resource="forms" value={value} onChange={onChange} disabled={disabled} empty="None" /> : <Options id={id} path={`/admin/options/${def.resource}`} value={value} onChange={onChange} disabled={disabled} />
      case 'section': return <SectionOptions id={id} value={value} onChange={onChange} disabled={disabled} />
      case 'tags': return <Tags id={id} value={value} onChange={onChange} disabled={disabled} />
      case 'repeater': return <Repeater fields={def.fields ?? {}} value={value} onChange={onChange} disabled={disabled} />
      case 'buttons': return <Repeater fields={BUTTON_FIELDS} value={value as LinkButton[]} onChange={onChange} disabled={disabled} addLabel="Add button" max={4} />
      case 'icon': return <IconPicker id={id} value={value} onChange={onChange} disabled={disabled} />
      case 'color': return <ColorField id={id} label={def.label} value={text} onChange={onChange} disabled={disabled} />
      case 'states': { const list = Array.isArray(value) ? value as string[] : []; return <div className="grid max-h-56 gap-x-4 gap-y-1.5 overflow-y-auto rounded-md border bg-card p-3 text-sm sm:grid-cols-2">{STATES.map((s) => <label key={s} className="flex items-center gap-2"><Checkbox disabled={disabled} checked={list.includes(s)} onCheckedChange={(on) => onChange(on ? [...list, s] : list.filter((x) => x !== s))} />{s}</label>)}</div> }
      case 'int': return <Input {...common} type="number" min={def.min} max={def.maximum ?? def.max} step={1} value={text} onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))} />
      case 'money': return <Input {...common} type="number" min={0} step="0.01" value={text} onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))} />
      case 'date': return <Input {...common} type="date" value={dateIn(value, false)} onChange={(e) => onChange(e.target.value || null)} />
      case 'datetime': return <Input {...common} type="datetime-local" value={dateIn(value, true)} onChange={(e) => onChange(e.target.value || null)} />
      case 'secret': return <Input {...common} type="password" autoComplete="new-password" value={text} onChange={(e) => onChange(e.target.value)} />
      case 'phone': return <PhoneInput {...common} value={text} onChange={onChange} />
      case 'email': return <Input {...common} type="email" value={text} onChange={(e) => onChange(e.target.value)} />
      default: return <Input {...common} value={text} maxLength={def.type === 'text' ? def.max : undefined} onChange={(e) => onChange(e.target.value)} />
    }
  }
  return <Row label={def.label} help={def.help} error={error} required={def.required}>{input}</Row>
}
