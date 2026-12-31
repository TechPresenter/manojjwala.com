import { knowAlts, type Alts } from '@/lib/alts'
import type { Block, FormDef, Item, Method, Paged, Props, Site } from '@/lib/types'

/** One address of the website, as the sitemap knows it. */
export type SiteLink = { url: string; updated_at: string; kind: string; title: string; text: string; date: string | null; images: string[]; video?: { embed_url: string; cover: string | null; duration: string | null; published_at: string | null } }
/** Loads what a block shows. "get" is the cached server client on the site and a plain fetch in the page builder. */
export type Get = <T>(path: string) => Promise<T | null>
export type Params = Record<string, string>
const qs = (o: Record<string, unknown>) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== '' && v !== false) p.set(k, v === true ? '1' : String(v)); const s = p.toString(); return s ? `?${s}` : '' }
const list = async (get: Get, resource: string, o: Record<string, unknown>): Promise<Paged> => { const found = await get<Paged & { alts?: Alts }>(`/public/content/${resource}${qs(o)}`); knowAlts(found?.alts); return found ?? { items: [], total: 0, page: 1, per_page: 0, pages: 1 } }

export async function loadBlock(type: string, p: Props, get: Get, sp: Params = {}): Promise<unknown> {
  switch (type) {
    case 'collection': {
      const live = p.show_filters || p.show_search || p.paginate
      const u = live ? sp : {}
      const [result, facets] = await Promise.all([
        list(get, p.resource, { per_page: p.limit || 9, category: u.category || p.category, featured: p.featured, sort: u.sort || p.sort, q: p.show_search ? u.q : '', year: p.show_filters ? u.year : '', when: p.show_filters ? u.when : '', page: p.paginate ? u.page : '' }),
        p.show_filters ? get(`/public/facets/${p.resource}`) : null,
      ])
      return { result, facets }
    }
    case 'books': return (await list(get, 'books', { per_page: p.limit || 8 })).items
    case 'shop': return get('/public/shop')
    case 'gallery': { const [photos, facets] = await Promise.all([list(get, 'photos', { per_page: p.limit || 12, featured: p.featured, category: p.album }), p.show_filters ? get('/public/facets/photos') : null]); return { items: photos.items, facets } }
    case 'timeline': return (await list(get, 'timeline', { per_page: 60 })).items
    case 'testimonials': return (await list(get, 'testimonials', { per_page: p.limit || 6, book_id: p.book_id })).items
    case 'faq': return (await list(get, 'faqs', { per_page: 60, topic: p.topic })).items as Item[]
    case 'contact': case 'form': return p.form_slug ? get<FormDef>(`/public/forms/${p.form_slug}`) : null
    case 'siteMap': return get<SiteLink[]>('/public/sitemap')
    case 'donate': return get<{ methods: Method[] }>('/public/donate')
  }
  return null
}
export function flatten(blocks: Block[]): Block[] { return blocks.flatMap((b) => [b, ...flatten(b.children ?? [])]) }
export async function loadBlocks(blocks: Block[], get: Get, sp: Params): Promise<Record<string, unknown>> {
  return Object.fromEntries(await Promise.all(flatten(blocks).map(async (b) => [b.id, await loadBlock(b.type, b.props, get, sp)])))
}
/** Banners made for the home page stand in for its opening banner while they are published. */
export const withBanners = (blocks: Block[], site: Pick<Site, 'banners'>): Block[] => site.banners?.some((b) => b.place === 'home') && ['hero', 'slider'].includes(blocks[0]?.type) ? [{ id: 'home-banners', type: 'slider', props: { source: 'banners', place: 'home', autoplay: 7 } }, ...blocks.slice(1)] : blocks
