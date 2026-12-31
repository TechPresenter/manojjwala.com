'use client'
import { useId, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { Popover } from 'radix-ui'
import { Check, Search } from 'lucide-react'
import { COUNTRIES, HOME, countryOf, plain, type Country } from '@/lib/countries'
import { cn } from '@/lib/utils'
import { Flag } from './phone'

/** Other names people type. */
const ALSO: Record<string, string> = { GB: 'uk britain england scotland wales', US: 'usa america', AE: 'uae dubai abu dhabi emirates', TR: 'turkiye', MM: 'burma', NL: 'holland', CZ: 'czech republic', SZ: 'swaziland', MK: 'macedonia', CI: 'ivory coast', KR: 'korea', KP: 'korea', IN: 'bharat hindustan', LK: 'ceylon', SA: 'ksa', VA: 'holy see' }
const flat = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f’'().-]/g, '').toLowerCase()
let index: { c: Country; name: string; hindi: string }[] | null = null
/** Names in Hindi come from the browser. */
function all() {
  if (index) return index
  let hindi: Intl.DisplayNames | null = null
  try { hindi = new Intl.DisplayNames('hi', { type: 'region' }) } catch {}
  return index = [countryOf(HOME), ...COUNTRIES.filter((c) => c.iso !== HOME)].map((c) => { let h = ''; try { h = hindi?.of(c.iso) ?? '' } catch {} return { c, name: flat(c.name), hindi: h } })
}
function search(text: string): Country[] {
  const q = flat(plain(text)), dial = q.replace(/[^\d]/g, '')
  if (!q) return all().map((x) => x.c)
  if (dial && /^[+\d\s]+$/.test(q)) return all().filter((x) => x.c.dial.startsWith(dial)).map((x) => x.c).sort((a, b) => a.dial.length - b.dial.length)
  const rank = (x: { c: Country; name: string; hindi: string }) => x.c.iso.toLowerCase() === q || x.name.startsWith(q) || x.hindi.startsWith(text.trim()) ? 0 : ALSO[x.c.iso]?.split(' ').some((a) => a.startsWith(q)) || ALSO[x.c.iso]?.includes(q) ? 1 : x.name.includes(` ${q}`) ? 2 : x.name.includes(q) || x.hindi.includes(text.trim()) ? 3 : 9
  return all().map((x) => [rank(x), x.c] as const).filter(([r]) => r < 9).sort((a, b) => a[0] - b[0]).map(([, c]) => c)
}

const SKIN = {
  site: { panel: 'site rounded-site border-line !bg-paper', find: 'border-line', row: 'data-[on]:bg-cream min-h-11 px-4', soft: 'text-soft' },
  admin: { panel: 'admin rounded-[11px] border-border bg-popover text-sm text-foreground', find: 'border-border', row: 'data-[on]:bg-accent min-h-9 px-3', soft: 'text-muted-foreground' },
}
/** The list of countries. Loaded when somebody opens it. */
export default function CountryList({ skin, anchor, button, current, onPick, onClose }: { skin: keyof typeof SKIN; anchor: RefObject<HTMLElement | null>; button: RefObject<HTMLElement | null>; current: string; onPick: (c: Country) => void; onClose: (back: boolean) => void }) {
  const id = useId(), k = SKIN[skin], [q, setQ] = useState(''), list = useRef<HTMLUListElement>(null), find = useRef<HTMLInputElement>(null)
  const items = useMemo(() => search(q), [q])
  const [on, setOn] = useState(() => Math.max(0, all().findIndex((x) => x.c.iso === current)))
  const go = (n: number) => { const i = Math.max(0, Math.min(items.length - 1, n)); setOn(i); list.current?.children[i]?.scrollIntoView({ block: 'nearest' }) }
  const key = (e: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 }[e.key]
    if (step) { e.preventDefault(); go(on + step) }
    else if (e.key === 'Home' && !q) { e.preventDefault(); go(0) }
    else if (e.key === 'End' && !q) { e.preventDefault(); go(items.length - 1) }
    else if (e.key === 'Enter') { e.preventDefault(); if (items[on]) onPick(items[on]) }
    else if (e.key === 'Tab') { e.preventDefault(); onClose(true) }
  }
  // Inside a dialog the page behind is locked; these keep the wheel and the finger working in the list.
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation()
  return (
    <Popover.Root open onOpenChange={(o) => { if (!o) onClose(false) }}>
      <Popover.Anchor virtualRef={anchor as RefObject<HTMLElement>} />
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={6} collisionPadding={12} aria-label="Choose the country" onKeyDown={key} onWheel={stop} onTouchMove={stop}
          onOpenAutoFocus={(e) => { e.preventDefault(); if (matchMedia('(pointer: coarse)').matches) list.current?.focus(); else find.current?.focus(); list.current?.children[on]?.scrollIntoView({ block: 'center' }) }}
          onCloseAutoFocus={(e) => e.preventDefault()} onEscapeKeyDown={(e) => { e.preventDefault(); onClose(true) }}
          onInteractOutside={(e) => { if (button.current?.contains(e.target as Node)) e.preventDefault() }}
          className={cn('z-[95] flex max-h-[min(22rem,var(--radix-popover-content-available-height))] w-[max(17rem,min(24rem,var(--radix-popover-trigger-width)))] max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden border shadow-xl !outline-none', k.panel)}>
          <div className={cn('flex shrink-0 items-center gap-2 border-b px-3', k.find)}><Search className={cn('size-4 shrink-0', k.soft)} aria-hidden /><input ref={find} role="combobox" aria-expanded aria-controls={`${id}l`} aria-activedescendant={items[on] ? `${id}-${items[on].iso}` : undefined} aria-autocomplete="list" aria-label="Search by country or code" placeholder="Country or code" autoComplete="off" spellCheck={false} value={q} onChange={(e) => { setQ(e.target.value); setOn(0); if (list.current) list.current.scrollTop = 0 }} className="h-11 w-0 min-w-0 flex-1 bg-transparent text-base !outline-none" /></div>
          <ul ref={list} id={`${id}l`} role="listbox" tabIndex={-1} aria-label="Countries" aria-activedescendant={items[on] ? `${id}-${items[on].iso}` : undefined} className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-1 !outline-none">
            {items.map((c, i) => <li key={c.iso} id={`${id}-${c.iso}`} role="option" aria-selected={c.iso === current} data-on={i === on ? '' : undefined} onPointerMove={() => { if (i !== on) setOn(i) }} onClick={() => onPick(c)} className={cn('flex cursor-pointer items-center gap-3 py-1.5 leading-snug', k.row)}><Flag iso={c.iso} /><span className="min-w-0 flex-1">{c.name}</span>{c.iso === current && <Check className="size-4 shrink-0" aria-hidden />}<span className={cn('tabular-nums', k.soft)}>+{c.dial}</span></li>)}
          </ul>
          {!items.length && <p className={cn('px-4 pt-1 pb-4', k.soft)} role="status">No country found.</p>}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
