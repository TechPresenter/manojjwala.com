import type { Metadata } from 'next'
import { InventoryScreen } from '@/components/admin/shop'
export const metadata: Metadata = { title: 'Inventory' }
export default function Page() { return <InventoryScreen /> }
