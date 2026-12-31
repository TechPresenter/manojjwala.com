import Link from 'next/link'
import type { ReactNode } from 'react'
import { ArrowRight, ChevronDown, ExternalLink } from 'lucide-react'
import type { ShelfBook, Block, BlockStyle, FormDef, Facets, Item, LinkButton, Method, Paged, Props, Site } from '@/lib/types'
import { cn, dateHi } from '@/lib/utils'
import { imageSize } from '@/lib/media'
import { NAMES, trail } from '@/lib/trail'
import { altOf } from '@/lib/alts'
import { COLLECTIONS, PATHS } from '@/lib/urls'
import { BrandIcon, brandLabel, Icon } from '@/components/icon'
import { Buttons, Frame, Html, SectionHead, SmartLink } from '@/components/site/frame'
import { Img } from '@/components/site/img'
import { Trail } from '@/components/site/crumbs'
import { DrawnGlobe, Graticule, Nib, OgeeLine } from '@/components/site/art'
import { Reveal } from '@/components/site/motion'
import { Carousel } from '@/components/site/carousel'
import { BookCard, EventFeature, ItemCard, ItemLine, ItemRow, LeadStory } from '@/components/site/cards'
import { Store, type ShopData } from '@/components/site/store'
import { PhotoWall } from '@/components/site/lightbox'
import { NewsletterForm, SiteForm } from '@/components/site/forms'
import { ContactLines } from '@/components/site/footer'
import { BookShelf } from '@/components/site/bookshelf'
import { HelpCenter } from '@/components/site/help'
import { Questions } from '@/components/site/questions'
import { Banners } from '@/components/site/banners'
import { Orbit } from '@/components/site/orbit'
import { Ticker } from '@/components/site/ticker'
import { DonateForm } from '@/components/site/donate-form'
import { CollectionFilters, Pager } from '@/components/site/filters'
import { Player } from '@/components/site/player'
import { BlockShell } from '@/components/site/shell'
import { Words } from '@/components/site/motion-box'
import { Silk } from '@/components/fx/field'
import { StackCards } from '@/components/fx/depth'
import { RollUp } from '@/components/fx/roll'
import type { SiteLink } from './data'
import { DrawIn, InkLine } from './motion-parts'
import { Countdown, Logos, MapFrame, TabSet } from './parts'

export type Env = { site: Site; editing?: boolean; sp: Record<string, string>; path: string }
export type View = (p: { block: Block; props: Props; data: unknown; env: Env; children?: ReactNode }) => ReactNode

/** The cards of a list are headings of the third level. Without a title above them, readers who only hear the page get one. */
const Head = ({ p, list }: { p: Props; list?: string }) => list && !p.title && !p.kicker ? <h2 className="sr-only">{list}</h2> : <SectionHead kicker={p.kicker} title={p.title} text={p.text} linkLabel={p.link_label} linkUrl={p.link_url} />
const Hint = ({ env, children }: { env: Env; children: ReactNode }) => env.editing ? <p className="rounded-site border border-dashed border-line p-8 text-center text-soft">{children}</p> : null

/** Living silk belongs on the two dark blues only, and not over a background somebody chose for the section. */
const dark = (b: Block) => ['navy', 'deep'].includes(b.style?.bg ?? 'navy') && !b.style?.x?.back?.kind
const HeroText = ({ p, center }: { p: Props; center?: boolean }) => <>
          <p lang="hi" className={cn('rise flex items-center gap-3 font-heading text-[1.1em] text-mark', center && 'justify-center')}><Nib className="h-7 w-5 shrink-0 text-flame" />{p.kicker}</p>
          <h1 lang="hi" className="t-display mt-5"><span className="rise block"><Words>{p.title}</Words></span>{' '}{p.title_accent && <span className="rise block text-flame [animation-delay:.12s]"><Words>{p.title_accent}</Words></span>}</h1>
          <p lang="hi" className={cn('t-lead mt-5 max-w-[44ch]', center && 'mx-auto')}>{p.text}</p>
          <Buttons items={p.buttons} className={cn('mt-8', center && 'justify-center')} />
