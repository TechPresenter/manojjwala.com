import type { ArticleDesign, Question } from './article'
import type { Look, ThemeLook } from './look'

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json }
export type LinkButton = { label: string; url: string; style?: 'flame' | 'navy' | 'outline' | 'link'; icon?: string }
export type MenuItem = { id?: string; label: string; url: string; description?: string; icon?: string; feature?: 'none' | 'books' | 'articles' | 'events' | 'quote'; new_tab?: boolean; children?: MenuItem[] }
export type FooterColumn = { type: 'about' | 'menu' | 'books' | 'contact' | 'text' | 'articles'; title?: string; text?: string; menu?: string; limit?: number }
export type Theme = {
  colors: Record<'navy' | 'navy_deep' | 'flame' | 'gold' | 'cream' | 'paper' | 'ink' | 'muted', string>
  font_heading: string; font_body: string; base_size: number; heading_scale: number; radius: number; container: number; motion: boolean
  logo_light: string; logo_dark: string; logo_mark: string; favicon: string; custom_fonts: { name: string; url: string }[]; custom_css: string; look?: ThemeLook
}
export type HeaderSettings = { layout: 'classic' | 'centered' | 'minimal'; sticky: boolean; topbar: boolean; topbar_text: string; show_search: boolean; show_cart: boolean; show_saved?: boolean; show_social: boolean; logo_height: number; buttons: LinkButton[]; tone?: 'paper' | 'cream' | 'navy'; menu_style?: 'line' | 'pill' | 'plain'; menu_size?: number; menu_caps?: boolean; shrink?: boolean; line?: boolean; topbar_date?: boolean; topbar_time?: boolean; topbar_seconds?: boolean; topbar_phone?: boolean; topbar_email?: boolean }
export type FooterSettings = { columns: FooterColumn[]; show_newsletter: boolean; newsletter_title: string; newsletter_text: string; show_social: boolean; bottom_links: { label: string; url: string }[]; tone?: 'deep' | 'navy' | 'cream' | 'paper'; art?: boolean; backdrop?: 'aurora' | 'silk' | 'dots' | 'plain'; picture?: string | null }
export type Popup = { id: number; type: 'modal' | 'banner' | 'slide_in'; title: string | null; body: string | null; image: string | null; button_label: string | null; button_url: string | null; form_slug: string | null; trigger_type: 'delay' | 'scroll' | 'exit'; trigger_value: number; frequency: 'always' | 'session' | 'day' | 'week' | 'once'; show_on: string | null }
export type Site = {
  site: { name: string; tagline: string; name_hi: string; copyright: string; maintenance: boolean; maintenance_message: string }
  contact: Record<'email' | 'phone' | 'phone_alt' | 'whatsapp' | 'address' | 'publisher_name' | 'publisher_address' | 'publisher_email' | 'map_url', string>
  social: Record<string, string>; theme: Theme; header: HeaderSettings; footer: FooterSettings; article_page: ArticleDesign; labels: Record<string, string>
  donate: { enabled: boolean; presets: string; min: number; max: number; purposes: string; upi_id: string; upi_name: string; bank_name: string; bank_account_name: string; bank_account: string; bank_ifsc: string; note: string }
  cart: CartDesign
  /** ALT texts of the pictures in these settings. */ alts?: Record<string, string>
  shop: { enabled: boolean; order_prefix?: string; max_qty: number; policy: string; gst_note: string; reviews: boolean }
  integrations: { ga4_id: string; gtm_id: string; clarity_id?: string; google_verification: string; bing_verification: string; cookie_notice: string }
  /** The question about recordings, empty while nothing is recorded. */
  watch_ask?: string
  seo: { title_template: string; home_title: string; description: string; og_image: string; /** The usual sharing picture as a wide JPG. */ og_share?: ShareCuts | null; indexing: boolean; robots_extra: string; person_schema: boolean; title_patterns?: Record<string, string> | '' | null; person_type?: string; person_name?: string; person_job?: string; person_about?: string; person_image?: string; person_topics?: string; person_links?: string; person_contact?: boolean; person_names?: string; person_page?: string; person_since?: string; person_birthplace?: string; person_languages?: string; person_schools?: string; person_worked?: string; person_ids?: string
    offer_policy?: boolean; offer_handling?: number; offer_transit_min?: number; offer_transit_max?: number; offer_returns?: 'none' | 'days'; offer_return_days?: number; block_ai?: boolean; sitemap_skip?: string[] | '' | null; llms?: boolean; llms_intro?: string }
  spam: { turnstile_site_key: string | null }
  menus: Record<string, MenuItem[]>; popups: Popup[]; policies?: Policy[]; shelf?: ShelfBook[]; banners?: Banner[]; announcements?: Announcement[]; floating?: Floating
}
export type ShelfBook = { id: number; slug: string; title: string; cover: string | null }
export type Banner = { title_accent?: string | null; focus?: string; id: number; place: string; kicker: string | null; title: string | null; text: string | null; image: string | null; image_mobile: string | null; image_alt: string | null; buttons: LinkButton[]; layout: string; tone: string; shade: number; height: string; effect: string; zoom: boolean }
export type Announcement = { id: number; text: string; link_label: string | null; link_url: string | null; icon: string | null; color: string; show_on: string | null; closable: boolean | number; until: string | null }
export type FloatButton = { kind: string; label?: string; value?: string; color?: string; icon?: string; text?: string }
export type Floating = { enabled: boolean; side: 'left' | 'right'; bottom: number; shape: string; layout: string; show_after: number; pulse: boolean; labels: boolean; buttons: FloatButton[]; top: boolean; bar: boolean; bar_items: { label: string; url: string; icon?: string }[]; search: string }
export type Seo = { title?: string; description?: string; og_image?: string; canonical?: string; noindex?: boolean; keywords?: string
  /** The search word a page is written for; `keywords` holds the further ones. */
  focus?: string; og_title?: string; og_description?: string
  /** Another schema.org type than the usual one, and own JSON-LD that is added to the page. */
  schema?: string; jsonld?: string }
