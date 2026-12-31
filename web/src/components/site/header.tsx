'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { Accordion, Dialog, NavigationMenu as Nav } from 'radix-ui'
import { CalendarDays, ChevronDown, Clock3, Heart, Mail, Menu as MenuIcon, Phone, ShoppingCart, X, type LucideIcon } from 'lucide-react'
import type { Item, MenuItem, Site } from '@/lib/types'
import { cn, dateHi } from '@/lib/utils'
import { useCart } from '@/lib/cart'
import { saved } from '@/lib/shelf'
import { BrandIcon, Icon, brandLabel } from '@/components/icon'
import { Buttons, SmartLink } from './frame'
import { BookCover } from './cards'
import { Graticule } from './art'
import { GlideMarker } from '../fx/glide'
import { LiquidHeart } from '../fx/heart'
import { Recede } from '../fx/depth'
import { Img } from './img'
import { MiniSearch, SearchField } from './search'

export type HeaderSite = Pick<Site, 'site' | 'theme' | 'header' | 'social' | 'labels' | 'contact' | 'floating'>
export type Features = { books: Item[]; articles: Item[]; events: Item[] }

const never = () => () => {}
export const useHydrated = () => useSyncExternalStore(never, () => true, () => false)
const india = (lang: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(lang, { timeZone: 'Asia/Kolkata', ...o })
const LONG = india('hi-IN-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), SHORT = india('hi-IN-u-nu-latn', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const CLOCK = india('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }), SECONDS = india('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })
const tick = (f: () => void) => { const t = setInterval(f, 1000); return () => clearInterval(t) }
/** The page may have been made hours ago, so the moment is written only in the browser. Until then the room for it is kept free. */
const useNow = (format: Intl.DateTimeFormat) => useSyncExternalStore(tick, () => format.format(new Date()), () => '')
const Moment = ({ format, room, ...p }: { format: Intl.DateTimeFormat; room: string; lang?: string; className?: string }) => { const now = useNow(format); return <span {...p} aria-hidden={!now || undefined}>{now || <span className="invisible">{room}</span>}</span> }

/** The strip above the header: day and time in India, a line of text, and how to get in touch. */
function TopStrip({ site }: { site: HeaderSite }) {
  const h = site.header, c = site.contact, date = h.topbar_date !== false, time = h.topbar_time !== false, phone = h.topbar_phone !== false && c.phone, mail = h.topbar_email !== false && c.email, social = h.show_social && Object.values(site.social).some(Boolean)
  const left = date || time, right = phone || mail || social, icon = 'size-4 shrink-0 text-gold', item = 'flex min-h-10 items-center gap-2 rounded-full whitespace-nowrap transition-colors hover:text-gold @max-4xl:size-10 @max-4xl:justify-center'
  return (
    <div data-tone="dark" className="no-print @container relative z-40 bg-deep text-[.88em] text-cream"><div className={cn('wrap grid min-h-11 items-center gap-x-6 @max-sm:gap-x-1', left && right ? 'grid-cols-[auto_auto] justify-between @5xl:grid-cols-[1fr_auto_1fr]' : (left || right) && h.topbar_text ? 'py-1.5 @3xl:grid-cols-[auto_auto] @3xl:justify-between @3xl:py-0' : 'justify-center')}>
      {left && <div className={cn('flex items-center gap-x-4 @max-sm:gap-x-2', !right && 'justify-center @3xl:justify-start')}>
        {date && <span className="flex items-center gap-2 whitespace-nowrap"><CalendarDays className={cn(icon, '@max-md:hidden')} aria-hidden /><Moment lang="hi" format={LONG} room="गुरुवार, 31 दिसंबर 2026" className="tabular-nums @max-4xl:hidden" /><Moment lang="hi" format={SHORT} room="गुरु, 31 दिस॰ 2026" className="tabular-nums @4xl:hidden" /></span>}
        {date && time && <span className="h-4 w-px bg-line" aria-hidden />}
        {time && <span className="flex items-center gap-2 whitespace-nowrap" title="Time in India"><Clock3 className={cn(icon, '@max-md:hidden')} aria-hidden /><Moment format={CLOCK} room="00:00 am" className={cn('font-semibold uppercase tabular-nums', h.topbar_seconds !== false && '@md:hidden')} />{h.topbar_seconds !== false && <Moment format={SECONDS} room="00:00:00 am" className="min-w-[6.6em] font-semibold uppercase tabular-nums @max-md:hidden" />}</span>}
      </div>}
      {h.topbar_text && <span lang="hi" className={cn('text-center font-heading text-gold', left && right && '@max-5xl:hidden')}>{h.topbar_text}</span>}
      {right && <div className={cn('flex items-center justify-end gap-x-4 @max-4xl:gap-x-0', !left && 'justify-center @3xl:justify-end')}>
        {phone && <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} aria-label={`Call ${phone}`} className={item}><Phone className={icon} aria-hidden /><span className="tabular-nums @max-4xl:hidden">{phone}</span></a>}
        {mail && <a href={`mailto:${mail}`} aria-label={`Write to ${mail}`} className={item}><Mail className={icon} aria-hidden /><span className="@max-4xl:hidden">{mail}</span></a>}
        {social && <Socials social={site.social} className={cn('flex-nowrap @max-4xl:hidden', (phone || mail) && 'border-l border-line pl-2')} />}
      </div>}
    </div></div>
  )
}
export const Socials = ({ social, className }: { social: Record<string, string>; className?: string }) => {
  const list = Object.entries(social).filter(([, url]) => url)
  return list.length ? <ul className={cn('flex flex-wrap items-center gap-1', className)}>{list.map(([k, url]) => <li key={k}><a href={url} target="_blank" rel="noopener noreferrer" aria-label={brandLabel(k)} className="grid size-9 place-items-center rounded-full transition-colors hover:bg-flame hover:text-deep"><BrandIcon name={k} /></a></li>)}</ul> : null
}
export function Logo({ site, theme, dark, height, className }: { site: Site['site']; theme: Site['theme']; dark?: boolean; height: number; className?: string }) {
  const src = dark ? theme.logo_light : theme.logo_dark
  return <Link href="/" aria-label={`${site.name}, home`} className={cn('block shrink-0', className)} style={{ '--logo': `${height}px` } as React.CSSProperties}>{src ? <Img src={src} alt={site.name} priority sizes="(max-width: 640px) 115px, 240px" className="!h-[var(--logo)] !w-auto transition-[height] duration-300 @max-sm:!h-[min(var(--logo),3.1rem)]" /> : <span className="font-heading text-2xl text-strong">{site.name}</span>}</Link>
}
/** A round tool in the header with a number on it. */
function Tool({ href, icon: I, mark, label, count, className }: { href: string; icon?: LucideIcon; mark?: ReactNode; label: string; count: number; className?: string }) {
  return <Link href={href} aria-label={`${label}: ${count}`} title={label} className={cn('group/tool relative grid size-11 shrink-0 place-items-center rounded-full text-strong transition-colors hover:bg-(--hover)', className)}>{I ? <I className="size-[1.35rem] transition-transform duration-200 group-hover/tool:-translate-y-px" strokeWidth={1.9} aria-hidden /> : mark}{count > 0 && <span key={count} className="badge-in absolute top-0 right-0 grid h-[1.2rem] min-w-[1.2rem] place-items-center rounded-full bg-flame px-1 text-[11.5px] leading-none font-bold text-deep tabular-nums ring-2 ring-(--ring)">{count > 99 ? '99+' : count}</span>}</Link>
}
const useCartCount = () => useCart().reduce((n, i) => n + i.qty, 0)
const CartLink = ({ label }: { label: string }) => <Tool href="/cart" icon={ShoppingCart} label={label} count={useCartCount()} />
/** The heart in the header fills along when a book is saved somewhere on the page. */
function SavedLink({ label, className }: { label: string; className?: string }) {
  const n = saved.use().length, ready = useHydrated(), [was, setWas] = useState<number | null>(null), [beat, setBeat] = useState(0)
  if (ready && was !== n) { setWas(n); if (was !== null && (n > was || !n)) setBeat(beat + 1) }
  return <Tool href="/shop?saved=1" mark={<LiquidHeart on={n > 0} beat={beat} className="text-[1rem]" />} label={label} count={n} className={className} />
}
/** On a phone the two stand side by side in the menu. */
function ShopTiles({ labels, header }: { labels: Record<string, string>; header: HeaderSite['header'] }) {
  const n = useCartCount(), m = saved.use().length
  const tile = (href: string, I: LucideIcon, label: string, count: number) => <Link href={href} className="flex items-center gap-3 rounded-site border border-line px-3.5 py-3 font-semibold text-strong hover:bg-cream"><I className="size-5 text-mark" strokeWidth={1.9} aria-hidden /><span className="min-w-0 flex-1 leading-tight">{label}</span>{count > 0 && <span className="rounded-full bg-flame px-2 text-[.8em] font-bold text-deep tabular-nums">{count}</span>}</Link>
  if (!header.show_cart && header.show_saved === false) return null
  return <div className="grid grid-cols-2 gap-2.5">{header.show_cart && tile('/cart', ShoppingCart, labels.cart, n)}{header.show_saved !== false && tile('/shop?saved=1', Heart, labels.saved ?? 'Saved books', m)}</div>
}