</>
const Hero: View = ({ block, props: p }) => p.layout === 'center' || p.layout === 'cover' ? (
  <Frame style={{ bg: 'navy', ...block.style }} bare className="overflow-hidden">
    {p.layout === 'cover' && p.image && <><Img src={p.image} alt={p.image_alt || undefined} priority fit="cover" className="absolute inset-0" /><span className="absolute inset-0 bg-deep/65" /></>}{p.layout === 'center' && dark(block) && <Silk />}
    <DrawIn><div className="wrap relative grid min-h-[30rem] place-items-center py-18 text-center @4xl:min-h-[38rem]">{p.layout === 'center' && <DrawnGlobe className="drift absolute top-1/2 left-1/2 w-[46rem] max-w-none -translate-1/2 text-gold/30" />}<div className="relative"><HeroText p={p} center /></div></div></DrawIn>
  </Frame>
) : (
  <Frame style={{ bg: 'navy', ...block.style }} bare className="overflow-hidden">
    {dark(block) && <Silk />}<DrawIn>
      <div className="wrap relative grid gap-x-12 @4xl:min-h-[39rem] @4xl:grid-cols-[1.2fr_1fr] @4xl:items-end">
        <div className="relative z-10 pt-14 pb-12 @4xl:self-center @4xl:py-20">
          <HeroText p={p} />
        </div>
        <div className="relative mx-auto w-[min(100%,27rem)] self-end">
          <DrawnGlobe className="drift absolute top-[4%] left-1/2 w-[142%] -translate-x-1/2 text-gold/60" />
          <OgeeLine className="absolute -inset-x-3 -top-6 bottom-0 h-[calc(100%+1.5rem)] w-[calc(100%+1.5rem)] text-gold" />
          {p.image && <div className="relative aspect-[4/5] [clip-path:url(#ogee)]"><Img src={p.image} alt={p.image_alt || undefined} priority fit="cover" pos="50% 12%" sizes="(max-width: 900px) 90vw, 440px" /></div>}
          {p.caption && <p lang="hi" className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-deep/90 to-transparent px-5 pt-14 pb-4 text-[.92em] text-cream">{p.caption}</p>}
        </div>
      </div>
    </DrawIn>
  </Frame>
)

type Slide = { shelf?: ShelfBook[]; image?: string | null; mobile?: string | null; image_alt?: string | null; focus?: string; kicker?: string | null; title?: string | null; title_accent?: string | null; text?: string | null; buttons?: LinkButton[]; layout?: string; tone?: string; shade?: number; height?: string; zoom?: boolean; effect?: string }
const SLIDE_H: Record<string, string> = { small: 'min-h-[17rem] @4xl:min-h-[19rem]', medium: 'min-h-[25rem] @4xl:min-h-[25rem]', large: 'min-h-[29rem] @4xl:min-h-[30rem]', screen: 'min-h-[calc(100svh-7rem)]' }
SLIDE_H.md = SLIDE_H.medium; SLIDE_H.lg = SLIDE_H.large; SLIDE_H.full = SLIDE_H.screen
/** One banner. On a wide screen the shade lies on the side of the text, on a phone it rises from below. */
export const SlideView = ({ s, first, bar }: { s: Slide; first?: boolean; bar?: boolean }) => {
  const light = s.tone === 'light', side = s.layout || 'left', whole = side === 'cover', round = side === 'orbit', framed = side === 'frame' || whole || round, k = (s.shade ?? 70) / 100, base = light ? 'var(--c-paper)' : s.tone === 'black' ? '#000' : 'var(--c-deep)', center = side === 'center', right = side === 'right', beside = !center && side !== 'bottom' && !!s.image
  const pos = s.focus && s.focus !== 'center' ? s.focus : '50% 30%', mix = (n: number) => `color-mix(in oklab,${base} ${Math.round(Math.min(1, n) * 100)}%,transparent)`, H = first ? 'h1' : 'h2', long = `${s.title ?? ''}${s.title_accent ?? ''}`.length > 44
  const words = (
    <div className={cn('slide-in relative z-[1]', s.effect && s.effect !== 'none' && `slide-${s.effect}`, center && 'mx-auto text-center', right && '@3xl:ml-auto @3xl:text-right', !framed && 'w-full', beside && !framed && '@3xl:max-w-[54%]')}>
      {s.kicker && <p lang="hi" className={cn('flex items-center gap-2.5 font-heading leading-snug text-mark @3xl:text-[1.08em]', center && 'justify-center', right && '@3xl:justify-end')}><Nib className="h-6 w-4 shrink-0 text-flame" />{s.kicker}</p>}
      {(s.title || s.title_accent) && <H lang="hi" className={cn('t-slide mt-3 @3xl:mt-4', long && 'long')}>{s.title && <span className="block"><Words>{s.title}</Words></span>}{' '}{s.title_accent && <span className={cn('block', light ? 'text-mark' : 'text-flame')}><Words>{s.title_accent}</Words></span>}</H>}
      {s.text && <p lang="hi" className={cn('mt-3 max-w-[46ch] leading-[1.65] @3xl:mt-4 @3xl:text-[1.12em]', center && 'mx-auto', right && '@3xl:ml-auto')}>{s.text}</p>}
      <Buttons items={s.buttons} className={cn('mt-5 @max-lg:gap-2.5 @3xl:mt-7 @max-lg:[&_.btn]:min-h-[2.7rem]! @max-lg:[&_.btn]:gap-1.5! @max-lg:[&_.btn]:px-3.5! @max-lg:[&_.btn]:text-[.9em]!', center && 'justify-center', right && '@3xl:justify-end')} />
    </div>
  )
  const root = cn('relative grid h-full overflow-hidden text-fg', !bar && 'slide-solo', SLIDE_H[s.height || 'medium']), pad = bar ? 'pt-10 pb-20 @3xl:pt-12 @3xl:pb-24' : 'py-10 @3xl:py-14'
  if (framed) return (
    <div data-tone={light ? 'light' : 'dark'} className={cn(root, light ? 'bg-cream' : s.tone === 'black' ? 'bg-black' : 'bg-navy')}>
      {!light && s.tone !== 'black' && <Silk />}<div className="wrap relative grid gap-x-12 @4xl:grid-cols-[1.2fr_1fr]">
        <div className={cn('self-center', bar ? cn('pt-7 @4xl:pt-10 @4xl:pb-22', round ? 'pb-6' : 'pb-9') : 'pt-9 pb-7 @4xl:py-12')}>{words}</div>
        {round ? <Orbit image={s.mobile || s.image} alt={s.image_alt || altOf(s.image) || ''} books={s.shelf} priority={first} className={cn('self-center', bar ? 'mb-4 @4xl:my-5' : 'mb-8 @4xl:my-6')} /> : whole ? s.image && <div className={cn('relative mx-auto self-center', bar ? 'pb-20 @4xl:pt-9 @4xl:pb-20' : 'pb-10 @4xl:py-10')}><span className="absolute inset-x-[-35%] top-[6%] bottom-[14%] rounded-full bg-flame/20 blur-3xl" aria-hidden /><div className="relative w-[8rem] [transform:perspective(1400px)_rotateY(-13deg)_rotateX(2deg)] @4xl:w-[15rem]"><Img src={s.mobile || s.image} alt={s.image_alt || undefined} priority={first} sizes="(max-width: 900px) 170px, 340px" className="h-auto w-full rounded-[2px_5px_5px_2px] shadow-[1px_0_0_#fff8,14px_18px_30px_-10px_rgb(0_14_36/.55),34px_44px_70px_-30px_rgb(0_14_36/.6)]" /><span className="absolute inset-y-0 left-0 w-[5%] rounded-l-[2px] bg-gradient-to-r from-black/35 via-white/25 to-black/15" aria-hidden /></div></div>
          : <div className="relative mx-auto w-[min(100%,12.5rem)] self-end @4xl:w-[min(100%,22rem)]"><Graticule className="absolute top-[2%] left-1/2 w-[150%] max-w-none -translate-x-1/2 text-gold/35" /><OgeeLine className="absolute -inset-x-2.5 -top-5 bottom-0 h-[calc(100%+1.25rem)] w-[calc(100%+1.25rem)] text-gold" />{s.image && <div className="relative aspect-[4/5] [clip-path:url(#ogee)]"><Img src={s.mobile || s.image} alt={s.image_alt || undefined} priority={first} fit="cover" pos="50% 12%" sizes="(max-width: 900px) 70vw, 430px" />{bar && <span className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-deep/85 to-transparent @4xl:h-32" />}</div>}</div>}
      </div>
    </div>
  )
  return (
    <div data-tone={light ? 'light' : 'dark'} style={{ background: base }} className={cn(root, center ? 'items-center' : side === 'bottom' ? 'items-end' : 'items-end @3xl:items-center')}>
      {s.image && (s.mobile ? <picture className="absolute inset-0"><source media="(max-width: 767px)" srcSet={s.mobile} /><img src={s.image} alt={s.image_alt || altOf(s.image) || ''} loading={first ? 'eager' : 'lazy'} fetchPriority={first ? 'high' : undefined} style={{ objectPosition: pos }} className={cn('h-full w-full object-cover', s.zoom && 'slow-zoom')} /></picture> : <Img src={s.image} alt={s.image_alt || undefined} priority={first} fit="cover" pos={pos} sizes="100vw" className={cn('absolute inset-0', beside && '@max-3xl:bottom-[47%] @max-3xl:h-[53%]', s.zoom && 'slow-zoom')} />)}
      {s.image && k > 0 && <><span className={cn('absolute inset-0', beside && '@max-3xl:hidden')} style={{ background: center ? mix(k * 0.85) : side === 'bottom' ? `linear-gradient(0deg,${mix(k * 1.1)},transparent 75%)` : `linear-gradient(${right ? '270deg' : '90deg'},${mix(k * 1.3)} 0,${mix(k * 1.05)} 38%,${mix(k * 0.35)} 66%,transparent)` }} />{beside && <span className="absolute inset-0 @3xl:hidden" style={{ background: s.mobile ? `linear-gradient(0deg,${mix(k * 1.4)} 25%,${mix(k * 1.1)} 52%,${mix(k * 0.25)} 82%,transparent)` : `linear-gradient(0deg,${base} 47%,${mix(k * 1.05)} 53%,${mix(k * 0.25)} 66%,transparent 85%)` }} />}{bar && <span className="absolute inset-x-0 bottom-0 h-36" style={{ background: `linear-gradient(0deg,${mix(k)},transparent)` }} />}</>}
      <div className={cn('wrap relative', pad)}>{words}</div>
    </div>
  )
}
const Slider: View = ({ block, props: p, env }) => {
  const library = p.source === 'banners', all = library ? (env.site.banners ?? []).filter((b) => b.place === (p.place || 'slider')).map((b): Slide => ({ ...b, mobile: b.image_mobile, shelf: env.site.shelf })) : (p.slides ?? []).map((s: Props): Slide => ({ ...s, layout: s.layout || 'bottom', buttons: s.button_label ? [{ label: s.button_label, url: s.button_url, style: 'flame' }] : [] }))
  const slides: Slide[] = all.map((s: Slide) => ({ ...s, height: p.height || s.height })), many = slides.length > 1, top = block.id === 'home-banners' // only the opening of the home page holds the main heading
  if (!slides.length) return <Hint env={env}>{library ? 'Published banners appear here. Add them under Website, Banners.' : 'Add the first slide in the panel.'}</Hint>
  const views = slides.map((s, i) => <SlideView key={i} s={s} first={top && i === 0} bar={many} />)
  return (
    <Frame style={{ bg: 'navy', ...block.style }} bare className="overflow-hidden" label={many ? undefined : 'Banner'}>
      {many ? <Banners key={slides.length} names={slides.map((s) => [s.title, s.title_accent].filter(Boolean).join(' ') || s.image_alt || 'Picture')} light={slides.map((s) => s.tone === 'light')} seconds={env.editing ? 0 : Number(p.autoplay) || 0} fade={library || (p.effect || 'fade') === 'fade'}>{views}</Banners> : views}
    </Frame>
  )
}

/** The upright picture keeps the upper part, because that is where a face is. */
const focusOf = (f: string | undefined, tall: boolean) => f && f !== 'center' ? f : f === 'center' ? '50% 50%' : tall ? '50% 14%' : '50% 35%'
const PageHeader: View = ({ block, props: p, env }) => {
  const size = p.image ? imageSize(p.image) : undefined, ratio = size ? size.width / size.height : 1.5, tall = ratio < 1.1, behind = p.image && p.shape === 'photo', round = p.shape === 'circle', arch = p.shape === 'arch'
  const covers = !p.image && p.covers ? (env.site.shelf ?? []).filter((b) => b.cover).slice(0, 3) : [], pic = (p.image && !behind) || covers.length > 0, night = dark(block), pos = focusOf(p.focus, tall)
  const wide = tall || arch || round || covers.length > 0
  return (
    <Frame style={{ bg: 'navy', ...block.style }} bare as="header" className="page-top isolate overflow-hidden">
      {behind && <><Img src={p.image} alt="" priority fit="cover" pos={pos} sizes="100vw" className="absolute inset-0 -z-10" /><span className="page-shade absolute inset-0 -z-10" style={{ '--base': night ? 'var(--c-navy)' : 'var(--c-paper)' } as React.CSSProperties} aria-hidden /></>}
      {night && !behind && <><Silk /><span className="page-glow absolute inset-0" aria-hidden /></>}
      {!pic && !behind && (p.kicker || p.title) && <span className="page-ghost font-heading" lang="hi" aria-hidden>{p.kicker || p.title}</span>}
      <DrawIn><div className="wrap relative"><div className="page-grid" data-pic={pic ? (wide ? 'narrow' : 'wide') : undefined}>
        <Trail steps={trail(env.site.menus.main, env.path, p.title)} className="[grid-area:crumb]" />
        <div className="min-w-0 [grid-area:head]"><h1 className="t-1"><Words>{p.title}</Words></h1>{p.kicker && <p lang="hi" className="t-3 mt-1.5 flex items-center gap-3 font-heading text-gold"><span className="h-0.5 w-9 shrink-0 rounded-full bg-flame" aria-hidden />{p.kicker}</p>}</div>
        {p.text && <p lang="hi" className="t-lead max-w-[56ch] [grid-area:text]">{p.text}</p>}
        {covers.length > 0 ? <div className="page-covers [grid-area:pic]" aria-hidden>{covers.map((b) => <Img key={b.id} src={b.cover} alt="" priority sizes="(max-width: 767px) 64px, 210px" />)}</div>
          : pic && <div className={cn('page-pic [grid-area:pic]', arch ? 'is-arch' : round && 'is-round')}><div style={{ aspectRatio: round ? 1 : wide ? '4 / 5' : Math.min(1.7, Math.max(1.3, ratio)) }}><Img src={p.image} alt={p.image_alt || undefined} priority fit="cover" pos={pos} sizes={wide ? '(max-width: 767px) 140px, 300px' : '(max-width: 767px) 92vw, 480px'} /></div></div>}
      </div></div></DrawIn>
      {env.editing && !p.title && <span className="sr-only">Untitled</span>}
    </Frame>
  )
}

const RichText: View = ({ block, props: p }) => <Frame style={block.style}><Head p={p} /><Reveal><Html html={p.html} className={cn(+p.columns === 2 ? 'gap-x-14 [column-rule:1px_solid_var(--line)] @4xl:columns-2' : 'max-w-[74ch]', block.style?.align === 'center' && 'mx-auto')} /></Reveal></Frame>

const ImageText: View = ({ block, props: p }) => (
  <Frame style={block.style}>
    <div className="grid items-center gap-x-16 gap-y-9 @3xl:grid-cols-12">
      <Reveal className={cn('relative @3xl:col-span-5', p.side === 'right' && '@3xl:order-2')}>
        <span className="absolute -top-3 -left-3 h-24 w-24 border-t-[3px] border-l-[3px] border-flame" aria-hidden={true} hidden={p.shape !== 'plain' && !!p.shape} />
        <div className={cn('relative', p.shape === 'arch' ? 'aspect-[4/5] [clip-path:url(#ogee)]' : p.shape === 'circle' ? 'aspect-square overflow-hidden rounded-full' : p.shape === 'frame' ? 'border-[10px] border-surface shadow-[0_24px_50px_-28px_rgb(0_20_51/.7)] outline outline-line' : 'overflow-hidden rounded-site')}><Img src={p.image} alt={p.image_alt || undefined} sizes="(max-width: 800px) 92vw, 520px" fit={['arch', 'circle'].includes(p.shape) ? 'cover' : undefined} className={['arch', 'circle'].includes(p.shape) ? '' : 'max-h-[38rem] w-full object-cover object-[50%_20%]'} /></div>
      </Reveal>
      <Reveal delay={0.1} className="@3xl:col-span-7">
        {p.kicker && <p lang="hi" className="font-heading text-[1.12em] text-mark">{p.kicker}</p>}
        {p.title && <h2 className="t-2 mt-1.5"><Words>{p.title}</Words></h2>}
        <Html html={p.html} className="mt-5" /><Buttons items={p.buttons} className="mt-7" />
      </Reveal>
    </div>
  </Frame>
)

const Picture: View = ({ block, props: p, env }) => <Frame style={block.style}>{p.image ? <figure><SmartLink href={p.url}><Img src={p.image} alt={p.alt || undefined} className="w-full rounded-site" sizes="(max-width: 1240px) 95vw, 1240px" /></SmartLink>{p.caption && <figcaption lang="hi" className="t-small mt-2.5 text-soft">{p.caption}</figcaption>}</figure> : <Hint env={env}>Choose an image in the panel.</Hint>}</Frame>
const VideoBlock: View = ({ block, props: p, env }) => <Frame style={block.style}>{p.title && <h2 className="t-2 mb-6">{p.title}</h2>}{p.url ? <Player url={p.url} title={p.title || 'Video'} poster={p.poster} /> : <Hint env={env}>Paste a YouTube, Vimeo or Spotify link in the panel.</Hint>}</Frame>

const QuoteBlock: View = ({ block, props: p }) => (
  <Frame style={{ bg: 'navy', ...block.style }} className="overflow-hidden"><Reveal><figure className="relative mx-auto max-w-4xl text-center"><Nib className="mx-auto h-12 w-8 text-flame" /><blockquote lang="hi" className="t-1 mt-6 font-heading text-strong">{p.quote}</blockquote>{p.name && <figcaption lang="hi" className="mt-6 text-gold">{p.name}{p.role && <span className="text-soft">, {p.role}</span>}</figcaption>}</figure></Reveal></Frame>
)
const Stats: View = ({ block, props: p }) => (
  <Frame style={{ bg: 'cream', pad: 'sm', ...block.style }}><dl className="each grid grid-cols-2 gap-y-8 @3xl:auto-cols-fr @3xl:grid-flow-col @3xl:grid-cols-none">{(p.items ?? []).map((s: Props, i: number) => <div key={i} className="flex flex-col-reverse justify-end border-l border-line px-5 @3xl:px-8"><dt lang="hi" className="mt-1.5 leading-snug text-soft">{s.label}</dt><dd lang="hi" className="t-1 font-heading text-mark"><RollUp on={!!p.count}>{s.value}</RollUp></dd></div>)}</dl></Frame>
)
const Cards: View = ({ block, props: p }) => (
  <Frame style={block.style}><Head p={p} /><ul className={cn('each grid gap-x-10 gap-y-9 @xl:grid-cols-2', +p.columns === 2 ? '' : +p.columns === 4 ? '@4xl:grid-cols-4' : '@4xl:grid-cols-3')}>{(p.items ?? []).map((c: Props, i: number) => <li key={i} className="tile group relative border-t border-line pt-5">{c.image ? <Img src={c.image} sizes="400px" className="mb-1 aspect-[3/2] w-full rounded-site object-cover" /> : <Icon name={c.icon} className="size-7 text-mark" />}<h3 lang="hi" className="t-3 mt-4">{c.url ? <SmartLink href={c.url} className="hover-line after:absolute after:inset-0">{c.title}</SmartLink> : c.title}</h3><p lang="hi" className="mt-1.5 text-soft">{c.text}</p></li>)}</ul></Frame>
)
const Marquee: View = ({ block, props: p, env }) => (
  <Frame style={{ bg: 'cream', ...block.style }} bare className="overflow-hidden" label={p.label || 'Names'}><Ticker names={(p.items ?? []).map((i: Props) => i.text).filter(Boolean)} label={p.show_label ? p.label : ''} look={p.look || 'press'} speed={p.speed} rows={Number(p.rows) || 1} still={env.editing} /></Frame>
)
const OrbitBlock: View = ({ block, props: p, env }) => {
  const words = <div><p lang="hi" className="flex items-center gap-3 font-heading text-[1.1em] text-mark"><Nib className="h-7 w-5 shrink-0 text-flame" />{p.kicker}</p><h2 lang="hi" className="t-1 mt-3"><Words>{p.title}</Words></h2><p lang="hi" className="t-lead mt-4 max-w-[52ch] whitespace-pre-line">{p.text}</p><Buttons items={p.buttons} className="mt-7" /></div>
  return <Frame style={{ bg: 'cream', ...block.style }} className="overflow-hidden"><div className="grid items-center gap-x-14 gap-y-10 @4xl:grid-cols-2"><div className={cn(p.side === 'left' && '@4xl:order-2')}>{words}</div><Orbit image={p.image} alt={p.image_alt || altOf(p.image) || ''} books={(env.site.shelf ?? []).slice(0, Number(p.limit) || 12)} speed={p.speed} className="orbit-solo orbit-large" /></div></Frame>
}
const Cta: View = ({ block, props: p }) => (
  <Frame style={{ bg: 'navy', ...block.style, bg_image: p.image || block.style?.bg_image }} bare className="overflow-hidden">
    {dark(block) && !p.image && !block.style?.bg_image && <Silk />}<DrawIn><div className="wrap relative grid items-center gap-x-14 gap-y-7 py-16 @4xl:grid-cols-[1fr_auto] @4xl:py-22"><DrawnGlobe className="drift absolute -top-40 -left-40 w-[34rem] text-gold/25" /><div className="relative"><p lang="hi" className="font-heading text-[1.12em] text-mark">{p.kicker}</p><h2 lang="hi" className="t-1 mt-1.5 max-w-[22ch]"><Words>{p.title}</Words></h2><p lang="hi" className="t-lead mt-3 max-w-[56ch]">{p.text}</p></div><Buttons items={p.buttons} className="relative" /></div></DrawIn>
  </Frame>
)
const ButtonRow: View = ({ block, props: p }) => <Frame style={{ pad: 'sm', ...block.style }}><Buttons items={p.buttons} className={block.style?.align === 'center' ? 'justify-center' : ''} /></Frame>

const Collection: View = ({ block, props: p, data, env }) => {
  const { result, facets } = (data ?? {}) as { result?: Paged; facets?: Facets | null }
  const items = result?.items ?? [], r = COLLECTIONS.includes(p.resource) ? p.resource : 'articles', labels = env.site.labels
  const filtered = ['q', 'category', 'year', 'when', 'sort'].some((k) => env.sp[k])
  if (!items.length && p.hide_if_empty && !filtered) return env.editing ? <Frame style={block.style}><Head p={p} /><Hint env={env}>Hidden on the website until the first entry is published.</Hint></Frame> : null
  const card = (i: Item, sizes?: string) => r === 'books' ? <BookCard book={i} labels={labels} sizes={sizes} /> : <ItemCard resource={r} item={i} sizes={sizes} />
  const cols = +p.columns || 3
  return (
    <Frame style={block.style}>
      <Head p={p} list={NAMES[r]} />
      {(p.show_filters || p.show_search) && (filtered || (result?.total ?? 0) > 3) && <CollectionFilters resource={r} facets={facets} search={!!p.show_search} filters={!!p.show_filters} total={result?.total ?? 0} />}
      {!items.length ? (
        <div className="grid justify-items-start gap-6 border-t border-line pt-8"><Nib className="h-12 w-8 text-flame" /><p className="t-lead max-w-[52ch]">{filtered ? labels.no_results : p.empty_text || 'New entries will appear here.'}</p>{!filtered && p.empty_label && <Buttons items={[{ label: p.empty_label, url: p.empty_url, style: 'navy' }]} />}{filtered && <Link href={env.path} className="link-line font-semibold text-mark">Clear filters</Link>}</div>
      ) : p.layout === 'editorial' ? (
        <div className="grid gap-x-14 gap-y-10 @4xl:grid-cols-[1.35fr_1fr]"><Reveal><LeadStory resource={r} item={items[0]} /></Reveal><Reveal delay={0.1} className="@4xl:border-l @4xl:border-line @4xl:pl-14">{items.slice(1).map((i) => <ItemLine key={i.id} resource={r} item={i} />)}</Reveal></div>
      ) : p.layout === 'feature' ? items.map((i, n) => <Reveal key={i.id}><EventFeature resource={r} item={i} flip={n % 2 === 1} /></Reveal>)
        : p.layout === 'stack' ? <StackCards>{items.map((i) => <EventFeature key={i.id} resource={r} item={i} sheet />)}</StackCards>
        : p.layout === 'list' ? items.map((i) => <ItemRow key={i.id} resource={r} item={i} />)
        : p.layout === 'carousel' ? <Carousel label={p.title || r} slide="!w-[min(80cqw,22rem)]">{items.map((i) => <div key={i.id} className="h-full">{card(i, '360px')}</div>)}</Carousel>
        : <ul className={cn('each grid gap-x-9 gap-y-12', r === 'books' ? 'grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4' : cn('@xl:grid-cols-2', cols >= 3 && '@4xl:grid-cols-3', cols >= 4 && '@5xl:grid-cols-4'))}>{items.map((i) => <li key={i.id}>{card(i, r === 'books' ? '(max-width: 767px) 46vw, 300px' : '(max-width: 700px) 92vw, 400px')}</li>)}</ul>}
      {p.paginate && result && result.pages > 1 && <Pager page={result.page} pages={result.pages} path={env.path} sp={env.sp} />}
    </Frame>
  )
}
const Books: View = ({ block, props: p, data, env }) => {
  const items = (data ?? []) as Item[]
  return <Frame style={block.style} className="overflow-hidden"><BookShelf items={items} labels={env.site.labels} open={env.site.shop.enabled} kicker={p.kicker} title={p.title} text={p.text} linkLabel={p.link_label} linkUrl={p.link_url} grid={p.layout === 'grid'} /></Frame>
}
const Shop: View = ({ block, props: p, data, env }) => <Frame style={block.style}><Head p={p} list="Books" />{data ? <Store data={data as ShopData} info={{ labels: env.site.labels, shop: env.site.shop, contact: env.site.contact }} options={p} editing={env.editing} /> : <Hint env={env}>The books could not be loaded.</Hint>}</Frame>
const Gallery: View = ({ block, props: p, data }) => { const { items = [], facets } = (data ?? {}) as { items?: Item[]; facets?: Facets }; return <Frame style={block.style}><Head p={p} /><PhotoWall items={items.map((i) => ({ ...i, alt: altOf(i.image) }))} facets={facets} filters={!!p.show_filters} /></Frame> }

const Timeline: View = ({ block, props: p, data }) => (
  <Frame style={block.style}><Head p={p} /><InkLine className="relative"><span className="absolute top-2 bottom-2 left-[.45rem] w-px bg-line @3xl:left-[13.45rem]" /><span className="ink absolute top-2 bottom-2 left-[calc(.45rem-1px)] w-[3px] origin-top bg-flame @3xl:left-[calc(13.45rem-1px)]" />
    <ol className="space-y-12">{((data ?? []) as Item[]).map((t) => <li key={t.id} lang="hi" className="relative grid gap-x-16 pl-9 @3xl:grid-cols-[12rem_1fr] @3xl:pl-0"><span className="absolute top-2.5 left-0 size-[.95rem] rounded-full border-[3px] border-flame bg-paper @3xl:left-[13rem]" /><p className="t-3 font-heading text-mark @3xl:text-right">{t.period}</p><Reveal y={14}><h3 className="t-3">{t.title}</h3><p className="mt-1.5 max-w-[62ch] text-soft">{t.body}</p>{t.image && <Img src={t.image} sizes="480px" className="mt-4 max-w-md rounded-site" />}</Reveal></li>)}</ol></InkLine>
  </Frame>
)
const Testimonials: View = ({ block, props: p, data, env }) => {
  const items = (data ?? []) as Item[]
  if (!items.length) return <Hint env={env}>Testimonials appear here once added.</Hint>
  return <Frame style={{ bg: 'cream', ...block.style }} className="overflow-hidden"><Head p={p} /><Carousel label={p.title || 'Testimonials'} slide="!w-[min(86cqw,30rem)]" gap={44}>{items.map((t) => <figure key={t.id} lang="hi" className="flex h-full flex-col border-l-[3px] border-flame pl-6"><blockquote className="t-3 font-heading text-strong">{t.quote}</blockquote><figcaption className="mt-auto flex items-start gap-3.5 pt-6">{t.photo && <Img src={t.photo} alt="" sizes="60px" className="size-13 rounded-full object-cover" />}<span><span className="block font-semibold text-strong">{t.name}</span><span className="t-small block text-soft">{t.designation}</span></span></figcaption></figure>)}</Carousel>{items[0].source && <p lang="hi" className="t-small mt-7 text-soft">स्रोत: {items[0].source}</p>}</Frame>
}
const Faq: View = ({ block, props: p, data, env }) => {
  const items = (data ?? []) as Item[]
  if (!items.length) return <Hint env={env}>Questions appear here once added.</Hint>
  if (p.layout === 'center') return <Frame style={block.style}><Head p={p} /><HelpCenter items={items} email={env.site.contact.email} still={env.editing} /></Frame>
  return <Frame style={block.style}><Head p={p} /><div className="@3xl:ml-[13.5rem]"><Questions items={items.map((f) => ({ question: f.question ?? '', answer: f.answer ?? '' }))} />{p.more && <p className="mt-6"><SmartLink href="/faqs" className="group inline-flex items-center gap-2 font-semibold text-strong"><span className="link-line">All questions</span><ArrowRight className="size-[1.05em] transition-transform group-hover:translate-x-1" aria-hidden /></SmartLink></p>}</div></Frame>
}
/** Every page of the website as links, sorted by kind. People find their way here, and search engines reach everything in two steps. */
const SiteMap: View = ({ block, props: p, data, env }) => {
  const all = (data ?? []) as SiteLink[], groups = ['pages', ...COLLECTIONS].map((kind) => ({ kind, name: kind === 'pages' ? 'Pages' : NAMES[kind], links: all.filter((l) => l.kind === kind && l.url !== env.path) })).filter((g) => g.links.length)
  if (!groups.length) return <Hint env={env}>The pages of your website appear here.</Hint>
  const cols = +p.columns || 2
  return (
    <Frame style={block.style}><Head p={p} />
      {groups.length > 2 && <nav aria-label="On this page" className="mb-11 flex flex-wrap gap-2.5">{groups.map((g) => <a key={g.kind} href={`#all-${g.kind}`} className="btn btn-sm border border-line text-strong hover:border-strong">{g.name}<span className="font-normal text-soft tabular-nums">{g.links.length}</span></a>)}</nav>}
      <div className="grid gap-y-13">{groups.map((g) => (
        <section key={g.kind} id={`all-${g.kind}`} className="scroll-mt-28">
          <h2 className="t-3 mb-5 flex items-center gap-3 font-semibold"><span className="h-6 w-1 rounded-full bg-flame" aria-hidden />{g.kind === 'pages' ? g.name : <Link href={PATHS[g.kind]} className="hover:underline">{g.name}</Link>}</h2>
          <ul className={cn('grid gap-x-12', cols >= 2 && '@2xl:grid-cols-2', cols >= 3 && '@4xl:grid-cols-3')}>{g.links.map((l) => <li key={l.url} className="border-t border-line"><Link href={l.url} lang="hi" className="group flex min-h-12 items-baseline justify-between gap-5 py-2.5"><span className="hover-line font-semibold text-strong">{l.title}</span>{p.dates !== false && l.date && <time dateTime={l.date.slice(0, 10)} className="t-small shrink-0 text-soft">{dateHi(l.date)}</time>}</Link></li>)}</ul>
        </section>
      ))}</div>
    </Frame>
  )
}
const Contact: View = ({ block, props: p, data, env }) => {
  const c = env.site.contact
  return (
    <Frame style={block.style}><div className="grid gap-x-18 gap-y-12 @4xl:grid-cols-[1fr_1.5fr]">
      <div className="space-y-9"><div><h2 className="t-3 mb-3">{env.site.site.name_hi}</h2><div className="space-y-1.5 text-[1.05em]"><ContactLines contact={c} /></div><div className="mt-5 flex flex-wrap gap-3">{c.whatsapp && <a className="btn btn-sm btn-navy" href={`https://wa.me/${c.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>}{c.map_url && <a className="btn btn-sm btn-outline" href={c.map_url} target="_blank" rel="noopener noreferrer">Open map <ExternalLink className="size-4" /></a>}</div></div>
        {c.publisher_name && <div lang="hi" className="border-t border-line pt-7"><h2 className="t-3 mb-2">{c.publisher_name}</h2><p className="whitespace-pre-line text-soft">{c.publisher_address}</p>{c.publisher_email && <p className="mt-1"><a className="break-all hover:text-mark" href={`mailto:${c.publisher_email}`}>{c.publisher_email}</a></p>}</div>}</div>
      <div className="@container rule-double pt-7"><h2 className="t-2 mb-1.5">{p.title}</h2>{p.text && <p className="mb-5 text-soft">{p.text}</p>}<div className="mt-6"><SiteForm form={data as FormDef} siteKey={env.site.spam.turnstile_site_key} /></div></div>
    </div></Frame>
  )
}
const FormBlock: View = ({ block, props: p, data, env }) => <Frame style={{ width: 'narrow', ...block.style }}>{p.title && <h2 className="t-2">{p.title}</h2>}{p.text && <p className="mt-2 text-soft">{p.text}</p>}<div className="@container mt-6">{data ? <SiteForm form={data as FormDef} siteKey={env.site.spam.turnstile_site_key} /> : <Hint env={env}>Choose a form in the panel.</Hint>}</div></Frame>
const Newsletter: View = ({ block, props: p, env }) => <Frame style={{ bg: 'cream', ...block.style }}><div className="grid items-center gap-x-16 gap-y-6 @4xl:grid-cols-2"><div><h2 className="t-2">{p.title}</h2>{p.text && <p className="mt-1.5 text-soft">{p.text}</p>}</div><NewsletterForm source={env.path} siteKey={env.site.spam.turnstile_site_key} /></div></Frame>
const Donate: View = ({ block, props: p, data, env }) => (
  <Frame style={block.style}><div className="grid gap-x-18 gap-y-12 @4xl:grid-cols-[1fr_1.15fr]"><div>{p.image && <Img src={p.image} alt={p.image_alt || undefined} priority sizes="(max-width: 900px) 92vw, 560px" className="mb-8 w-full rounded-site" />}<Html html={p.html} className="t-lead" /></div>
    <div id="give" className="@container rule-double bg-surface px-5 pt-8 pb-8 shadow-[0_30px_60px_-45px_rgb(0_20_51/.7)] @xl:px-9"><h2 className="t-2">{p.title}</h2><DonateForm donate={env.site.donate} methods={((data as { methods?: Method[] })?.methods) ?? []} siteName={env.site.site.name} siteKey={env.site.spam.turnstile_site_key} policies={env.site.policies} /></div></div></Frame>
)
const GRID: Record<string, string> = { '1-1': '@3xl:grid-cols-2', '2-1': '@3xl:grid-cols-[2fr_1fr]', '1-2': '@3xl:grid-cols-[1fr_2fr]', '1-1-1': '@3xl:grid-cols-3', '1-1-1-1': '@xl:grid-cols-2 @4xl:grid-cols-4' }
const Columns: View = ({ block, props: p, children }) => <Frame style={block.style}><div className={cn('each grid', p.middle && 'items-center', GRID[p.layout] ?? GRID['1-1'], { sm: 'gap-5', md: 'gap-10', lg: 'gap-16' }[p.gap as string] ?? 'gap-10')}>{children}</div></Frame>
/** A cell inside "columns". Blocks without a background of their own lose their side padding. */
export const CELL = 'cell grid min-w-0 content-start gap-6 [&_[data-nested=bare]_.wrap]:!px-0'
export const ColumnCell = ({ children, className }: { children?: ReactNode; className?: string }) => <div className={cn(CELL, className)}>{children}</div>
const Spacer: View = ({ block, props: p }) => <Frame style={{ pad: 'none', ...block.style }}><div style={{ height: Math.max(0, +p.height || 0) }} className="grid items-center">{p.line && <hr className="border-line" />}</div></Frame>


const HEAD: Record<string, string> = { display: 't-display', 1: 't-1', 2: 't-2', 3: 't-3' }
const Heading: View = ({ block, props: p }) => { const H = (['h1', 'h2', 'h3', 'h4'].includes(p.tag) ? p.tag : 'h2') as 'h2'; return <Frame style={{ pad: 'sm', ...block.style }}><div className={cn(block.style?.align === 'center' && 'mx-auto')}>{p.kicker && <p lang="hi" className="mb-1.5 font-heading text-[1.12em] text-mark">{p.kicker}</p>}<H lang="hi" className={HEAD[p.size] ?? 't-2'}><Words>{p.title}</Words></H>{p.text && <p className={cn('t-lead mt-3 max-w-[60ch] text-soft', block.style?.align === 'center' && 'mx-auto')}>{p.text}</p>}</div></Frame> }
const Tabs: View = ({ block, props: p }) => <Frame style={block.style}><Head p={p} /><TabSet side={p.layout === 'side'} items={(p.items ?? []).map((t: Props) => ({ title: t.title, icon: t.icon, body: <>{t.image && <Img src={t.image} sizes="560px" className="mb-5 w-full rounded-site" />}<Html html={t.html} /></> }))} /></Frame>
const Accordion: View = ({ block, props: p }) => <Frame style={block.style}><Head p={p} /><div className="each">{(p.items ?? []).map((f: Props, i: number) => <details key={i} open={!!p.first_open && i === 0} name={p.one ? `acc-${block.id}` : undefined} className="group border-b border-line first:border-t"><summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-4.5 text-[1.1em] font-semibold text-strong [&::-webkit-details-marker]:hidden"><span lang="hi">{f.title}</span><ChevronDown className="mt-1.5 size-5 shrink-0 text-mark transition-transform group-open:rotate-180" aria-hidden /></summary><Html html={f.html} className="max-w-[74ch] pb-6" /></details>)}</div></Frame>
const CountdownBlock: View = ({ block, props: p, env }) => <Frame style={{ bg: 'navy', align: 'center', ...block.style }}>{p.title && <h2 lang="hi" className="t-2"><Words>{p.title}</Words></h2>}{p.text && <p className="t-lead mx-auto mt-2 max-w-[52ch]">{p.text}</p>}{p.until ? <Countdown until={p.until} hindi={!!p.hindi} done={p.done} className="mt-8" /> : <Hint env={env}>Choose the date in the panel.</Hint>}<Buttons items={p.buttons} className="mt-8 justify-center" /></Frame>
const Steps: View = ({ block, props: p }) => { const list = (p.items ?? []) as Props[], down = p.layout === 'down'; return <Frame style={block.style}><Head p={p} /><ol className={cn('each grid gap-y-10', !down && '@3xl:auto-cols-fr @3xl:grid-flow-col @3xl:gap-x-8')}>{list.map((t, i) => <li key={i} className={cn('tile relative', down && 'grid grid-cols-[auto_1fr] gap-x-6')}><span className={cn('relative flex items-center', !down && 'mb-5')}><span className="grid size-13 shrink-0 place-items-center rounded-full border-2 border-flame font-heading text-[1.25em] text-strong">{t.icon ? <Icon name={t.icon} className="size-6" /> : i + 1}</span>{!down && i < list.length - 1 && <span className="ml-4 hidden h-px flex-1 bg-line @3xl:block" aria-hidden />}</span><div><h3 lang="hi" className="t-3">{t.title}</h3><p lang="hi" className="mt-1.5 text-soft">{t.text}</p></div></li>)}</ol></Frame> }
const LogosBlock: View = ({ block, props: p, env }) => <Frame style={{ pad: 'sm', ...block.style }} className="overflow-hidden">{p.title && <p lang="hi" className="mb-7 text-center text-soft">{p.title}</p>}{(p.items ?? []).some((l: Props) => l.image) ? <Logos moving={!!p.moving && !env.editing} gray={!!p.gray} items={(p.items ?? []).filter((l: Props) => l.image).map((l: Props) => ({ image: l.image, label: l.label, url: l.url }))} height={+p.height || 56} /> : <Hint env={env}>Add pictures in the panel.</Hint>}</Frame>
const Points: View = ({ block, props: p }) => <Frame style={block.style}><Head p={p} /><ul className={cn('each grid gap-x-12 gap-y-5', +p.columns === 2 && '@3xl:grid-cols-2')}>{(p.items ?? []).map((t: Props, i: number) => <li key={i} className="flex gap-4"><Icon name={p.icon || 'Feather'} className="mt-1 size-5.5 shrink-0 text-mark" /><div><p lang="hi" className="font-semibold text-strong">{t.title}</p>{t.text && <p lang="hi" className="text-soft">{t.text}</p>}</div></li>)}</ul></Frame>
const MapBlock: View = ({ block, props: p, env }) => { const q = p.address || env.site.contact.address; return <Frame style={block.style}><Head p={p} />{q ? <MapFrame address={q} zoom={+p.zoom || 14} height={+p.height || 420} still={env.editing} /> : <Hint env={env}>Enter an address in the panel.</Hint>}</Frame> }
const Social: View = ({ block, props: p, env }) => { const links = Object.entries(env.site.social ?? {}).filter(([, u]) => u); return links.length ? <Frame style={{ pad: 'sm', ...block.style }}><div className={cn('flex flex-wrap items-center gap-x-6 gap-y-4', block.style?.align === 'center' && 'justify-center')}>{p.title && <p lang="hi" className="font-heading text-[1.2em] text-strong">{p.title}</p>}<ul className="each flex flex-wrap gap-3">{links.map(([k, u]) => <li key={k}><a href={u} target="_blank" rel="noopener noreferrer me" aria-label={p.labels ? undefined : brandLabel(k)} className={cn('flex items-center gap-2.5 rounded-full border border-line text-strong transition-colors hover:border-flame hover:bg-flame hover:text-deep', p.labels ? 'px-4 py-2' : 'size-12 justify-center')}><BrandIcon name={k} />{p.labels && brandLabel(k)}</a></li>)}</ul></div></Frame> : <Hint env={env}>Your social links appear here once they are entered under Settings, Social links.</Hint> }
const Divider: View = ({ block, props: p }) => <Frame style={{ pad: 'none', ...block.style }}><div aria-hidden className="flex items-center gap-5 py-6 text-line">{p.kind === 'double' ? <span className="rule-double block flex-1 [--fg-strong:var(--line)]" /> : p.kind === 'dots' ? <span className="mx-auto flex gap-3">{[0, 1, 2].map((i) => <span key={i} className="size-2 rounded-full bg-flame" />)}</span> : <><span className="h-px flex-1 bg-line" />{p.kind === 'nib' && <Nib className="h-8 w-6 text-flame" />}{p.kind === 'icon' && <Icon name={p.icon || 'Feather'} className="size-6 text-mark" />}{p.kind !== 'line' && <span className="h-px flex-1 bg-line" />}</>}</div></Frame>
const AudioBlock: View = ({ block, props: p, env }) => <Frame style={{ pad: 'sm', width: 'narrow', ...block.style }}>{p.audio ? <figure className="tile rounded-site border border-line p-5"><figcaption lang="hi" className="t-3 mb-3">{p.title}</figcaption><audio controls preload="none" src={p.audio} className="w-full" />{p.text && <p className="mt-3 text-soft">{p.text}</p>}</figure> : <Hint env={env}>Choose an audio file in the panel.</Hint>}</Frame>
const Shared: View = ({ env, children }) => children ? <>{children}</> : <Hint env={env}>Choose a section from the library in the panel.</Hint>

export const VIEWS: Record<string, View> = { shop: Shop, hero: Hero, slider: Slider, pageHeader: PageHeader, richText: RichText, imageText: ImageText, image: Picture, video: VideoBlock, quote: QuoteBlock, stats: Stats, cards: Cards, marquee: Marquee, orbit: OrbitBlock, cta: Cta, buttons: ButtonRow, collection: Collection, books: Books, gallery: Gallery, timeline: Timeline, testimonials: Testimonials, faq: Faq, siteMap: SiteMap, contact: Contact, form: FormBlock, newsletter: Newsletter, donate: Donate, columns: Columns, spacer: Spacer, heading: Heading, tabs: Tabs, accordion: Accordion, countdown: CountdownBlock, steps: Steps, logos: LogosBlock, points: Points, map: MapBlock, social: Social, divider: Divider, audio: AudioBlock, shared: Shared }

/** Inside a column a block takes the tone of the column, unless it has a background of its own. */
export const nest = (s?: BlockStyle): BlockStyle => ({ ...s, nested: (s?.bg && s.bg !== 'none') || s?.x?.back?.kind ? 'own' : 'bare' })
export function BlockTree({ blocks, data, env, inside }: { blocks: Block[]; data: Record<string, unknown>; env: Env; inside?: boolean }): ReactNode {
  return blocks.map((b) => {
    const View = VIEWS[b.type], block = inside ? { ...b, style: nest(b.style) } : b
    if (!View) return null
    return <BlockShell key={b.id} id={b.id} style={block.style} editing={env.editing}><View block={block} props={b.props ?? {}} data={data[b.id]} env={env}>{b.type === 'columns' && b.children?.map((c) => <ColumnCell key={c.id}><BlockTree blocks={c.children ?? []} data={data} env={env} inside /></ColumnCell>)}</View></BlockShell>
  })
}
