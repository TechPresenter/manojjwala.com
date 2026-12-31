import type { Site } from './types'

type About = { seo: Site['seo']; site: { name: string; name_hi: string; tagline: string }; social?: Record<string, string>; contact?: { email?: string; phone?: string; address?: string } }
const lines = (s?: string | null) => (s ?? '').split(/[\n,]+/).map((x) => x.trim()).filter(Boolean)
const rows = (s?: string | null) => (s ?? '').split('\n').map((x) => x.trim()).filter(Boolean)
const some = <T,>(list: T[]) => list.length ? list : undefined
/** Times in the database are Indian times without a zone. Written with the zone, the day stays the one the page shows. */
export const stamp = (at?: string | null) => at ? (at.length <= 10 ? `${at}T00:00:00+05:30` : `${at.slice(0, 19).replace(' ', 'T')}+05:30`) : undefined
const http = (s: string) => /^https?:\/\//.test(s)

/** Types an editor may choose for a page in place of the usual one. The usual kind of the page decides which list counts. */
export const SCHEMA_TYPES = {
  page: ['WebPage', 'AboutPage', 'ContactPage', 'CollectionPage', 'FAQPage', 'ItemPage', 'ProfilePage', 'ImageGallery', 'MediaGallery', 'QAPage'],
  article: ['Article', 'NewsArticle', 'BlogPosting', 'OpinionNewsArticle', 'AnalysisNewsArticle', 'ReportageNewsArticle', 'BackgroundNewsArticle', 'ReviewNewsArticle', 'ScholarlyArticle', 'Report'],
  event: ['Event', 'EducationEvent', 'LiteraryEvent', 'SocialEvent', 'ExhibitionEvent', 'BusinessEvent', 'Festival'],
} as const
const CODES: Record<string, string> = { hindi: 'hi', हिन्दी: 'hi', हिंदी: 'hi', english: 'en', अंग्रेजी: 'en', अंग्रेज़ी: 'en', sanskrit: 'sa', संस्कृत: 'sa', urdu: 'ur', उर्दू: 'ur', bhojpuri: 'bho', भोजपुरी: 'bho', magahi: 'mag', मगही: 'mag', maithili: 'mai', मैथिली: 'mai', bengali: 'bn', bangla: 'bn', बांग्ला: 'bn', marathi: 'mr', मराठी: 'mr', gujarati: 'gu', गुजराती: 'gu', punjabi: 'pa', पंजाबी: 'pa', nepali: 'ne', नेपाली: 'ne', tamil: 'ta', telugu: 'te', kannada: 'kn', malayalam: 'ml', odia: 'or', assamese: 'as' }
/** The short code of a language, or its name when it is not in the list. */
export const languageCode = (name: string) => CODES[name.trim().toLowerCase()] ?? name.trim()

/** The name for search engines and all other names under which the person is known. */
export const personNames = ({ seo, site }: Pick<About, 'seo' | 'site'>) => [...new Set([seo.person_name || site.name, site.name, site.name_hi, ...rows(seo.person_names)].map((n) => n?.trim()).filter(Boolean))]

/** What schema.org has no exact field for is said in words: since when somebody has been active, and for whom they have worked. */
export function personText(seo: Site['seo']) {
  const text = seo.person_about?.trim() ?? '', since = seo.person_since?.trim(), worked = rows(seo.person_worked).filter((w) => !text.includes(w)), hindi = /[ऀ-ॿ]/.test(text || worked.join(''))
  const more = [since && !text.includes(since) ? (hindi ? `वर्ष ${since} से सक्रिय।` : `Active since ${since}.`) : '', worked.length ? (hindi ? `कार्य-अनुभव: ${worked.join(', ')}।` : `Has worked for ${worked.join(', ')}.`) : ''].filter(Boolean)
  return [text && more.length && !/[।.!?]$/.test(text) ? text + (hindi ? '।' : '.') : text, ...more].filter(Boolean).join(' ')
}

