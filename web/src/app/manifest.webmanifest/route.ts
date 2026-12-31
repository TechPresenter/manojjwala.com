import { getSite } from '@/lib/api'
import { imageSize } from '@/lib/media'
export const dynamic = 'force-dynamic'
export async function GET() {
  const { site, theme } = await getSite(), size = imageSize(theme.favicon)
  return Response.json({ name: site.name, short_name: site.name, start_url: '/', display: 'browser', background_color: theme.colors.paper, theme_color: theme.colors.navy, lang: 'hi', icons: theme.favicon ? [{ src: theme.favicon, sizes: size ? `${size.width}x${size.height}` : 'any' }] : [] }, { headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'public, max-age=300' } })
}
