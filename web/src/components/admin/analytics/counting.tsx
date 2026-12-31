'use client'
import { useRef, useState } from 'react'
import { Check, Copy, Database, Eraser, FileText, LoaderCircle, MapPin, ShieldCheck, Trash2, Upload, X } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError } from '@/lib/client'
import { api, del, fail, post, reload, useApi, useCan } from '@/lib/admin'
import { dateEn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardHead, Empty } from '@/components/ui/display'
import { Input, NativeSelect } from '@/components/ui/input'
import { useConfirm } from '@/components/ui/overlay'
import { useBusy } from '../auth'
import { Loading } from '../content'
import { GroupForm, useSettings } from '../settings'
import { PageTitle } from '../shell'
import { num, size, times } from './parts'
import { Panes } from '../panes'

type Data = { settings: Record<string, unknown>; ip: string; geo: { type: string; made: string; bytes: number } | null; stored: { events: number; first: string | null; days: number; clicks: number; reports: number; replays: { count: number; bytes: number }; bytes: number } }
const PART = 1_500_000 // below the smallest limit common on web hosts
function Places({ geo, can }: { geo: Data['geo']; can: boolean }) {
  const file = useRef<HTMLInputElement>(null), [at, setAt] = useState<number | null>(null), confirm = useConfirm()
  const send = async (f: File) => {
    const of = Math.max(1, Math.ceil(f.size / PART))
    try { for (let i = 0; i < of; i++) { setAt(Math.round(i / of * 100)); const body = new FormData(); body.append('piece', f.slice(i * PART, (i + 1) * PART)); await api('POST', `/admin/analytics/counting/places?part=${i}&of=${of}`, body) } toast.success('States and cities are known from now on'); await reload('/admin/analytics') } catch (e) { fail(e as ApiError) }
    setAt(null); if (file.current) file.current.value = ''
  }
  const remove = async () => { if (!await confirm({ title: 'Remove the city file?', text: 'New visits will show only the country. Places already counted stay.', action: 'Remove' })) return; try { await del('/admin/analytics/counting/places'); await reload('/admin/analytics') } catch (e) { fail(e) } }
  return <Card><CardHead icon={MapPin} title="States and cities" /><div className="grid gap-4 p-5 text-sm">
    {geo ? <p><strong>A file is in use.</strong> {geo.type || 'City file'}{geo.made && ` of ${dateEn(geo.made)}`}, {size(geo.bytes)}.</p> : <p>Without a file, only the country is known, from Cloudflare or the time zone of the device. A free file adds states and cities. The look-up happens on your own server.</p>}
    <p className="text-muted-foreground">Download “IP to City Lite” in the MMDB format from db-ip.com, then choose it here as it is (.mmdb or .mmdb.gz). A new one appears every month. Its licence asks you to name DB-IP on the website when you use it.</p>
    {can && <div className="flex flex-wrap items-center gap-2"><input ref={file} type="file" accept=".mmdb,.gz" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) send(f) }} /><Button variant="outline" disabled={at !== null} onClick={() => file.current?.click()}>{at === null ? <Upload /> : <LoaderCircle className="animate-spin" />}{at === null ? geo ? 'Replace the file' : 'Choose the file' : `Uploading, ${at}%`}</Button>{geo && <Button variant="ghost" onClick={remove}><X />Remove</Button>}</div>}</div></Card>
}
const KEPT = ['The address of the page and its title', 'The website or campaign link the visitor came from', 'Country, and state and city if a file is added', 'Phone or computer, browser, system and its language', 'Time on the page, how far it was read, what was pressed', 'Words typed into the search box of the website', 'Goals such as an order, a message or a donation'], NEVER = ['The network (IP) address', 'Names, email addresses or phone numbers', 'Anything typed into a form', 'Clicks and recordings on the checkout, order and thank-you pages', 'Anything on other websites']
/** Plain words for the privacy page, matching what is switched on now. */
const privacy = (s: Record<string, unknown>) => [
  'Statistics', s.enabled ? `We count visits to this website ourselves, on our own server. No other company receives these figures. We store which page was opened, the website you came from, your country, the kind of device and browser, how long the page was open, what was pressed and what was searched for on this website. Your network address is not stored. It is turned into a code that is valid for one day, so that several pages can be counted as one visit, and the next day that code is replaced by a random one. Single visits are deleted after ${s.keep_months} months.` : 'We do not count visits to this website.',
  ...(s.enabled && s.replay ? [`If you agree, we also record how you move through the website: the pages, clicks, scrolling and mouse movements. What you type is never recorded, and the checkout, order and thank-you pages are left out. Recordings are deleted after ${s.replay_days} days.`] : []),
  ...(s.enabled && s.returning ? ['If you agree, a note in your browser tells us that you have been here before. It contains no name and no number.'] : []),
  ...(s.enabled && (s.replay || s.returning) ? ['You can change your answer at any time with the link “Change my privacy choice”. (Editor: link these words to #privacy-choice.)'] : []),
].join('\n\n')
function Reset({ stored }: { stored: Data['stored'] }) {
  const [what, setWhat] = useState('recordings'), [typed, setTyped] = useState(''), f = useBusy()
  const go = () => f.run(async () => { try { await post('/admin/analytics/counting/reset', { what, confirm: typed }); setTyped(''); toast.success('Deleted'); await reload('/admin/analytics', '/admin/dashboard') } catch (e) { fail(e); throw e } })
  return <Card><CardHead icon={Eraser} tone="pink" title="Start again from zero" /><form className="grid gap-4 p-5 text-sm" onSubmit={(e) => { e.preventDefault(); go() }}><p className="text-muted-foreground">Orders, donations, messages and saved reports stay. Only statistics are deleted, and they cannot be brought back.</p><div className="grid gap-3 sm:grid-cols-2"><label className="block"><span className="mb-1 block font-medium">Delete</span><NativeSelect value={what} onChange={(e) => setWhat(e.target.value)}><option value="recordings">All recordings ({num(stored.replays.count)})</option><option value="clicks">All clicks for heatmaps ({num(stored.clicks)})</option><option value="all">All statistics and recordings</option></NativeSelect></label><label className="block"><span className="mb-1 block font-medium">Type DELETE to confirm</span><Input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" /></label></div><Button type="submit" variant="destructive" className="justify-self-start" disabled={typed !== 'DELETE' || f.busy}><Trash2 />Delete</Button></form></Card>
}
/** Puts the address of this computer into the list of addresses to leave out. */
function Leave({ ip }: { ip: string }) {
  const s = useSettings('traffic'), list = String(s.v.skip_ips ?? '').split(/[\s,;]+/).filter(Boolean)
  if (!s.g?.can_edit || list.includes(ip)) return <p className="text-[13px] text-muted-foreground">Your address now: {ip}{list.includes(ip) && ', left out'}</p>
  return <p className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">Your address now: {ip}. One address per line; 203.0.113.* and 203.0.113.0/24 leave out a whole network.<Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(ip).then(() => toast.success('Copied. Paste it into the list above.'), () => {}) }}><Copy />Copy</Button></p>
}
export function Counting() {
  const { data: d, error } = useApi<Data>('/admin/analytics/counting'), can = useCan()('analytics.edit'), s = useSettings('traffic'), [copied, setCopied] = useState(false)
  if (error && !d) return <><PageTitle title="Counting" /><Card><Empty title="The settings could not be read" text={error.message} /></Card></>
  if (!d) return <Loading />
  const st = d.stored, facts: [string, string][] = [['Page views and actions', num(st.events)], ['Oldest', st.first ? dateEn(st.first) : 'None'], ['Days with kept totals', num(st.days)], ['Clicks for heatmaps', num(st.clicks)], ['Space for statistics', size(st.bytes)], ['Recordings', `${num(st.replays.count)}, ${size(st.replays.bytes)}`]]
  const text = privacy({ ...d.settings, ...s.g?.values })
  return (<>
    <PageTitle title="Counting" text="What is counted, for how long, and what visitors are asked." />
    <Panes name="analytics-counting" cols={[1, 1]}>
      <div className="grid gap-5">
        <GroupForm group="traffic" title="Visits" text="Works without cookies and without a question to the visitor. Only returning visitors need consent." only={['enabled', 'skip_team', 'skip_ips', 'returning', 'keep_months']} foot={<Leave ip={d.ip} />} />
        <GroupForm group="traffic" title="Heatmaps and recordings" text="Clicks for heatmaps are kept without the person. A recording is made only after the visitor has agreed." only={['heat', 'replay', 'replay_sample', 'replay_minutes', 'replay_days', 'replay_mb', 'ask']} />
      </div>
      <div className="grid gap-5">
        <Card><CardHead icon={Database} title="Stored on your server" /><dl className="grid grid-cols-2 gap-x-6 gap-y-4 p-5 text-sm sm:grid-cols-3">{facts.map(([k, v]) => <div key={k}><dt className="text-[13px] text-muted-foreground">{k}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>)}</dl><p className="border-t px-5 py-3 text-[13px] text-muted-foreground">Totals of each day stay when single visits are deleted, so years can still be compared. Recordings are not part of the backups.</p></Card>
        <Card><CardHead icon={ShieldCheck} tone="green" title="What is stored, and what never" /><div className="grid gap-5 p-5 text-sm sm:grid-cols-2"><ul className="grid content-start gap-2">{KEPT.map((x) => <li key={x} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-[#14663a]" aria-label="Stored" />{x}</li>)}</ul><ul className="grid content-start gap-2">{NEVER.map((x) => <li key={x} className="flex gap-2"><X className="mt-0.5 size-4 shrink-0 text-[#a3261a]" aria-label="Never stored" />{x}</li>)}</ul></div></Card>
        <Card><CardHead icon={FileText} title="A text for your privacy page" text="It follows the settings on this screen" action={<Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(text).then(() => { setCopied(true); toast.success('Copied') }, () => toast.error('Copying was not allowed. Mark the text and copy it.')) }}>{copied ? <Check /> : <Copy />}Copy</Button>} /><p className="max-h-64 overflow-y-auto p-5 text-sm whitespace-pre-line">{text}</p></Card>
        <Places geo={d.geo} can={can} />
        {can && <Reset stored={st} />}
      </div>
    </Panes>
    {st.replays.count > 0 && !d.settings.replay && <p className="mt-4 text-sm text-muted-foreground">{times(st.replays.count, 'recording')} from before are still stored. They are deleted after their time, or with “Start again from zero”.</p>}
  </>)
}
