'use client'
import dynamic from 'next/dynamic'
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { ExternalLink, Eye, FileText, Globe, Laptop, LoaderCircle, Mail, Search, Share2, Smartphone, Tablet, type LucideIcon } from 'lucide-react'
import { post, type Resource } from '@/lib/admin'
import type { Seo } from '@/lib/types'
import { autoTitle } from '@/lib/seo-text'
import { clip, cn, stripHtml } from '@/lib/utils'
import { Card, Skeleton } from '@/components/ui/display'
import { useSite } from './canvas'
import { Room } from './seo/parts'

type V = Record<string, unknown>
const Look = dynamic(() => import('./look'), { loading: () => <Skeleton className="h-64" /> })
const BLOCKS = ['photos', 'timeline', 'testimonials', 'faqs', 'popups', 'forms', 'banners', 'announcements']
/** How an entry of this type can be shown beside its form. */
export const previewKind = (def: Resource): 'page' | 'mail' | 'block' | null => def.path ? 'page' : def.name === 'campaigns' ? 'mail' : BLOCKS.includes(def.name) ? 'block' : null
export const useWide = (px: number) => useSyncExternalStore((f) => { const m = matchMedia(`(min-width:${px}px)`); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, () => matchMedia(`(min-width:${px}px)`).matches, () => true)

const SIZES: [number, string, LucideIcon][] = [[390, 'Phone', Smartphone], [820, 'Tablet', Tablet], [1280, 'Computer', Laptop]]
/** Shrinks a page of the given width into the space there is, without changing how it is laid out. */
export function Fit({ width, children }: { width: number; children: (style: React.CSSProperties) => ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [room, setRoom] = useState({ w: 0, h: 0 })
  useEffect(() => { const el = box.current; if (!el) return; const o = new ResizeObserver(([e]) => setRoom({ w: e.contentRect.width, h: e.contentRect.height })); o.observe(el); return () => o.disconnect() }, [])
  const scale = room.w ? Math.min(1, room.w / width) : 1
  return <div ref={box} className="relative h-full overflow-hidden">{room.w > 0 && children({ position: 'absolute', top: 0, left: Math.max(0, (room.w - width) / 2), width, height: room.h / scale, transform: `scale(${scale})`, transformOrigin: '0 0' })}</div>
}
/** The real page of the website, fed with what is typed here. It refreshes in place, so it keeps its scroll position. */
function PageFrame({ def, id, values, width, onUrl }: { def: Resource; id: number | null; values: V; width: number; onUrl: (u: string) => void }) {
  const frame = useRef<HTMLIFrameElement>(null), key = useRef(''), shown = useRef(''), [src, setSrc] = useState(''), [ready, setReady] = useState(false), [done, setDone] = useState(''), [error, setError] = useState(''), json = JSON.stringify(values)
  useEffect(() => {
    let live = true
    const t = setTimeout(() => { post<{ key: string; url: string }>(`/admin/content/${def.name}/preview`, { id, key: key.current, data: JSON.parse(json) }).then((r) => { if (!live) return; setDone(json); setError(''); shown.current = json; if (r.key !== key.current) { key.current = r.key; setSrc(r.url); onUrl(r.url) } else frame.current?.contentWindow?.postMessage('mj-preview', location.origin) }).catch((e: Error) => { if (live) setError(e.message) }) }, key.current ? 450 : 0)
    return () => { live = false; clearTimeout(t) }
  }, [json, def.name, id, onUrl])
  // What was typed while the page was still opening is sent once it is ready.
  useEffect(() => { const first = done; const f = (e: MessageEvent) => { if (e.origin !== location.origin || e.source !== frame.current?.contentWindow || e.data !== 'mj-preview-ready') return; setReady(true); if (shown.current !== first) frame.current?.contentWindow?.postMessage('mj-preview', location.origin) }; addEventListener('message', f); return () => removeEventListener('message', f) }, [src]) // eslint-disable-line react-hooks/exhaustive-deps
  if (error && !src) return <p className="p-6 text-sm text-destructive" role="alert">{error}</p>
  return <div className="relative h-full">{src ? <Fit width={width}>{(style) => <iframe ref={frame} src={src} title="Preview of the page" style={style} className={cn('border-0 bg-white', !ready && 'invisible')} onLoad={() => setReady(true)} />}</Fit> : null}{!ready && <Skeleton className="absolute inset-0 rounded-none" />}{done !== json && <span role="status" className="absolute right-3 bottom-3 flex items-center gap-2 rounded-full bg-[#14233b] px-3 py-1.5 text-[13px] text-white shadow-lg">{error ? 'Not updated: no connection' : <><LoaderCircle className="size-3.5 animate-spin" aria-hidden />Updating</>}</span>}</div>
}
function MailFrame({ values, width }: { values: V; width: number }) {
  const [html, setHtml] = useState(''), subject = String(values.subject ?? ''), content = String(values.content ?? ''), id = values.id
  useEffect(() => { let live = true; const t = setTimeout(() => post<{ html: string }>('/admin/campaigns/look', { id, subject, content }).then((r) => { if (live) setHtml(r.html) }).catch(() => {}), 350); return () => { live = false; clearTimeout(t) } }, [id, subject, content])
  return html ? <Fit width={width}>{(style) => <iframe sandbox="" srcDoc={html} title="Preview of the email" style={style} className="border-0 bg-white" />}</Fit> : <Skeleton className="h-full rounded-none" />
}

export type Shown = { title: string; text: string; path: string; image?: string | null; auto?: boolean; share?: { title: string; text: string } }
/** Works out what Google and WhatsApp get, by the same rules as the website. */
export function useShown(seo: Seo | null | undefined, base: { title: string; text?: string | null; path: string; image?: string | null }): Shown {
  const site = useSite(), s = seo ?? {}, title = s.title || autoTitle(site, base.path, base.title || 'Title'), text = s.description || clip(stripHtml(base.text), 158) || site?.seo.description || ''
  return { title, text, path: base.path, image: s.og_image || base.image || site?.seo.og_image, auto: !s.title && !s.description, share: { title: s.og_title || title, text: s.og_description || text } }
}
/** "bare" leaves out the lengths, where they stand beside the fields already. */
export function GoogleLook({ s, phone, bare }: { s: Shown; phone?: boolean; bare?: boolean }) {
  const site = useSite(), host = typeof location === 'undefined' ? '' : location.host, trail = [host, ...s.path.split('/').filter(Boolean).map((p) => { try { return decodeURIComponent(p) } catch { return p } })].join(' › ')
  return <div className="grid grid-cols-1 content-start gap-4"><div className={cn('min-w-0 rounded-[12px] border bg-white p-4', phone && 'mx-auto w-full max-w-[24rem]')} lang="hi" aria-label="How it may look in Google"><div className="flex items-center gap-3"><span className="grid size-7 shrink-0 place-items-center overflow-hidden rounded-full border bg-[#f1f3f4]">{site?.theme.favicon ? <img src={site.theme.favicon} alt="" className="size-[18px] object-contain" /> : <Globe className="size-4" aria-hidden />}</span><span className="min-w-0 leading-tight"><span className="block truncate text-sm text-[#202124]">{site?.site.name}</span><span className="block truncate text-xs text-[#4d5156]">{trail}</span></span></div><p className={cn('mt-2 max-w-[37.5rem] text-[20px] leading-[1.3] text-[#1a0dab]', phone ? 'line-clamp-2' : 'truncate')}>{s.title}</p><p className={cn('mt-1 max-w-[37.5rem] text-sm leading-[1.58] text-[#4d5156]', phone ? 'line-clamp-3' : 'line-clamp-2')}>{s.text || 'Google picks a passage from the page.'}</p></div>
    {!bare && <div className="grid gap-1.5 px-1 text-[13.5px]"><p className="flex items-center justify-between gap-4">Title<Room text={s.title} of="title" /></p><p className="flex items-center justify-between gap-4">Description<Room text={s.text} of="description" /></p></div>}</div>
}
const Photo = ({ src, className }: { src?: string | null; className: string }) => src ? <img src={src} alt="" className={cn('object-cover object-top', className)} /> : <span className={cn('grid place-items-center bg-[#e2e7ee] text-[13px] text-muted-foreground', className)}>No picture</span>
export function ShareLook({ s }: { s: Shown }) {
  const host = typeof location === 'undefined' ? '' : location.hostname, { title, text } = s.share ?? s
  return <div className="mx-auto grid w-full max-w-[27rem] grid-cols-1 content-start gap-6" lang="hi"><figure><figcaption lang="en" className="mb-2 text-[13px] font-medium">WhatsApp</figcaption><div className="rounded-[12px] bg-[#e9e0d4] p-4"><div className="ml-auto max-w-[21rem] rounded-[10px] rounded-tr-none bg-[#d9fdd3] p-1 shadow-sm"><div className="flex overflow-hidden rounded-[8px] bg-[#cdf0c6]"><Photo src={s.image} className="w-20 shrink-0" /><div className="min-w-0 p-2.5"><p className="line-clamp-2 text-sm leading-snug font-semibold text-[#111b21]">{title}</p><p className="line-clamp-2 text-[12.5px] text-[#54656f]">{text}</p><p className="mt-0.5 truncate text-xs text-[#54656f]">{host}</p></div></div><p className="truncate px-2 py-1 text-[13px] text-[#027eb5]">{host}{s.path}</p></div></div></figure>
    <figure><figcaption lang="en" className="mb-2 text-[13px] font-medium">Facebook, LinkedIn</figcaption><div className="overflow-hidden rounded-[12px] border bg-white"><Photo src={s.image} className="aspect-[1.91] w-full" /><div className="border-t bg-[#f0f2f5] px-3.5 py-2.5"><p className="truncate text-xs text-[#65676b] uppercase">{host}</p><p className="line-clamp-2 leading-snug font-semibold text-[#050505]">{title}</p><p className="line-clamp-1 text-sm text-[#65676b]">{text}</p></div></div></figure>
    <figure><figcaption lang="en" className="mb-2 text-[13px] font-medium">X</figcaption>{s.image ? <><div className="relative overflow-hidden rounded-[16px] border"><Photo src={s.image} className="aspect-[1.91] w-full" /><p className="absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)] truncate rounded-[4px] bg-black/75 px-1.5 py-0.5 text-[13px] text-white">{title}</p></div><p className="mt-1 text-[13px] text-[#536471]">From {host}</p></> : <div className="flex overflow-hidden rounded-[16px] border bg-white"><Photo className="w-24 shrink-0" /><div className="min-w-0 p-3 text-[14px]"><p className="truncate text-[#536471]">{host}</p><p className="truncate text-[#0f1419]">{title}</p><p className="line-clamp-2 text-[#536471]">{text}</p></div></div>}</figure></div>
}

type Tab = 'page' | 'google' | 'share'
export const Segments = <T extends string | number>({ label, value, onChange, items, bare }: { label: string; value: T; onChange: (v: T) => void; items: [T, string, LucideIcon][]; bare?: boolean }) => <div role="group" aria-label={label} className="flex gap-0.5 rounded-[9px] bg-muted p-0.5">{items.map(([k, l, I]) => <button key={k} type="button" aria-pressed={value === k} aria-label={bare ? l : undefined} title={bare ? l : undefined} onClick={() => onChange(k)} className={cn('inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[7px] text-[13px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring', bare ? 'px-2' : 'px-2.5', value === k ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}><I className="size-4" aria-hidden />{!bare && l}</button>)}</div>
/** What the reader will see, next to the form. Follows every keystroke; nothing is saved by it. */
export function PreviewPanel({ def, id, values, seoOpen, className }: { def: Resource; id: number | null; values: V; seoOpen: boolean; className?: string }) {
  const kind = previewKind(def), hasSeo = !!def.fields.seo
  const [size, setSize] = useState(() => typeof innerWidth === 'number' && innerWidth < 640 ? 390 : 820), [pick, setPick] = useState<{ tab: Tab; seo: boolean } | null>(null), [url, setUrl] = useState('')
  // Opening the SEO fields turns this side to Google; leaving them turns it back.
  const tab: Tab = pick && pick.seo === seoOpen ? pick.tab : seoOpen && hasSeo ? 'google' : 'page'
  const shown = useShown(values.seo as Seo, { title: String(values[def.title] ?? ''), text: String(values.excerpt || values.content || ''), path: (def.path ?? '').replace('{slug}', String(values.slug || '…')), image: (values.cover || values.clipping || values.image) as string })
  return <Card className={cn('flex min-h-0 flex-col overflow-hidden', className)} aria-label="Preview">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">{hasSeo ? <Segments label="What to preview" value={tab} onChange={(t) => setPick({ tab: t, seo: seoOpen })} items={[['page', 'Page', FileText], ['google', 'Google', Search], ['share', 'Sharing', Share2]]} /> : <p className="flex items-center gap-2 px-1 text-sm font-semibold">{kind === 'mail' ? <Mail className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}Preview</p>}<div className="flex items-center gap-1.5">{tab !== 'share' && <Segments bare label="Screen size" value={size} onChange={setSize} items={SIZES} />}{tab === 'page' && url && <a href={url} target="_blank" rel="noopener" aria-label="Open the preview in a new tab" title="Open in a new tab" className="grid size-9 place-items-center rounded-[9px] text-muted-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"><ExternalLink className="size-4" /></a>}</div></div>
    <div className="relative min-h-0 flex-1 bg-[#dfe4eb]">
      {/* The page stays open behind the other two, so coming back to it is instant. */}
      <div className={cn('h-full', tab !== 'page' && 'invisible absolute inset-0')} inert={tab !== 'page'}>{kind === 'page' ? <PageFrame def={def} id={id} values={values} width={size} onUrl={setUrl} /> : kind === 'mail' ? <MailFrame values={values} width={size} /> : <div className="h-full overflow-y-auto p-3"><Look name={def.name} values={values} width={size} /></div>}</div>
      {tab !== 'page' && <div className="h-full overflow-y-auto bg-card p-4">{tab === 'google' ? <GoogleLook s={shown} phone={size === 390} /> : <ShareLook s={shown} />}</div>}
    </div>
  </Card>
}
