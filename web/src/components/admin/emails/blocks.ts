import { AlignLeft, BookOpen, Columns2, CreditCard, Download, FileText, Heading, Image as Picture, LayoutPanelLeft, Link2, ListChecks, Minus, MousePointerClick, MoveVertical, Quote, Share2, ShoppingBag, SquareDashed, Ticket, type LucideIcon } from 'lucide-react'
import type { FieldDef } from '@/lib/admin'
import { stripHtml } from '@/lib/utils'

export type MailBlock = { type: string } & Record<string, unknown>
export type Look = Record<string, unknown>
export type Mail = { key: string; name: string; category: string; to: string; own: boolean; changed: boolean; can_turn_off: boolean; enabled: boolean; subject: string; preheader: string; blocks: MailBlock[]; design: Look | null; vars: Record<string, string>; data: string[]; updated_at?: string | null; original: { subject: string; preheader?: string; blocks: MailBlock[] } | null; connected: boolean; me: string; campaign?: { id: number; status: string } }

type Part = FieldDef & { range?: [number, number, number, string?]; ink?: true }
export type MailDef = { label: string; text: string; icon: LucideIcon; group: string; fields: Record<string, Part>; align?: boolean; start: Record<string, unknown>; /** Only in emails that carry this: the books of an order, the lines of a form. */ data?: string }
const text = (label: string, more: Partial<Part> = {}): Part => ({ type: 'text', label, ...more }), rich = (label = 'Text'): Part => ({ type: 'richtext', label })
const link: Part = { type: 'text', label: 'Link', placeholder: 'https:// or /books', help: 'A page of this website such as /books, a full address, or {link} for the page this email is about.' }
const range = (label: string, ...r: [number, number, number, string?]): Part => ({ type: 'range', label, range: r }), ink = (label: string): Part => ({ type: 'ink', label, ink: true })
const BUTTON = { main: 'Main', dark: 'Dark', line: 'Outline' }

export const MAIL: Record<string, MailDef> = {
  heading: { label: 'Heading', text: 'A large line', icon: Heading, group: 'Text', align: true, fields: { text: text('Heading'), size: range('Size', 14, 48, 24, 'px'), color: ink('Colour'), light: { type: 'bool', label: 'Thin letters' } }, start: { text: 'A new heading' } },
  text: { label: 'Text', text: 'Paragraphs, lists and links', icon: AlignLeft, group: 'Text', align: true, fields: { html: rich(), color: ink('Colour') }, start: { html: '<p>Write here.</p>' } },
  quote: { label: 'Quotation', text: 'A line that stands out', icon: Quote, group: 'Text', fields: { text: { type: 'textarea', label: 'Quotation', rows: 4 }, name: text('Who said it') }, start: { text: 'A sentence worth remembering.' } },
  box: { label: 'Box', text: 'Text on a coloured ground', icon: CreditCard, group: 'Text', align: true, fields: { title: text('Title'), html: rich(), tone: { type: 'select', label: 'Colour', options: { soft: 'Soft grey', dark: 'Dark', accent: 'Accent colour', line: 'Outline only' } } }, start: { title: 'Good to know', html: '<p>Write here.</p>', tone: 'soft' } },
  columns: { label: 'Two columns', text: 'Side by side, one below the other on phones', icon: Columns2, group: 'Text', fields: { left_html: rich('Left'), right_html: rich('Right') }, start: { left_html: '<p>Left side.</p>', right_html: '<p>Right side.</p>' } },
  button: { label: 'Button', text: 'Leads to a page', icon: MousePointerClick, group: 'Text', align: true, fields: { label: text('Text on the button'), url: link, style: { type: 'select', label: 'Style', options: BUTTON }, wide: { type: 'bool', label: 'Full width' } }, start: { label: 'Read more', url: '/', style: 'main', align: 'left' } },
  image: { label: 'Picture', text: 'From the media library', icon: Picture, group: 'Pictures', align: true, fields: { image: { type: 'image', label: 'Picture' }, alt: text('Description', { help: 'Shown when pictures are blocked, and read aloud.' }), url: { ...link, label: 'Leads to' }, width: range('Width', 10, 100, 100, '%'), radius: range('Rounded corners', 0, 200, 0, 'px') }, start: { width: 100 } },
  imageText: { label: 'Picture and text', text: 'Next to each other', icon: LayoutPanelLeft, group: 'Pictures', fields: { image: { type: 'image', label: 'Picture' }, alt: text('Description'), side: { type: 'select', label: 'Picture on the', options: { left: 'Left', right: 'Right' } }, title: text('Title'), html: rich(), label: text('Text on the button'), url: link, radius: range('Rounded corners', 0, 60, 0, 'px') }, start: { title: 'A title', html: '<p>Write here.</p>', side: 'left' } },
  book: { label: 'One book', text: 'Cover, title and price', icon: BookOpen, group: 'From the website', fields: { book_id: { type: 'relation', label: 'Book', resource: 'books' }, title: text('Title above') }, start: {} },
  latest: { label: 'Latest entries', text: 'The newest when the email goes out', icon: FileText, group: 'From the website', fields: { resource: { type: 'select', label: 'What', options: { articles: 'Articles', books: 'Books', news: 'News', events: 'Events', videos: 'Videos', podcasts: 'Podcasts', interviews: 'Interviews' } }, count: range('How many', 1, 8, 3), title: text('Title above') }, start: { resource: 'articles', count: 3, title: 'New on the website' } },
  coupon: { label: 'Coupon code', text: 'A code in a dashed frame', icon: Ticket, group: 'From the website', fields: { text: text('Line above'), code: text('Code', { help: 'Make the code under Bookshop, Coupons first.' }) }, start: { text: 'Your code for the next order', code: '' } },
  social: { label: 'Social links', text: 'The ones from the settings', icon: Share2, group: 'From the website', align: true, fields: {}, start: { align: 'center' } },
  items: { label: 'Books of the order', text: 'With prices and total', icon: ShoppingBag, group: 'From the order or message', data: 'items', fields: {}, start: {} },
  details: { label: 'Details', text: 'Names and values, line by line', icon: ListChecks, group: 'From the order or message', data: 'details', fields: {}, start: {} },
  links: { label: 'A button for each book', text: 'For example to ask for reviews', icon: Link2, group: 'From the order or message', data: 'links', fields: { label: text('Text on the buttons', { help: '{title} becomes the title of the book.' }), style: { type: 'select', label: 'Style', options: { line: 'Outline', main: 'Main', dark: 'Dark' } } }, start: { label: '{title}', style: 'line' } },
  downloads: { label: 'eBook downloads', text: 'Only when the order has eBooks', icon: Download, group: 'From the order or message', data: 'items', fields: {}, start: {} },
  divider: { label: 'Line', text: 'Separates two parts', icon: Minus, group: 'Spacing', fields: { height: range('Thickness', 1, 8, 1, 'px'), color: ink('Colour') }, start: {} },
  spacer: { label: 'Space', text: 'Room between two parts', icon: MoveVertical, group: 'Spacing', fields: { height: range('Height', 4, 120, 24, 'px') }, start: { height: 24 } },
}
export const UNKNOWN: MailDef = { label: 'Unknown part', text: '', icon: SquareDashed, group: '', fields: {}, start: {} }
export const defOf = (b?: MailBlock) => (b && MAIL[b.type]) || UNKNOWN
export const summary = (b: MailBlock) => stripHtml(String(b.text || b.title || b.html || b.label || b.left_html || b.code || b.alt || '')).slice(0, 60)
export const freshBlock = (type: string): MailBlock => ({ type, ...structuredClone(MAIL[type].start) })
/** Blocks this email can fill. A flow decides what an own email carries, so those get all of them. */
export const fits = (d: MailDef, mail: Mail) => !d.data || mail.data.includes(d.data) || mail.own

