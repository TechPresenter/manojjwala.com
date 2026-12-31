import Link from 'next/link'
import { ExternalLink, FileDown, Truck } from 'lucide-react'
import { absolute, getSite } from '@/lib/api'
import { altOf } from '@/lib/alts'
import { itemGraph, writers } from '@/lib/graph'
import { JsonLd } from '@/lib/seo'
import { itemUrl } from '@/lib/urls'
import { Html, SectionHead } from '@/components/site/frame'
import { Book3D } from '@/components/fx/book'
import { Crumbs } from '@/components/site/crumbs'
import { itemMeta, loadItem } from '@/components/site/item-page'
import { DraftNote } from '@/components/site/extras'
import { BookCard, BookCover, Price } from '@/components/site/cards'
import { BuyBox } from '@/components/site/buy'
import { bookItem, firstFormat, forSale } from '@/lib/shop'
import { cn } from '@/lib/utils'
import { SaveButton, Seen } from '@/components/site/save'
import { Reviews } from '@/components/site/reviews'
import { SiteForm } from '@/components/site/forms'
import { ShareBar } from '@/components/site/share'
import { ShotGrid } from '@/components/site/lightbox'
import { cms } from '@/lib/api'
import type { FormDef } from '@/lib/types'

export const generateMetadata = itemMeta('books')
export default async function BookPage(props: Parameters<typeof loadItem>[1]) {
  const [{ item: b, related, testimonials = [], reviews, delivery, preview }, site, form] = await Promise.all([loadItem('books', props), getSite(), cms<FormDef>('/public/forms/book-enquiry')])
  const labels = site.labels
  const sale = forSale(b), sold = site.shop.enabled && (sale.print || sale.ebook)
  // The printed copy can still be asked for while only the eBook is on sale.
  const ask = !sold || (!sale.print && b.has_print !== false && b.availability === 'enquiry')
  // Nobody has read a book that is not out yet.
  const rated = site.shop.reviews && b.availability !== 'forthcoming' ? reviews : undefined, page = site.seo.person_page || '/biography', own = page.startsWith('/') && writers(site, b.author).some((w) => w.own)
  const facts = ([['Author', b.author], ['Publisher', b.publisher], ['Published', b.publication_year], ['Edition', b.edition], ['Language', b.language], ['Pages', b.pages], ['Binding', b.binding], ['ISBN', b.isbn]] as [string, string | number | null][]).filter(([, v]) => v)
  return (<>
    {preview ? <DraftNote /> : <Seen id={b.id} item={bookItem(b, firstFormat(b))} />}
    <JsonLd data={itemGraph('books', b, site, { reviews: rated, delivery })} />
    <article className="@container overflow-x-clip pt-10 pb-16 @3xl:pt-14 @3xl:pb-24"><div className="wrap">
      <Crumbs resource="books" title={b.title} />
      <div className="mt-9 grid gap-x-16 gap-y-10 @3xl:grid-cols-[minmax(0,21rem)_1fr]">
        <div className="self-start @3xl:sticky @3xl:top-28"><div className="mx-auto max-w-72 @3xl:max-w-none"><Book3D title={b.title} author={b.author} pages={b.pages}><BookCover book={b} priority land={itemUrl('books', b)} sizes="(max-width: 700px) 75vw, 340px" className="text-lg" /></Book3D></div>{b.sample_url && <a href={b.sample_url} target="_blank" rel="noopener" className="btn btn-outline mt-6 w-full"><FileDown className="size-[1.1em]" />Read a sample</a>}</div>
        <div className="min-w-0">
          {b.category_name && <Link lang="hi" href={`/books?category=${b.category_slug}`} className="font-heading text-[1.12em] text-mark hover:underline">{b.category_name}</Link>}
          <h1 lang="hi" className="t-1 mt-1.5 text-balance">{b.title}</h1>
          {b.subtitle && <p lang="hi" className="t-3 mt-2 font-heading text-soft">{b.subtitle}</p>}
          {b.title_roman && <p lang="hi-Latn" className="mt-1.5 text-soft">{b.title_roman}</p>}
          <p className="mt-6 text-[1.6em]"><Price book={b} labels={labels} /></p>
          {sold ? <div className="mt-6"><BuyBox book={b} labels={labels} max={site.shop.max_qty || 10} />{site.shop.policy && <p className="t-small mt-4 flex gap-2.5 text-soft"><Truck className="mt-0.5 size-5 shrink-0" aria-hidden />{site.shop.policy}</p>}{ask && <p className="t-small mt-4"><a href="#enquire" className="link-line font-semibold text-strong">Ask about the printed copy</a></p>}</div> : b.availability !== 'forthcoming' && b.availability !== 'out_of_print' && <p className="mt-6"><a href="#enquire" className="btn btn-flame">{labels.enquire}</a></p>}
          {!!b.buy_links?.length && <div className="mt-6 flex flex-wrap gap-3">{b.buy_links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline">{l.label} <ExternalLink className="size-4" /></a>)}</div>}
          <Html html={b.content || (b.excerpt ? `<p>${b.excerpt.replace(/</g, '&lt;')}</p>` : '')} className="mt-9 max-w-[70ch] border-t border-line pt-8" />
          {facts.length > 0 && <dl className="mt-10 grid border-t border-line @xl:grid-cols-2 @xl:gap-x-12">{facts.map(([k, v]) => <div key={k} className="flex justify-between gap-6 border-b border-line py-2.5"><dt className="text-soft">{k}</dt><dd lang="hi" className="text-right font-semibold text-strong">{k === 'Author' && own ? <Link href={page} rel="author" className="hover-line">{v}</Link> : v}</dd></div>)}</dl>}
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3"><SaveButton id={b.id} title={b.title} label className="btn-sm" /><ShareBar url={absolute(itemUrl('books', b))!} title={b.title} label={labels.share || 'Share'} /></div>
        </div>
      </div>
    </div></article>
    {b.extract && <section className="@container bg-cream py-16 @3xl:py-22"><div className="wrap"><SectionHead kicker="पुस्तक-अंश" title="From the book" /><Html html={b.extract} className="max-w-[70ch] text-[1.08em] @3xl:ml-[13.5rem]" /></div></section>}
    {!!b.gallery?.length && <section className="@container py-16"><div className="wrap"><SectionHead kicker="आवरण" title="The cover" /><ShotGrid shots={b.gallery.map((src) => ({ src, title: altOf(src) ?? b.title }))} /></div></section>}
    {testimonials.length > 0 && <section data-tone="dark" className="@container bg-navy py-16 @3xl:py-22"><div className="wrap"><SectionHead kicker="सम्मति" title="What readers wrote" /><ul className="grid gap-x-14 gap-y-10 @3xl:grid-cols-2">{testimonials.map((t) => <li key={t.id} lang="hi" className="border-l-[3px] border-flame pl-6"><blockquote className="t-3 font-heading text-strong">{t.quote}</blockquote><p className="mt-4 font-semibold text-gold">{t.name}</p><p className="t-small text-soft">{t.designation}</p></li>)}</ul></div></section>}
    {rated && <section id="reviews" className={cn('@container scroll-mt-28 border-t border-line', rated.count ? 'py-14 @3xl:py-18' : 'py-10')}><div className={cn('wrap', !rated.count && 'grid items-start gap-x-14 gap-y-5 @3xl:grid-cols-[1fr_minmax(0,34rem)]')}>{rated.count ? <SectionHead kicker="पाठकों की राय" title="Reviews" /> : <div><p lang="hi" className="font-heading text-[1.12em] text-mark">पाठकों की राय</p><h2 className="t-2 mt-1">Reviews</h2></div>}<Reviews slug={b.slug} data={rated} siteKey={site.spam.turnstile_site_key} /></div></section>}
    {ask && form && <section id="enquire" className="@container scroll-mt-28 py-16 @3xl:py-22"><div className="wrap grid gap-x-16 gap-y-8 @3xl:grid-cols-[1fr_1.4fr]"><div><h2 className="t-2">{b.availability === 'forthcoming' ? 'Tell me when it is published' : 'Ask about this book'}</h2><p className="mt-3 max-w-[42ch] text-soft">{b.availability === 'forthcoming' ? 'Leave your details and we will write to you when the book is published.' : 'Send your details and we will reply with the price and delivery.'}</p></div><div className="@container"><SiteForm form={form} preset={{ book: b.title }} siteKey={site.spam.turnstile_site_key} /></div></div></section>}
    {related.length > 0 && <section className="@container border-t border-line py-16 @3xl:py-20"><div className="wrap"><SectionHead kicker="और पुस्तकें" title="More books" linkLabel={labels.view_all} linkUrl="/books" /><ul className="grid grid-cols-2 gap-x-8 gap-y-12 @3xl:grid-cols-3 @5xl:grid-cols-4">{related.slice(0, 4).map((r) => <li key={r.id}><BookCard book={r} labels={labels} /></li>)}</ul></div></section>}
  </>)
}
