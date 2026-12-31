import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ResetScreen } from '@/components/admin/auth'
export const metadata: Metadata = { title: 'New password' }
export default function Page() { return <Suspense><ResetScreen /></Suspense> }
