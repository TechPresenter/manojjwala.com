'use client'
import { usePathname } from 'next/navigation'
import { toast } from 'sonner'
import { CircleCheck, CircleDashed, CircleDot, CircleX, Copy, TriangleAlert } from 'lucide-react'
import { useApi, useCan } from '@/lib/admin'
import { LIMITS, holds, wide, type Hit } from '@/lib/seo-text'
import { stripHtml } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/display'

type V = Record<string, unknown>
export const copy = async (text: string) => { try { await navigator.clipboard.writeText(text); toast.success('Copied') } catch { toast.error('The browser does not allow copying here.') } }
export const Code = ({ text, label }: { text: string; label: string }) => <div className="relative"><pre tabIndex={0} aria-label={label} className="max-h-[30rem] overflow-auto rounded-[10px] bg-[#0f1d33] p-4 pr-12 font-mono text-[12.5px] leading-relaxed whitespace-pre-wrap text-[#e6edf7] [overflow-wrap:anywhere]">{text}</pre><Button size="icon-sm" variant="ghost" className="absolute top-2 right-2 text-white hover:bg-white/15 hover:text-white" aria-label={`Copy ${label}`} onClick={() => copy(text)}><Copy /></Button></div>
export const pretty = (s: string) => { try { return JSON.stringify(JSON.parse(s), null, 2) } catch { return s } }

/** How much of the room in Google a text takes, as a bar and in words. */
export function Room({ text, of, auto }: { text: string; of: keyof typeof LIMITS; auto?: boolean }) {
  const [low, high] = LIMITS[of], n = wide(text), ok = n >= low && n <= high
  return <span className="flex items-center gap-2 text-[12.5px] whitespace-nowrap" title="Signs above and below a letter are not counted"><span className="h-1.5 w-16 rounded-full bg-[#e8ecf2] max-sm:w-10" aria-hidden><span className="block h-full rounded-full" style={{ width: `${Math.min(100, n / high * 100)}%`, background: ok ? '#0c6e46' : n > high ? '#b42318' : '#b86a00' }} /></span><span className={ok ? 'text-[#0c6e46]' : 'text-[#9a5b00]'}>{n} of {high}{n > high ? ', too long' : n < low ? ', short' : ''}{auto && <span className="text-muted-foreground"> (automatic)</span>}</span></span>
}

/* ---------- The focus keyword and where it stands ---------- */

/** The entry that is open, as it was saved last. Reads only what its editor has loaded, and never loads it again: that would throw away what is being typed. */
export function useOpened(own?: V): V | undefined {
  const at = usePathname().match(/^\/admin\/(content\/[a-z_]+|builder)\/(\d+)$/)
  const { data } = useApi<V>(own || !at ? null : `/admin/${at[1] === 'builder' ? 'pages' : at[1]}/${at[2]}`, { revalidateIfStale: false, revalidateOnMount: false, revalidateOnReconnect: false })
  return own ?? data
}
const TEXTS = ['kicker', 'title', 'title_accent', 'heading', 'text', 'body', 'html']
/** The headings and the first paragraph a visitor reads. */
function opening(v: V): string {
  const blocks = (v.draft_blocks ?? v.blocks) as { props?: V }[] | undefined
  if (Array.isArray(blocks)) return blocks.map((b) => TEXTS.map((k) => b.props?.[k]).filter((x): x is string => typeof x === 'string' && !!x.trim())).filter((x) => x.length).slice(0, 2).flat().map((x) => stripHtml(x)).join(' . ')
  const out: string[] = []
  for (const [, tag, inner] of String(v.content ?? '').matchAll(/<(p|h[1-6]|li|blockquote)\b[^>]*>([\s\S]*?)<\/\1>/gi)) { const t = stripHtml(inner); if (t) out.push(t); if (t && !/^h/i.test(tag)) break }
  return out.join(' . ')
}
/** Texts of the pictures, and the pictures whose text stands in the media library. */
function pictures(v: V) {
  const alts: string[] = [], files: string[] = [], add = (src: unknown, alt?: unknown) => { if (typeof src !== 'string' || !src) return; if (typeof alt === 'string' && alt.trim()) alts.push(alt); else files.push(src) }
  const walk = (x: unknown) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { const o = x as V; add(o.image, o.image_alt ?? o.alt); Object.values(o).forEach((y) => { if (y && typeof y === 'object') walk(y) }) } }
  walk(v.draft_blocks ?? v.blocks ?? [])
  for (const [tag] of String(v.content ?? '').matchAll(/<img\b[^>]*>/gi)) add(tag.match(/\ssrc="([^"]+)"/)?.[1], stripHtml(tag.match(/\salt="([^"]*)"/)?.[1]))
  for (const k of ['cover', 'clipping']) add(v[k])
  return { alts, files }
}
const fileName = (url: string) => decodeURIComponent(url.split('/').pop() ?? '').replace(/(-[0-9a-f]{6})?(_\d+x\d+)?\.\w+$/, '')
const SIGN: Record<Hit | 'open', [typeof CircleCheck, string, string]> = { yes: [CircleCheck, 'text-[#0c6e46]', 'Yes'], near: [CircleDot, 'text-[#b86a00]', 'Nearly'], no: [CircleX, 'text-[#b42318]', 'No'], open: [CircleDashed, 'text-muted-foreground', 'Not known'] }
/** Where the focus keyword stands. Title, description and address follow every keystroke; the text does too when the editor hands over its values. */
export function FocusChecks({ word, title, text, path, values, short }: { word: string; title: string; text: string; path: string; values?: V; short?: boolean }) {
  const v = useOpened(values), media = useCan()('media.view'), pics = v && !short ? pictures(v) : null
  const first = pics && !pics.alts.some((a) => holds(a, word) === 'yes') ? pics.files.find((f) => f.startsWith('/media/')) : undefined
  const { data: found } = useApi<{ items: { url: string; alt: string | null }[] }>(first && media ? `/admin/media?kind=image&per_page=20&q=${encodeURIComponent(fileName(first))}` : null)
  const alts = [...(pics?.alts ?? []), ...(first ? found?.items.filter((i) => i.url === first && i.alt).map((i) => i.alt!) : undefined) ?? []]
  const address = (() => { try { return decodeURIComponent(path) } catch { return path } })(), other = /\p{Script=Devanagari}/u.test(word) && !/\p{Script=Devanagari}/u.test(address)
  const best = (list: string[]): Hit => list.reduce<Hit>((b, a) => { const h = holds(a, word); return b === 'yes' || h === 'yes' ? 'yes' : b === 'near' || h === 'near' ? 'near' : 'no' }, 'no')
  const list: [string, Hit | 'open', string?][] = [
    ['In the title', holds(title, word)], ['In the description', holds(text, word)],
    ['In the address', other ? 'open' : holds(address, word), other ? 'Written in English letters, so it cannot stand there. That is fine.' : undefined],
    ...(short ? [] : [
      ['In the first paragraph or heading', v ? holds(opening(v), word) : 'open', v ? undefined : 'Known after the first save.'],
      ['In the text of a picture (ALT)', !v || !pics || (!alts.length && !pics.files.length) ? 'open' : best(alts), v ? pics && !pics.alts.length && !pics.files.length ? 'There is no picture yet.' : undefined : 'Known after the first save.'],
    ] as [string, Hit | 'open', string?][]),
  ]
  const count = list.filter(([, h]) => h === 'yes').length, of = list.filter(([, h]) => h !== 'open').length
  return <div className="rounded-[10px] border bg-(--soft)/35 px-3.5 py-3 text-[13px]" role="status"><p className="mb-1.5 font-medium">{count} of {of} places</p><ul className="grid gap-1">{list.map(([l, h, say]) => { const [I, color, name] = SIGN[h]; return <li key={l} className="flex gap-2"><I className={`mt-0.5 size-4 shrink-0 ${color}`} aria-hidden /><span className="min-w-0">{l}<span className="sr-only">: {name}</span>{h === 'near' && <span className="text-muted-foreground"> (apart, or with another ending)</span>}{say && <span className="text-muted-foreground">. {say}</span>}</span></li> })}</ul>{!short && v && !values && <p className="mt-1.5 text-muted-foreground">Paragraphs and pictures as they were saved last.</p>}</div>
}

