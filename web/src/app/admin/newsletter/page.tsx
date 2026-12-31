import type { Metadata } from 'next'
import { Subscribers } from '@/components/admin/newsletter'
export const metadata: Metadata = { title: 'Subscribers' }
export default function Page() { return <Subscribers /> }
