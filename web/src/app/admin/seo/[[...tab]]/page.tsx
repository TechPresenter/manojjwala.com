import type { Metadata } from 'next'
import { SeoScreens } from '@/components/admin/seo'

export const metadata: Metadata = { title: 'SEO' }
export default async function Page({ params }: { params: Promise<{ tab?: string[] }> }) { const tab = (await params).tab?.join('/') ?? ''; return <SeoScreens key={tab} tab={tab} /> }
