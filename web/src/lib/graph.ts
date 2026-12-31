import type { Block, Item, Page, Paged, Props, Reviews, Seo, ShareCut, Site } from './types'
import { absolute, SITE_URL } from './api'
import { altOf } from './alts'
import { questionsOf, sourcesOf, wordCount, type Question } from './article'
import { aboutLd, languageCode, personNames, SCHEMA_TYPES, stamp } from './ld'
import { embedUrl, imageSize, thumbnail } from './media'
import { itemTrail, trail, type Step } from './trail'
import { itemUrl, PATHS } from './urls'
import { clip, hasTime, stripHtml } from './utils'

/*
 * Everything a page tells search engines stands in one graph. Each thing has an address of its own (@id), and the
 * others point to it: the page belongs to the website, shows a book, and the book is by the person.
 */
type Node = Record<string, unknown>
const PERSON = `${SITE_URL}/#person`, WEBSITE = `${SITE_URL}/#website`, ref = (id: string): Node => ({ '@id': id })
export const profileUrl = (site: Site) => absolute(site.seo.person_page || '/biography')!
const is = (list: readonly string[], x?: string) => !!x && list.includes(x)

/** The person behind the website as an author: under the name that stands on the page, with the page about them. */
export const me = (site: Site, shown?: string | null): Node => ({ '@type': site.seo.person_type === 'Organization' ? 'Organization' : 'Person', ...(site.seo.person_schema ? ref(PERSON) : {}), name: shown?.trim() || personNames(site)[0], url: profileUrl(site) })
const behind = (site: Site) => site.seo.person_schema ? ref(PERSON) : me(site)
/** Several people are several authors. Titles and places with a comma belong to one name. */
const each = (names: string) => names.split(/\s*(?:;|&|\s(?:and|और|एवं)\s)\s*/).filter(Boolean)
const people = (names: string) => { const list = each(names).map((name) => ({ '@type': 'Person', name })); return list.length > 1 ? list : list[0] }
/** Who wrote a book. The person behind the website stands there under the name that comes first: "मनोज ज्वाला (एम. के. पाण्डेय)". */
export const writers = (site: Site, field?: string | null): { name: string; own: boolean }[] => field?.trim() ? each(field.trim()).map((w) => {
  const name = personNames(site).filter((n) => w.includes(n)).sort((a, b) => w.indexOf(a) - w.indexOf(b) || b.length - a.length)[0]
  return { name: name ?? w, own: !!name }
}) : [{ name: site.site.name_hi || site.site.name, own: true }]

/** Leaves out what is not known, so that no empty detail reaches a search engine. */
function clean(x: unknown): unknown {
  if (Array.isArray(x)) { const list = x.map(clean).filter((v) => v !== undefined); return list.length ? list : undefined }
  if (x && typeof x === 'object') { const all = Object.entries(x).map(([k, v]) => [k, clean(v)] as const).filter(([, v]) => v !== undefined); return all.some(([k]) => k !== '@type') ? Object.fromEntries(all) : undefined }
  return x === null || (typeof x === 'string' && !x.trim()) || (typeof x === 'number' && !Number.isFinite(x)) ? undefined : typeof x === 'string' ? x.trim() : x
}
const picture = (src?: string | null, more: Node = {}): Node | undefined => src ? { '@type': 'ImageObject', url: absolute(src), contentUrl: absolute(src), ...imageSize(src), ...more } : undefined
const cut = (c: ShareCut): Node => ({ '@type': 'ImageObject', url: absolute(c.url), width: c.width, height: c.height })
/** Google asks for the picture in three shapes. Without them the picture is given as it is. */
const pictures = (i: Item) => i.share ? [cut(i.share.wide), cut(i.share.four), cut(i.share.square)] : absolute(i.seo?.og_image || thumbnail(i))

