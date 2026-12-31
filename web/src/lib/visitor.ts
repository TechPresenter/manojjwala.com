/**
 * The API trusts the visitor's address only when the website itself vouches for it, so it also works when PHP runs on another server.
 * The last address in X-Forwarded-For was written by the hosting; everything before it can be invented by the visitor.
 * PROXY_HOPS says how many more proxies of our own (a CDN, for example) stand in front.
 */
export function visitor(headers: Headers): Record<string, string> {
  const secret = process.env.REVALIDATE_SECRET, chain = (headers.get('x-forwarded-for') ?? '').split(',').map((ip) => ip.trim().replace(/^::ffff:/i, '')).filter(Boolean)
  const ip = chain[Math.max(0, chain.length - 1 - Number(process.env.PROXY_HOPS || 0))]
  return secret && ip ? { 'x-website-key': secret, 'x-visitor-ip': ip } : {}
}
