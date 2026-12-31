'use client'
import { useEffect } from 'react'
import { embedUrl } from '@/lib/media'

/** Films inside a text: nothing is asked of YouTube's player before a reader wants to see it. Without scripts the picture is a link to the film. */
export function RichLive() {
  useEffect(() => {
    const play = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return
      const link = (e.target as Element).closest?.<HTMLAnchorElement>('.prose-site a.rt-play'), src = link && embedUrl(link.href, true)
      if (!link || !src) return
      e.preventDefault()
      const frame = document.createElement('iframe')
      frame.src = src; frame.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture'; frame.allowFullscreen = true; frame.referrerPolicy = 'strict-origin-when-cross-origin'
      frame.title = link.closest('figure')?.querySelector('figcaption')?.textContent?.trim() || 'Video'
      link.replaceWith(frame); frame.focus()
    }
    document.addEventListener('click', play)
    return () => document.removeEventListener('click', play)
  }, [])
  return null
}
