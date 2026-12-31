'use client'
import * as React from 'react'
import { Checkbox as CheckboxPrimitive, Label as LabelPrimitive, Switch as SwitchPrimitive, Tabs as TabsPrimitive } from 'radix-ui'
import { CheckIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export const Label = ({ className, ...props }: React.ComponentProps<typeof LabelPrimitive.Root>) => <LabelPrimitive.Root data-slot="label" className={cn('flex items-center gap-2 text-sm font-medium select-none', className)} {...props} />

export const Switch = ({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) => (
  <SwitchPrimitive.Root data-slot="switch" className={cn('inline-flex h-[22px] w-10 shrink-0 cursor-pointer items-center rounded-full border border-transparent outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50 data-[state=checked]:bg-primary data-[state=unchecked]:bg-[#a9b4c4]', className)} {...props}>
    <SwitchPrimitive.Thumb className="block size-[18px] rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[19px] data-[state=unchecked]:translate-x-px" />
  </SwitchPrimitive.Root>
)
export const Checkbox = ({ className, ...props }: React.ComponentProps<typeof CheckboxPrimitive.Root>) => (
  <CheckboxPrimitive.Root data-slot="checkbox" className={cn('size-[18px] shrink-0 cursor-pointer rounded-[4px] border border-input bg-card outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50 data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-white data-[state=indeterminate]:bg-primary/40', className)} {...props}>
    <CheckboxPrimitive.Indicator className="flex items-center justify-center"><CheckIcon className="size-3.5" /></CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
)
export const Tabs = TabsPrimitive.Root
export const TabsList = ({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) => <TabsPrimitive.List className={cn('relative scrollbar-none flex w-fit max-w-full gap-1 overflow-x-auto rounded-[12px] border bg-card p-1.5 shadow-[0_8px_24px_-20px_rgb(20_35_59/.5)]', className)} {...props} />
export const TabsTrigger = ({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) => <TabsPrimitive.Trigger className={cn('inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-[8px] px-3.5 py-2 text-sm font-medium whitespace-nowrap text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset data-[state=active]:bg-(image:--on) data-[state=active]:font-semibold data-[state=active]:text-white [&_svg]:size-4', className)} {...props} />
export const TabsContent = ({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) => <TabsPrimitive.Content className={cn('pt-5 outline-none', className)} {...props} />
