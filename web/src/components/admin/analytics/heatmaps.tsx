'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Flame, MousePointerClick, RefreshCw } from 'lucide-react'
import { useApi } from '@/lib/admin'
import { locate } from '@/lib/element'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge, Card, CardHead, Empty, Pills, Skeleton, Table } from '@/components/ui/display'
import { NativeSelect } from '@/components/ui/input'
import { Loading } from '../content'
import { usePeriod } from '../filters'
import { PageTitle } from '../shell'
import { address, num, span, times } from './parts'
import { Panes } from '../panes'

type Page = { path: string; title: string | null; views: number; mobile: number; tablet: number; desktop: number; scroll: number | null; clicks: number; rage: number; dead: number }
type Spot = { s: string; l: string | null; k: 'click' | 'rage' | 'dead'; ox: number; oy: number; y: number; n: number }
type Item = { s: string; label: string | null; clicks: number; rage: number; dead: number }
type Map_ = { spots: Spot[]; items: Item[]; counts: { clicks: number; rage: number; dead: number }; views: number; seconds: number; scroll: number; reach: { to: number; share: number }[] }
type Box = { left: number; top: number; width: number; height: number }
type Mode = 'click' | 'parts' | 'scroll' | 'stuck'
const WIDTH = { desktop: 1366, tablet: 820, mobile: 390 } as const
type Device = keyof typeof WIDTH
/** From pale to dark, so the order can be seen without telling colours apart. */
const RAMP: [number, number, number, number][] = [[0, 255, 224, 102], [.35, 255, 160, 28], [.65, 224, 52, 32], [1, 96, 0, 30]]
const tint = (v: number) => { const i = Math.max(1, RAMP.findIndex((r) => r[0] >= v)), a = RAMP[i - 1], b = RAMP[i], t = (v - a[0]) / (b[0] - a[0]); return [1, 2, 3].map((k) => Math.round(a[k] + (b[k] - a[k]) * t)) }
const RAMP_CSS = `linear-gradient(90deg,${RAMP.map((r) => `rgb(${r[1]} ${r[2]} ${r[3]}) ${r[0] * 100}%`).join(',')})`
/** Shown as visitors see the page once everything has appeared: no notices, no windows, nothing waiting to fade in. */
const CALM = '[role=dialog],[aria-label="Privacy choice"],.no-print.fixed,.not-embedded{display:none!important}[data-reveal]{opacity:1!important;transform:none!important}#main{min-height:0!important}html{scroll-behavior:auto!important}'

