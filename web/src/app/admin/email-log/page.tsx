import type { Metadata } from 'next'
import { EmailLogScreen } from '@/components/admin/emails/log'
export const metadata: Metadata = { title: 'Email log' }
export default function Page() { return <EmailLogScreen /> }
