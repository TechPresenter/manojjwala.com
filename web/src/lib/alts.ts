import { cache } from 'react'

export type Alts = Record<string, string> | null | undefined
/** ALT texts from the media library that came along with the answers of the API, kept for one request. In the browser nothing is remembered: there a picture has the text it was given. */
const known = cache(() => new Map<string, string>())
export const knowAlts = (...lists: Alts[]) => { for (const list of lists) for (const [url, alt] of Object.entries(list ?? {})) known().set(url, alt) }
export const altOf = (src?: string | null) => (src && known().get(src)) || undefined
