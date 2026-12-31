import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { DesignScreen } from '@/components/admin/design'
const TITLES = { theme: 'Theme & style', brand: 'Logo & brand', header: 'Header', menus: 'Menus', footer: 'Footer', article: 'Article page', cart: 'Cart', buttons: 'Search & buttons' }
type P = { params: Promise<{ tab: string }> }
const read = async ({ params }: P) => { const { tab } = await params; return tab in TITLES ? tab as keyof typeof TITLES : notFound() }
export async function generateMetadata(p: P): Promise<Metadata> { return { title: TITLES[await read(p)] } }
export default async function Page(p: P) { return <DesignScreen tab={await read(p)} /> }
