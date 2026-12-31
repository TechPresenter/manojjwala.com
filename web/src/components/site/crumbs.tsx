import Link from 'next/link'
import { ChevronRight, House } from 'lucide-react'
import { itemTrail, type Step } from '@/lib/trail'
import { cn } from '@/lib/utils'

/** Where the reader is: a bar with the way back to every level above. */
export const Trail = ({ steps, className }: { steps: Step[]; className?: string }) => (
  <nav aria-label="Breadcrumb" className={cn('trail', className)}><ol>{steps.map((s, i) => {
    const last = i === steps.length - 1
    return <li key={s.path + i} className={last ? 'min-w-0' : undefined}>{i > 0 && <ChevronRight className="size-3.5 shrink-0 opacity-55" aria-hidden />}{last ? <span aria-current="page" lang="hi" className="truncate">{s.name}</span> : <Link href={s.path}>{i === 0 && <House className="size-4 shrink-0" aria-hidden />}<span className={i === 0 ? 'max-sm:sr-only' : undefined}>{s.name}</span></Link>}</li>
  })}</ol></nav>
)
export const Crumbs = ({ resource, title }: { resource: string; title: string }) => <Trail steps={itemTrail(resource, title, '')} className="max-w-full" />
