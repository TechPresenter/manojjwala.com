import type { Metadata } from 'next'
import { MessagesScreen } from '@/components/admin/shop'
export const metadata: Metadata = { title: 'Messages' }
export default function Page() { return <MessagesScreen /> }
