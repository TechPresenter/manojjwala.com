import type { MenuItem } from './types'
import { PATHS } from './urls'

export type Step = { name: string; path: string }
export const NAMES: Record<string, string> = { articles: 'Articles', news: 'News & Media', videos: 'Videos', podcasts: 'Podcasts', interviews: 'Interviews', events: 'Events', activities: 'Activities', books: 'Books' }
/** Home, the group of the main menu a page stands in, the page. What the page shows and what search engines read is this one list. A page that lists entries is a step of its own, as in itemTrail. */
export function trail(menu: MenuItem[] | undefined, path: string, title: string): Step[] {
  const group = [...Object.values(PATHS), '/gallery'].includes(path) ? undefined : menu?.find((m) => m.url?.startsWith('/') && m.url !== '/' && m.url !== path && m.children?.some((c) => c.url === path))
  return [{ name: 'Home', path: '/' }, ...(group ? [{ name: group.label, path: group.url }] : []), { name: title, path }]
}
export const itemTrail = (resource: string, title: string, path: string): Step[] => [{ name: 'Home', path: '/' }, { name: NAMES[resource], path: PATHS[resource] }, { name: title, path }]
