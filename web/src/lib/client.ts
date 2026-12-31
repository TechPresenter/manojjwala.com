'use client'
import { useCallback, useEffect, useRef } from 'react'
import { gaEvent } from './google'

export class ApiError extends Error { constructor(message: string, public status: number, public fields: Record<string, string> = {}) { super(message) } }
export async function call<T>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api/v1${path}`, { method, headers: { ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined, credentials: 'same-origin' })
  } catch { throw new ApiError('No connection. Check your internet and try again.', 0) }
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(json?.error ?? 'Something went wrong. Please try again.', res.status, json?.fields)
  return json?.data as T
}
export const publicGet = <T,>(path: string) => call<T>('GET', path)
export const publicPost = <T,>(path: string, body: unknown) => call<T>('POST', path, body)

/** Set in browsers that are signed in to the admin, so the website does not count its own staff. */
export const STAFF = 'mj_staff'
export const isTeam = () => { try { return !!localStorage.getItem(STAFF) } catch { return false } }
/** What the page may watch, as the settings under Analytics say. */
export type Watch = { ok: boolean; heat?: boolean; back?: boolean; replay?: { share: number; minutes: number } | null; ask?: string }
const watchers = new Set<(type: string, label: string) => void>()
export const onTrack = (f: (type: string, label: string) => void) => { watchers.add(f); return () => { watchers.delete(f) } }
/** Counts a page view or an action on our own server. No cookie, no address kept. Previews and pages shown inside the admin are not counted. */
export async function track(type: 'pageview' | 'add_to_cart' | 'search' | 'outbound' | 'contact_click' | 'share', data: Record<string, string | number | boolean> = {}): Promise<Watch | null> {
  if (window.top !== window || new URLSearchParams(location.search).has('preview')) return null
  watchers.forEach((f) => f(type, String(data.label ?? '')))
  if (type === 'contact_click' || type === 'share') gaEvent(type, { method: String(data.label ?? '') })
  const body = JSON.stringify({ type, path: location.pathname, zone: Intl.DateTimeFormat().resolvedOptions().timeZone, ...(isTeam() ? { staff: 1 } : {}), ...data })
  return fetch('/api/v1/public/collect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).then((r) => r.ok ? r.json() : null).then((j) => (j?.data as Watch) ?? null, () => null)
}

/** Signed form ticket: fetched when the form appears, and sent no sooner than the server accepts. */
export function useTicket() {
  const ref = useRef<{ ticket: string; at: number } | null>(null)
  const load = useCallback(async () => { ref.current = { ticket: (await publicGet<{ ticket: string }>('/public/form-ticket')).ticket, at: Date.now() } }, [])
  useEffect(() => { load().catch(() => {}) }, [load])
  return useCallback(async () => {
    if (!ref.current) await load()
    const wait = 3300 - (Date.now() - ref.current!.at)
    if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    return ref.current!.ticket
  }, [load])
}
const scripts: Record<string, Promise<void>> = {}
export const loadScript = (src: string) => (scripts[src] ??= new Promise((resolve, reject) => {
  const s = document.createElement('script'); s.src = src; s.async = true; s.onload = () => resolve(); s.onerror = () => { delete scripts[src]; reject(new ApiError('The payment window could not be loaded. Check your connection.', 0)) }; document.head.appendChild(s)
}))