function Feature({ kind, features, site }: { kind?: string; features: Features; site: HeaderSite }) {
  if (kind === 'books' && features.books.length) return (
    <ul className="grid grid-cols-4 gap-6">{features.books.slice(0, 4).map((b) => <li key={b.id} className="group"><Link href={`/books/${b.slug}`} className="block"><BookCover book={b} sizes="130px" className="text-[.72rem] transition-transform group-hover:-translate-y-1" /><span lang="hi" className="mt-3 line-clamp-2 block text-[.9em] leading-snug font-semibold text-strong">{b.title}</span></Link></li>)}</ul>
  )
  if (kind === 'articles' && features.articles.length) return (
    <ul className="grid grid-cols-2 gap-x-9">{features.articles.slice(0, 4).map((a) => <li key={a.id} className="border-t border-line py-3.5"><Link href={`/articles/${a.slug}`} className="group block"><span lang="hi" className="font-heading text-[1.1em] leading-snug text-strong"><span className="hover-line">{a.title}</span></span><span lang="hi" className="mt-1 block text-[.85em] text-soft">{[a.publication, dateHi(a.published_at)].filter(Boolean).join(' · ')}</span></Link></li>)}</ul>
  )
  if (kind === 'events' && features.events.length) return (
    <ul className="grid gap-4">{features.events.slice(0, 2).map((e) => <li key={e.id}><Link href={`/events/${e.slug}`} className="group grid grid-cols-[11rem_1fr] items-center gap-6">{e.cover && <Img src={e.cover} sizes="180px" className="aspect-[3/2] rounded-site object-cover" />}<span><span lang="hi" className="font-heading text-[1.15em] leading-snug text-strong"><span className="hover-line">{e.title}</span></span><span lang="hi" className="mt-1 block text-[.88em] text-soft">{dateHi(e.starts_at)}</span></span></Link></li>)}</ul>
  )
  if (kind === 'quote') return (
    <div data-tone="dark" className="relative grid h-full min-h-44 content-center overflow-hidden rounded-site bg-navy px-10 py-8"><Graticule className="absolute -right-16 -bottom-28 w-80 text-gold/40" /><p lang="hi" className="relative font-heading text-[1.7rem] leading-snug text-cream">{site.header.topbar_text}</p><p lang="hi" className="relative mt-2 text-gold">{site.site.name_hi}</p></div>
  )
  return null
}

