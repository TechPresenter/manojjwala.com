import type { Site } from './types'

/** Where each answer of the visitor is kept in their own browser. Google's services and our own recordings are asked for separately, so an old "yes" to one never covers the other. */
export const KEYS = { google: 'mj_consent', watch: 'mj_consent_watch', clarity: 'mj_consent_clarity' }

/**
 * The notice is part of the page from the start, so that it never becomes the last thing to appear. This runs before
 * the first paint: it hides the notice from everyone who already answered, and keeps an answer given before the page is ready.
 */
export function noticeScript(i: Site['integrations'], ask?: string): string {
  const keys = [(i.ga4_id || i.gtm_id) && KEYS.google, ask && KEYS.watch, i.clarity_id && KEYS.clarity].filter(Boolean)
  return `(function(d){try{if(self!==top||${JSON.stringify(keys)}.every(function(k){return localStorage.getItem(k)}))d.asked=''}catch(e){d.asked=''}document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-choice]');if(b&&!window.mjLive){window.mjChoice=b.dataset.choice;d.asked=''}})})(document.documentElement.dataset)`
}
