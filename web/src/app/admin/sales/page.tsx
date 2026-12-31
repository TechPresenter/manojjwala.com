import type { Metadata } from 'next'
import { SalesScreen } from '@/components/admin/sales'

export const metadata: Metadata = { title: 'Sales report' }
export default function Page() { return <SalesScreen /> }
