'use client'
import Link from 'next/link'
import { useState } from 'react'
import { ExternalLink, Eye, Hash, MousePointerClick, Newspaper, Percent, PlugZap, Search } from 'lucide-react'
import { useApi } from '@/lib/admin'
import { cn, dateEn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardHead, Empty, Pills, Table } from '@/components/ui/display'
import { Input } from '@/components/ui/input'
import { BLUE, DailyChart, ORANGE } from '../charts'
import { Loading } from '../content'
import { PageTitle } from '../shell'
import { CONNECT, CONSOLE_STEPS, Figure, Figures, Move, NotConnected, Note, num, safe, useParam } from './common'

type Sum = { clicks: number; impressions: number; ctr: number; position: number }
type Line = Sum & { key: string; before: { clicks: number; impressions: number; position: number } | null }
type Data = { connected: false } | { connected: true; type: string; from: string; to: string; totals: Sum; before: Sum; days: { day: string; clicks: number; impressions: number; position: number }[]; queries: Line[]; pages: Line[]; countries: Line[]; devices: Line[]; read_at: string }
/** Where on Google something was shown. The feed and Google News know neither search words nor places. */
const TYPES: Record<string, { label: string; shown: string; none: string }> = {
  web: { label: 'Web', shown: 'in the results', none: '' },
  discover: { label: 'Discover', shown: 'in the feed on phones', none: 'Google keeps this report only for websites whose pages were shown in Discover. It fills by itself; Google Discover in the menu says what helps.' },
  googleNews: { label: 'Google News', shown: 'in the Google News app and on news.google.com', none: 'Nothing was shown in Google News in this time. Google chooses the websites for it by itself.' },
  image: { label: 'Images', shown: 'among the pictures', none: 'No picture of this website was shown in this time. Picture texts help Google understand them.' },
  video: { label: 'Video', shown: 'among the videos', none: 'No video of this website was shown in this time.' },
}
const DEVICES: Record<string, string> = { MOBILE: 'Phone', DESKTOP: 'Computer', TABLET: 'Tablet' }
/** Three-letter country codes of Google; the usual ones by name, others as they come. */
const LANDS: Record<string, string> = { ind: 'IN', usa: 'US', gbr: 'GB', can: 'CA', aus: 'AU', are: 'AE', npl: 'NP', deu: 'DE', sgp: 'SG', mus: 'MU', fji: 'FJ', bgd: 'BD', pak: 'PK', lka: 'LK', qat: 'QA', sau: 'SA', kwt: 'KW', omn: 'OM', nzl: 'NZ', zaf: 'ZA', nld: 'NL', fra: 'FR', jpn: 'JP', mys: 'MY', idn: 'ID', ita: 'IT', esp: 'ES', rus: 'RU', bra: 'BR', chn: 'CN', irl: 'IE', che: 'CH', swe: 'SE', nor: 'NO', bel: 'BE', aut: 'AT', pol: 'PL', tha: 'TH', hkg: 'HK', bhr: 'BH', tur: 'TR', phl: 'PH', vnm: 'VN', kor: 'KR', mex: 'MX', ken: 'KE', nga: 'NG', isr: 'IL', dnk: 'DK', fin: 'FI', prt: 'PT' }
const land = (k: string) => { const c = LANDS[k.toLowerCase()]; return c ? new Intl.DisplayNames(['en'], { type: 'region' }).of(c) ?? k.toUpperCase() : k === 'zzz' ? 'Unknown' : k.toUpperCase() }

