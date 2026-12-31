import { knowAlts } from './alts'
import 'server-only'
import { cache } from 'react'
import type { Page, Site } from './types'

const API = (process.env.API_INTERNAL_URL || 'http://127.0.0.1:8088') + '/api/v1'
export const SITE_URL = (process.env.SITE_URL || 'http://localhost:3000').replace(/\/$/, '')
export const absolute = (path?: string | null) => !path ? undefined : /^https?:/.test(path) ? path : SITE_URL + path

/** Asks again when the API is busy for a moment, so that a visitor does not see an error page. The signal keeps React from handing back the failed answer. */
async function ask(url: string, init: RequestInit): Promise<Response> {
  for (const wait of [300, 1200]) {
    const res = await fetch(url, wait === 300 ? init : { ...init, signal: AbortSignal.timeout(20_000) }).catch(() => null)
    if (res && res.status < 500) return res
    await new Promise((done) => setTimeout(done, wait))
  }
  return fetch(url, { ...init, signal: AbortSignal.timeout(20_000) })
}

/** Reads from the PHP API. Results are cached until an editor saves something (tag "cms"), at most a minute, so scheduled items appear on time. */
export async function cms<T>(path: string, preview?: string): Promise<T | null> {
  const url = `${API}${path}${preview ? (path.includes('?') ? '&' : '?') + 'preview=' + encodeURIComponent(preview) : ''}`
  const res = await ask(url, preview ? { cache: 'no-store' } : { next: { tags: ['cms'], revalidate: 60 } })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`API ${res.status} for ${path}`)
  return (await res.json()).data as T
}
export const getSite = cache(async (): Promise<Site> => {
  const site = await cms<Site>('/public/bootstrap')
  if (!site) throw new Error('The API returned no site settings.')
  knowAlts(site.alts)
  return site
})
export const getPage = cache((slug: string, preview?: string) => cms<Page>(`/public/page?slug=${encodeURIComponent(slug)}`, preview))
