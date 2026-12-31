import type { Metadata } from 'next'
import { SecurityScreens } from '@/components/admin/security'

export const metadata: Metadata = { title: 'Security' }
export default async function Page({ params }: { params: Promise<{ tab?: string[] }> }) { return <SecurityScreens tab={(await params).tab?.join('/') ?? ''} /> }
