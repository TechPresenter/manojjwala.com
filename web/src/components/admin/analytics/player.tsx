'use client'
import '@rrweb/replay/dist/style.css'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Replayer } from '@rrweb/replay'
import type { eventWithTime } from '@rrweb/types'
import { Bug, CircleAlert, FileText, Flag, MousePointerClick, MousePointerBan, Pause, Play, RotateCcw, RotateCw, Star, Trash2, type LucideIcon } from 'lucide-react'
import { fail, get, post, put, reload, useApi, useCan } from '@/lib/admin'
import { cn, dateEn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Label, Switch } from '@/components/ui/controls'
import { Card, CardHead, Empty, Pills, Skeleton } from '@/components/ui/display'
import { useConfirm } from '@/components/ui/overlay'
import { Loading } from '../content'
import { PageTitle } from '../shell'
import { address, DEVICES, land, size, times } from './parts'
import { clock, Trouble, type Recording } from './recordings'
import { Panes } from '../panes'

type Mark = { t: number; k: 'page' | 'click' | 'rage' | 'dead' | 'error' | 'goal'; l: string }
type Full = Recording & { marks: Mark[]; parts: number[]; newer: string | null; older: string | null }
const KIND: Record<Mark['k'], [string, LucideIcon, string]> = { page: ['Opened', FileText, '#33415a'], click: ['Pressed', MousePointerClick, '#1D5FC4'], rage: ['Rage clicks on', CircleAlert, '#b3261e'], dead: ['Nothing happened after', MousePointerBan, '#8a5200'], error: ['Error', Bug, '#b01566'], goal: ['Goal', Flag, '#0c6e46'] }
const GOAL: Record<string, string> = { add_to_cart: 'Added to the cart', contact_click: 'Pressed a contact', share: 'Shared the page', search: 'Searched', outbound: 'Went to another website' }

