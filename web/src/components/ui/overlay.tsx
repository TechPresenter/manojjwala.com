'use client'
import * as React from 'react'
import { AlertDialog as Alert, Dialog as D, DropdownMenu as M, Popover as P, Tooltip as T } from 'radix-ui'
import { XIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { HoldButton } from '../fx/hold'
import { buttonVariants } from './button'

const veil = 'fixed inset-0 z-[80] bg-[#001433]/55 data-[state=open]:animate-in'
export const Dialog = D.Root, DialogTrigger = D.Trigger, DialogClose = D.Close
export function DialogContent({ className, children, title, description, hideTitle, ...props }: React.ComponentProps<typeof D.Content> & { title: string; description?: string; hideTitle?: boolean }) {
  return (
    <D.Portal>
      <D.Overlay className={veil} />
      <D.Content data-slot="dialog" {...(description ? {} : { 'aria-describedby': undefined })} className={cn('admin fixed top-1/2 left-1/2 z-[81] flex max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col rounded-[14px] bg-card shadow-2xl outline-none', className)} {...props}>
        <div className={cn('flex items-start justify-between gap-4 border-b px-5 py-4', hideTitle && 'sr-only')}>
          <div><D.Title className="text-base font-semibold">{title}</D.Title>{description && <D.Description className="mt-0.5 text-sm text-muted-foreground">{description}</D.Description>}</div>
          <D.Close className="-m-1.5 cursor-pointer rounded p-1.5 text-muted-foreground hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring" aria-label="Close"><XIcon className="size-5" /></D.Close>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </D.Content>
    </D.Portal>
  )
}
/** A panel that slides in from the side. */
export function SheetContent({ className, children, title, head, side = 'right', ...props }: React.ComponentProps<typeof D.Content> & { title: string; head?: boolean; side?: 'left' | 'right' }) {
  return (
    <D.Portal>
      <D.Overlay className={veil} />
      <D.Content data-slot="sheet" aria-describedby={undefined} className={cn('fixed inset-y-0 z-[81] flex w-[min(24rem,calc(100%-2.5rem))] flex-col overflow-y-auto bg-card shadow-2xl outline-none', side === 'right' ? 'right-0' : 'left-0', className)} {...props}>
        {head ? <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b bg-card px-5 py-3"><D.Title className="truncate text-[17px] font-bold">{title}</D.Title><D.Close aria-label="Close" className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-[9px] text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"><XIcon className="size-5" /></D.Close></div> : <D.Title className="sr-only">{title}</D.Title>}{children}
      </D.Content>
    </D.Portal>
  )
}

type Ask = { title: string; text?: string; action?: string; destructive?: boolean }
const ConfirmContext = React.createContext<(ask: Ask) => Promise<boolean>>(async () => false)
export const useConfirm = () => React.useContext(ConfirmContext)
export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [ask, setAsk] = React.useState<(Ask & { done: (v: boolean) => void }) | null>(null)
  const confirm = React.useCallback((a: Ask) => new Promise<boolean>((done) => setAsk({ ...a, done })), [])
  const close = (v: boolean) => { ask?.done(v); setAsk(null) }
  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Alert.Root open={!!ask} onOpenChange={(open) => { if (!open) close(false) }}>
        <Alert.Portal>
          <Alert.Overlay className="fixed inset-0 z-[90] bg-[#001433]/55" />
          <Alert.Content className="admin fixed top-1/2 left-1/2 z-[91] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-[14px] bg-card p-6 shadow-2xl">
            <Alert.Title className="text-base font-semibold">{ask?.title}</Alert.Title>
            <Alert.Description className="mt-1.5 text-sm text-muted-foreground">{ask?.text}</Alert.Description>
            <div className="mt-5 flex justify-end gap-2">
              <Alert.Cancel className={buttonVariants({ variant: 'outline' })}>Cancel</Alert.Cancel>
              {ask?.destructive === false ? <Alert.Action onClick={() => close(true)} className={buttonVariants()}>{ask.action ?? 'Continue'}</Alert.Action> : <HoldButton always ms={750} hint="Keep holding" onConfirm={() => close(true)} className={buttonVariants({ variant: 'destructive' })}>{ask?.action ?? 'Delete'}</HoldButton>}
            </div>
          </Alert.Content>
        </Alert.Portal>
      </Alert.Root>
    </ConfirmContext.Provider>
  )
}

export const Menu = M.Root, MenuTrigger = M.Trigger
export const MenuContent = ({ className, ...props }: React.ComponentProps<typeof M.Content>) => <M.Portal><M.Content sideOffset={6} align="end" className={cn('admin z-[85] min-w-44 rounded-[11px] border bg-popover p-1.5 shadow-lg data-[state=open]:animate-in', className)} {...props} /></M.Portal>
export const MenuItem = ({ className, destructive, ...props }: React.ComponentProps<typeof M.Item> & { destructive?: boolean }) => <M.Item className={cn("flex cursor-pointer items-center gap-2 rounded-[7px] px-2.5 py-1.5 text-sm outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-45 data-[highlighted]:bg-accent [&_svg]:size-4 [&_svg]:text-muted-foreground", destructive && 'text-destructive [&_svg]:text-destructive', className)} {...props} />
export const MenuSeparator = () => <M.Separator className="my-1 h-px bg-border" />

export const Popover = P.Root, PopoverTrigger = P.Trigger
export const PopoverContent = ({ className, ...props }: React.ComponentProps<typeof P.Content>) => <P.Portal><P.Content sideOffset={6} collisionPadding={12} className={cn('admin z-[85] w-72 rounded-[11px] border bg-popover p-3 shadow-lg outline-none', className)} {...props} /></P.Portal>

export const Tip = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <T.Provider delayDuration={250}><T.Root><T.Trigger asChild>{children}</T.Trigger><T.Portal><T.Content sideOffset={6} className="admin z-[95] rounded bg-[#14233b] px-2 py-1 text-xs text-white">{label}</T.Content></T.Portal></T.Root></T.Provider>
)