/** A sharing picture that was cut to a shape Google asks for. */
export type ShareCut = { url: string; width: number; height: number }
export type ShareCuts = { wide: ShareCut; four: ShareCut; square: ShareCut }
export type Source = { title?: string; url?: string; note?: string }
export type BlockStyle = { bg?: string; pad?: string; width?: string; anchor?: string; hide?: '' | 'mobile' | 'desktop'; align?: string; bg_image?: string; /** Everything from the advanced designer. */ x?: Look; /** Set while drawing a block inside a column. */ nested?: 'bare' | 'own' }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Props = Record<string, any>
export type Block = { id: string; type: string; props: Props; style?: BlockStyle; children?: Block[] }
export type Page = { id: number; title: string; slug: string; status: string; blocks: Block[]; seo: Seo; updated_at: string }
/** A row from any content type. Fields differ per type, so optional ones cover them all. */
export type Item = {
  id: number; title: string; slug: string; excerpt?: string | null; content?: string | null; cover?: string | null; image?: string | null; category_name?: string | null; category_slug?: string | null
  published_at?: string | null; updated_at: string; tags?: string[] | null; featured?: boolean; seo?: Seo | null; share?: ShareCuts | null; views?: number; status?: string
  points?: string | null; faqs?: Question[] | null; sources?: Source[] | null; clipping?: string | null; publication?: string | null; issue_label?: string | null; source_url?: string | null; author?: string | null; authored_by?: string; outlet?: string | null
  embed_url?: string | null; audio_url?: string | null; duration?: string | null; episode?: number | null; transcript?: string | null; host?: string | null
  venue?: string | null; city?: string | null; role?: string | null; starts_at?: string | null; ends_at?: string | null; register_url?: string | null; gallery?: string[] | null
  title_roman?: string | null; subtitle?: string | null; extract?: string | null; availability?: 'available' | 'enquiry' | 'forthcoming' | 'out_of_print'; price?: number | null; sale_price?: number | null; ebook_price?: number | null; ebook_sale_price?: number | null; ebook_ready?: boolean; has_print?: boolean; in_stock?: boolean; sample_url?: string | null; buy_links?: { label: string; url: string }[] | null
  publisher?: string | null; isbn?: string | null; language?: string | null; pages?: number | null; binding?: string | null; edition?: string | null; publication_year?: number | null
  name?: string; designation?: string | null; quote?: string; source?: string | null; photo?: string | null; book_id_label?: string | null
  question?: string; answer?: string; topic?: string; period?: string; body?: string | null; caption?: string | null; /** What the media library says the picture shows. */ alt?: string; location?: string | null; taken_on?: string | null
}
export type Reviews = { count: number; average: number | null; /** How many gave each number of stars. */ spread?: Record<number, number>; items: { id: number; name: string; rating: number; body: string; reply: string | null; verified: boolean; created_at: string }[] }
export type Paged<T = Item> = { items: T[]; total: number; page: number; per_page: number; pages: number }
export type Facets = { categories: { name: string; slug: string; count: number }[]; years: number[] }
export type FormField = { name: string; label: string; type: 'text' | 'email' | 'tel' | 'textarea' | 'select' | 'checkbox' | 'date'; options?: string; required?: boolean; half?: boolean }
export type FormDef = { name: string; slug: string; fields: FormField[]; submit_label: string; success_message: string }
export type PayStart = { gateway: 'razorpay' | 'cashfree'; number: string; name: string; email: string; phone: string | null; key?: string; order_id: string; amount?: number; currency?: string; mode?: 'sandbox' | 'production'; payment_session_id?: string }
export type Method = { id: string; label: string; fee?: number; note?: string }
/** How the cart opens: beside the page, or as a page of its own. */
export type CartDesign = { style: 'drawer' | 'page'; side: 'right' | 'left'; on_add: boolean; coupon: boolean; note: string }
export type CartLine = { book_id: number; format: 'print' | 'ebook'; title: string; slug: string; cover: string | null; unit_price: number; list_price: number; qty: number; line_total: number; max_qty: number }
export type Quote = { lines: CartLine[]; notes: string[]; subtotal: number; discount: number; shipping: number; total: number; coupon: string | null; coupon_error: string | null; needs_shipping: boolean; eta: string | null; zone_missing: boolean; methods: Method[] }
/** One of the pages terms, refunds, shipping and privacy, when it is on the website. */
export type Policy = { slug: string; title: string }