const REGISTERS: [test: RegExp, name: string][] = [[/wikidata\.org\/(?:wiki|entity)\/(Q\d+)/, 'Wikidata'], [/isni\.org\/(?:isni\/)?([\dX]{16})/, 'ISNI'], [/orcid\.org\/([\dX-]{19})/, 'ORCID'], [/viaf\.org\/viaf\/(\d+)/, 'VIAF'], [/id\.loc\.gov\/authorities\/names\/(\w+)/, 'LCCN']]
function identifier(line: string) {
  const [, value, name] = REGISTERS.map(([test, n]) => [null, line.match(test)?.[1], n] as const).find((x) => x[1]) ?? []
  return { '@type': 'PropertyValue', ...(name ? { propertyID: name } : {}), value: value ?? line, ...(http(line) ? { url: line } : {}) }
}
/** The settings hold the address as it is printed on a letter. */
function postal(address?: string, phone?: string) {
  const text = rows(address).join(', '), code = text.match(/(?<!\d)\d{6}(?!\d)/)?.[0]
  // "street, area, town – 822101, state": the town stands before the code and the state behind it.
  const [before, after] = (code ? text.split(code) : [text]).map((x) => x.split(',').map((y) => y.replace(/^[\s–-]+|[\s–-]+$/g, '')).filter(Boolean)), india = code && phone?.startsWith('+91') ? { addressCountry: 'IN' } : {}
  if (code && before.length > 1 && after?.length === 1) return { '@type': 'PostalAddress', streetAddress: before.slice(0, -1).join(', '), addressLocality: before.at(-1), addressRegion: after[0], postalCode: code, ...india }
  return text ? { '@type': 'PostalAddress', streetAddress: text.replace(/\s*[–-]?\s*(?<!\d)\d{6}(?!\d)/, ''), ...(code ? { postalCode: code } : {}), ...india } : undefined
}

/** The person or organisation behind the website, as structured data. The admin shows the same code before it is saved. */
export function aboutLd({ seo, site, social, contact }: About, url: string, absolute: (path?: string | null) => string | undefined) {
  const person = seo.person_type !== 'Organization', image = absolute(seo.person_image), topics = lines(seo.person_topics), [name, ...others] = personNames({ seo, site }), ids = rows(seo.person_ids), job = seo.person_job || site.tagline || undefined, since = seo.person_since?.trim(), profile = absolute(seo.person_page || '/biography')
  const same = [...new Set([...Object.values(social ?? {}).filter(Boolean), ...(seo.person_links ?? '').split(/\n|,(?=\s*https?:\/\/)/).map((x) => x.trim()).filter(http), ...ids.filter(http)])]
  const contactable = seo.person_contact && (contact?.email || contact?.phone)
  return {
    '@type': person ? 'Person' : 'Organization', '@id': `${url}/#person`, name, alternateName: others.length > 1 ? others : others[0], url: person ? profile : `${url}/`, mainEntityOfPage: profile,
    ...(person ? { jobTitle: job, image } : { logo: image, image }), description: personText(seo) || undefined, knowsAbout: some(topics),
    ...(person ? {
      // schema.org keeps the beginning of a profession in a role around it.
      hasOccupation: job && since ? { '@type': 'Role', startDate: since, hasOccupation: { '@type': 'Occupation', name: job } } : undefined,
      knowsLanguage: some(lines(seo.person_languages).map(languageCode)), birthPlace: seo.person_birthplace?.trim() ? { '@type': 'Place', name: seo.person_birthplace.trim() } : undefined,
      alumniOf: some(rows(seo.person_schools).map((s) => ({ '@type': 'EducationalOrganization', name: s }))),
    } : {}),
    ...(contactable ? { email: contact?.email || undefined, telephone: contact?.phone || undefined, contactPoint: { '@type': 'ContactPoint', contactType: 'Contact', email: contact?.email || undefined, telephone: contact?.phone || undefined } } : {}),
    ...(seo.person_contact ? { address: postal(contact?.address, contact?.phone) } : {}),
    identifier: some(ids.map(identifier)), sameAs: some(same),
  }
}
