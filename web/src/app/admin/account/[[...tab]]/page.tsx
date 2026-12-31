import type { Metadata } from 'next'
import { AccountScreen } from '@/components/admin/account'

export const metadata: Metadata = { title: 'My account' }
export default async function Page({ params }: { params: Promise<{ tab?: string[] }> }) { return <AccountScreen tab={(await params).tab?.join('/') ?? ''} /> }
