import type { Metadata } from 'next'
import { DonationsScreen } from '@/components/admin/shop'
export const metadata: Metadata = { title: 'Donations' }
export default function Page() { return <DonationsScreen /> }
