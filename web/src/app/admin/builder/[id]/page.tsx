import type { Metadata } from 'next'
import { BuilderScreen } from '@/components/admin/builder/screen'
export const metadata: Metadata = { title: 'Page builder' }
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <BuilderScreen id={(await params).id} /> }