/** Code an editor wrote for this page. What cannot be read is left out, so it cannot harm the rest. */
function ownCode(code?: string): Node[] {
  const text = code?.match(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/i)?.[1] ?? code
  if (!text?.trim()) return []
  const nodes = (x: unknown): Node[] => {
    if (Array.isArray(x)) return x.flatMap(nodes)
    if (!x || typeof x !== 'object') return []
    const node = { ...x } as Node; delete node['@context']
    return Array.isArray(node['@graph']) ? nodes(node['@graph']) : node['@type'] || node['@id'] ? [node] : []
  }
  try { return nodes(JSON.parse(text)) } catch { return [] }
}
const answers = (list: Question[]) => list.map((q) => ({ '@type': 'Question', name: q.question, acceptedAnswer: { '@type': 'Answer', text: q.answer } }))

export type PageFacts = {
  path: string; title: string; description?: string | null; seo?: Seo | null; /** The usual type of this page. */ kind?: string; steps?: Step[]
  image?: string | null; created?: string | null; published?: string | null; modified?: string | null
  /** What the page is there for. It needs an @id. */ main?: Node | null; /** The page is about the person behind the website. */ about?: boolean
  /** The language of the text, when it is not Hindi. */ lang?: string
  faqs?: Question[]; /** Further things on the page. */ extra?: (Node | null | undefined)[]; /** Further details of the page itself. */ more?: Node
}
export function graph(site: Site, p: PageFacts) {
  const url = absolute(p.path)!, here = `${url}#webpage`, seo = p.seo ?? {}, person = !!site.seo.person_schema, faqs = questionsOf(p.faqs), profile = profileUrl(site).split(/[?#]/)[0].replace(/\/$/, '')
  const wish = is(SCHEMA_TYPES.page, seo.schema) && (seo.schema !== 'FAQPage' || faqs.length > 0) && (seo.schema !== 'ProfilePage' || person) ? seo.schema : undefined
  const kind = wish ?? (person && url.split('?')[0].replace(/\/$/, '') === profile ? 'ProfilePage' : p.kind ?? 'WebPage'), asking = kind === 'FAQPage' && faqs.length > 0
  const main = kind === 'ProfilePage' ? ref(PERSON) : asking ? answers(faqs) : p.main ? ref(String(p.main['@id'])) : undefined
  const nodes: (Node | null | undefined)[] = [
    { '@type': 'WebSite', '@id': WEBSITE, url: `${SITE_URL}/`, name: site.site.name, alternateName: site.site.name_hi, description: site.seo.description, inLanguage: 'hi-IN', ...(person ? { publisher: ref(PERSON), about: ref(PERSON) } : {}), potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/search?q={search_term_string}` }, 'query-input': 'required name=search_term_string' } },
    person ? aboutLd(site, SITE_URL, absolute) : null,
    {
      '@type': kind, '@id': here, url, name: p.title, description: seo.description || clip(stripHtml(p.description), 300), inLanguage: p.lang ?? 'hi-IN', isPartOf: ref(WEBSITE), ...(p.steps ? { breadcrumb: ref(`${url}#breadcrumb`) } : {}), ...(p.image ? { primaryImageOfPage: ref(`${url}#primaryimage`) } : {}),
      dateCreated: stamp(p.created), datePublished: stamp(p.published), dateModified: stamp(later(p.modified, p.published)), ...(person ? { publisher: ref(PERSON) } : {}), ...(p.about && person && kind !== 'ProfilePage' ? { about: ref(PERSON) } : {}),
      mainEntity: main, ...(faqs.length && !asking ? { hasPart: ref(`${url}#faq`) } : {}), ...p.more,
    },
    p.steps ? { '@type': 'BreadcrumbList', '@id': `${url}#breadcrumb`, itemListElement: p.steps.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s.name, item: absolute(s.path) })) } : null,
    p.image ? picture(p.image, { '@id': `${url}#primaryimage`, caption: altOf(p.image) }) : null,
    p.main, ...(p.extra ?? []),
    faqs.length && !asking ? { '@type': 'FAQPage', '@id': `${url}#faq`, isPartOf: ref(here), mainEntity: answers(faqs) } : null,
  ]
  return { '@context': 'https://schema.org', '@graph': [...nodes.map(clean).filter(Boolean), ...ownCode(seo.jsonld)] }
}
/** Search, cart and other working pages. */
export const plainGraph = (site: Site, path: string, title: string, kind?: string) => graph(site, { path, title, kind, steps: [{ name: 'Home', path: '/' }, { name: title, path }] })
/** A text that was entered before its printed date was not changed before it appeared. */
const later = (modified?: string | null, published?: string | null) => modified && published && modified < published ? published : modified

