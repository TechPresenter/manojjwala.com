import { getSite } from '@/lib/api'
import { plainGraph } from '@/lib/graph'
import { JsonLd, meta } from '@/lib/seo'
import { Plain } from '@/components/site/plain'
import { UnsubscribeForm } from '@/components/site/shop'
export const generateMetadata = async () => meta(await getSite(), { title: 'Unsubscribe', path: '/unsubscribe', noindex: true })
export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ token?: string }> }) { return <Plain title="Newsletter"><JsonLd data={plainGraph(await getSite(), '/unsubscribe', 'Newsletter')} /><UnsubscribeForm token={(await searchParams).token ?? ''} /></Plain> }
