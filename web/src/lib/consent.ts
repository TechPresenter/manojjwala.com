'use client'
import { KEYS } from './notice'

/** What the visitor allowed. */
const listeners = new Set<() => void>()
export type Answer = '' | 'yes' | 'no'
const read = (k: string): Answer => { try { return (localStorage.getItem(k) ?? '') as Answer } catch { return 'no' } }
export const googleAnswer = () => read(KEYS.google)
export const watchAnswer = () => read(KEYS.watch)
export const clarityAnswer = () => read(KEYS.clarity)
export const onConsent = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }
export function answer(v: Answer, ...which: (keyof typeof KEYS)[]) {
  for (const w of which) try { if (v) localStorage.setItem(KEYS[w], v); else localStorage.removeItem(KEYS[w]) } catch { /* private window */ }
  listeners.forEach((f) => f())
}
/** The question about recordings, as the first page view reports it: null until then, empty while nothing is recorded. The page itself brings the same question along. */
let question: string | null = null
export const watchQuestion = () => question
export const setQuestion = (q: string) => { if (q !== question) { question = q; listeners.forEach((f) => f()) } }
