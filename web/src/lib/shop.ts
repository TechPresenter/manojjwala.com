import type { CartLine, Item } from './types'

/** What can be bought right now: the printed copy, the eBook, or both. */
export const forSale = (b: Item) => ({ print: b.has_print !== false && b.availability === 'available' && b.price != null && b.in_stock !== false, ebook: !!b.ebook_ready && b.ebook_price != null })

type Format = 'print' | 'ebook'
/** The copy that is shown first: the printed one, unless only the eBook is on sale. */
export const firstFormat = (b: Item): Format => { const s = forSale(b); return s.print || !s.ebook ? 'print' : 'ebook' }
/** A book as Google Analytics expects it. A book with the price on enquiry carries no price. */
export const bookItem = (b: Item, format: Format = 'print', quantity = 1) => { const price = Number(format === 'ebook' ? b.ebook_sale_price || b.ebook_price : b.sale_price || b.price) || undefined; return { item_id: `book-${b.id}`, item_name: b.title, item_variant: format, ...(b.category_name ? { item_category: b.category_name } : {}), ...(price ? { price } : {}), quantity } }
export const lineItem = (l: CartLine) => ({ item_id: `book-${l.book_id}`, item_name: l.title, item_variant: l.format, price: l.unit_price, quantity: l.qty })
export const worth = (i: { price?: number; quantity: number }) => i.price ? { currency: 'INR', value: i.price * i.quantity } : {}
