'use client'
import { useState } from 'react'
import { Play } from 'lucide-react'
import { embedUrl, thumbnail } from '@/lib/media'
import { Img } from './img'
import { Graticule } from './art'

/** Shows a picture first; the video service is contacted only after a click. */
export function Player({ url, title, poster }: { url: string; title: string; poster?: string | null }) {
  const [on, setOn] = useState(false)
  const src = embedUrl(url, true)
  if (!src) return <a href={url} target="_blank" rel="noopener noreferrer" className="btn btn-navy">Open: {title}</a>
  if (src.includes('spotify')) return <iframe src={src} title={title} loading="lazy" className="h-[232px] w-full rounded-site" allow="encrypted-media; clipboard-write" />
  const pic = thumbnail({ cover: poster, embed_url: url })
  return (
    <div className="relative aspect-video overflow-hidden rounded-site bg-deep">
      {on ? <iframe src={src} title={title} className="absolute inset-0 h-full w-full" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen /> : (
        <button type="button" onClick={() => setOn(true)} className="group absolute inset-0 grid w-full cursor-pointer place-items-center" aria-label={`Play: ${title}`}>{pic ? <Img src={pic} fit="cover" priority sizes="(max-width: 1000px) 95vw, 960px" className="absolute inset-0" /> : <Graticule className="absolute w-1/2 text-gold/40" />}<span className="relative grid size-20 place-items-center rounded-full bg-flame text-deep transition-transform group-hover:scale-110"><Play className="ml-1 size-8 fill-current" /></span></button>
      )}
    </div>
  )
}
