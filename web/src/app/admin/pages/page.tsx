import type { Metadata } from 'next'
import { PagesScreen } from '@/components/admin/pages'
export const metadata: Metadata = { title: 'Pages' }
export default function Page() { return <PagesScreen /> }
