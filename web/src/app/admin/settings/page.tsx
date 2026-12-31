import { redirect } from 'next/navigation'

/** Old addresses had ?tab=. */
export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const tab = (await searchParams).tab ?? 'site'
  redirect(({ security: '/admin/security/sessions', backup: '/admin/security/backup' } as Record<string, string>)[tab] ?? `/admin/settings/${encodeURIComponent(tab)}`)
}
