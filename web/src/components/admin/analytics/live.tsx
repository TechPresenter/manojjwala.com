'use client'
import { Activity, Eye, Globe, MapPin, Radio, Users } from 'lucide-react'
import { useApi } from '@/lib/admin'
import { cn, timeOf } from '@/lib/utils'
import { Badge, Card, CardHead, Empty } from '@/components/ui/display'
import { Loading } from '../content'
import { PageTitle } from '../shell'
import { address, DEVICES, land, num, Shares, times } from './parts'
import { Minutes, type Now } from './overview'

type Step = { type: string; path: string; title: string | null; label: string | null; at: string }
type Visit = { id: string; path: string | null; title: string | null; device: string; browser: string; os: string; country: string | null; place: string | null; source: string | null; last: string; first: string; steps: Step[]; here: boolean }
type Count = { label: string; n: number }[]
export const DID: Record<string, string> = { pageview: 'Opened', add_to_cart: 'Added to the cart', share: 'Shared a page', order: 'Placed an order', donation: 'Started a donation', message: 'Sent a form', subscribe: 'Joined the newsletter', review: 'Wrote a review', download: 'Downloaded an eBook', contact_click: 'Pressed', search: 'Searched for', outbound: 'Went to' }
export function Live() {
  const { data: d, error } = useApi<{ now: Now; visits: Visit[]; pages: Count; sources: Count; countries: Count; at: string }>('/admin/analytics/live', { refreshInterval: 10_000 })
  return (<>
    <PageTitle title="Real-time" text="The last 30 minutes. This screen renews itself every ten seconds." />
    {error && !d ? <Card><Empty title="The figures could not be read" text={error.message} /></Card> : !d ? <Loading /> : <div className="grid gap-5">
      <div className="grid items-stretch gap-5 lg:grid-cols-[18rem_1fr]">
        <Card className="flex flex-col justify-center p-6"><p className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><Users className="size-4" aria-hidden />On the website now</p><p className="text-[52px] leading-tight font-bold tabular-nums" aria-live="polite">{num(d.now.people)}</p><p className="text-sm text-muted-foreground">Seen in the last five minutes</p></Card>
        <Card><CardHead icon={Radio} tone="green" title="Page views per minute" text={`${times(d.now.minutes.reduce((a, b) => a + b, 0), 'view')} in 30 minutes`} /><div className="p-5"><Minutes now={d.now} height={110} /></div></Card>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-3"><Card><CardHead icon={Eye} title="They are reading" /><Shares rows={d.pages} by="path" value="n" empty="Nobody is here at the moment." /></Card><Card><CardHead icon={Globe} title="They came from" /><Shares rows={d.sources} by="source" value="n" empty="Nobody is here at the moment." /></Card><Card><CardHead icon={MapPin} title="Countries" /><Shares rows={d.countries} by="country" value="n" empty="Nobody is here at the moment." /></Card></div>
      <Card><CardHead icon={Activity} title="Visits, step by step" text="Without names or addresses: only what happened" />{!d.visits.length ? <Empty icon={<Activity />} title="No visits in the last 30 minutes" /> : <ul className="divide-y">{d.visits.map((v) => <li key={v.id} className="grid gap-2 px-5 py-3.5 text-sm lg:grid-cols-[16rem_1fr] lg:gap-6">
        <div><p className="flex flex-wrap items-center gap-2"><Badge tone={v.here ? 'good' : 'neutral'}>{v.here ? 'Here now' : `Left ${timeOf(v.last)}`}</Badge><span className="font-medium">{[v.place, v.country && land(v.country)].filter(Boolean).join(', ') || 'Place not known'}</span></p><p className="mt-1 text-[13px] text-muted-foreground">{DEVICES[v.device] ?? v.device}, {v.browser} on {v.os}. {v.source ? `From ${v.source}.` : 'Came directly.'}</p></div>
        <ol className="grid min-w-0 gap-1">{v.steps.map((x, i) => <li key={i} className={cn('flex min-w-0 gap-3', i > 0 && 'text-muted-foreground')}><time className="w-[4.6rem] shrink-0 tabular-nums">{timeOf(x.at)}</time><span className="min-w-0 truncate">{DID[x.type] ?? x.type} {x.type === 'pageview' ? <span title={x.title ?? undefined}>{address(x.path)}</span> : x.label}</span></li>)}</ol></li>)}</ul>}</Card>
    </div>}
  </>)
}
