const stable = (id: string) => /^[A-Za-z][\w-]{1,50}$/.test(id) && !/radix|react|headless|_r_|\d{3}/i.test(id)
/** The place of an element in the page, such as "#main/section:nth-of-type(2)/a". */
export function address(el: Element) {
  const parts: string[] = []
  let n: Element | null = el
  for (; n && n !== document.body && n !== document.documentElement && parts.length < 16; n = n.parentElement) {
    if (n.id && stable(n.id)) { parts.unshift(`#${n.id}`); return parts.join('/') }
    const tag = n.localName, same: Element[] = n.parentElement ? [...n.parentElement.children].filter((x) => x.localName === tag) : []
    parts.unshift(same.length > 1 ? `${tag}:nth-of-type(${same.indexOf(n) + 1})` : tag)
  }
  return ['body', ...parts].join('/')
}
/** What the element says. Of a field only its name, never what is in it. */
export function words(el: Element) {
  const f = el as HTMLInputElement, text = el.matches('input,select,textarea') ? `Field: ${f.labels?.[0]?.innerText || f.getAttribute('aria-label') || f.placeholder || f.name || 'without a name'}` : el.getAttribute('aria-label') || (el as HTMLElement).innerText || el.getAttribute('alt') || el.querySelector('img[alt]')?.getAttribute('alt') || el.getAttribute('title') || ''
  return text.replace(/\s+/g, ' ').trim().slice(0, 80)
}
/** Finds the element again. After a change to the page its words lead to it, and among equals the nearest one. */
export function locate(doc: Document, place: string, label: string | null, y: number): Element | null {
  let el: Element | null = null
  try { el = doc.querySelector(place.split('/').join(' > ')) } catch { /* an address from an older page */ }
  if (!label || (el && words(el) === label)) return el
  const tag = place.split('/').pop()!.replace(/[:#].*$/, '') || '*', top = (e: Element) => Math.abs(e.getBoundingClientRect().top - y)
  return [...doc.querySelectorAll(tag)].filter((e) => e.getClientRects().length && words(e) === label).sort((a, b) => top(a) - top(b))[0] ?? el
}
