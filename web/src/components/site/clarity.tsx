'use client'
import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

type Queue = ((...a: unknown[]) => void) & { q?: unknown[][] }
/** Pages with names, addresses or money on them are never recorded. */
const PRIVATE = /^\/(cart|checkout|order|track-order|donate|unsubscribe)(\/|$)/
/** Microsoft Clarity. It is only put on the page after the visitor agreed; everything in a form is covered before it is sent. */
export function Clarity({ id }: { id: string }) {
  const path = usePathname(), closed = PRIVATE.test(path)
  useEffect(() => {
    const w = window as Window & { clarity?: Queue }
    if (closed) { w.clarity?.('stop'); return } // stays off until a page is opened anew
    if (window.parent !== window || new URLSearchParams(location.search).has('preview')) return
    document.querySelectorAll('form,input,textarea,select').forEach((e) => e.setAttribute('data-clarity-mask', 'true'))
    if (w.clarity) return
    const queue: Queue = (...a) => { (queue.q ??= []).push(a) }
    w.clarity = queue
    queue('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' })
    const s = document.createElement('script'); s.async = true; s.src = `https://www.clarity.ms/tag/${encodeURIComponent(id)}`; document.head.append(s)
  }, [id, closed, path])
  return null
}
