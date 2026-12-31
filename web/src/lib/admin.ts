'use client'
import { useSyncExternalStore } from 'react'
import useSWR, { mutate, type SWRConfiguration } from 'swr'
import { toast } from 'sonner'
import { ApiError, call, STAFF } from './client'

/** What each person chose for their own admin. Kept with the account, so it is the same on every device. */
export type Prefs = { accent?: 'navy' | 'violet'; start?: string; compact?: boolean; beside?: boolean; menu?: boolean; calm?: boolean; dash_hide?: string[]; dash_order?: string[] }
export type User = { id: number; name: string; email: string; avatar: string | null; role: string; role_slug: string; permissions: string[]; totp_enabled: boolean; must_change_password: boolean; last_login_at: string | null; created_at: string; recovery_left: number; needs_2fa: boolean; prefs: Prefs }
export type Session = { access_token: string; expires_in: number; user: User; must_setup_2fa: boolean }
type State = { status: 'loading' | 'out' | 'in'; user: User | null; must2fa: boolean }

let state: State = { status: 'loading', user: null, must2fa: false }, token = '', expires = 0
const START: State = state, listeners = new Set<() => void>()
const emit = (next: State) => {
  if (next.user) remember(next.user.prefs)
  const opened = state.must2fa && next.status === 'in' && !next.must2fa; state = next; listeners.forEach((f) => f())
  if (opened) void mutate((k) => typeof k === 'string' && k.startsWith('/admin/')) // refused until two-step login was switched on
}
const staff = (on: boolean) => { try { if (on) localStorage.setItem(STAFF, '1'); else localStorage.removeItem(STAFF) } catch { /* private window */ } }
export function accept(s: Session) { staff(true); token = s.access_token; expires = Date.now() + s.expires_in * 1000; emit({ status: 'in', user: s.user, must2fa: s.must_setup_2fa }) }

/* Choices: from the account once it is known, before that from this browser, so that the login page has the right colours too. */
const KEPT = 'mj-admin-prefs', NONE: Prefs = {}
let prefs: Prefs | null = null
function remember(p: Prefs) { prefs = p; try { localStorage.setItem(KEPT, JSON.stringify(p)) } catch { /* private window */ } }
function known(): Prefs { if (!prefs) try { prefs = JSON.parse(localStorage.getItem(KEPT) ?? '{}') as Prefs } catch { prefs = {} } return prefs }
const watch = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }
/** null puts a choice back to its default. */
export async function choose(patch: { [K in keyof Prefs]?: Prefs[K] | null }) {
  const was = state.user; if (!was) return
  const next = { ...was.prefs, ...patch } as Record<string, unknown>
  for (const k in next) if (next[k] === null) delete next[k]
  emit({ ...state, user: { ...was, prefs: next as Prefs } })
  try { const r = await put<{ user: User }>('/auth/me', { prefs: patch }); if (state.user?.prefs === next) emit({ ...state, user: r.user }) } catch (e) { emit({ ...state, user: was }); fail(e) }
}
/** Choices from the time when they were kept only in the browser. */
export function adopt() {
  const user = state.user; if (!user) return
  try {
    const old = { colours: localStorage.getItem('mj-admin-colours'), compact: localStorage.getItem('mj-admin-compact'), preview: localStorage.getItem('mj-admin-preview') }
    for (const k in old) localStorage.removeItem(`mj-admin-${k}`)
    const mine: Prefs = { ...(old.colours === 'violet' && { accent: 'violet' }), ...(old.compact === '1' && { compact: true }), ...(old.preview === '0' && { beside: false }) }
    if (Object.keys(mine).length && !Object.keys(user.prefs).length) void choose(mine)
  } catch { /* private window */ }
}
export const usePrefs = () => [useSyncExternalStore(watch, known, () => NONE), choose] as const
/** Takes over an account the server has just answered with. */
export const took = (user: User) => emit({ ...state, user })
export const useSession = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f) } }, () => state, () => START)

