import type { CSSProperties } from 'react'
import type { ShelfBook } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Nib } from './art'
import { SmartLink } from './frame'
import { Img } from './img'

/** The author in the middle, the books circling around. Everything stops under the pointer, so that a book can be opened. */
export function Orbit({ image, alt = '', pos = '50% 12%', books = [], priority, speed = 'normal', className }: { image?: string | null; alt?: string; pos?: string; books?: ShelfBook[]; priority?: boolean; speed?: string; className?: string }) {
  const n = books.length
  return (
    <div className={cn('orbit', className)} data-speed={speed} style={{ '--n': Math.max(n, 1) } as CSSProperties}>
      <span className="orbit-halo" aria-hidden />
      <svg viewBox="0 0 400 400" fill="none" stroke="currentColor" className="orbit-lines text-gold" aria-hidden><circle cx="200" cy="200" r="197" strokeWidth="1" opacity=".5" pathLength={1} className="orbit-ring" /><circle cx="200" cy="200" r="150" strokeWidth=".8" opacity=".35" strokeDasharray="2 7" /></svg>
      <div className="orbit-turn orbit-back" aria-hidden><i style={{ '--a': '24deg' } as CSSProperties}><b className="size-[2.6cqw] rounded-full border-[.7cqw] border-gold" /></i><i style={{ '--a': '147deg' } as CSSProperties}><b className="size-[2cqw] rounded-full bg-flame" /></i><i style={{ '--a': '212deg' } as CSSProperties}><Nib className="h-[5cqw] w-[3.4cqw] text-flame" /></i><i style={{ '--a': '301deg' } as CSSProperties}><b className="orbit-plus text-gold" /></i></div>
      {n > 0 && <ul className="orbit-turn" aria-label="Books">
        {books.map((b, i) => <li key={b.id} className="orbit-arm" style={{ '--i': i } as CSSProperties}>
          <span className="orbit-spoke" aria-hidden />
          <span className="orbit-seat"><span className="orbit-level"><span className="orbit-in">
            <SmartLink href={`/books/${b.slug}`} aria-label={b.title} className="orbit-book">
              {b.cover ? <Img src={b.cover} sizes="110px" fit="cover" priority={priority && i < 6} /> : <span className="flex h-full flex-col items-center justify-center gap-[1cqw] bg-gradient-to-b from-gold to-deep px-[.8cqw] text-center"><Nib className="h-[4.4cqw] w-[3cqw] text-flame" /><span lang="hi" className="line-clamp-4 text-[2cqw] leading-[1.35] font-semibold text-white">{b.title}</span></span>}
            </SmartLink><span lang="hi" className="orbit-name" aria-hidden>{b.title}</span>
          </span></span></span>
        </li>)}
      </ul>}
      <span className="orbit-flame" aria-hidden />
      <div className="orbit-face">{image && <Img src={image} alt={alt} priority={priority} fit="cover" pos={pos} sizes="(max-width: 900px) 150px, 260px" />}</div>
    </div>
  )
}