/* ---------- Entries ---------- */

/** The paper or magazine in which a text first appeared. */
const printed = (i: Item): Node | undefined => {
  if (!i.publication) return undefined
  const paper = { '@type': i.clipping ? 'Newspaper' : 'Periodical', name: i.publication }
  return i.issue_label ? { '@type': 'PublicationIssue', name: i.issue_label, isPartOf: paper } : paper
}
const place = (i: Item): Node | undefined => i.venue || i.city ? { '@type': 'Place', name: i.venue || i.city, address: i.city ? { '@type': 'PostalAddress', addressLocality: i.city } : undefined } : undefined
/** "24:10" or "1:02:03" */
const length = (d?: string | null) => { const n = d?.trim().match(/^(?:(\d+):)?(\d{1,2}):(\d\d)$/); return n ? `PT${n[1] ? `${+n[1]}H` : ''}${+n[2]}M${+n[3]}S` : undefined }

function article(resource: string, i: Item, site: Site, url: string): Node {
  // The outlet of a news item is where something appeared. Nobody says that it wrote these lines.
  const own = resource === 'articles' && i.authored_by !== 'others', press = i.outlet ? { '@type': 'Organization', name: i.outlet } : undefined
  const author = own ? me(site, site.article_page.author_name || i.author || site.site.name_hi) : resource === 'interviews' && i.host ? people(i.host) : i.author ? people(i.author) : undefined
  return {
    '@type': is(SCHEMA_TYPES.article, i.seo?.schema) ? i.seo!.schema : resource === 'news' ? 'NewsArticle' : 'Article', '@id': `${url}#article`, url, headline: i.title, description: i.excerpt, image: pictures(i), datePublished: stamp(i.published_at), dateModified: stamp(later(i.updated_at, i.published_at)),
    author, publisher: behind(site), isPartOf: [ref(`${url}#webpage`), printed(i)], mainEntityOfPage: ref(`${url}#webpage`), inLanguage: 'hi-IN', articleSection: i.category_name, keywords: i.tags, wordCount: wordCount(i.content) || undefined, isAccessibleForFree: true,
    citation: sourcesOf(i.sources).map((s) => ({ '@type': 'CreativeWork', name: s.title || s.url, url: s.url })), isBasedOn: i.source_url, associatedMedia: i.clipping ? picture(i.clipping, { caption: altOf(i.clipping) }) : undefined,
    ...(resource === 'activities' ? { contentLocation: place(i) } : {}), ...(resource === 'interviews' ? { about: behind(site) } : {}), mentions: press,
  }
}
function event(i: Item, site: Site, url: string): Node {
  // Without a time of its own the day alone is given, because midnight would be a wrong time.
  const at = (t?: string | null) => t ? (hasTime(t) ? stamp(t) : t.slice(0, 10)) : undefined
  return {
    '@type': is(SCHEMA_TYPES.event, i.seo?.schema) ? i.seo!.schema : 'Event', '@id': `${url}#event`, url, name: i.title, description: i.excerpt || clip(stripHtml(i.content), 300), image: pictures(i), startDate: at(i.starts_at), endDate: at(i.ends_at), eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: i.venue ? 'https://schema.org/OfflineEventAttendanceMode' : undefined,
    location: place(i), inLanguage: 'hi-IN', mainEntityOfPage: ref(`${url}#webpage`), keywords: i.tags,
    // The entry says in which role the person took part, for example as chief guest. That is not the same as organising or performing.
    ...(i.role ? { contributor: { '@type': 'Role', roleName: i.role, contributor: behind(site) } } : {}),
  }
}
function video(i: Item, site: Site, url: string): Node {
  return { '@type': 'VideoObject', '@id': `${url}#video`, url, name: i.title, description: i.excerpt || clip(stripHtml(i.content), 300) || i.title, thumbnailUrl: absolute(thumbnail(i)), uploadDate: stamp(i.published_at), duration: length(i.duration), embedUrl: embedUrl(i.embed_url), keywords: i.tags, inLanguage: 'hi-IN', publisher: behind(site), mainEntityOfPage: ref(`${url}#webpage`) }
}
const SERIES = `${SITE_URL}/podcasts#series`
const series = (site: Site): Node => ({ '@type': 'PodcastSeries', '@id': SERIES, name: `Podcasts | ${site.site.name}`, url: absolute(PATHS.podcasts), inLanguage: 'hi-IN' })
function episode(i: Item, site: Site, url: string): Node {
  return { '@type': 'PodcastEpisode', '@id': `${url}#episode`, url, name: i.title, description: i.excerpt || clip(stripHtml(i.content), 300), image: absolute(thumbnail(i)), episodeNumber: i.episode, datePublished: stamp(i.published_at), duration: length(i.duration), associatedMedia: i.audio_url ? { '@type': 'AudioObject', contentUrl: absolute(i.audio_url), transcript: stripHtml(i.transcript) } : undefined, partOfSeries: series(site), inLanguage: 'hi-IN', keywords: i.tags, mainEntityOfPage: ref(`${url}#webpage`) }
}

