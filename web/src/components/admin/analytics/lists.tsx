'use client'
import Link from 'next/link'
import { Clock, Compass, CornerDownRight, ExternalLink, Flame, Globe, Languages, Laptop, LayoutGrid, MapPin, Megaphone, MonitorSmartphone, UserRoundCheck } from 'lucide-react'
import { Card, CardHead, Empty } from '@/components/ui/display'
import { Hours } from '../charts'
import { busiest } from './overview'
import { Csv, Figures, Kpis, pct, Screen, Shares, span, Switched, useStats, type Group, type PageRow } from './parts'
import { Panes } from '../panes'

const SHOP = ['visits', 'visitors', 'bounce', 'per_visit', 'acted', 'orders', 'revenue', 'rate']
export function Sources() {
  const s = useStats<{ channels: Group[]; sources: Group[]; campaigns: Group[]; outbound: { label: string; views: number }[] }>('/sources'), d = s.d
  return (
    <Screen s={s} title="Sources" text="Where visitors come from, by the first page of each visit. A click on a row shows only those visits.">{d && <>
      <Card><CardHead icon={Compass} title="Channels" text="Every visit belongs to one of these" action={<Csv onClick={() => s.save('channel', 'channels')} />} /><Figures rows={d.channels} by="channel" first="Channel" cols={SHOP} onPick={s.pick('channel')} few /></Card>
      <Card><CardHead icon={Globe} title="Websites and links" action={<Csv onClick={() => s.save('source', 'sources')} />} /><Figures rows={d.sources} by="source" first="Source" cols={SHOP} onPick={s.pick('source')} few /></Card>
      <Card><CardHead icon={Megaphone} tone="orange" title="Campaigns" text="Links with a campaign name, such as your short links and newsletters" action={<Csv onClick={() => s.save('campaign', 'campaigns')} />} />{d.campaigns.length ? <Figures rows={d.campaigns} by="campaign" first="Campaign" cols={SHOP} onPick={s.pick('campaign')} few /> : <Empty icon={<Megaphone />} title="No campaign links used in this period" text="Make a short link under Marketing and share it. Its results show here." />}</Card>
      <Card className="lg:max-w-2xl"><CardHead icon={CornerDownRight} title="Where they go next" text="Links to other websites that were pressed" /><Shares rows={d.outbound} by="outbound" value="views" empty="No clicks to other websites in this period." /></Card>
    </>}</Screen>
  )
}
const tools = (path: string) => <span className="inline-flex gap-1"><Link href={`/admin/analytics/heatmaps?path=${encodeURIComponent(path)}`} title="Heatmap" aria-label={`Heatmap of ${path}`} className="grid size-8 place-items-center rounded-lg text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"><Flame className="size-4" /></Link><a href={path} target="_blank" rel="noreferrer" title="Open the page" aria-label={`Open ${path}`} className="grid size-8 place-items-center rounded-lg text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"><ExternalLink className="size-4" /></a></span>
export function PagesReport() {
  const s = useStats<{ pages: PageRow[]; entries: Group[]; exits: Group[] }>('/pages'), d = s.d
  return (
    <Screen s={s} title="Pages" text="What is read, how long and how far, and where visits begin and end.">{d && <Switched icon={LayoutGrid} title="Pages" action={(k) => <Csv onClick={() => s.save(k, `pages-${k}`)} />} tabs={[
      { key: 'page', label: 'All pages', body: <div className="pt-4"><Figures rows={d.pages} by="path" first="Page" cols={['views', 'visitors', 'seconds', 'scroll', 'entries', 'bounce', 'exits']} onPick={s.pick('path')} extra={tools} limit={25} /></div> },
      { key: 'entry', label: 'First pages', body: <div className="pt-4"><Figures rows={d.entries} by="entry" first="Visits begin on" cols={['visits', 'bounce', 'per_visit', 'seconds', 'acted', 'orders', 'rate']} onPick={s.pick('entry')} extra={tools} limit={25} few /></div> },
      { key: 'exit', label: 'Last pages', body: <div className="pt-4"><Figures rows={d.exits} by="exit" first="Visits end on" cols={['visits', 'per_visit', 'seconds', 'orders']} extra={tools} limit={25} /></div> },
    ]} />}</Screen>
  )
}
export function Audience() {
  const s = useStats<{ countries: Group[]; regions: Group[]; cities: Group[]; devices: Group[]; browsers: Group[]; systems: Group[]; languages: Group[]; back: Group[]; geo: boolean; returning: boolean; hours: number[][] }>('/audience'), d = s.d, t = d?.totals, b = d?.previous
  const none = d?.geo ? 'No state or city is known in this period.' : 'Countries come from the time zone of the device. For states and cities, add the free city file under Counting.', known = d?.back.filter((x) => x.label !== null) ?? []
  return (
    <Screen s={s} title="Audience" text="Places, devices, languages and hours of the visitors.">{d && t && b && <>
      <Kpis items={[{ label: 'Visitors', now: t.visitors, before: b.visitors }, { label: 'Pages per visit', now: t.per_visit, before: b.per_visit, show: String }, { label: 'Average visit', now: t.seconds, before: b.seconds, show: span }, { label: 'Bounce rate', now: t.bounce, before: b.bounce, show: pct, less: true, points: true }]} />
      <Switched icon={MapPin} title="Places" action={(k) => <Csv onClick={() => s.save(k, k)} />} tabs={(['country', 'region', 'city'] as const).map((k) => ({ key: k, label: { country: 'Countries', region: 'States', city: 'Cities' }[k], body: <div className="pt-4"><Figures rows={{ country: d.countries, region: d.regions, city: d.cities }[k]} by={k} first={{ country: 'Country', region: 'State', city: 'City' }[k]} cols={['visits', 'visitors', 'bounce', 'orders', 'revenue', 'rate']} onPick={s.pick(k)} few empty={none} /></div> }))} />
      <Panes name="analytics-lists" cols={[1, 1]}>
        <Card><CardHead icon={MonitorSmartphone} title="Phones and computers" action={<Csv onClick={() => s.save('device', 'devices')} />} /><Figures rows={d.devices} by="device" first="Device" cols={['visits', 'bounce', 'seconds', 'orders', 'rate']} onPick={s.pick('device')} few /></Card>
        <Card><CardHead icon={UserRoundCheck} title="New and returning" text="Known only for visitors who allowed it" />{known.length ? <Figures rows={known} by="back" first="Visitor" cols={['visits', 'per_visit', 'seconds', 'orders', 'rate']} onPick={s.pick('back')} few /> : <p className="px-5 py-8 text-center text-sm text-muted-foreground">{d.returning ? 'Nobody has agreed to it in this period yet.' : 'Switched off. You can turn it on under Counting; visitors are asked first.'}</p>}</Card>
      </Panes>
      <div className="grid items-start gap-5 lg:grid-cols-3"><Card><CardHead icon={Globe} title="Browsers" /><Shares rows={d.browsers} by="browser" onPick={s.pick('browser')} /></Card><Card><CardHead icon={Laptop} title="Systems" /><Shares rows={d.systems} by="os" onPick={s.pick('os')} /></Card><Card><CardHead icon={Languages} title="Language of the browser" /><Shares rows={d.languages} by="lang" empty="Not known yet. It is noted from now on." /></Card></div>
      <Card><CardHead icon={Clock} title="When people visit" text={busiest(d.hours)} /><Hours data={d.hours} /></Card>
    </>}</Screen>
  )
}

