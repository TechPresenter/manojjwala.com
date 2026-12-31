'use client'
import { useSyncExternalStore } from 'react'

/** A list of book numbers that stays in this browser only. */
const shelf = (key: string, max: number) => {
  const NONE: number[] = [], EVENT = `${key}-changed`; let raw: string | null = null, list = NONE
  const read = () => { let now: string | null = null; try { now = localStorage.getItem(key) } catch {} if (now !== raw) { raw = now; try { const v = JSON.parse(now ?? '[]'); list = Array.isArray(v) ? v.filter((x) => Number.isInteger(x)) : NONE } catch { list = NONE } } return list }
  const write = (v: number[]) => { try { localStorage.setItem(key, JSON.stringify(v.slice(0, max))) } catch {} window.dispatchEvent(new Event(EVENT)) }
  const watch = (f: () => void) => { window.addEventListener(EVENT, f); window.addEventListener('storage', f); return () => { window.removeEventListener(EVENT, f); window.removeEventListener('storage', f) } }
  return { use: () => useSyncExternalStore(watch, read, () => NONE), toggle: (id: number) => { const v = read(); write(v.includes(id) ? v.filter((x) => x !== id) : [id, ...v]) }, push: (id: number) => write([id, ...read().filter((x) => x !== id)]) }
}
export const saved = shelf('mj_saved', 200)
export const recent = shelf('mj_recent', 12)