const find = (doc: Document, s: Spot): Box | null => { const r = locate(doc, s.s, s.l, s.y)?.getBoundingClientRect(); return r && r.width && r.height ? { left: r.left, top: r.top, width: r.width, height: r.height } : null }
const calm = (doc: Document) => { const style = doc.createElement('style'); style.textContent = CALM; doc.head.append(style) }
function paint(canvas: HTMLCanvasElement, w: number, h: number, dots: { x: number; y: number; n: number }[], radius: number) {
  canvas.width = w; canvas.height = h
  const c = canvas.getContext('2d', { willReadFrequently: true })
  if (!c || !dots.length) return
  const top = Math.max(...dots.map((d) => d.n))
  for (const d of dots) { const g = c.createRadialGradient(d.x, d.y, 0, d.x, d.y, radius); g.addColorStop(0, `rgba(0,0,0,${.25 + .6 * Math.sqrt(d.n / top)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(d.x - radius, d.y - radius, radius * 2, radius * 2) }
  const img = c.getImageData(0, 0, w, h), p = img.data
  for (let i = 3; i < p.length; i += 4) if (p[i]) { const v = p[i] / 255, [r, g, b] = tint(Math.min(1, v * 1.1)); p[i - 3] = r; p[i - 2] = g; p[i - 1] = b; p[i] = Math.min(215, 60 + v * 200) }
  c.putImageData(img, 0, 0)
}

function Viewer({ path, device, mode, data, hot }: { path: string; device: Device; mode: Mode; data: Map_; hot: string | null }) {
  const frame = useRef<HTMLIFrameElement>(null), canvas = useRef<HTMLCanvasElement>(null), hold = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(900), [room, setRoom] = useState(0), [boxes, setBoxes] = useState<Record<string, Box | null> | null>(null), width = WIDTH[device], scale = room ? Math.min(1, room / width) : 1
  const spots = useMemo(() => [...new Map(data.spots.map((s) => [s.s, s])).values()], [data])
  const measure = useCallback(() => {
    const doc = frame.current?.contentDocument
    if (!doc?.body || doc.location.href === 'about:blank') return
    setHeight(Math.min(16000, Math.max(400, Math.round(doc.body.getBoundingClientRect().height)))); setBoxes(Object.fromEntries(spots.map((s) => [s.s, find(doc, s)])))
  }, [spots])
  const ready = () => {
    const doc = frame.current?.contentDocument
    if (!doc?.head) return
    calm(doc); measure(); for (const ms of [600, 1800, 4000]) setTimeout(measure, ms)
  }
  useEffect(() => { const el = hold.current; if (!el) return; const o = new ResizeObserver(([e]) => setRoom(e.contentRect.width)); o.observe(el); return () => o.disconnect() }, [])
  useEffect(() => { const t = setTimeout(measure, 60); return () => clearTimeout(t) }, [measure])
  useEffect(() => {
    if (!canvas.current || !boxes) return
    const dots = mode === 'scroll' || mode === 'parts' ? [] : data.spots.filter((s) => mode === 'click' ? s.k === 'click' : s.k !== 'click').flatMap((s) => { const b = boxes[s.s]; return b ? [{ x: Math.round(b.left + b.width * s.ox / 1000), y: Math.round(b.top + b.height * s.oy / 1000), n: s.n }] : [] })
    paint(canvas.current, width, height, dots, device === 'mobile' ? 30 : 40)
  }, [boxes, data, mode, width, height, device])
  const gone = boxes ? data.items.filter((i) => !boxes[i.s]).reduce((a, i) => a + i.clicks, 0) : 0, most = Math.max(1, ...data.items.map((i) => i.clicks)), mark = hot && boxes?.[hot]
  return (<>
    <div ref={hold} className="max-h-[78vh] overflow-auto rounded-b-[14px] bg-[#dfe5ee]" tabIndex={0} aria-label={`${address(path)} with the map on it`}>
      <div className="relative mx-auto overflow-hidden bg-white" style={{ width: width * scale, height: height * scale }}>
        {!boxes && <p role="status" className="absolute inset-x-0 top-24 z-10 text-center text-sm text-muted-foreground">Opening the page…</p>}
        <div className="absolute top-0 left-0 origin-top-left" style={{ width, height, transform: `scale(${scale})` }}>
          <iframe ref={frame} key={`${path} ${device}`} src={path} title={`The page ${address(path)}`} tabIndex={-1} onLoad={ready} className="pointer-events-none absolute inset-0 size-full border-0" />
          <canvas ref={canvas} className={cn('pointer-events-none absolute top-0 left-0', (mode === 'scroll' || mode === 'parts') && 'hidden')} />
          {mode === 'parts' && boxes && data.items.map((i, n) => { const b = boxes[i.s]; return b && i.clicks > 0 && <div key={i.s} title={`${i.label ?? 'Without words'}: ${times(i.clicks, 'click')}`} className="absolute border-2 border-[#7a0019]/70" style={{ ...b, background: `rgb(${tint(i.clicks / most).join(' ')} / .35)` }}><span className="absolute top-0 left-0 bg-[#14233b] px-1.5 text-[13px] leading-5 font-bold whitespace-nowrap text-white">{n + 1}: {Math.round(i.clicks / Math.max(1, data.counts.clicks) * 100)}%</span></div> })}
          {mode === 'scroll' && data.reach.map((r) => <div key={r.to} className="absolute inset-x-0" style={{ top: `${r.to - 5}%`, height: '5%', background: `rgb(${tint(r.share / 100).join(' ')} / .3)` }}>{r.to % 10 === 0 && <span className="absolute right-3 bottom-0 rounded-t-md bg-[#14233b] px-2.5 py-1 text-[15px] font-bold text-white">{Math.round(r.share)}% see this</span>}</div>)}
          {mark && <div className="absolute z-10 rounded-sm outline-[5px] outline-[#1D5FC4]" style={{ left: mark.left - 4, top: mark.top - 4, width: mark.width + 8, height: mark.height + 8 }} />}
        </div>
      </div>
    </div>
    {gone > 0 && <p className="px-1 text-[13px] text-muted-foreground">{times(gone, 'click')} went to things that are not visible now, such as an open menu or a part that has changed since.</p>}
  </>)
}

export function Heatmaps() {
  const p = usePeriod(), path = p.v.path, device = (p.v.device in WIDTH ? p.v.device : 'desktop') as Device, mode = (p.v.map || 'click') as Mode, q = new URLSearchParams(Object.entries(p.v).filter(([k]) => ['from', 'to', 'days'].includes(k)))
  if (!q.has('from') && !q.has('days')) q.set('days', '30')
  const { data: list, error } = useApi<{ pages: Page[]; on: boolean }>(`/admin/analytics/heatmaps?${q}`), { data: map, isValidating } = useApi<Map_>(path ? `/admin/analytics/heatmaps/map?${q}&path=${encodeURIComponent(path)}&device=${device}` : null)
  const [hot, setHot] = useState<string | null>(null), here = list?.pages.find((x) => x.path === path), open = (x: Page) => p.set({ path: x.path, device: x.mobile > x.desktop ? 'mobile' : 'desktop' })
  return (<>
    <PageTitle title="Heatmaps" text="Where visitors press and how far they scroll, on the page itself. Kept without the person or the visit." />
    <div className="mb-5">{p.bar}</div>
    {list && !list.on && <p className="mb-5 rounded-[14px] border border-[#f0d5a8] bg-[#fff6e6] px-5 py-3.5 text-sm text-[#6b3f00]">Clicks are not counted at the moment. <Link href="/admin/analytics/counting" className="font-semibold underline">Turn it on under Counting.</Link></p>}
    {error && !list ? <Card><Empty title="The figures could not be read" text={error.message} /></Card> : !list ? <Loading /> : !path ? (
      <Card><CardHead icon={Flame} tone="orange" title="Choose a page" />{!list.pages.length ? <Empty icon={<Flame />} title="No page was opened in this period" /> : <Table><thead><tr><th>Page</th><th className="text-right">Views</th><th className="text-right">Clicks</th><th className="text-right">Rage</th><th className="text-right">Dead</th><th className="text-right">Read to</th><th><span className="sr-only">Open</span></th></tr></thead><tbody>{list.pages.map((x) => <tr key={x.path}><td className="min-w-44"><button type="button" onClick={() => open(x)} className="block max-w-[30rem] cursor-pointer rounded text-left outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring max-sm:max-w-[12rem]"><span className="block truncate font-medium">{address(x.path)}</span>{x.title && <span className="block truncate text-[13px] text-muted-foreground">{x.title}</span>}</button></td><td className="text-right tabular-nums">{num(x.views)}</td><td className="text-right tabular-nums">{num(x.clicks)}</td><td className="text-right tabular-nums">{x.rage || '–'}</td><td className="text-right tabular-nums">{x.dead || '–'}</td><td className="text-right tabular-nums">{x.scroll === null ? '–' : `${x.scroll}%`}</td><td className="text-right"><Button size="sm" variant="outline" onClick={() => open(x)}>Open the map</Button></td></tr>)}</tbody></Table>}</Card>
    ) : (
      <div className="grid gap-4">
        <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
          <label className="block min-w-0 grow sm:max-w-md"><span className="mb-1 block text-[13px] font-medium text-muted-foreground">Page</span><NativeSelect value={path} onChange={(e) => p.set({ path: e.target.value })}><option value="">Choose a page</option>{!here && <option value={path}>{address(path)}</option>}{list.pages.map((x) => <option key={x.path} value={x.path}>{address(x.path)} ({num(x.clicks)})</option>)}</NativeSelect></label>
          <Pills label="Device" value={device} onChange={(k) => p.set({ device: k })} items={[{ key: 'desktop', label: 'Computer', count: here?.desktop }, { key: 'mobile', label: 'Phone', count: here?.mobile }, { key: 'tablet', label: 'Tablet', count: here?.tablet }]} />
        </div>
        <Pills label="Kind of map" value={mode} onChange={(k) => p.set({ map: k })} items={[{ key: 'click', label: 'Clicks', count: map?.counts.clicks }, { key: 'parts', label: 'By element' }, { key: 'scroll', label: 'Scrolling' }, { key: 'stuck', label: 'Rage and dead', count: map ? map.counts.rage + map.counts.dead : undefined }]} />
        {!map ? <Skeleton className="h-96" /> : <Panes name="heatmaps" cols={[1, '22rem']} className={cn('transition-opacity', isValidating && 'opacity-70')}>
          <div className="grid min-w-0 gap-2"><Card className="overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b px-5 py-3 text-[13px] text-muted-foreground"><span>{times(map.views, 'view')} on this device{map.seconds > 0 && `, ${span(map.seconds)} on average`}{map.scroll > 0 && `, read to ${map.scroll}%`}</span><span className="flex items-center gap-2">{mode === 'scroll' ? 'Few see it' : 'Few'}<span className="h-2.5 w-28 rounded-full" style={{ background: RAMP_CSS }} aria-hidden />{mode === 'scroll' ? 'All see it' : 'Many clicks'}</span></div>
            <Viewer key={`${path} ${device}`} path={path} device={device} mode={mode} data={map} hot={hot} /></Card></div>
          <Card><CardHead icon={MousePointerClick} title="What was pressed" text="Point at a row to see it on the page" />{!map.items.length ? <Empty title="No clicks on this device yet" text="Choose a longer period or another device." /> : <ol className="max-h-[70vh] divide-y overflow-y-auto text-sm">{map.items.map((i, n) => <li key={i.s}><button type="button" onMouseEnter={() => setHot(i.s)} onMouseLeave={() => setHot(null)} onFocus={() => setHot(i.s)} onBlur={() => setHot(null)} className="flex w-full cursor-default items-center gap-3 px-5 py-2.5 text-left outline-none hover:bg-accent focus-visible:bg-accent"><span className="w-6 shrink-0 text-right text-muted-foreground tabular-nums">{n + 1}</span><span className="min-w-0 flex-1 truncate">{i.label || 'Something without words'}</span>{i.rage > 0 && <Badge tone="bad" title="Rage clicks">{i.rage} rage</Badge>}{i.dead > 0 && <Badge tone="warn" title="Dead clicks">{i.dead} dead</Badge>}<strong className="tabular-nums">{num(i.clicks)}</strong></button></li>)}</ol>}</Card>
        </Panes>}
        <Button variant="ghost" className="justify-self-start" onClick={() => p.set({ path: '', device: '', map: '' })}><RefreshCw />Another page</Button>
      </div>)}
  </>)
}
