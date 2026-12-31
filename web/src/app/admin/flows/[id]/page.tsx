import type { Metadata } from 'next'
import { FlowEditor } from '@/components/admin/flows/editor'
export const metadata: Metadata = { title: 'Email flow' }
export default async function Page({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; return <FlowEditor key={id} id={id} /> }
