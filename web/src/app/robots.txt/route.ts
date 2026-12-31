import { getSite, SITE_URL } from '@/lib/api'
import { robotsText } from '@/lib/robots'
export const dynamic = 'force-dynamic'
export async function GET() {
  const { seo } = await getSite()
  return new Response(robotsText(seo, SITE_URL), { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300' } })
}
