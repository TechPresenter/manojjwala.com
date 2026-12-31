import type { Metadata } from 'next'
import { AlertsScreen, DomainScreen, SettingsPage } from '@/components/admin/settings'

export const metadata: Metadata = { title: 'Settings' }
export default async function Page({ params }: { params: Promise<{ group: string }> }) {
  const { group } = await params
  return group === 'alerts' ? <AlertsScreen /> : group === 'email' ? <DomainScreen /> : <SettingsPage group={group} />
}
