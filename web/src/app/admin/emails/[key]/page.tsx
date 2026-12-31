import type { Metadata } from 'next'
import { MailDesigner } from '@/components/admin/emails/designer'
export const metadata: Metadata = { title: 'Email designer' }
export default async function Page({ params }: { params: Promise<{ key: string }> }) { return <MailDesigner id={(await params).key} /> }