function Film({ r }: { r: Full }) {
  const box = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), film = useRef<Replayer | null>(null), alive = useRef(false)
  const parts = r.parts.join() // the same parts in a new list, as after "Keep", must not start the film again
  const [state, setState] = useState<'load' | 'ready' | 'broken'>('load'), [got, setGot] = useState(0), [on, setOn] = useState(false), [at, setAt] = useState(0), [length, setLength] = useState(r.seconds * 1000), [start, setStart] = useState(r.first_ms), [speed, setSpeed] = useState(1), [skip, setSkip] = useState(true)
  const fit = useCallback(() => { const f = stage.current?.querySelector('iframe'), w = stage.current?.querySelector<HTMLElement>('.replayer-wrapper'), b = box.current; if (!f || !w || !b) return; const fw = Number(f.getAttribute('width')) || r.width, fh = Number(f.getAttribute('height')) || r.height, s = Math.min(b.clientWidth / fw, b.clientHeight / fh, 1); w.style.transform = `translate(-50%,-50%) scale(${s})`; w.style.position = 'absolute'; w.style.left = '50%'; w.style.top = '50%'; w.style.transformOrigin = 'center' }, [r.width, r.height])
  useEffect(() => {
    let off = false, made: Replayer | null = null
    const root = stage.current
    ;(async () => {
      try {
        const events: eventWithTime[] = []
        for (const n of parts.split(',')) { events.push(...await get<eventWithTime[]>(`/admin/analytics/recordings/${r.id}/${n}`)); if (off) return; setGot((g) => g + 1) }
        events.sort((a, b) => a.timestamp - b.timestamp)
        const { Replayer: R } = await import('@rrweb/replay')
        if (off || !root) return
        if (events.length < 2 || !events.some((e) => e.type === 2)) return setState('broken')
        root.replaceChildren(); made = new R(events, { root, skipInactive: true, showWarning: false, mouseTail: { strokeStyle: '#D26A00', lineWidth: 3, duration: 600, lineCap: 'round' }, insertStyleRules: ['[data-reveal]{opacity:1!important;transform:none!important}'] })
        film.current = made; made.on('resize', () => setTimeout(fit)); made.on('finish', () => setOn(false))
        const m = made.getMetaData(); setLength(m.totalTime); setStart(m.startTime); made.pause(0); setState('ready'); setTimeout(fit, 50); alive.current = true
      } catch { if (!off) setState('broken') }
    })()
    const o = new ResizeObserver(fit); if (box.current) o.observe(box.current)
    return () => { off = true; alive.current = false; o.disconnect(); try { made?.destroy() } catch { /* already gone */ } film.current = null; root?.replaceChildren() }
  }, [r.id, parts, fit])
  useEffect(() => { if (!on) return; const t = setInterval(() => { const f = film.current; if (f) setAt(Math.min(length, f.getCurrentTime())) }, 100); return () => clearInterval(t) }, [on, length])
  const play = (from = at) => { const f = film.current; if (!f) return; f.play(from >= length - 50 ? 0 : from); setOn(true) }, pause = () => { film.current?.pause(); setOn(false) }
  const seek = (ms: number) => { const t = Math.max(0, Math.min(length, ms)); setAt(t); if (on) film.current?.play(t); else film.current?.pause(t); setTimeout(fit, 60) }
  const fast = (n: number) => { setSpeed(n); film.current?.setConfig({ speed: n }) }, quiet = (v: boolean) => { setSkip(v); film.current?.setConfig({ skipInactive: v }) }
  const marks = r.marks.map((m) => ({ ...m, at: Math.max(0, m.t - start) })), now = marks.reduce((a, m, i) => m.at <= at + 200 ? i : a, -1)
  return (
    <Panes name="analytics-player" cols={[1, '22rem']}>
      <Card className="overflow-hidden">
        <div ref={box} className="relative h-[62vh] min-h-72 overflow-hidden bg-[#14233b]"><div ref={stage} className="absolute inset-0" />{state !== 'ready' && <div className="absolute inset-0 grid place-items-center bg-[#14233b] text-sm text-white" role="status">{state === 'load' ? `Loading the recording, part ${Math.min(got + 1, r.parts.length)} of ${r.parts.length}` : 'This recording is not complete and cannot be played.'}</div>}</div>
        <div className="grid gap-3 px-4 py-3.5 sm:px-5">
          <div className="relative pt-4"><div className="pointer-events-none absolute inset-x-2 top-0 h-3.5" aria-hidden>{marks.map((m, i) => <span key={i} className={cn('absolute top-0 -ml-[3px] rounded-full', m.k === 'click' ? 'mt-1 size-1.5' : 'size-2.5')} style={{ left: `${m.at / Math.max(1, length) * 100}%`, background: KIND[m.k][2] }} />)}</div>
            <input type="range" min={0} max={Math.max(1, length)} step={100} value={at} disabled={state !== 'ready'} onChange={(e) => seek(Number(e.target.value))} aria-label="Position in the recording" aria-valuetext={`${clock(at / 1000)} of ${clock(length / 1000)}`} className="h-5 w-full cursor-pointer accent-[#1D5FC4]" /></div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5"><Button size="icon" disabled={state !== 'ready'} onClick={() => on ? pause() : play()} aria-label={on ? 'Pause' : 'Play'}>{on ? <Pause /> : <Play />}</Button><span className="flex gap-1"><Button size="icon-sm" variant="ghost" disabled={state !== 'ready'} onClick={() => seek(at - 10_000)} aria-label="Ten seconds back"><RotateCcw /></Button><Button size="icon-sm" variant="ghost" disabled={state !== 'ready'} onClick={() => seek(at + 10_000)} aria-label="Ten seconds on"><RotateCw /></Button></span><span className="text-sm tabular-nums">{clock(at / 1000)} / {clock(length / 1000)}</span>
            <Pills label="Speed" value={String(speed)} onChange={(k) => fast(Number(k))} items={[1, 2, 4, 8].map((n) => ({ key: String(n), label: `${n}×` }))} /><Label className="ml-auto max-sm:ml-0"><Switch checked={skip} onCheckedChange={quiet} />Skip quiet parts</Label></div>
        </div>
      </Card>
      <Card><CardHead title="What happened" text="A click on a row goes to that moment" />{!marks.length ? <Empty title="Only scrolling and reading" /> : <ol className="max-h-[64vh] overflow-y-auto py-1.5 text-sm">{marks.map((m, i) => { const [word, I, ink] = KIND[m.k], [g, ...rest] = m.k === 'goal' ? m.l.split(': ') : ['']; return <li key={i}><button type="button" disabled={state !== 'ready'} onClick={() => seek(m.at)} aria-current={i === now || undefined} className={cn('flex w-full cursor-pointer gap-3 px-5 py-2 text-left outline-none hover:bg-accent focus-visible:bg-accent', i === now && 'bg-(--soft)')}><span className="w-10 shrink-0 text-muted-foreground tabular-nums">{clock(m.at / 1000)}</span><I className="mt-0.5 size-4 shrink-0" style={{ color: ink }} aria-hidden /><span className="min-w-0 break-words">{m.k === 'goal' ? `${GOAL[g] ?? g}${rest.length && rest[0] ? `: ${rest.join(': ')}` : ''}` : <>{word} {m.k === 'page' ? <strong className="font-semibold">{address(m.l)}</strong> : m.l || 'something without words'}</>}</span></button></li> })}</ol>}</Card>
    </Panes>
  )
}
export function Player({ id }: { id: string }) {
  const { data: r, error } = useApi<Full>(`/admin/analytics/recordings/${id}`, { keepPreviousData: false, revalidateOnReconnect: false }), can = useCan(), confirm = useConfirm(), router = useRouter()
  const back = { href: '/admin/analytics/recordings', label: 'Recordings' }
  if (error) return <><PageTitle title="Recording" back={back} /><Card><Empty title={error.message} /></Card></>
  if (!r) return <Loading />
  const star = async () => { try { await put(`/admin/analytics/recordings/${id}`, { starred: !r.starred }); await reload('/admin/analytics/recordings') } catch (e) { fail(e) } }
  const remove = async () => { if (!await confirm({ title: 'Delete this recording?', text: 'This cannot be undone.' })) return; try { await post('/admin/analytics/recordings/delete', { ids: [id] }); router.push(back.href); await reload('/admin/analytics/recordings?') } catch (e) { fail(e) } }
  return (<>
    <PageTitle title={`Visit of ${dateEn(r.created_at, true)}`} text={[r.country && land(r.country), DEVICES[r.device], `${r.browser} on ${r.os}`, `${r.width} × ${r.height}`, r.source ? `from ${r.source}` : 'came directly'].filter(Boolean).join(', ')} back={back}>
      {r.older && <Button variant="outline" onClick={() => router.push(`/admin/analytics/recordings/${r.older}`)}>Older</Button>}{r.newer && <Button variant="outline" onClick={() => router.push(`/admin/analytics/recordings/${r.newer}`)}>Newer</Button>}
      {can('analytics.edit') && <><Button variant="outline" onClick={star} aria-pressed={r.starred} title="A recording with a star is not deleted automatically"><Star className={r.starred ? 'fill-[#D9A441] text-[#8a6410]' : undefined} />{r.starred ? 'Kept' : 'Keep'}</Button><Button variant="outline" onClick={remove}><Trash2 />Delete</Button></>}
    </PageTitle>
    <div className="mb-4 flex flex-wrap items-center gap-2 text-sm"><Trouble r={r} /><span className="text-muted-foreground">{times(r.pages, 'page')}, {times(r.clicks, 'click')}, {size(r.bytes)}. Recorded with the visitor&apos;s consent; typed text is not in it.</span></div>
    {r.parts.length ? <Film key={r.id} r={r} /> : <Skeleton className="h-96" />}
  </>)
}
