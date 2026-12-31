import { getSite } from '@/lib/api'
export const dynamic = 'force-dynamic'
/** Browsers and search engines ask for this address on their own; the icon itself is chosen in the admin. */
export async function GET() {
  const icon = (await getSite()).theme.favicon
  return icon ? new Response(null, { status: 302, headers: { Location: icon, 'Cache-Control': 'public, max-age=86400' } }) : new Response(null, { status: 404 })
}
