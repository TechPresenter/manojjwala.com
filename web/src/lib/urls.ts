import type { Item } from './types'
export const PATHS: Record<string, string> = { articles: '/articles', news: '/news', videos: '/videos', podcasts: '/podcasts', interviews: '/interviews', events: '/events', activities: '/activities', books: '/books' }
export const itemUrl = (resource: string, item: Pick<Item, 'slug'>) => `${PATHS[resource] ?? ''}/${item.slug}`
export const COLLECTIONS = Object.keys(PATHS)
