import type { Metadata } from 'next'
import { UsersScreen } from '@/components/admin/system'
export const metadata: Metadata = { title: 'Users' }
export default function Page() { return <UsersScreen /> }
