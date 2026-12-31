import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { absolute, cms, getPage, getSite } from '@/lib/api'
import { knowAlts, type Alts } from '@/lib/alts'
import { pageGraph, pageLang, profileUrl } from '@/lib/graph'
import { imageSize } from '@/lib/media'
import { JsonLd, meta } from '@/lib/seo'
import { flatten, loadBlocks, withBanners } from '@/components/blocks/data'
import { BlockTree } from '@/components/blocks/views'
import { DraftNote } from '@/components/site/extras'
import type { Paged } from '@/lib/types'

type P = { params: Promise<{ slug?: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> }
const one = (sp: Record<string, string | string[] | undefined>) => Object.fromEntries(Object.entries(sp).flatMap(([k, v]) => typeof v === 'string' && v.length < 200 ? [[k, v]] : []))
/** Every page made in the admin, the home page included. */
async function load({ params, searchParams }: P) {
  const slug = ((await params).slug ?? []).map(decodeURIComponent).join('/'), sp = one(await searchParams)
  if (slug === 'home') notFound()
  const page = await getPage(slug || 'home', sp.preview)
  if (!page) notFound()
  // The database does not tell capitals apart, so /About would be a second address of the same page.
  if (slug && !sp.preview && page.slug !== slug) permanentRedirect(`/${page.slug.split('/').map(encodeURIComponent).join('/')}`)
  if (sp.page !== undefined) {
    // Only a list that goes on has further pages, and only as many as there are entries.
    const list = flatten(page.blocks).find((b) => b.type === 'collection' && b.props.paginate), n = Number(sp.page)
    if (!list || n === 1) delete sp.page
    else if (!Number.isInteger(n) || n < 1 || n > ((await loadBlocks([list], cms, sp))[list.id] as { result: Paged }).result.pages) notFound()
  }
  knowAlts((page as { alts?: Alts }).alts)
  return { page, sp, path: slug ? `/${slug}` : '/' }
}
export async function generateMetadata(props: P): Promise<Metadata> {
  const [{ page, sp, path }, site] = await Promise.all([load(props), getSite()])
  const first = page.blocks[0]?.props ?? {}
  const paged = Number(sp.page) > 1, size = imageSize(first.image)
  // A shared page shows a wide card. An upright portrait would lose its head there and a small picture is not shown large, so the usual picture of the website stands in.
  const usual = imageSize(site.seo.og_image), image = size && usual && (size.height > size.width || (size.width < 1200 && usual.width > size.width)) ? site.seo.og_image : first.image
  return meta(site, { title: page.title + (paged ? `, page ${sp.page}` : ''), description: first.text, path: paged ? `${path}?page=${Number(sp.page)}` : path, image, seo: paged ? { ...page.seo, canonical: undefined, title: page.seo.title && `${page.seo.title}, page ${sp.page}`, og_title: page.seo.og_title && `${page.seo.og_title}, page ${sp.page}` } : page.seo, noindex: !!(sp.preview || sp.q || sp.saved || sp.sort), type: site.seo.person_schema && absolute(path) === profileUrl(site) ? 'profile' : undefined })
}
export default async function CmsPage(props: P) {
  const [{ page, sp, path }, site] = await Promise.all([load(props), getSite()])
  if (path === '/') page.blocks = withBanners(page.blocks, site)
  const data = await loadBlocks(page.blocks, cms, sp)
  return (<>
    <JsonLd data={pageGraph(site, page, Number(sp.page) > 1 ? `${path}?page=${Number(sp.page)}` : path, data, sp)} />
    {sp.preview && <DraftNote />}
    <div className="page-room" lang={pageLang(page, data)}><BlockTree blocks={page.blocks} data={data} env={{ site, sp, path }} /></div>
  </>)
}
