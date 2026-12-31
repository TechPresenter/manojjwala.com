'use client'
import dynamic from 'next/dynamic'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import type { Site } from '@/lib/types'
import { CART_OPEN } from '@/lib/cart'
import { cn } from '@/lib/utils'
import { Recede } from '../fx/depth'
import { CartWait } from './cart-wait'

const Panel = dynamic(() => import('./cart-panel').then((m) => m.CartPanel), { ssr: false, loading: CartWait })
/** The cart at the side. Every link to the cart opens it; the page itself is still there, for a new tab and for “Full cart”. */
export function CartDrawer({ design, shop, labels }: { design?: Site['cart']; shop: Site['shop']; labels: Record<string, string> }) {
  const path = usePathname(), [at, setAt] = useState<string | null>(null), [added, setAdded] = useState<number | null>(null), from = useRef<HTMLElement | null>(null), open = at === path, onAdd = design?.on_add !== false, left = design?.side === 'left'
  if (at !== null && !open) setAt(null) // a new page closes the cart
  useEffect(() => {
    if (path === '/cart' || path === '/checkout') return // the checkout reads the cart and its coupon when it opens
    const show = (book: number | null, by = document.activeElement as HTMLElement | null) => { from.current = by; setAdded(book); setAt(path) }
    const asked = (e: Event) => { const book = (e as CustomEvent<number | undefined>).detail; if (book == null || onAdd) show(book ?? null) }
    const click = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a')
      if (!a || a.getAttribute('href') !== '/cart' || a.target || a.dataset.full != null || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
      e.preventDefault(); show(null, a)
    }
    window.addEventListener(CART_OPEN, asked); window.addEventListener('click', click, true)
    return () => { window.removeEventListener(CART_OPEN, asked); window.removeEventListener('click', click, true) }
  }, [path, onAdd])
  return (
    <Dialog.Root open={open} onOpenChange={(v) => { if (!v) setAt(null) }}><Dialog.Portal>
      <Dialog.Overlay className="cart-shade fixed inset-0 z-[72] bg-[#001433]/60" />
      <Dialog.Content aria-describedby={undefined} data-side={left ? 'left' : 'right'} onCloseAutoFocus={(e) => { e.preventDefault(); const back = from.current?.isConnected && from.current !== document.body ? from.current : document.querySelector<HTMLElement>('header a[href="/cart"]') ?? document.getElementById('main'); back?.focus({ preventScroll: true }) }} onClick={(e) => { if ((e.target as HTMLElement).closest('a')) setAt(null) }} className={cn('site cart-slide fixed inset-y-0 z-[73] flex w-[min(27rem,94vw)] flex-col overflow-y-auto !bg-paper shadow-[0_0_60px_-10px_rgb(0_12_36/.6)] outline-none', left ? 'left-0' : 'right-0')}>
        <Recede /><Panel shop={shop} design={design} labels={labels} added={added} onClose={() => setAt(null)} />
      </Dialog.Content>
    </Dialog.Portal></Dialog.Root>
  )
}
