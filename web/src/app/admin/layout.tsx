import '../globals.css'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import type { ReactNode } from 'react'
import { adminFonts } from '@/lib/theme'
import { AdminRoot } from '@/components/admin/shell'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: { default: 'Admin', template: '%s | Admin' }, robots: { index: false, follow: false }, icons: { icon: '/fonts/admin-icon.svg' } }
export default async function AdminLayout({ children }: { children: ReactNode }) {
  await headers() // the page must be made per request, so its scripts carry the one-time code from proxy.ts
  return (
    <html lang="en"><head><style dangerouslySetInnerHTML={{ __html: adminFonts() }} /></head>
      <body className="admin"><AdminRoot>{children}</AdminRoot></body></html>
  )
}
