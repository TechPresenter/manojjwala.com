import { getSite } from '@/lib/api'
import { plainGraph } from '@/lib/graph'
import { JsonLd, meta } from '@/lib/seo'
import { Plain } from '@/components/site/plain'
import { CheckoutView } from '@/components/site/shop'
export const generateMetadata = async () => meta(await getSite(), { title: 'Checkout', path: '/checkout', noindex: true })
export default async function CheckoutPage() { const s = await getSite(); return <Plain title="Checkout" kicker="ऑर्डर"><JsonLd data={plainGraph(s, '/checkout', 'Checkout', 'CheckoutPage')} /><CheckoutView shop={s.shop} siteName={s.site.name} policies={s.policies} /></Plain> }
