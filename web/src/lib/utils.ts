import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))

export const money = (n: number | null | undefined) =>
  n === null || n === undefined ? '' : '₹' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: Number.isInteger(n) ? 0 : 2, minimumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n)

/** Database times are Indian time without a zone. */
export const toDate = (value: string) => new Date(value.length <= 10 ? `${value}T00:00:00+05:30` : `${value.replace(' ', 'T')}+05:30`)
const TZ = 'Asia/Kolkata'
export const dateHi = (value?: string | null) => value ? new Intl.DateTimeFormat('hi-IN-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ }).format(toDate(value)) : ''
export const dateEn = (value?: string | null, time = false) => value ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ, ...(time ? { hour: 'numeric', minute: '2-digit' } : {}) }).format(toDate(value)) : ''
/** Whether a moment has a time of its own, or is only a date such as the day a clipping was printed. */
export const hasTime = (value?: string | null) => !!value && !/^\d{4}-\d\d-\d\d(?:[ T]00:00(?::00)?)?$/.test(value)
export const timeOf = (value: string) => new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: TZ }).format(toDate(value))
export const isoDate = (value?: string | null) => value ? toDate(value).toISOString() : undefined

export const stripHtml = (html?: string | null) => (html ?? '').replace(/<\/?(?:a|abbr|b|cite|code|del|em|i|ins|mark|q|s|small|span|strong|sub|sup|u)\b[^>]*>/gi, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
export const clip = (text: string, max: number) => text.length <= max ? text : text.slice(0, max).replace(/\s+\S*$/, '') + '…'
export const isExternal = (url: string) => /^(https?:)?\/\//.test(url)
export const readingMinutes = (html?: string | null) => Math.max(1, Math.round(stripHtml(html).split(' ').length / 180))