const navBase = 'group/nav relative flex cursor-pointer items-center gap-1 rounded-site px-3 py-2.5 font-semibold text-strong transition-colors'
const NAV: Record<string, string> = { plain: 'hover:text-mark data-[on=true]:text-mark data-[state=open]:text-mark', pill: '!rounded-full !px-4 hover:bg-(--hover) data-[state=open]:bg-(--hover) data-[on=true]:bg-flame data-[on=true]:text-deep', line: 'glide-under after:absolute after:inset-x-3 after:bottom-1 after:h-0.5 after:origin-left after:scale-x-0 after:bg-flame after:transition-transform hover:after:scale-x-100 data-[state=open]:after:scale-x-100 data-[on=true]:after:scale-x-100' }
function MainNav({ menu, features, site, path }: { menu: MenuItem[]; features: Features; site: HeaderSite; path: string }) {
  const on = (m: MenuItem): boolean => m.url === '/' ? path === '/' : [m.url, ...(m.children ?? []).map((c) => c.url)].some((u) => u && u !== '/' && (path === u || path.startsWith(u + '/')))
  const h = site.header, navLink = cn(navBase, NAV[h.menu_style ?? 'line'] ?? NAV.line, h.menu_caps && 'uppercase tracking-[.04em]', 'glide-tab')
  return (
    <Nav.Root className="static" delayDuration={80} lang="en" style={h.menu_size && h.menu_size !== 100 ? { fontSize: `${h.menu_size / 100}em` } : undefined}>
      <Nav.List className="relative isolate flex items-center">
        <GlideMarker li hover=".glide-tab" className="rounded-full bg-(--hover)" />{h.menu_style !== 'plain' && <GlideMarker li match="[data-on=true]" className={h.menu_style === 'pill' ? 'rounded-full bg-flame' : 'after:absolute after:inset-x-3 after:bottom-1 after:h-0.5 after:rounded-full after:bg-flame'} />}
        {menu.map((m, i) => (
          <Nav.Item key={m.id ?? i}>
            {m.children?.length ? (<>
              <Nav.Trigger className={navLink} data-on={on(m)}>{m.label}<ChevronDown className="size-3.5 transition-transform group-data-[state=open]/nav:rotate-180" aria-hidden /></Nav.Trigger>
              <Nav.Content className="data-[state=open]:animate-in absolute inset-x-0 top-0 w-full">
                <div className={cn('wrap grid gap-x-14 gap-y-8 py-9', m.feature && m.feature !== 'none' ? 'grid-cols-[minmax(15rem,20rem)_1fr]' : 'grid-cols-1')}>
                  <ul className={cn('grid content-start gap-1', (!m.feature || m.feature === 'none') && 'grid-cols-2 @5xl:grid-cols-4')}>
                    {m.children.map((c, j) => <li key={j}><Nav.Link asChild active={path === c.url}><SmartLink href={c.url} newTab={c.new_tab} className="group/item flex gap-3.5 rounded-site px-3 py-3 transition-colors hover:bg-cream data-[active]:bg-cream"><Icon name={c.icon} className="mt-1 size-5 shrink-0 text-mark" /><span><span className="block leading-snug font-semibold text-strong">{c.label}</span>{c.description && <span className="mt-0.5 block text-[.88em] leading-snug text-soft">{c.description}</span>}</span></SmartLink></Nav.Link></li>)}
                  </ul>
                  {m.feature && m.feature !== 'none' && <div className="border-l border-line pl-14"><Feature kind={m.feature} features={features} site={site} /></div>}
                </div>
              </Nav.Content>
            </>) : <Nav.Link asChild active={on(m)}><SmartLink href={m.url} newTab={m.new_tab} className={navLink} data-on={on(m)}>{m.label}</SmartLink></Nav.Link>}
          </Nav.Item>
        ))}
      </Nav.List>
      <div data-tone="light" className="absolute inset-x-0 top-full z-40 text-[1rem]"><Nav.Viewport className="relative h-[var(--radix-navigation-menu-viewport-height)] w-full overflow-hidden border-y border-line bg-paper shadow-[0_24px_40px_-24px_rgb(0_20_51/.4)] transition-[height] duration-200" /></div>
    </Nav.Root>
  )
}

