'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'
import { Toaster } from 'sonner'
import { ArrowLeft, ChevronRight, House, LogOut, Menu as MenuIcon, ShieldAlert, ShieldCheck } from 'lucide-react'
import { renew, signOut, usePrefs, useSession } from '@/lib/admin'
import { cn } from '@/lib/utils'
import { ConfirmProvider, Dialog, DialogTrigger, SheetContent } from '@/components/ui/overlay'
import { Skeleton } from '@/components/ui/display'
import { useSite } from './canvas'
import { HOME, Mark, SectionTabs, useAlerts, useHere, useNav, type Entry } from './nav'
import { Tools, useAccent } from './topbar'
import { useEdge } from './panes'

/** The full logo of the website, as chosen under Logo & brand. */
function Brand() {
  const data = useSite(), logo = data?.theme.logo_light, mark = data?.theme.logo_mark
  return <Link href="/admin" className="mx-3 mt-3 mb-2 block w-fit max-w-[calc(100%-1.5rem)] rounded-[10px] px-2 py-1 text-white @max-[8rem]/side:mx-auto @max-[8rem]/side:px-0 outline-none focus-visible:ring-2 focus-visible:ring-white">
    {logo ? <img src={logo} alt={`${data.site.name}, admin panel`} width={900} height={514} className={cn('h-16 w-auto max-w-full object-contain object-left', data.theme.logo_mark && '@max-[8rem]/side:hidden')} /> : <span className="grid h-16 place-items-center text-[17px] font-bold">{data ? data.site.name : <span className="sr-only">Admin panel</span>}</span>}
    {logo && mark && <img src={mark} alt="" className="hidden size-12 rounded-[12px] bg-white object-contain p-1 @max-[8rem]/side:block" />}
  </Link>
}

/** On a very narrow menu only the signs are left; the names stay for screen readers and as a hint. */
function Sidebar({ rail }: { rail?: boolean }) {
  const path = usePathname(), groups = useNav(), { group } = useHere(), alerts = useAlerts(), { user } = useSession()
  const count = (key?: string) => alerts.find((a) => a.key === key)?.count ?? 0
  const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-inset'
  const item = (href: string, icon: Entry['icon'], label: string, on: boolean, n = 0) => <Link key={href} href={href} title={rail ? label : undefined} aria-current={on ? 'page' : undefined} className={cn('relative mb-1 flex items-center gap-2.5 rounded-[9px] @max-[8rem]/side:justify-center @max-[8rem]/side:px-0 px-[11px] py-2.5 text-[14px] font-medium transition-colors', ring, on ? 'bg-(image:--pill) font-semibold text-(--pill-ink) shadow-[0_10px_18px_-12px_var(--glow)]' : 'text-[#eef1fa] hover:bg-white/10')}><Mark icon={icon} className="size-[18px]" /><span className="min-w-0 flex-1 truncate @max-[8rem]/side:sr-only">{label}</span>{n > 0 && <span className={cn('rounded-full px-1.5 text-[11.5px] font-bold @max-[8rem]/side:absolute @max-[8rem]/side:top-0.5 @max-[8rem]/side:right-0.5 @max-[8rem]/side:px-1 @max-[8rem]/side:text-[10px]', on ? 'bg-black/15' : 'bg-[#ffab52] text-[#001433]')}>{n}<span className="sr-only"> waiting</span></span>}</Link>
  return (<>
    <nav aria-label="Admin" className="min-h-0 flex-1 overflow-y-auto px-3 pb-4 [scrollbar-color:rgb(255_255_255/.25)_transparent] [scrollbar-width:thin]">
      {item(HOME.href, HOME.icon, HOME.label, path === '/admin')}
      {groups.map((g) => item(g.entries[0].href, g.icon, g.label, group?.key === g.key, g.entries.reduce((n, e) => n + count(e.badge), 0)))}
    </nav>
    <div className="m-3 rounded-[13px] bg-white/10 p-3 text-white @max-[8rem]/side:p-1.5">
      <Link href="/admin/account/security" title={rail ? `Two-step login: ${user?.totp_enabled ? 'on' : 'off'}` : undefined} className={cn('flex items-center gap-2.5 @max-[8rem]/side:justify-center rounded-lg text-[13px]', ring)}><span className={cn('grid size-8 shrink-0 place-items-center rounded-lg', user?.totp_enabled ? 'bg-[#0f8455]' : 'bg-[#ffab52] text-[#001433]')}>{user?.totp_enabled ? <ShieldCheck className="size-[18px]" aria-hidden /> : <ShieldAlert className="size-[18px]" aria-hidden />}</span><span className="min-w-0 leading-tight @max-[8rem]/side:sr-only"><span className="block font-semibold">Two-step login</span><span className="text-white/80">{user?.totp_enabled ? 'On' : 'Off. Turn it on'}</span></span></Link>
      <button type="button" title={rail ? 'Log out' : undefined} onClick={() => signOut()} className={cn('mt-2.5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-white/14 py-1.5 text-[13px] font-semibold hover:bg-white/25', ring)}><LogOut className="size-4 shrink-0" aria-hidden /><span className="truncate @max-[8rem]/side:sr-only">Log out</span></button>
    </div>
  </>)
}