const digits = (isbn?: string | null) => { const d = isbn?.replace(/[^\dX]/gi, '').toUpperCase(); return d && [10, 13].includes(d.length) ? d : isbn }
/** An ISBN of 13 digits is the number under the bar code. A wrong check digit would name another product. */
const barcode = (isbn?: string | null) => { const d = digits(isbn); return d && /^\d{13}$/.test(d) && [...d].reduce((n, c, k) => n + +c * (k % 2 ? 3 : 1), 0) % 10 === 0 ? d : undefined }
const format = (i: Item) => i.has_print === false && i.ebook_ready ? 'EBook' : /paper|soft|अजिल्द|पेपर/i.test(i.binding ?? '') ? 'Paperback' : /hard|सजिल्द/i.test(i.binding ?? '') ? 'Hardcover' : undefined
const days = (min: number, max: number): Node => ({ '@type': 'QuantitativeValue', minValue: Math.min(min, max), maxValue: Math.max(min, max), unitCode: 'DAY' })
function offers(i: Item, site: Site, url: string, rate?: number | null): { print?: Node; ebook?: Node } {
  if (!site.shop.enabled) return {}
  const s = site.seo, refunds = site.policies?.some((p) => p.slug === 'refunds') ? absolute('/refunds') : undefined
  const offer = (name: string, price: number, stock: boolean, more: Node = {}): Node => ({ '@type': 'Offer', name, url, price, priceCurrency: 'INR', availability: `https://schema.org/${stock ? 'InStock' : 'OutOfStock'}`, itemCondition: 'https://schema.org/NewCondition', seller: behind(site), ...more })
  const policy = s.offer_policy ? {
    hasMerchantReturnPolicy: { '@type': 'MerchantReturnPolicy', applicableCountry: 'IN', ...(s.offer_returns === 'days' ? { returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow', merchantReturnDays: Number(s.offer_return_days) || 7 } : { returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted' }), merchantReturnLink: refunds },
    ...(typeof rate === 'number' ? { shippingDetails: { '@type': 'OfferShippingDetails', shippingRate: { '@type': 'MonetaryAmount', value: rate, currency: 'INR' }, shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'IN' }, deliveryTime: { '@type': 'ShippingDeliveryTime', handlingTime: days(0, Number(s.offer_handling) || 0), transitTime: days(Number(s.offer_transit_min) || 0, Number(s.offer_transit_max) || 0) } } } : {}),
  } : {}
  return { print: i.has_print !== false && i.price && i.availability === 'available' ? offer('Printed book', i.sale_price || i.price, !!i.in_stock, policy) : undefined, ebook: i.ebook_ready && i.ebook_price ? offer('eBook', i.ebook_sale_price || i.ebook_price, true) : undefined }
}
function book(i: Item & { sku?: string | null }, site: Site, url: string, reviews?: Reviews, rate?: number | null): Node {
  const by = writers(site, i.author).map((w) => w.own ? me(site, w.name) : { '@type': 'Person', name: w.name }), { print, ebook } = offers(i, site, url, rate), deals = print ? [print] : ebook ? [ebook] : []
  // Google wants a price or a review for a Product; without both it is simply a book.
  const product = deals.length > 0 || !!reviews?.count
  return {
    '@type': product ? ['Book', 'Product'] : 'Book', '@id': `${url}#book`, url, name: i.title, alternateName: i.title_roman, description: i.excerpt || clip(stripHtml(i.content), 300), image: [i.cover, ...(i.gallery ?? [])].map((x) => absolute(x)), mainEntityOfPage: ref(`${url}#webpage`),
    author: by.length > 1 ? by : by[0], publisher: i.publisher ? { '@type': 'Organization', name: i.publisher } : undefined, isbn: digits(i.isbn), genre: i.category_name, keywords: i.tags, inLanguage: i.language ? i.language.split(/[,/]/).map(languageCode) : 'hi', numberOfPages: i.pages, bookEdition: i.edition, bookFormat: format(i) ? `https://schema.org/${format(i)}` : undefined, datePublished: i.publication_year ? String(i.publication_year) : undefined,
    // The number under the bar code names the printed edition, so an eBook beside it is an edition of its own.
    ...(product ? { gtin13: print || !ebook ? barcode(i.isbn) : undefined, sku: i.sku } : {}), offers: deals,
    workExample: print && ebook ? { '@type': 'Book', '@id': `${url}#ebook`, name: i.title, bookFormat: 'https://schema.org/EBook', inLanguage: i.language ? i.language.split(/[,/]/).map(languageCode) : 'hi', offers: ebook } : undefined,
    ...(reviews?.count ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: reviews.average, reviewCount: reviews.count, bestRating: 5, worstRating: 1 }, review: reviews.items.slice(0, 10).map((r) => ({ '@type': 'Review', author: { '@type': 'Person', name: r.name }, datePublished: stamp(r.created_at), reviewBody: r.body, reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5, worstRating: 1 } })) } : {}),
  }
}

