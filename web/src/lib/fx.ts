/** Effects that can be switched off one by one under Website, Theme & style. Everything is on until someone switches it off. */
export const FX = {
  webgl: ['Living backgrounds', 'Silk and embers drawn by the graphics chip behind dark headings and banners.'],
  book: ['Books in 3D', 'The cover on a book’s page becomes a real book that can be turned and opened.'],
  shared: ['Pictures travel', 'A pressed cover or picture moves to its place on the next page.'],
  glide: ['Gliding marker', 'The marker slides from one tab to the next.'],
  heart: ['Liquid heart', 'The heart fills up when a book is saved.'],
  rolls: ['Rolling numbers', 'Prices, counts and figures roll to their new value.'],
  handoff: ['Soft loading', 'A grey outline stands in until the picture or text is there.'],
  stack: ['Depth', 'The page steps back behind an open menu, and stacked cards step back behind each other.'],
  hold: ['Hold to confirm', 'Emptying the cart and placing an order without online payment ask for a longer press.'],
} as const
export type FxKey = keyof typeof FX
export type Fx = Partial<Record<FxKey, boolean>>

/** The device asks for less movement, or the person switched it off for their admin. */
export const calmDevice = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.calm === '1'
let gl: boolean | undefined
/** Only for devices with a graphics chip of their own: drawing in software would slow the whole page down. */
export function hasGL() {
  if (gl !== undefined) return gl
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }
  if (calmDevice() || n.connection?.saveData || (n.deviceMemory ?? 8) < 3 || (n.hardwareConcurrency ?? 8) < 4) return (gl = false)
  try { const c = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }); gl = !!c; c?.getExtension('WEBGL_lose_context')?.loseContext() } catch { gl = false }
  return gl
}
/**
 * Like whenIdle, but on a phone only once the visitor has touched the page, rests, and has the place in sight. The
 * first touch is mostly the start of scrolling, the worst moment for it, and someone who reads on never loads it.
 */
export function whenWanted(host: Element, work: () => void) {
  if (!matchMedia('(max-width: 767px)').matches) return whenIdle(work)
  let timer = 0, wait = () => {}
  const end = () => { clearTimeout(timer); removeEventListener('pointerdown', touch); removeEventListener('scroll', scroll) }
  const touch = () => { clearTimeout(timer); timer = window.setTimeout(() => { const b = host.getBoundingClientRect(); if (b.bottom > 0 && b.top < innerHeight) { end(); wait = whenIdle(work) } }, 1500) }
  const scroll = () => { if (timer) touch() }
  addEventListener('pointerdown', touch, { passive: true }); addEventListener('scroll', scroll, { passive: true })
  return () => { end(); wait() }
}
/** After the page has settled, so that an effect never delays the content. */
export function whenIdle(work: () => void) {
  if (typeof requestIdleCallback === 'function') { const id = requestIdleCallback(work, { timeout: 2500 }); return () => cancelIdleCallback(id) }
  const id = setTimeout(work, 600); return () => clearTimeout(id)
}
