import type { Metadata } from 'next'
import { FlowsScreen } from '@/components/admin/flows/list'
export const metadata: Metadata = { title: 'Email flows' }
export default function Page() { return <FlowsScreen /> }