export function Console() {
  const [days, setDays] = useParam('days', '28'), [asked, setType] = useParam('type', 'web'), type = TYPES[asked] ? asked : 'web', feed = type === 'discover' || type === 'googleNews', [picked, setTab] = useParam('tab'), [figure, setFigure] = useState<'clicks' | 'impressions'>('clicks'), [q, setQ] = useState('')
  const { data, error } = useApi<Data>(`/admin/seo/search-console?days=${days}&type=${type}`)
  if (error) return <><PageTitle title="Search Console" /><Note tone="warn">{error.message}</Note><Button asChild variant="outline"><Link href={CONNECT}><PlugZap />Open the connection</Link></Button></>
  if (!data) return <Loading />
  if (!data.connected) return <><PageTitle title="Search Console" text="What people searched before they came here" /><NotConnected title="Google Search Console is not connected" text="Google then shows here how often this website appeared in the results and how often somebody clicked." shows={[[MousePointerClick, 'Clicks and appearances', 'For every day, compared with the time before'], [Search, 'Words and pages', 'What people typed and which page they got'], [Hash, 'Countries and devices', 'Where readers search and with what'], [Newspaper, 'Discover, News, Images and Video', 'The same figures for each part of Google']]} steps={CONSOLE_STEPS} /></>
  const tabs = [...(feed ? [] : [{ key: 'queries', label: 'Words' }]), { key: 'pages', label: 'Pages' }, { key: 'countries', label: 'Countries' }, ...(data.devices.length ? [{ key: 'devices', label: 'Devices' }] : [])], tab = tabs.some((x) => x.key === picked) ? picked : tabs[0].key, old = data.type !== type
  const { totals: t, before: b } = data, list = (data[tab as 'queries'] ?? data.pages).filter((r) => !q || (tab === 'countries' ? land(r.key) : r.key).toLowerCase().includes(q.toLowerCase()))
  const name = (k: string) => tab === 'countries' ? land(k) : tab === 'devices' ? DEVICES[k] ?? k : k
  return <>
    <PageTitle title="Search Console" text={`${dateEn(data.from)} to ${dateEn(data.to)}, compared with the ${days} days before`}><Button asChild variant="outline"><a href="https://search.google.com/search-console" target="_blank" rel="noopener"><ExternalLink />Open at Google</a></Button></PageTitle>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3"><Pills label="Part of Google" value={type} onChange={(v) => { setType(v); setQ('') }} items={Object.entries(TYPES).map(([key, x]) => ({ key, label: x.label }))} /><Pills label="Period" value={days} onChange={setDays} items={[{ key: '7', label: '7 days' }, { key: '28', label: '28 days' }, { key: '90', label: '90 days' }]} /></div>
    {!old && !t.impressions && TYPES[type].none && <Note>{TYPES[type].none}</Note>}
    <div className={cn('transition-opacity', old && 'opacity-50')} aria-busy={old}>
    <Figures><Figure icon={MousePointerClick} hue="blue" value={num(t.clicks)} label="Clicks" note={<Move now={t.clicks} before={b.clicks} />} /><Figure icon={Eye} hue="orange" value={num(t.impressions)} label="Times shown" note={<Move now={t.impressions} before={b.impressions} />} /><Figure icon={Percent} hue="green" value={`${num(t.ctr, 1)}%`} label="Of them clicked" note={<Move now={t.ctr} before={b.ctr} digits={1} />} />{!feed && <Figure icon={Hash} hue="violet" value={num(t.position, 1)} label="Average place" note={<Move now={t.position} before={b.position} less digits={1} />} />}</Figures>
    <Card className="mb-5"><CardHead title={figure === 'clicks' ? 'Clicks for each day' : 'Times shown for each day'} action={<Pills label="Figure" value={figure} onChange={(v) => setFigure(v as 'clicks')} items={[{ key: 'clicks', label: 'Clicks', dot: BLUE }, { key: 'impressions', label: 'Times shown', dot: ORANGE }]} />} /><div className="p-5">{!data.days.length ? <Empty title="No figures in this time" /> : <DailyChart data={data.days} series={[figure === 'clicks' ? { key: 'clicks', label: 'Clicks', color: BLUE } : { key: 'impressions', label: 'Times shown', color: ORANGE }]} label={figure === 'clicks' ? 'Clicks from Google for each day' : `Times shown ${TYPES[type].shown} for each day`} />}</div></Card>
    <Card><div className="flex flex-wrap items-center justify-between gap-3 border-b p-4"><Pills label="List" value={tab} onChange={(v) => { setTab(v); setQ('') }} items={tabs} /><Input type="search" className="w-56 max-sm:w-full" aria-label="Find in the list" placeholder="Find in the list" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {!list.length ? <Empty title="Nothing in this time" /> : <Table><thead><tr><th>{{ pages: 'Page', countries: 'Country', devices: 'Device' }[tab] ?? 'Word'}</th><th className="text-right">Clicks</th><th className="text-right">Change</th><th className="text-right">Times shown</th><th className="text-right">Clicked</th>{!feed && <><th className="text-right">Place</th><th className="text-right">Change</th></>}</tr></thead><tbody>{list.map((r) => <tr key={r.key}><td className="min-w-52 font-medium" lang={tab === 'queries' ? 'hi' : undefined}>{tab === 'pages' ? <a href={r.key} target="_blank" rel="noopener" className="break-all hover:underline">{safe(r.key)}</a> : name(r.key)}</td><td className="text-right tabular-nums">{num(r.clicks)}</td><td className="text-right"><Move now={r.clicks} before={r.before?.clicks} /></td><td className="text-right tabular-nums">{num(r.impressions)}</td><td className="text-right tabular-nums">{num(r.ctr, 1)}%</td>{!feed && <><td className="text-right tabular-nums">{num(r.position, 1)}</td><td className="text-right"><Move now={r.position} before={r.before?.position} less digits={1} /></td></>}</tr>)}</tbody></Table>}
      <p className="border-t px-5 py-3 text-[13px] text-muted-foreground">Read {dateEn(data.read_at, true)}. Google’s figures are about two days old{feed ? '. For this part Google tells neither search words nor places.' : ', and very rare words are left out by Google.'}</p></Card></div>
  </>
}
