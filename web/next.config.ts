import type { NextConfig } from 'next'

const API = process.env.API_INTERNAL_URL || 'http://127.0.0.1:8088'
const dev = process.env.NODE_ENV !== 'production'

// Next.js needs inline scripts for hydration on cached pages; the admin area gets a stricter, nonce-based policy in proxy.ts.
const pay = 'https://checkout.razorpay.com https://api.razorpay.com https://sdk.cashfree.com https://*.cashfree.com'
export const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${dev ? "'unsafe-eval'" : ''} https://checkout.razorpay.com https://sdk.cashfree.com https://www.googletagmanager.com https://www.clarity.ms https://*.clarity.ms https://challenges.cloudflare.com https://tagmanager.google.com`,
  // The Google hosts here and under fonts, pictures and frames are for the preview window of Tag Manager.
  "style-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://tagmanager.google.com https://fonts.googleapis.com",
  "img-src 'self' data: blob: https://i.ytimg.com https://www.googletagmanager.com https://*.google-analytics.com https://*.clarity.ms https://c.bing.com https://ssl.gstatic.com https://www.gstatic.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  `connect-src 'self' ${dev ? 'ws:' : ''} https://*.google-analytics.com https://*.analytics.google.com https://analytics.google.com https://www.google.com https://www.googletagmanager.com https://*.clarity.ms https://c.bing.com https://lumberjack.razorpay.com ${pay}`,
  `frame-src 'self' https://www.youtube-nocookie.com https://player.vimeo.com https://open.spotify.com https://challenges.cloudflare.com https://www.google.com https://maps.google.com https://www.googletagmanager.com ${pay}`,
  "media-src 'self' https:", "object-src 'none'", "base-uri 'self'", `form-action 'self' ${pay}`, "frame-ancestors 'self'",
].join('; ')

const config: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  agentRules: false,
  serverExternalPackages: ['pdfkit'],
  distDir: process.env.NEXT_DIST_DIR || '.next',
  // Hosting panels that start the website themselves (Hostinger) copy only what the build lists: the receipts need their fonts too.
  ...(process.env.NEXT_OUTPUT === 'standalone' ? { output: 'standalone' as const } : {}),
  outputFileTracingIncludes: { '/internal/receipt': ['./public/fonts/pdf/**', './node_modules/pdfkit/js/data/**'] },
  // A second copy for tests keeps no cache on disk.
  // Uploads pass through proxy.ts, which would cut them at 10 MB.
  experimental: { proxyTimeout: 300_000, proxyClientMaxBodySize: '45mb', turbopackFileSystemCacheForDev: !process.env.NEXT_DIST_DIR, optimizePackageImports: ['lucide-react', 'framer-motion', 'recharts', 'radix-ui'] },
  async rewrites() {
    return [
      { source: '/api/v1/:path*', destination: `${API}/api/v1/:path*` },
      { source: '/media/:path*', destination: `${API}/media/:path*` },
    ]
  },
  // One address for every page: www goes to the address in SITE_URL.
  async redirects() {
    const site = process.env.SITE_URL ? new URL(process.env.SITE_URL) : null
    return site && !dev && !site.host.startsWith('www.') && site.hostname.includes('.') ? [{ source: '/:path*', has: [{ type: 'host' as const, value: `www.${site.hostname}` }], destination: `${site.origin}/:path*`, permanent: true }] : []
  },
  async headers() {
    const base = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(self "https://api.razorpay.com" "https://checkout.razorpay.com")' },
      ...(dev ? [] : [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }]),
    ]
    return [
      { source: '/:path*', headers: base },
      { source: '/((?!admin|api|media|_next).*)', headers: [{ key: 'Content-Security-Policy', value: csp }] },
      // Personal links are in these addresses; the next page may know the website it came from, not the address.
      { source: '/:page(checkout|order|track-order|donate|unsubscribe)/:path*', headers: [{ key: 'Referrer-Policy', value: 'strict-origin' }] },
      // Nothing personal is on these pages, so the browser may keep them for its Back button. All others stay "no-store".
      { source: '/((?!admin|api|media|_next|internal|cart|checkout|order|track-order|unsubscribe|donate/thank-you|.*\\.).*)', headers: [{ key: 'Cache-Control', value: 'private, no-cache' }] },
      { source: '/:kind(fonts|flags)/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
    ]
  },
}
export default config
