import type { Metadata } from 'next'
import { OrderScreen } from '@/components/admin/shop'
export const metadata: Metadata = { title: 'Order' }
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <OrderScreen id={(await params).id} /> }