/** The graph of a single book, article, event and so on. */
export function itemGraph(resource: string, i: Item, site: Site, x: { reviews?: Reviews; delivery?: number | null; questions?: Question[] } = {}) {
  const path = itemUrl(resource, i), url = absolute(path)!, watch = !!i.embed_url && !/spotify/.test(i.embed_url) && !!embedUrl(i.embed_url) && !!thumbnail(i)
  const main = resource === 'books' ? book(i, site, url, x.reviews, x.delivery) : resource === 'events' ? event(i, site, url) : resource === 'podcasts' ? episode(i, site, url) : resource === 'videos' ? (watch ? video(i, site, url) : null) : article(resource, i, site, url)
  const film = resource === 'interviews' && watch ? video(i, site, url) : null
  if (film && main) main.video = ref(String(film['@id']))
  return graph(site, { path, title: i.title, description: i.excerpt || i.content, seo: i.seo, kind: ['books', 'videos', 'podcasts'].includes(resource) ? 'ItemPage' : 'WebPage', steps: itemTrail(resource, i.title, path), image: thumbnail(i), published: i.published_at, modified: i.updated_at, main, faqs: x.questions, extra: [film] })
}

/* ---------- Pages made of blocks ---------- */

const flat = (blocks: Block[]): Block[] => blocks.flatMap((b) => [b, ...flat(b.children ?? [])])
/** These do not say what a page is for. */
const FRAME = ['pageHeader', 'heading', 'spacer', 'divider', 'columns', 'shared', undefined]
const listed = (name: string, url: string, items: { name: string; path: string }[], total = items.length, before = 0): Node | null => items.length ? { '@type': 'ItemList', '@id': `${url}#list`, name, numberOfItems: total, itemListElement: items.map((i, n) => ({ '@type': 'ListItem', position: before + n + 1, name: i.name, url: absolute(i.path) })) } : null
const photo = (i: Item): Node | undefined => picture(i.image, { name: i.title, caption: i.caption || altOf(i.image), contentLocation: i.location ? { '@type': 'Place', name: i.location } : undefined, dateCreated: i.taken_on, genre: i.category_name,
  // The terms say how the photographs may be used. Pages of newspapers belong to the papers.
  ...(i.category_slug === 'in-print' ? {} : { license: absolute('/terms'), acquireLicensePage: absolute('/contact') }) })

