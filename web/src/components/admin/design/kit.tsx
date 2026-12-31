'use client'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import useSWR from 'swr'
import { toast } from 'sonner'
import { LoaderCircle, Redo2, Undo2 } from 'lucide-react'
import type { Block, Site, Theme } from '@/lib/types'
import { fail, put, reload, useApi, useCan } from '@/lib/admin'
import { publicGet } from '@/lib/client'
import { loadBlocks, withBanners } from '@/components/blocks/data'
import { BlockTree } from '@/components/blocks/views'
import { AnnouncementBar, Floaters } from '@/components/site/bars'
import { SiteFooter } from '@/components/site/footer'
import { SiteHeader, type Features } from '@/components/site/header'
import { Button } from '@/components/ui/button'
import { Card, Skeleton } from '@/components/ui/display'
import { NativeSelect } from '@/components/ui/input'
import { SiteCanvas, WIDTHS, Widths } from '../canvas'
import { useWarn } from '../settings'
import { Panes } from '../panes'

export type Desk = { dirty: boolean; busy: boolean; publish: () => void; reset: () => void; undo?: () => void; redo?: () => void }
/** One settings group on the drawing desk: edited here, with undo and redo, and published when it is ready. */
export function useDesk<T extends object>(name: string, after?: () => Promise<unknown>) {
  const { data } = useApi<T>(`/admin/settings/${name}`), [h, setH] = useState<{ list: T[]; at: number } | null>(null), [busy, setBusy] = useState(false), last = useRef({ key: '', time: 0 })
  const value = h ? h.list[h.at] : data ?? null, dirty = !!h && h.at > 0
  useWarn(dirty)
  const write = (next: T, key: string) => {
    const t = Date.now(), same = last.current.key === key && t - last.current.time < 800; last.current = { key, time: t }
    setH((old) => { const base = old ?? { list: [data as T], at: 0 }, list = base.list.slice(0, base.at + 1); if (same && base.at > 0) list[base.at] = next; else list.push(next); return { list: list.slice(-80), at: Math.min(list.length, 80) - 1 } })
  }
  const undo = useCallback(() => { last.current.key = ''; setH((o) => o && o.at > 0 ? { ...o, at: o.at - 1 } : o) }, []), redo = useCallback(() => { last.current.key = ''; setH((o) => o && o.at < o.list.length - 1 ? { ...o, at: o.at + 1 } : o) }, [])
  useEffect(() => { const key = (e: KeyboardEvent) => { if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z' || (e.target as HTMLElement).closest('input:not([type=range]):not([type=color]),textarea,[contenteditable=true]')) return; e.preventDefault(); if (e.shiftKey) redo(); else undo() }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key) }, [undo, redo])
  const publish = async () => { if (!value) return; setBusy(true); try { await put(`/admin/settings/${name}`, value); await after?.(); await reload('/admin/settings', '/public/bootstrap', '/admin/website'); setH((o) => o && o.list[o.at] !== value ? { list: [value, o.list[o.at]], at: 1 } : null); toast.success('Published. The website now shows this design.') } catch (e) { fail(e) } finally { setBusy(false) } }
  const desk: Desk = { dirty, busy, publish, reset: () => setH(null), undo: h && h.at > 0 ? undo : undefined, redo: h && h.at < h.list.length - 1 ? redo : undefined }
  return { value, write, set: (k: keyof T, v: unknown) => write({ ...(value as T), [k]: v }, String(k)), desk }
}
/** Controls on one side, the website on the other. */
export function Split({ form, preview, desk, theme, extra, pick, flush }: { form: ReactNode; preview: ReactNode | ((phone: boolean) => ReactNode); desk: Desk; theme: Theme; extra?: ReactNode; pick?: ReactNode; flush?: boolean }) {
  const [width, setWidth] = useState(() => typeof window !== 'undefined' && window.innerWidth < 700 ? WIDTHS[2].width : WIDTHS[0].width), edit = useCan()('design.edit')
  return (
    <Panes name="design" label="Width of the controls and the preview" cols={['25rem', 1]} at={44} min={[280, 300]}>
      <Card className={flush ? 'overflow-hidden' : 'p-5'}><fieldset disabled={!edit} className={flush ? 'min-w-0' : 'grid min-w-0 gap-5'}>{form}</fieldset></Card>
      <div className="min-w-0 @max-[44rem]/panes:order-first @min-[44rem]/panes:sticky @min-[44rem]/panes:top-20">
        <div className="mb-3 flex flex-wrap items-center gap-2"><Widths value={width} onChange={setWidth} />{pick}<span className="flex-1" />
          <Button size="icon" variant="ghost" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!desk.undo} onClick={desk.undo}><Undo2 /></Button><Button size="icon" variant="ghost" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!desk.redo} onClick={desk.redo}><Redo2 /></Button>
          {desk.dirty && <Button variant="ghost" onClick={desk.reset}>Discard</Button>}{extra}{edit && <Button disabled={!desk.dirty || desk.busy} onClick={desk.publish}>{desk.busy && <LoaderCircle className="animate-spin" />}Publish</Button>}</div>
        <div className="max-h-[calc(100vh-10rem)] overflow-y-auto rounded-md bg-[#dfe4eb] p-3 @max-[44rem]/panes:max-h-[60vh]"><SiteCanvas theme={theme} width={width}>{typeof preview === 'function' ? preview(width < 768) : preview}</SiteCanvas></div>
      </div>
    </Panes>
  )
}
type Listed = { id: number; title: string; slug: string; status: string }
export function PagePick({ value, onChange }: { value: string; onChange: (slug: string) => void }) {
  const { data } = useApi<Listed[]>('/admin/pages?list')
  return <NativeSelect aria-label="Page in the preview" value={value} onChange={(e) => onChange(e.target.value)} className="w-40">{(data ?? [{ id: 0, slug: 'home', title: 'Home', status: 'published' }]).filter((p) => p.status === 'published').map((p) => <option key={p.id} value={p.slug}>{p.title}</option>)}</NativeSelect>
}
/** A real page of the website, with header and footer, in the design that is being edited. */
export function PagePreview({ site, slug, features, phone, floating }: { site: Site; slug: string; features: Features; phone?: boolean; floating?: boolean }) {
  const { data } = useSWR(`design-page:${slug}`, async () => { const page = await publicGet<{ blocks: Block[] }>(`/public/page?slug=${encodeURIComponent(slug)}`); const blocks = slug === 'home' ? withBanners(page.blocks, site) : page.blocks; return { blocks, data: await loadBlocks(blocks, <T,>(p: string) => publicGet<T>(p).catch(() => null), {}) } }, { revalidateOnFocus: false })
  return <div inert className="relative min-h-[40rem]"><AnnouncementBar preview items={site.announcements ?? []} /><SiteHeader preview site={site} menu={site.menus.main ?? []} features={features} />{data ? <BlockTree blocks={data.blocks} data={data.data} env={{ site, editing: true, sp: {}, path: slug === 'home' ? '/' : `/${slug}` }} /> : <Skeleton className="h-96" />}<SiteFooter site={site} menus={site.menus} books={features.books} articles={features.articles} />{floating && <Floaters preview phone={phone} site={site} />}</div>
}