function Trail() {
  const { group, entry, deeper } = useHere(), path = usePathname()
  if (path === '/admin') return <p className="truncate font-semibold max-sm:hidden">Dashboard</p>
  const last = /^\/admin\/account(\/|$)/.test(path) ? 'My account' : path.endsWith('/new') ? 'New' : deeper ? 'Edit' : null
  return <nav aria-label="You are here" className="flex min-w-0 items-center gap-1.5 text-[13.5px] text-muted-foreground max-md:hidden"><Link href="/admin" className="flex items-center gap-1.5 rounded hover:text-foreground"><House className="size-4" aria-hidden />Dashboard</Link>{group && <><ChevronRight className="size-3.5 shrink-0" aria-hidden /><span className="truncate max-xl:hidden">{group.label}</span><ChevronRight className="size-3.5 shrink-0 max-xl:hidden" aria-hidden />{last ? <Link href={entry!.href} className="truncate hover:text-foreground">{entry!.label}</Link> : <span className="truncate font-semibold text-foreground" aria-current="page">{entry!.label}</span>}</>}{last && <><ChevronRight className="size-3.5 shrink-0" aria-hidden /><span className="truncate font-semibold text-foreground" aria-current="page">{last}</span></>}</nav>
}

/** Between the signs alone and the shortest readable names there is nothing useful. */
const menuWidth = (n: number) => n < 132 ? 72 : Math.max(n, 184)
function Shell({ children }: { children: ReactNode }) {
  const path = usePathname(), [openAt, setOpenAt] = useState<string | null>(null), [prefs, choose] = usePrefs(), wide = prefs.menu !== false
  const menu = useEdge('menu', { label: 'Width of the menu', side: 'left', usual: 236, min: 72, max: .34, snap: menuWidth })
  const burger = 'grid size-10 shrink-0 cursor-pointer place-items-center rounded-[10px] text-[#44506a] outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring'
  return (
    <div className="min-h-dvh lg:flex print:block">
      {wide && <aside {...menu.panel} className="@container/side sticky top-0 z-40 hidden h-dvh w-(--w) shrink-0 flex-col self-start bg-(image:--side) lg:flex"><Brand /><Sidebar rail={menu.saved !== null && menu.saved < 128} />{menu.grip}</aside>}
      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-[66px] items-center gap-1.5 border-b bg-card px-3 sm:px-5">
          <Dialog open={openAt === path} onOpenChange={(o) => setOpenAt(o ? path : null)}><DialogTrigger className={cn(burger, 'lg:hidden')} aria-label="Open menu"><MenuIcon className="size-5" /></DialogTrigger><SheetContent title="Admin menu" side="left" className="w-[min(17.5rem,calc(100%-3rem))] !overflow-hidden !bg-transparent bg-(image:--side)"><Brand /><Sidebar /></SheetContent></Dialog>
          <button type="button" className={cn(burger, 'max-lg:hidden')} aria-label={wide ? 'Hide the menu' : 'Show the menu'} aria-expanded={wide} onClick={() => choose({ menu: wide ? false : null })}><MenuIcon className="size-5" /></button>
          <div className="mr-3 min-w-0 flex-1 pl-1"><Trail /></div>
          <Tools />
        </header>
        <main className="mx-auto w-full max-w-[96rem] flex-1 p-4 sm:p-5 xl:p-6"><SectionTabs />{children}</main>
      </div>
    </div>
  )
}

function Gate({ children }: { children: ReactNode }) {
  const { status, user, must2fa } = useSession(), path = usePathname(), router = useRouter()
  useAccent()
  const open = path === '/admin/login' || path === '/admin/reset', bare = /^\/admin\/(builder|emails)\/./.test(path)
  const locked = !!user && (user.must_change_password || must2fa) && !/^\/admin\/account(\/|$)/.test(path)
  useEffect(() => { if (status === 'loading') renew() }, [status])
  useEffect(() => {
    if (status === 'out' && !open) router.replace(`/admin/login${path === '/admin' ? '' : `?next=${encodeURIComponent(path)}`}`)
    else if (status === 'in' && locked) router.replace('/admin/account?first=1')
  }, [status, open, path, router, locked])
  if (open) return children
  if (status !== 'in' || locked) return <div className="grid min-h-dvh place-items-center" role="status" aria-label="Loading"><Skeleton className="h-10 w-40" /></div>
  return bare || user?.must_change_password || must2fa ? children : <Shell>{children}</Shell>
}
export function AdminRoot({ children }: { children: ReactNode }) {
  return <><ConfirmProvider><Gate>{children}</Gate></ConfirmProvider><Toaster position="bottom-right" mobileOffset={{ bottom: 88 }} richColors closeButton toastOptions={{ className: 'admin !text-sm' }} /></>
}
export function PageTitle({ title, text, back, icon, sticky, children }: { sticky?: boolean; title: ReactNode; text?: ReactNode; back?: { href: string; label: string }; icon?: Entry['icon']; children?: ReactNode }) {
  const { entry } = useHere(), mark = icon ?? entry?.icon
  return <div className={cn('mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3', sticky && 'lg:sticky lg:top-[66px] lg:z-30 lg:-mx-3 lg:-mt-3 lg:mb-2 lg:flex-nowrap lg:bg-background lg:px-3 lg:py-3')}><div className="flex min-w-0 items-center gap-3.5">{back ? <Link href={back.href} aria-label={`Back to ${back.label}`} title={`Back to ${back.label}`} className="grid size-[46px] shrink-0 place-items-center rounded-[13px] border bg-card text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"><ArrowLeft className="size-5" /></Link> : mark && <span className="grid size-[46px] shrink-0 place-items-center rounded-[13px] bg-(image:--on) text-white shadow-[0_12px_20px_-14px_rgb(0_32_76/.9)] max-sm:hidden print:hidden"><Mark icon={mark} className="size-[22px]" /></span>}<div className="min-w-0"><h1 className="flex flex-wrap items-center gap-2.5 text-[21px] leading-tight font-bold">{title}</h1>{text && <p className="mt-0.5 text-[13.5px] text-muted-foreground">{text}</p>}</div></div>{children && <div className="flex flex-wrap items-center gap-2">{children}</div>}</div>
}
