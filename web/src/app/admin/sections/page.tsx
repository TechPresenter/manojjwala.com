import type { Metadata } from 'next'
import { SectionsScreen } from '@/components/admin/library'
export const metadata: Metadata = { title: 'Section library' }
export default function Page() { return <SectionsScreen /> }
