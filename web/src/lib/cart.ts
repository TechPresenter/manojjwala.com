'use client'
import { useSyncExternalStore } from 'react'

export type CartEntry = { book_id: number; format: 'print' | 'ebook'; qty: number }
const KEY = 'mj_cart', EVENT = 'mj-cart', NONE: CartEntry[] = []
let cache: CartEntry[] = NONE, raw: string | null = null
function read(): CartEntry[] {
  let now: string | null = null
  try { now = localStorage.getItem(KEY) } catch {}
  if (now !== raw) { raw = now; try { const v = JSON.parse(now ?? '[]'); cache = Array.isArray(v) ? v.filter((x) => x?.book_id > 0 && x.qty > 0) : NONE } catch { cache = NONE } }
  return cache
}
function write(items: CartEntry[]) { try { localStorage.setItem(KEY, JSON.stringify(items)) } catch {} window.dispatchEvent(new Event(EVENT)) }
const subscribe = (fn: () => void) => { window.addEventListener(EVENT, fn); window.addEventListener('storage', fn); return () => { window.removeEventListener(EVENT, fn); window.removeEventListener('storage', fn) } }
export const useCart = () => useSyncExternalStore(subscribe, read, () => NONE)
/** Asks the cart at the side of the page to open. Where the cart is a page of its own, nobody listens. */
export const CART_OPEN = 'mj-cart-open'
export const openCart = (added?: number) => window.dispatchEvent(new CustomEvent(CART_OPEN, { detail: added }))
const same = (a: CartEntry, id: number, f: string) => a.book_id === id && a.format === f
export const cart = {
  add(book_id: number, format: 'print' | 'ebook', qty = 1) { const list = read(); const old = list.find((x) => same(x, book_id, format)); write(old ? list.map((x) => same(x, book_id, format) ? { ...x, qty: format === 'ebook' ? 1 : x.qty + qty } : x) : [...list, { book_id, format, qty }]) },
  set(book_id: number, format: 'print' | 'ebook', qty: number) { write(qty < 1 ? read().filter((x) => !same(x, book_id, format)) : read().map((x) => same(x, book_id, format) ? { ...x, qty } : x)) },
  replace: write, clear: () => write([]),
}
