import { BlockList, isIP } from 'node:net'

/** Cloudflare's own networks (https://www.cloudflare.com/ips), also in api/src/Services/Firewall.php. */
const EDGE = '173.245.48.0/20 103.21.244.0/22 103.22.200.0/22 103.31.4.0/22 141.101.64.0/18 108.162.192.0/18 190.93.240.0/20 188.114.96.0/20 197.234.240.0/22 198.41.128.0/17 162.158.0.0/15 104.16.0.0/13 104.24.0.0/14 172.64.0.0/13 131.0.72.0/22 2400:cb00::/32 2606:4700::/32 2803:f800::/32 2405:b500::/32 2405:8100::/32 2a06:98c0::/29 2c0f:f248::/32'
const edges = new BlockList()
for (const range of EDGE.split(' ')) { const [net, bits] = range.split('/'); edges.addSubnet(net, Number(bits), net.includes(':') ? 'ipv6' : 'ipv4') }
const clean = (ip?: string | null) => (ip ?? '').trim().replace(/^::ffff:/i, '')

/**
 * The last address in X-Forwarded-For was written by the hosting; everything before it can be invented by the visitor.
 * PROXY_HOPS says how many more proxies of our own stand in front.
 */
function last(headers: Headers) {
  const chain = (headers.get('x-forwarded-for') ?? '').split(',').map(clean).filter(Boolean)
  return chain[Math.max(0, chain.length - 1 - Number(process.env.PROXY_HOPS || 0))] ?? ''
}
/** The request came from Cloudflare's network, so what Cloudflare says about the visitor counts. From anybody else those headers mean nothing. */
export const viaCloudflare = (headers: Headers, ip = last(headers)) => !!isIP(ip) && edges.check(ip, isIP(ip) === 6 ? 'ipv6' : 'ipv4')

/** The API trusts the visitor's address only when the website itself vouches for it, so it also works when PHP runs on another server. */
export function visitor(headers: Headers): Record<string, string> {
  const secret = process.env.REVALIDATE_SECRET, near = last(headers), told = clean(headers.get('cf-connecting-ip')), ip = isIP(told) && viaCloudflare(headers, near) ? told : near
  return secret && ip ? { 'x-website-key': secret, 'x-visitor-ip': ip } : {}
}
