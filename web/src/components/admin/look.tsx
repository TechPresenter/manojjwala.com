'use client'
import type { Announcement, FormDef, Item, Popup } from '@/lib/types'
import { SlideView, VIEWS } from '@/components/blocks/views'
import { AnnouncementBar } from '@/components/site/bars'
import { ModalCard, PopupView } from '@/components/site/extras'
import { SiteForm } from '@/components/site/forms'
import { SiteHeader } from '@/components/site/header'
import { Skeleton } from '@/components/ui/display'
import { SiteCanvas, useSite } from './canvas'

const Start = ({ children = 'Start writing to see it here.' }: { children?: string }) => <p className="grid h-full place-items-center p-6 text-center text-sm text-muted-foreground">{children}</p>
const BLOCK: Record<string, [string, string]> = { photos: ['gallery', 'image'], timeline: ['timeline', 'title'], testimonials: ['testimonials', 'quote'], faqs: ['faq', 'question'] }
/** Grey lines where the rest of the page would be. */
const Rest = () => <div aria-hidden className="space-y-4 p-10 opacity-40"><div className="h-9 w-2/3 bg-line" />{[90, 96, 84, 92, 60, 88, 94, 70].map((w, i) => <div key={i} className="h-4 bg-line" style={{ width: `${w}%` }} />)}</div>
/** One entry drawn with the website's own components, for types that have no page of their own. */
export default function Look({ name, values, width }: { name: string; values: Record<string, unknown>; width: number }) {
  const site = useSite()
  if (!site) return <Skeleton className="h-64" />
  if (name === 'popups') {
    if (!values.title && !values.body && !values.image && !values.form_slug) return <Start />
    const p = { ...values, id: 0 } as unknown as Popup
    return <SiteCanvas theme={site.theme} width={width} inert><div className="relative h-[40rem] overflow-hidden bg-paper" style={{ transform: 'translateZ(0)' }}><Rest />{p.type === 'modal' ? <div className="absolute inset-0 grid place-items-center bg-[#001433]/70 p-4"><ModalCard p={p} /></div> : <PopupView p={p} onClose={() => {}} />}</div></SiteCanvas>
  }
  if (name === 'announcements') {
    if (!values.text) return <Start />
    return <SiteCanvas theme={site.theme} width={width} inert><div className="bg-paper"><AnnouncementBar preview items={[{ ...values, id: 0, until: values.countdown && values.ends_at ? values.ends_at : null } as unknown as Announcement]} /><SiteHeader preview site={site} menu={site.menus.main ?? []} features={{ books: [], articles: [], events: [] }} /><Rest /></div></SiteCanvas>
  }
  if (name === 'banners') {
    if (!values.title && !values.text && !values.image && !values.kicker) return <Start />
    // The picture for phones is chosen by the size of the screen on the website, so here it is put in by hand.
    const phone = width < 768 && values.image_mobile, s = { ...values, image: phone || values.image, mobile: null, shelf: site.shelf, height: values.height === 'full' ? 'lg' : values.height } as Parameters<typeof SlideView>[0]['s']
    return <SiteCanvas theme={site.theme} width={width} inert><div className="[&>div]:!h-auto"><SlideView key={String(values.effect)} s={s} /></div></SiteCanvas>
  }
  if (name === 'forms') { const form = { ...values, fields: (values.fields ?? []) } as unknown as FormDef; return <SiteCanvas theme={site.theme} width={width} inert><div className="@container bg-paper p-8"><SiteForm form={form} /></div></SiteCanvas> }
  const [type, needs] = BLOCK[name], View = VIEWS[type], item = { ...values, id: 1 } as unknown as Item
  if (!values[needs]) return <Start>{name === 'photos' ? 'Choose a photo to see it here.' : undefined}</Start>
  return <SiteCanvas theme={site.theme} width={width}><div ref={(el) => { el?.querySelectorAll('details').forEach((d) => { d.open = true }) }}><View block={{ id: 'look', type, props: {} }} props={{}} data={type === 'gallery' ? { items: [item], facets: null } : [item]} env={{ site, editing: true, sp: {}, path: '/' }} /></div></SiteCanvas>
}
