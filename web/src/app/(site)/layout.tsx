import '../globals.css'
import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import type { Paged } from '@/lib/types'
import { cms, getSite, SITE_URL } from '@/lib/api'
import { fontPreloads, themeCss } from '@/lib/theme'
import { feedLink } from '@/lib/seo'
import { noticeScript } from '@/lib/notice'
import { Shapes } from '@/components/site/art'
import { Travel } from '@/components/fx/fly'
import { MotionRoot } from '@/components/site/motion'
import { SiteHeader } from '@/components/site/header'
import { SiteFooter } from '@/components/site/footer'
import { AnnouncementBar, Floaters } from '@/components/site/bars'
import { Consent, Popups } from '@/components/site/extras'
import { CartDrawer } from '@/components/site/cart-drawer'
import { PageView } from '@/components/site/watch'
import { RichLive } from '@/components/site/rich-live'

export async function generateViewport(): Promise<Viewport> { return { themeColor: (await getSite()).theme.colors.navy, width: 'device-width', initialScale: 1 } }
export async function generateMetadata(): Promise<Metadata> {
  const s = await getSite()
  return { metadataBase: new URL(SITE_URL), title: s.site.name, applicationName: s.site.name, manifest: '/manifest.webmanifest', alternates: { types: feedLink(s) }, ...(s.theme.favicon ? { icons: { icon: s.theme.favicon, apple: s.theme.favicon } } : {}), verification: { google: s.integrations.google_verification || undefined, other: s.integrations.bing_verification ? { 'msvalidate.01': s.integrations.bing_verification } : undefined } }
}

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const [site, books, articles, events] = await Promise.all([getSite(), cms<Paged>('/public/content/books?per_page=6'), cms<Paged>('/public/content/articles?per_page=4'), cms<Paged>('/public/content/events?per_page=2')])
  const { site: general, theme, header, footer, social, labels, contact, spam } = site
  return (
    <html lang="hi" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        {fontPreloads(theme).map((f) => <link key={f} rel="preload" href={f} as="font" type="font/woff2" crossOrigin="anonymous" />)}
        <style dangerouslySetInnerHTML={{ __html: themeCss(theme) }} />
        <script dangerouslySetInnerHTML={{ __html: noticeScript(site.integrations, site.watch_ask) }} />
        <noscript><style>{'[data-reveal]{opacity:1!important;transform:none!important}'}</style></noscript>
      </head>
      <body className={theme.motion ? 'site' : 'site still'}>
        <a href="#main" className="btn btn-flame sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100]">Skip to content</a>
        <Shapes />
        <MotionRoot still={!theme.motion} way={theme.look?.motion} fx={theme.look?.fx}>
          <Travel /><div className="stage">
          <AnnouncementBar items={site.announcements ?? []} />
          <SiteHeader site={{ site: general, theme, header, social, labels, contact, floating: site.floating }} menu={site.menus.main ?? []} features={{ books: books?.items ?? [], articles: articles?.items ?? [], events: events?.items ?? [] }} />
          <main id="main" tabIndex={-1} className="min-h-[55vh] outline-none">{children}</main>
          <SiteFooter site={{ site: general, theme, footer, contact, social, spam }} menus={site.menus} books={books?.items ?? []} articles={articles?.items ?? []} />
          </div>
          <Floaters site={{ floating: site.floating, contact, labels }} />
          {site.cart?.style !== 'page' && <CartDrawer design={site.cart} shop={site.shop} labels={labels} />}
          <Popups popups={site.popups} />
        </MotionRoot>
        <Consent integrations={site.integrations} ask={site.watch_ask} /><PageView /><RichLive />
      </body>
    </html>
  )
}
