import { Plus } from 'lucide-react'
import type { Question } from '@/lib/article'
import { cn } from '@/lib/utils'

/** Questions that open to their answers. */
export const Questions = ({ items, className, first, ids }: { items: Question[]; className?: string; /** Opens the first one. */ first?: boolean; ids?: string[] }) => (
  <div className={cn('grid gap-3', className)}>{items.map((q, i) => (
    <details key={ids?.[i] ?? i} id={ids?.[i]} open={first && i === 0} className="qa group"><summary lang="hi" className="flex cursor-pointer list-none items-start justify-between gap-5 px-5 py-4 text-[1.06em] font-semibold text-strong [&::-webkit-details-marker]:hidden"><span>{q.question}</span><span className="qa-plus" aria-hidden><Plus className="size-4.5" /></span></summary><p lang="hi" className="max-w-[70ch] px-5 pb-5 whitespace-pre-line text-fg">{q.answer}</p></details>
  ))}</div>
)