const guard = { 'X-Requested-With': 'mj-admin' }
let renewing: Promise<boolean> | null = null
/** The access token lives only in memory; a httpOnly cookie renews it. */
export function renew(): Promise<boolean> {
  return renewing ??= call<Session>('POST', '/auth/refresh', {}, guard).then((s) => { accept(s); return true }).catch((e: ApiError) => { if (e.status === 0) { if (state.status === 'loading') emit({ ...state, status: 'out' }) } else { token = ''; emit({ status: 'out', user: null, must2fa: false }) } return false }).finally(() => { renewing = null })
}
export async function signOut() { await call('POST', '/auth/logout', {}, guard).catch(() => {}); staff(false); token = ''; emit({ status: 'out', user: null, must2fa: false }); mutate(() => true, undefined, { revalidate: false }) }

const auth = () => ({ Authorization: `Bearer ${token}` })
async function ready() { if (Date.now() > expires - 20_000) await renew() }
export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  await ready()
  try { return await call<T>(method, path, body, auth()) }
  catch (e) { if (e instanceof ApiError && e.status === 401 && await renew()) return call<T>(method, path, body, auth()); if (e instanceof ApiError && e.fields?.two_step && !state.must2fa) await refreshMe().catch(() => {}); throw e }
}
export const get = <T,>(path: string) => api<T>('GET', path)
export const post = <T,>(path: string, body: unknown = {}) => api<T>('POST', path, body)
export const put = <T,>(path: string, body: unknown = {}) => api<T>('PUT', path, body)
export const del = <T,>(path: string) => api<T>('DELETE', path)

/** Reads the account again after a change to its name, picture or two-factor login. */
export async function refreshMe() { const r = await get<{ user: User; must_setup_2fa: boolean }>('/auth/me'); emit({ status: 'in', user: r.user, must2fa: r.must_setup_2fa }) }

export const useApi = <T,>(path: string | null, options?: SWRConfiguration<T>) => useSWR<T, ApiError>(path, get, { revalidateOnFocus: false, shouldRetryOnError: false, keepPreviousData: true, ...options })
/** Reloads every list or record whose address starts with one of these. */
export const reload = (...prefixes: string[]) => mutate((key) => typeof key === 'string' && prefixes.some((p) => key.startsWith(p)))
/** Saves a file that needs the sign-in header (CSV exports, backups). */
export async function file(path: string, body?: unknown) {
  await ready()
  const res = await fetch(`/api/v1${path}`, body === undefined ? { headers: auth() } : { method: 'POST', headers: { ...auth(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!res.ok) throw new ApiError((await res.json().catch(() => null))?.error ?? 'The file could not be downloaded.', res.status)
  return res.blob()
}
export async function download(path: string, name: string) {
  const url = URL.createObjectURL(await file(path)), a = document.createElement('a')
  a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000)
}
export const allows = (user: User | null, permission: string) => !!user && (user.permissions.includes('*') || user.permissions.includes(permission) || user.permissions.includes(`${permission.split('.')[0]}.*`))
export const useCan = () => { const { user } = useSession(); return (permission: string) => allows(user, permission) }
export const fail = (e: unknown) => { const x = e as ApiError; toast.error(x.message || 'Something went wrong.', { description: x.fields ? Object.values(x.fields).filter((m) => m !== x.message).slice(0, 4).join(' ') || undefined : undefined }) }

export type FieldDef = { type: string; label: string; help?: string; required?: boolean; default?: unknown; options?: Record<string, string>; side?: boolean; tab?: string; max?: number; min?: number; maximum?: number; rows?: number; placeholder?: string; resource?: string; categoryType?: string; multiline?: boolean; fields?: Record<string, FieldDef> }
export type Resource = { name: string; label: string; singular: string; icon: string; group: string; title: string; list: string[]; fields: Record<string, FieldDef>; sort: Record<string, string>; defaultSort: string; filters: string[]; path?: string; softDelete: boolean; revisions: boolean; readonly: string[]; can: { edit: boolean; delete: boolean; publish: boolean } }
export type Row = Record<string, unknown> & { id: number }
export type Listing<T = Row> = { items: T[]; total: number; page: number; per_page: number; pages: number; trash_count?: number; counts?: Record<string, number> }
export const useSchema = () => useApi<Record<string, Resource>>('/admin/schema', { revalidateIfStale: false })
