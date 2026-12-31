import Link from 'next/link'
import type { CSSProperties, ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import type { BlockStyle, LinkButton } from '@/lib/types'
import { toneOf } from '@/lib/look'
import { cn, isExternal } from '@/lib/utils'
import { Icon } from '@/components/icon'
import { Reveal } from './motion'
import { Words } from './motion-box'
import { fontRule, readyHtml, usedFonts } from '@/lib/rich'

export const BACKGROUNDS: Record<string, { label: string; className: string; dark?: boolean }> = {
  paper: { label: 'Paper', className: 'bg-paper' }, cream: { label: 'Cream', className: 'bg-cream' }, white: { label: 'White', className: 'bg-white' },
  navy: { label: 'Navy', className: 'bg-navy', dark: true }, deep: { label: 'Deep navy', className: 'bg-deep', dark: true }, none: { label: 'Transparent', className: '' },
}
const PAD: Record<string, string> = { none: '', sm: 'pad-sm', md: 'pad-md', lg: 'pad-lg' }
const WIDTH: Record<string, string> = { narrow: '[--container:760px]', normal: '', wide: '[--container:1480px]', full: '[--container:100%]' }

/** Every section of the site sits in one of these. It is a size container, so blocks respond to their own width. */
export function Frame({ style = {}, children, bare, className, as: Tag = 'section', label }: { style?: BlockStyle; children: ReactNode; bare?: boolean; className?: string; as?: 'section' | 'div' | 'header'; label?: string }) {
  const bare_ = style.nested === 'bare', bg = BACKGROUNDS[bare_ ? 'none' : style.bg || 'paper'] ?? BACKGROUNDS.paper, own = toneOf(style)
  const dark = own ?? (bg.dark || !!style.bg_image), inside = style.nested ? 'px-(--in-x,0)' : ''
  return (
    <Tag id={style.anchor || undefined} aria-label={label} data-nested={style.nested} data-tone={bare_ && own === null && !style.bg_image ? undefined : dark ? 'dark' : 'light'} className={cn('fr @container relative', bare && 'fr-bare', bg.className, style.nested === 'own' && 'rounded-site [--in-x:1.4rem]', style.bg_image && 'bg-deep', style.hide === 'mobile' && 'max-md:hidden', style.hide === 'desktop' && 'md:hidden', className)}>
      {style.bg_image && <span className="absolute inset-0 bg-cover bg-center opacity-35" style={{ backgroundImage: `url("${style.bg_image.replace(/["\\]/g, '')}")` } as CSSProperties} />}
      {bare ? children : <div className={cn('fr-in wrap relative', inside, bare_ ? (style.pad ? PAD[style.pad] : '') : PAD[style.pad || 'md'], WIDTH[style.width || 'normal'], style.align === 'center' && 'text-center')}>{children}</div>}
    </Tag>
  )
}

export function SmartLink({ href, children, className, newTab, ...rest }: { href?: string | null; children: ReactNode; className?: string; newTab?: boolean; 'aria-label'?: string; tabIndex?: number; title?: string }) {
  if (!href) return <span className={className}>{children}</span>
  if (isExternal(href) || /^(mailto|tel):/.test(href) || newTab) return <a href={href} className={className} {...(isExternal(href) || newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})} {...rest}>{children}</a>
  return <Link href={href} className={className} {...rest}>{children}</Link>
}
export function Buttons({ items, className }: { items?: LinkButton[] | null; className?: string }) {
  const list = (items ?? []).filter((b) => b?.label)
  if (!list.length) return null
  return <div className={cn('row flex flex-wrap items-center gap-x-4 gap-y-3', className)}>{list.map((b, i) => <SmartLink key={i} href={b.url} className={cn('btn', `btn-${b.style || 'flame'}`)}><Icon name={b.icon} />{b.label}{b.style === 'link' && <ArrowRight className="size-[1em]" aria-hidden />}</SmartLink>)}</div>
}

/** Section heading under a newspaper double rule: Hindi line in the margin, title across. */
export function SectionHead({ kicker, title, text, linkLabel, linkUrl, as: H = 'h2' }: { kicker?: string; title?: string; text?: string; linkLabel?: string; linkUrl?: string; as?: 'h1' | 'h2' }) {
  if (!title && !kicker) return null
  return (
    <Reveal y={14} className="sec-head rule-double mb-9 pt-6 @3xl:mb-13">
      <div className="grid items-baseline gap-x-10 gap-y-2 @3xl:grid-cols-[11rem_1fr_auto]">
        <p className="font-heading text-[1.12em] text-mark" lang="hi">{kicker}</p>
        <div><H className="t-2"><Words>{title}</Words></H>{text && <p className="mt-1.5 max-w-[58ch] text-soft">{text}</p>}</div>
        {linkLabel && linkUrl && <SmartLink href={linkUrl} className="group mt-1 inline-flex items-center gap-2 font-semibold text-strong"><span className="link-line">{linkLabel}</span><ArrowRight className="size-[1.05em] transition-transform group-hover:translate-x-1" aria-hidden /></SmartLink>}
      </div>
    </Reveal>
  )
}
/** A text from the editor. The fonts chosen for words in it are loaded only on the pages that use them. */
export const Html = ({ html, className }: { html?: string | null; className?: string }) => html ? <>
  {usedFonts(html).map((k) => <style key={k} href={`rt-f-${k}`} precedence="rich">{fontRule(k)}</style>)}
  <div lang="hi" className={cn('prose-site', className)} dangerouslySetInnerHTML={{ __html: readyHtml(html) }} />
</> : null