function MobileMenu({ menu, site }: { menu: MenuItem[]; site: HeaderSite }) {
  const path = usePathname()
  const [openAt, setOpenAt] = useState<string | null>(null)
  const open = openAt === path // a new page closes the menu
  if (openAt !== null && !open) setOpenAt(null)
  return (
    <Dialog.Root open={open} onOpenChange={(v) => setOpenAt(v ? path : null)}>
      <Dialog.Trigger className="grid size-11 cursor-pointer place-items-center rounded-full text-strong hover:bg-(--hover)" aria-label="Open menu"><MenuIcon className="size-6" /></Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-[#001433]/60" />
        <Dialog.Content aria-describedby={undefined} onClick={(e) => { if ((e.target as HTMLElement).closest('a')) setOpenAt(null) }} onSubmit={(e) => { if ((e.target as HTMLFormElement).querySelector('input')?.value.trim()) setOpenAt(null) }} className="site data-[state=open]:animate-in fixed inset-y-0 right-0 z-[61] flex w-full max-w-md flex-col overflow-y-auto !bg-paper outline-none"><Recede />
          <div className="flex items-center justify-between border-b border-line px-5 py-3"><Dialog.Title className="sr-only">Menu</Dialog.Title><Logo site={site.site} theme={site.theme} height={52} /><Dialog.Close className="grid size-11 cursor-pointer place-items-center rounded-full text-strong hover:bg-cream" aria-label="Close menu"><X className="size-6" /></Dialog.Close></div>
          {site.header.show_search && <SearchField flow placeholder={site.labels.search_placeholder} empty={site.labels.no_results} className="px-5 pt-5" />}
          <nav aria-label="Main" lang="en" className="px-5 py-3">
            <Accordion.Root type="single" collapsible>
              {menu.map((m, i) => m.children?.length ? (
                <Accordion.Item key={i} value={String(i)} className="border-b border-line">
                  <Accordion.Header className="!font-body"><Accordion.Trigger className="group flex w-full cursor-pointer items-center justify-between py-3.5 text-left text-[1.15em] font-semibold text-strong">{m.label}<ChevronDown className="size-5 transition-transform group-data-[state=open]:rotate-180" /></Accordion.Trigger></Accordion.Header>
                  <Accordion.Content><ul className="pb-3">{m.children.map((c, j) => <li key={j}><SmartLink href={c.url} newTab={c.new_tab} className="flex items-center gap-3 rounded-site px-2 py-2.5 hover:bg-cream"><Icon name={c.icon} className="size-5 text-mark" />{c.label}</SmartLink></li>)}</ul></Accordion.Content>
                </Accordion.Item>
              ) : <SmartLink key={i} href={m.url} newTab={m.new_tab} className="block border-b border-line py-3.5 text-[1.15em] font-semibold text-strong">{m.label}</SmartLink>)}
            </Accordion.Root>
          </nav>
          <div className="mt-auto grid gap-5 px-5 py-6"><ShopTiles labels={site.labels} header={site.header} /><Buttons items={site.header.buttons} className="[&_.btn]:flex-1" />{(site.contact.phone || site.contact.email) && <div className="grid gap-1">{site.contact.phone && <a href={`tel:${site.contact.phone.replace(/[^\d+]/g, '')}`} className="flex min-h-10 items-center gap-3 text-soft hover:text-strong"><Phone className="size-4.5 text-mark" aria-hidden /><span className="tabular-nums">{site.contact.phone}</span></a>}{site.contact.email && <a href={`mailto:${site.contact.email}`} className="flex min-h-10 items-center gap-3 text-soft hover:text-strong"><Mail className="size-4.5 text-mark" aria-hidden />{site.contact.email}</a>}</div>}<Socials social={site.social} className="-ml-2 text-strong" /></div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function SiteHeader({ site, menu, features, preview }: { site: HeaderSite; menu: MenuItem[]; features: Features; preview?: boolean }) {
  const path = usePathname()
  const h = site.header
  const [small, setSmall] = useState(false)
  useEffect(() => {
    if (preview || !h.sticky) return
    const f = () => setSmall((s) => s ? window.scrollY > 60 : window.scrollY > 160)
    f(); window.addEventListener('scroll', f, { passive: true }); return () => window.removeEventListener('scroll', f)
  }, [preview, h.sticky])
  // A long menu needs more room before it can stand in one row.
  const centered = h.layout === 'centered', minimal = h.layout === 'minimal', full = menu.length > 7
  const height = small && h.shrink !== false ? Math.min(50, h.logo_height) : h.logo_height, tone = h.tone ?? 'paper', dark = tone === 'navy', place = site.floating?.search ?? 'header', words = { placeholder: site.labels.search_placeholder, empty: site.labels.no_results }
  const tools = (
    <div className="flex items-center">
      {h.show_search && place !== 'floating' && (place === 'wide' ? <><SearchField {...words} className={cn('mr-1.5 w-52 transition-[width] duration-300 focus-within:w-80', full ? '@max-7xl:hidden' : '@max-6xl:hidden')} /><div className={cn('@max-2xl:hidden', full ? '@7xl:hidden' : '@6xl:hidden')}><MiniSearch {...words} /></div></> : <div className={cn(!minimal && '@max-2xl:hidden')}><MiniSearch {...words} /></div>)}
      {h.show_saved !== false && <SavedLink label={site.labels.saved ?? 'Saved books'} className="@max-md:hidden" />}
      {h.show_cart && <CartLink label={site.labels.cart} />}
      <Buttons items={h.buttons} className="ml-2 flex-nowrap @max-sm:ml-1 @max-sm:[&_.btn]:!px-3 @max-sm:[&_.btn>svg]:hidden @max-2xl:[&_.btn]:min-h-10 @max-2xl:[&_.btn]:px-3.5 @max-2xl:[&_.btn:not(:first-child)]:hidden" />
      <div className={cn('ml-1.5', !minimal && (full && h.layout !== 'centered' ? '@6xl:hidden' : '@5xl:hidden'))}><MobileMenu menu={menu} site={site} /></div>
    </div>
  )
  return (<>
    {h.topbar && <TopStrip site={site} />}
    <header data-tone={dark ? 'dark' : 'light'} className={cn('no-print @container z-50 border-b', h.line === false ? 'border-transparent' : 'border-line', dark ? 'bg-navy [--hover:rgb(255_255_255/.12)] [--ring:var(--c-navy)]' : tone === 'cream' ? 'bg-cream [--hover:rgb(255_255_255/.8)] [--ring:var(--c-cream)]' : 'bg-paper [--hover:var(--c-cream)] [--ring:var(--c-paper)]', h.sticky && !preview && 'sticky top-0', small && 'shadow-[0_10px_30px_-22px_rgb(0_20_51/.6)]')}>
      <div className={cn('wrap relative flex items-center justify-between gap-4 !static @max-sm:gap-1.5 transition-[padding] duration-300', small ? 'py-1.5' : 'py-2.5')}>
        {centered ? (
          <div className="flex w-full flex-col"><div className="grid grid-cols-[1fr_auto_1fr] items-center @max-2xl:flex @max-2xl:justify-between"><span className="@max-2xl:hidden" /><Logo site={site.site} theme={site.theme} height={height} dark={dark} /><div className="flex justify-end">{tools}</div></div><div className="mt-1 hidden justify-center border-t border-line pt-1 @5xl:flex"><MainNav menu={menu} features={features} site={site} path={path} /></div></div>
        ) : (<>
          <Logo site={site.site} theme={site.theme} height={height} dark={dark} />
          {!minimal && <div className={cn('hidden', full ? '@6xl:block' : '@5xl:block')}><MainNav menu={menu} features={features} site={site} path={path} /></div>}
          {tools}
        </>)}
      </div>
    </header>
  </>)
}
