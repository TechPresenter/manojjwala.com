import { altOf } from '@/lib/alts'
import { imageSize, srcSet } from '@/lib/media'
import { cn } from '@/lib/utils'

/** Library images already exist in several widths, so a plain <img> with srcset is all that is needed. Without a text of its own a picture gets the one from the media library; alt="" is for pictures that only decorate. */
export function Img({ src, alt, sizes = '100vw', className, priority, fit, pos }: { src?: string | null; alt?: string; sizes?: string; className?: string; priority?: boolean; fit?: 'cover' | 'contain'; pos?: string }) {
  if (!src) return null
  const size = imageSize(src)
  return (
    <img src={src} srcSet={srcSet(src)} sizes={srcSet(src) ? sizes : undefined} alt={alt ?? altOf(src) ?? ''} width={size?.width} height={size?.height}
      loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : undefined} decoding={priority ? undefined : 'async'}
      style={pos ? { objectPosition: pos } : undefined} className={cn('max-w-full', fit === 'cover' ? 'h-full w-full object-cover' : fit === 'contain' ? 'h-full w-full object-contain' : 'h-auto', className)} />
  )
}
