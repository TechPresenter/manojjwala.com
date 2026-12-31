import type { Item } from './types'

/** What can be bought right now: the printed copy, the eBook, or both. */
export const forSale = (b: Item) => ({ print: b.has_print !== false && b.availability === 'available' && b.price != null && b.in_stock !== false, ebook: !!b.ebook_ready && b.ebook_price != null })
