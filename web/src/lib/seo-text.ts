import type { Site } from './types'

/** Texts for search results: how long they look and whether they hold a search word. The server judges by the same rules (SeoPages.php). */
export const LIMITS = { title: [25, 60], description: [70, 158] } as const
/** Letters as wide as they are read. Signs above and below a Devanagari letter need no room of their own. */
export const wide = (s: string) => [...s.normalize('NFC').replace(/[\p{Mn}\u200b-\u200d]+/gu, '')].length
/** For comparing: Devanagari letters with a dot can be stored in two ways, and capitals, joiners and signs do not count. */
export const plain = (s: string) => s.normalize('NFC').toLowerCase().replace(/[\u200b-\u200d\ufeff]+/g, '').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()
/** "near": every word is there, but apart or with another ending, such as पुस्तकें for पुस्तक. */
export type Hit = 'yes' | 'near' | 'no'
export function holds(text: string, words: string): Hit {
  const t = ` ${plain(text)} `, w = plain(words)
  return w && t.includes(` ${w} `) ? 'yes' : w && w.split(' ').every((x) => t.includes(` ${x}`)) ? 'near' : 'no'
}
/** The title a page gets when it has none of its own, by the rules of lib/seo.tsx. */
export function autoTitle(site: Site | undefined, path: string, title: string) {
  const kind = path.split('?')[0].split('/').filter(Boolean), name = site?.site.name ?? ''
  if (!kind.length) return site?.seo.home_title || name
  return ((site?.seo.title_patterns || {})[kind.length > 1 ? kind[0] : 'pages'] || site?.seo.title_template || `%s | ${name}`).replace('%s', () => title)
}