/* ---------- Results of the check of structured data ---------- */

export type Checked = { types: string[]; broken: string[]; missing: string[]; better: string[]; notes: string[]; at: { line: number; column: number; near: string; rest: string } | null; code: string }
export const LdResult = ({ x, open }: { x: Checked; open?: boolean }) => {
  const bad = x.broken.length > 0, less = x.missing.length > 0, part = (title: string, items: string[], strong?: boolean) => items.length > 0 && <div className="mt-2.5"><p className="text-[13px] font-medium">{title}</p><ul className="mt-1 grid gap-1 text-[13px]">{items.map((m) => <li key={m} className="flex gap-1.5">{strong ? <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-[#9a5b00]" aria-hidden /> : <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-[#a9b4c4]" aria-hidden />}<span className="min-w-0 [overflow-wrap:anywhere]">{m}</span></li>)}</ul></div>
  return <div className="rounded-[10px] border p-3.5"><div className="flex flex-wrap items-center justify-between gap-2"><span className="flex flex-wrap items-center gap-1.5 text-sm font-medium">{x.types.length ? x.types.map((t) => <Badge key={t} tone="info">{t}</Badge>) : bad ? 'Structured data' : 'Unknown'}</span><Badge tone={bad ? 'bad' : less ? 'warn' : 'good'}>{bad ? 'Cannot be read' : less ? 'Needs a repair' : 'Valid'}</Badge></div>
    {bad && <div className="mt-2.5 text-[13px]" role="alert">{x.broken.map((m) => <p key={m}>{x.at ? <strong>Line {x.at.line}, sign {x.at.column}: </strong> : ''}{m}</p>)}{x.at && <p className="mt-1.5 rounded-[8px] bg-muted px-2.5 py-1.5 font-mono text-[12.5px] [overflow-wrap:anywhere]">{x.at.near}<mark className="rounded-sm bg-[#fbdcd7] px-0.5 text-[#8a1c10]">{[...x.at.rest][0] ?? '▯'}</mark>{[...x.at.rest].slice(1).join('')}</p>}</div>}
    {part('Missing or wrong', x.missing, true)}{part('Would help, but is not asked for', x.better)}{x.notes.map((n) => <p key={n} className="mt-2.5 text-[13px] text-muted-foreground">{n}</p>)}
    {!open && <details className="mt-2.5 text-[13px]"><summary className="cursor-pointer text-primary">Show the code</summary><div className="mt-2"><Code text={pretty(x.code)} label="Structured data" /></div></details>}</div>
}
