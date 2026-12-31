'use client'
import { useState } from 'react'
import { Download, LoaderCircle } from 'lucide-react'
import { download, fail } from '@/lib/admin'
import { Button } from '@/components/ui/button'

/** Every page with its titles, search words, addresses and schema types, as a file for Excel or Google Sheets. */
export function ReportButton() {
  const [busy, setBusy] = useState(false)
  return <Button variant="outline" disabled={busy} onClick={async () => { setBusy(true); try { await download('/admin/seo/report', `seo-pages-${new Date().toLocaleDateString('en-CA')}.csv`) } catch (e) { fail(e) } finally { setBusy(false) } }}>{busy ? <LoaderCircle className="animate-spin" /> : <Download />}Download page-wise report</Button>
}
