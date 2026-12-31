/** Robots that collect texts to train AI models. Search engines and AI search are not among them. */
export const AI_ROBOTS = ['GPTBot', 'ClaudeBot', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'Bytespider', 'meta-externalagent', 'Amazonbot']
/** The cart and the checkout are not here: they say noindex themselves, and a robot must be able to open a page to read that. */
const PRIVATE = ['/admin', '/api/', '/order/', '/search', '/*?preview=']
export function robotsText(seo: { indexing: boolean; robots_extra?: string; block_ai?: boolean }, url: string) {
  if (!seo.indexing) return 'User-agent: *\nDisallow: /\n'
  const ai = seo.block_ai ? `${AI_ROBOTS.map((r) => `User-agent: ${r}`).join('\n')}\nDisallow: /\n\n` : ''
  return `${ai}User-agent: *\nAllow: /\n${PRIVATE.map((p) => `Disallow: ${p}`).join('\n')}\n${seo.robots_extra ? seo.robots_extra.trim() + '\n' : ''}\nSitemap: ${url}/sitemap.xml\n`
}
