import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Analytics } from '@/components/admin/analytics'

const TITLES: Record<string, string> = { '': 'Analytics', live: 'Real-time', sources: 'Sources', pages: 'Pages', audience: 'Audience', behaviour: 'Behaviour', conversions: 'Conversions', heatmaps: 'Heatmaps', recordings: 'Recordings', reports: 'Reports', counting: 'Counting' }
type Props = { params: Promise<{ tab?: string[] }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> { return { title: TITLES[(await params).tab?.[0] ?? ''] ?? 'Analytics' } }
export default async function Page({ params }: Props) {
  const [tab = '', id, more] = (await params).tab ?? []
  if (!(tab in TITLES) || more || (id && (tab !== 'recordings' || !/^[a-f0-9]{16}$/.test(id)))) notFound()
  return <Analytics key={`${tab}/${id ?? ''}`} tab={tab || undefined} id={id} />
}
