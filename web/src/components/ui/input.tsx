import * as React from 'react'
import { cn } from '@/lib/utils'

const base = 'w-full min-w-0 rounded-[9px] border border-input bg-card px-3 text-[14.5px] transition-colors outline-none placeholder:text-muted-foreground/80 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-55 aria-invalid:border-destructive aria-invalid:ring-destructive/20'
export const Input = ({ className, type, ...props }: React.ComponentProps<'input'>) => <input data-slot="input" type={type} className={cn(base, 'h-9 py-1', className)} {...props} />
export const Textarea = ({ className, ...props }: React.ComponentProps<'textarea'>) => <textarea data-slot="textarea" className={cn(base, 'min-h-20 py-2 leading-relaxed', className)} {...props} />
export const NativeSelect = ({ className, ...props }: React.ComponentProps<'select'>) => (
  <select data-slot="select" className={cn(base, "h-9 cursor-pointer appearance-none select-arrow pr-8", className)} {...props} />
)
