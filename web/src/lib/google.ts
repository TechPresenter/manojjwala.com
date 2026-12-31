'use client'
type Params = Record<string, unknown>
type W = Window & { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void; mjGa?: boolean }
type Waiting = { path: string; name: string; params: Params }
/** What happened on this page before the visitor answered the question. Kept in memory only, and forgotten on the next page. */
let waiting: Waiting[] = []
const quiet = () => window.top !== window || new URLSearchParams(location.search).has('preview')

/** Starts Google Analytics and Tag Manager. Called only after the visitor agreed: counting is allowed, everything for advertising stays refused. */
export function startGoogle(ga: string, gtm: string, team: boolean) {
  const w = window as W
  if (w.dataLayer || quiet()) return
  w.dataLayer = []; w.mjGa = !!ga
  // Google reads the arguments object itself, an array would be ignored.
  // eslint-disable-next-line prefer-rest-params
  w.gtag = function () { w.dataLayer!.push(arguments) }
  w.gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' })
  w.gtag('consent', 'update', { analytics_storage: 'granted' })
  if (ga) { w.gtag('js', new Date()); w.gtag('config', ga, { allow_google_signals: false, allow_ad_personalization_signals: false, ...(team ? { traffic_type: 'internal' } : {}) }) }
  if (gtm) w.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' })
  for (const src of [ga && `gtag/js?id=${encodeURIComponent(ga)}`, gtm && `gtm.js?id=${encodeURIComponent(gtm)}`]) if (src) { const s = document.createElement('script'); s.async = true; s.src = `https://www.googletagmanager.com/${src}`; document.head.append(s) }
  const now = waiting.filter((x) => x.path === location.pathname); waiting = []
  now.forEach((x) => gaEvent(x.name, x.params))
}
/**
 * One event for Google. With an Analytics ID it goes through gtag, with Tag Manager alone into the data layer; never both, so nothing is counted twice.
 * Never put a name, address, phone number or personal link in here.
 */
export function gaEvent(name: string, params: Params = {}) {
  const w = window as W
  if (quiet()) return
  if (!w.dataLayer) { waiting = [...waiting.filter((x) => x.path === location.pathname), { path: location.pathname, name, params }].slice(-20); return }
  if (w.mjGa) w.gtag!('event', name, params)
  else { w.dataLayer.push({ ecommerce: null }); w.dataLayer.push({ event: name, ...(params.items ? { ecommerce: params } : params) }) }
}
/** Takes the counting cookies of Google and Clarity out of the browser again. */
export function forgetCookies() {
  for (const c of document.cookie.split('; ')) { const n = c.split('=')[0]; if (/^(_ga|_gid|_gcl|_clck|_clsk)/.test(n)) for (const d of ['', `; domain=.${location.hostname.replace(/^www\./, '')}`]) document.cookie = `${n}=; path=/; max-age=0${d}` }
}
