import { sized } from '@/lib/media'
import { cn } from '@/lib/utils'

/** The first letter as people write it: "मि" is one letter, not two. */
function letters(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean), pick = words.length > 1 ? [words[0], words[words.length - 1]] : words
  const first = (w: string) => { try { return [...new Intl.Segmenter('hi', { granularity: 'grapheme' }).segment(w)][0]?.segment ?? '' } catch { return w.slice(0, 1) } }
  return pick.map(first).join('').toUpperCase() || '?'
}
/** Somebody's picture, or the first letters of the name. */
export function Face({ user, className }: { user: { name: string; avatar?: string | null }; className?: string }) {
  const shape = cn('size-10 shrink-0 rounded-full', className)
  return user.avatar ? <img src={sized(user.avatar, 400)} alt="" className={cn(shape, 'bg-muted object-cover')} />
    : <span aria-hidden className={cn(shape, '@container grid place-items-center bg-(image:--on) font-semibold text-white')}><span className="text-[clamp(12px,38cqw,44px)] leading-none">{letters(user.name)}</span></span>
}
