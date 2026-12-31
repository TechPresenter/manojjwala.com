import { getSite } from '@/lib/api'
import { plainGraph } from '@/lib/graph'
import { JsonLd, meta } from '@/lib/seo'
import { Plain } from '@/components/site/plain'
import { TrackOrder } from '@/components/site/track'
export const generateMetadata = async () => meta(await getSite(), { title: 'Track an order', path: '/track-order', noindex: true, description: 'See where your book order is, with the order number and your mobile number or email.' })
export default async function TrackPage() { const s = await getSite(); return <Plain title="Track an order" kicker="ऑर्डर" text="See how far your order is, from packing to delivery."><JsonLd data={plainGraph(s, '/track-order', 'Track an order')} /><TrackOrder prefix={s.shop.order_prefix ?? 'MJ'} contact={s.contact} /></Plain> }
