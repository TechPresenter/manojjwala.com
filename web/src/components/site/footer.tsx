import type { CSSProperties, ReactNode } from 'react'
import { ArrowRight, Mail, MailOpen, MapPin, Phone, type LucideIcon } from 'lucide-react'
import type { FooterColumn, Item, MenuItem, Site } from '@/lib/types'
import { showPhone, telLink } from '@/lib/countries'
import { cn } from '@/lib/utils'
import { SmartLink } from './frame'
import { Img } from './img'
import { NewsletterForm } from './forms'
import { Socials } from './header'

export type FooterSite = Pick<Site, 'site' | 'theme' | 'footer' | 'contact' | 'social' | 'spam'>
const TONE: Record<string, [string, boolean]> = { deep: ['bg-deep', true], navy: ['bg-navy', true], cream: ['bg-cream', false], paper: ['border-t border-line bg-paper', false] }
export function ContactLines({ contact }: { contact: Site['contact'] }) {
  return (<>
    {contact.address && <p lang="hi" className="whitespace-pre-line">{contact.address}</p>}
    {[contact.phone, contact.phone_alt].filter(Boolean).map((p) => <p key={p}><a className="hover:text-flame" href={telLink(p)}>{showPhone(p)}</a></p>)}
    {contact.email && <p><a className="break-all hover:text-flame" href={`mailto:${contact.email}`}>{contact.email}</a></p>}
  </>)
}
/** Columns side by side on a wide screen. On a phone two menus share a row. */
const WIDTH: Record<string, string> = { about: '1.3fr', menu: '.68fr', books: '1.2fr', articles: '1.2fr', contact: '1.12fr' }
const Head = ({ children }: { children: string }) => <h2 className="mb-5 !font-body text-[1.08em] leading-tight font-semibold !text-strong">{children}<span className="foot-mark mt-3" aria-hidden /></h2>
const All = ({ href, children }: { href: string; children: string }) => <SmartLink href={href} className="group mt-4 inline-flex items-center gap-1.5 font-semibold text-mark"><span className="hover-line">{children}</span><ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></SmartLink>
function Line({ icon: I, children, top }: { icon: LucideIcon; children: ReactNode; top?: boolean }) {
  return <li className={cn('flex gap-3.5', top ? 'items-start' : 'items-center')}><span className="grid size-9 shrink-0 place-items-center rounded-full border border-line text-mark"><I className="size-[1.05rem]" strokeWidth={1.9} aria-hidden /></span><div className="min-w-0">{children}</div></li>
}
function Column({ c, site, menus, books, articles }: { c: FooterColumn; site: FooterSite; menus: Record<string, MenuItem[]>; books: Item[]; articles: Item[] }) {
  const { contact } = site, phones = [contact.phone, contact.phone_alt].filter(Boolean), logo = (TONE[site.footer.tone ?? 'deep'] ?? TONE.deep)[1] ? site.theme.logo_light : site.theme.logo_dark
  return (
    <div className={cn('foot-col', c.type !== 'menu' && 'col-span-2 @5xl:col-span-1')}>
      {c.type === 'about' && logo && <SmartLink href="/" className="mb-5 inline-block"><Img src={logo} alt={`${site.site.name}, home`} sizes="240px" className="!h-28 !w-auto" /></SmartLink>}
      {c.title && <Head>{c.title}</Head>}
      {c.text && <p lang="hi" className="max-w-[34ch] leading-relaxed whitespace-pre-line text-soft">{c.text}</p>}
      {c.type === 'menu' && <ul className="space-y-2.5">{(menus[c.menu || 'footer'] ?? []).map((m, i) => <li key={i}><SmartLink href={m.url} newTab={m.new_tab} className="foot-link">{m.label}</SmartLink></li>)}</ul>}
      {c.type === 'books' && <><ul className="space-y-2.5">{books.slice(0, c.limit || 5).map((b) => <li key={b.id} lang="hi" className="leading-snug"><SmartLink href={`/books/${b.slug}`} className="foot-link">{b.title}</SmartLink></li>)}</ul><All href="/books">All books</All></>}
      {c.type === 'articles' && <><ul className="space-y-3">{articles.slice(0, c.limit || 4).map((a) => <li key={a.id} lang="hi" className="leading-snug"><SmartLink href={`/articles/${a.slug}`} className="foot-link">{a.title}</SmartLink></li>)}</ul><All href="/articles">All articles</All></>}
      {c.type === 'contact' && <ul className="grid gap-4">
        {contact.address && <Line icon={MapPin} top><p lang="hi" className="leading-relaxed whitespace-pre-line">{contact.address}</p></Line>}
        {phones.length > 0 && <Line icon={Phone} top={phones.length > 1}>{phones.map((p) => <a key={p} className="block w-fit leading-relaxed transition-colors hover:text-strong" href={telLink(p)}>{showPhone(p)}</a>)}</Line>}
        {contact.email && <Line icon={Mail}><a className="break-all transition-colors hover:text-strong" href={`mailto:${contact.email}`}>{contact.email}</a></Line>}
      </ul>}
      {c.type === 'about' && site.footer.show_social && <Socials social={site.social} className="mt-6 gap-2 [&_a]:border [&_a]:border-line" />}
    </div>
  )
}
const SILK = Array.from({ length: 13 }, (_, i) => { const y = 150 + i * 15; return `M-100 ${y + 60}C250 ${y - 150 + i * 9} 520 ${y + 190 - i * 7} 860 ${y + 20}S1420 ${y - 130 + i * 11} 1800 ${y + 50}` })
/** Behind the footer: slow light in the colours of the flame, silk lines and a fine grain. */
const Backdrop = ({ kind, picture }: { kind: string; picture?: string | null }) => (
  <div className="foot-back pointer-events-none absolute inset-0 overflow-hidden" data-kind={kind} aria-hidden>
    {picture && <><Img src={picture} fit="cover" sizes="100vw" className="absolute inset-0" /><span className="absolute inset-0 bg-inherit opacity-85" /></>}
    {kind === 'aurora' && <><i className="foot-light" /><i className="foot-light" /><i className="foot-light" /></>}
    {(kind === 'silk' || kind === 'aurora') && <svg viewBox="0 0 1600 520" preserveAspectRatio="none" fill="none" className="foot-silk"><defs><linearGradient id="foot-silk" x1="0" x2="1"><stop offset="0" stopColor="var(--c-gold)" stopOpacity="0" /><stop offset=".35" stopColor="var(--c-gold)" /><stop offset=".7" stopColor="var(--c-flame)" /><stop offset="1" stopColor="var(--c-flame)" stopOpacity="0" /></linearGradient></defs>{SILK.map((d, i) => <path key={i} d={d} stroke="url(#foot-silk)" vectorEffect="non-scaling-stroke" style={{ opacity: 0.25 + (i % 4) * 0.2 }} />)}</svg>}
    {kind !== 'plain' && kind !== 'dots' && <span className="foot-grain" />}
  </div>
)
export function SiteFooter({ site, menus, books, articles }: { site: FooterSite; menus: Record<string, MenuItem[]>; books: Item[]; articles: Item[] }) {
  const f = site.footer, [bg, dark] = TONE[f.tone ?? 'deep'] ?? TONE.deep
  return (
    <footer data-tone={dark ? 'dark' : 'light'} className={`site-foot @container relative overflow-hidden ${bg}`}>
      <Backdrop kind={f.art === false ? 'plain' : f.backdrop ?? 'aurora'} picture={f.picture} />
      <span className="foot-line" aria-hidden />
      {f.show_newsletter && <div className={cn('relative border-b border-line', dark ? 'bg-white/[.045]' : 'bg-navy/[.035]')}><div className="wrap grid items-center gap-x-16 gap-y-6 py-9 @4xl:grid-cols-[1.1fr_1fr]"><div className="flex items-center gap-5"><span className="grid size-14 shrink-0 place-items-center rounded-full bg-flame text-deep @max-md:hidden"><MailOpen className="size-6" strokeWidth={1.8} aria-hidden /></span><div><h2 className="t-3">{f.newsletter_title}</h2><p className="mt-1 text-soft">{f.newsletter_text}</p></div></div><NewsletterForm source="footer" siteKey={site.spam.turnstile_site_key} /></div></div>}
      <div className="wrap relative grid grid-cols-2 gap-x-10 gap-y-11 py-14 @3xl:grid-cols-4 @5xl:grid-cols-(--cols) @5xl:py-16" style={{ '--cols': f.columns.map((c) => WIDTH[c.type] ?? '1fr').join(' ') } as CSSProperties}>{f.columns.map((c, i) => <Column key={i} c={c} site={site} menus={menus} books={books} articles={articles} />)}</div>
      <div className="wrap relative"><div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-4 border-t border-line py-6 text-[.92em] text-soft @max-4xl:flex-col-reverse @max-4xl:items-start"><p>{site.site.copyright.replace('{year}', String(new Date().getFullYear()))}</p>{f.bottom_links.length > 0 && <nav aria-label="Policies"><ul className="flex flex-wrap gap-y-2">{f.bottom_links.map((l, i) => <li key={i} className="flex items-center not-first:before:mx-3.5 not-first:before:size-1 not-first:before:rounded-full not-first:before:bg-flame @max-md:w-full @max-md:before:hidden"><SmartLink href={l.url} className="hover-line hover:text-strong">{l.label}</SmartLink></li>)}</ul></nav>}</div></div>
    </footer>
  )
}
