import { redirect } from 'next/navigation'
/** Old addresses used ?tab= */
export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = 'theme' } = await searchParams
  redirect(`/admin/design/${({ logos: 'brand', css: 'theme' } as Record<string, string>)[tab] ?? (['theme', 'brand', 'header', 'menus', 'footer', 'buttons'].includes(tab) ? tab : 'theme')}`)
}