/** Ready looks for the frame around every email. */
export const LOOKS: { key: string; label: string; look: Look }[] = [
  { key: 'cream', label: 'Cream', look: { back: '#FEF7E8', card: '#FFFFFF', text: '#1B2A41', heading: '#00204C', accent: '#FE8007', accent_text: '#001433', link: '#00204C', header_back: '#00204C', header_text: '#FEF7E8', line: 4 } },
  { key: 'white', label: 'White', look: { back: '#FFFFFF', card: '#FFFFFF', text: '#1B2A41', heading: '#00204C', accent: '#00204C', accent_text: '#FFFFFF', link: '#00204C', header_back: '#FFFFFF', header_text: '#00204C', line: 0 } },
  { key: 'mist', label: 'Mist', look: { back: '#EAEEF4', card: '#FFFFFF', text: '#1B2A41', heading: '#00204C', accent: '#FE8007', accent_text: '#001433', link: '#123F80', header_back: '#EAEEF4', header_text: '#00204C', line: 0 } },
  { key: 'flame', label: 'Flame', look: { back: '#FFF1E0', card: '#FFFFFF', text: '#1B2A41', heading: '#00204C', accent: '#FE8007', accent_text: '#001433', link: '#8A3F00', header_back: '#FE8007', header_text: '#001433', line: 0 } },
  { key: 'gold', label: 'Gold', look: { back: '#F4EDDC', card: '#FFFDF7', text: '#2B2A26', heading: '#4A3200', accent: '#C9932B', accent_text: '#1E1400', link: '#6B4800', header_back: '#FFFDF7', header_text: '#4A3200', line: 6 } },
  { key: 'night', label: 'Night', look: { back: '#001433', card: '#00204C', text: '#E7ECF5', heading: '#FEF7E8', accent: '#FE8007', accent_text: '#001433', link: '#FFB25C', header_back: '#00204C', header_text: '#FEF7E8', line: 4 } },
]
const light = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
export const isHex = (v: unknown): v is string => /^#[0-9a-f]{6}$/i.test(String(v ?? ''))
/** Too little difference to read comfortably. */
export const faint = (a: unknown, b: unknown) => { if (!isHex(a) || !isHex(b)) return false; const x = light(a), y = light(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) < 4.5 }
/** The same values as in config/settings.php, to go back to. */
export const FIRST: Look = { width: 600, ...LOOKS[0].look, header: 'name', header_align: 'left', logo: '', logo_width: 150, font: 'sans', size: 15, radius: 0, button_radius: 0, padding: 32, shadow: false, footer: '', footer_site: true, footer_address: false, footer_social: false }
