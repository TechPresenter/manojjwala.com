'use client'
/**
 * What the visitor allowed, kept in their own browser. Google's services and our own recordings are asked for
 * separately, so an old "yes" to one never covers the other.
 */
const KEYS = { google: 'mj_consent', watch: 'mj_consent_watch', clarity: 'mj_consent_clarity' }, listeners = new Set<() => void>()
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
/** The question about recordings: null until the first page view was answered, empty while nothing is recorded. The notice waits for it, so visitors are asked once and not twice. */
let question: string | null = null
export const watchQuestion = () => question
export const setQuestion = (q: string) => { if (q !== question) { question = q; listeners.forEach((f) => f()) } }
