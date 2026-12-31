import { getSite } from '@/lib/api'
import { plainGraph } from '@/lib/graph'
import { JsonLd, meta } from '@/lib/seo'
import { Plain } from '@/components/site/plain'
import { CartView } from '@/components/site/shop'
export const generateMetadata = async () => meta(await getSite(), { title: 'Cart', path: '/cart', noindex: true })
export default async function CartPage() { const s = await getSite(); return <Plain title="Your cart" kicker="पुस्तकें"><JsonLd data={plainGraph(s, '/cart', 'Your cart')} /><CartView shop={s.shop} design={s.cart} checkout={s.labels.checkout} /></Plain> }
