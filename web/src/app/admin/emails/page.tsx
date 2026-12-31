import type { Metadata } from 'next'
import { EmailsScreen } from '@/components/admin/emails/list'
export const metadata: Metadata = { title: 'Email templates' }
export default function Page() { return <EmailsScreen /> }