/** Rules and policies are written in English. A page that shows entries of the library is never only English. */
export function pageLang(page: Page, data: Record<string, unknown>) {
  if (Object.values(data).some((d) => Array.isArray(d) ? d.length : d)) return undefined
  const words = (x: unknown): string => typeof x === 'string' ? x : Array.isArray(x) ? x.map(words).join(' ') : x && typeof x === 'object' ? Object.entries(x).filter(([k]) => ['html', 'text', 'title', 'items', 'body', 'question', 'answer'].includes(k)).map(([, v]) => words(v)).join(' ') : ''
  const text = stripHtml(flat(page.blocks).map((b) => words(b.props)).join(' ')), hindi = text.match(/[\u0900-\u097f]/g)?.length ?? 0, latin = text.match(/[a-z]/gi)?.length ?? 0
  return latin > 400 && hindi < latin / 25 ? 'en' : undefined
}
/** The graph of a page from the page builder. What it is depends on the first block with content. */
export function pageGraph(site: Site, page: Page & { created_at?: string }, path: string, data: Record<string, unknown>, sp: Record<string, string>) {
  const url = absolute(path)!, bare = path.split('?')[0], home = bare === '/', all = flat(page.blocks), head = all.find((b) => b.type === 'pageHeader')?.props as Props | undefined, first = all.find((b) => !FRAME.includes(b.type)), title = home ? page.seo.title || site.seo.home_title || site.site.name : head?.title || page.title
  const faqs = all.filter((b) => b.type === 'faq').flatMap((b) => ((data[b.id] as Item[] | null) ?? []).map((f) => ({ question: f.question ?? '', answer: f.answer ?? '' }))), filtered = ['q', 'category', 'year', 'when', 'sort'].some((k) => sp[k])
  let kind = bare === '/about' ? 'AboutPage' : 'WebPage', main: Node | null = null, more: Node | undefined
  const extra: Node[] = []
  if (first && !home && kind === 'WebPage') {
    const got = data[first.id]
    if (first.type === 'contact') kind = 'ContactPage'
    if (first.type === 'faq') kind = 'FAQPage'
    if (first.type === 'gallery') { kind = 'ImageGallery'; more = { associatedMedia: ((got as { items?: Item[] } | null)?.items ?? []).map(photo) } }
    if (['collection', 'shop', 'books', 'siteMap'].includes(first.type)) {
      const r = first.type === 'collection' ? String(first.props.resource) : 'books', result = first.type === 'collection' ? (got as { result?: Paged } | null)?.result : null, items = first.type === 'siteMap' ? [] : result?.items ?? (first.type === 'shop' ? (got as { books?: Item[] } | null)?.books : first.type === 'books' ? got as Item[] : null) ?? []
      kind = 'CollectionPage'
      if (!filtered) main = listed(title, url, items.map((i) => ({ name: i.title, path: itemUrl(r, i) })), result?.total ?? items.length, result ? (result.page - 1) * result.per_page : 0)
      if (r === 'podcasts' && items.length) extra.push({ ...series(site), mainEntityOfPage: ref(`${url}#webpage`), publisher: behind(site) })
    }
  }
  if (is(SCHEMA_TYPES.article, page.seo.schema)) main = { '@type': page.seo.schema, '@id': `${url}#article`, url, headline: title, description: page.seo.description || head?.text, image: absolute(page.seo.og_image || head?.image), dateModified: stamp(page.updated_at), author: me(site), publisher: behind(site), mainEntityOfPage: ref(`${url}#webpage`), inLanguage: 'hi-IN' }
  return graph(site, { path, title, description: head?.text || (home ? site.seo.description : first?.props.text), seo: page.seo, kind, steps: home ? undefined : trail(site.menus.main, bare, title), image: head?.image || page.seo.og_image || first?.props.image, created: page.created_at, modified: page.updated_at, about: home || ['AboutPage', 'ContactPage'].includes(kind), main, faqs, extra, more, lang: pageLang(page, data) })
}
