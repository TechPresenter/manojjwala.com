import type { Source } from './types'
import { stripHtml } from './utils'

/** How a single article looks. The defaults live in api/config/settings.php. */
export type ArticleDesign = {
  layout: 'classic' | 'centered' | 'cover' | 'split'; cover: 'original' | 'wide' | 'photo' | 'none'; width: number; size: number; line: number; align: 'left' | 'justify'; drop: boolean; progress: boolean
  crumbs: boolean; category: boolean; date: boolean; updated: boolean; author: boolean; minutes: boolean; words: boolean
  toc: 'side' | 'top' | 'none'; toc_title: string; toc_min: number; toc_deep: boolean; toc_numbers: boolean
  tool_size: boolean; tool_tone: boolean; tool_listen: boolean; tool_print: boolean
  share_on: string[]; share_look: 'round' | 'square' | 'names'; share_top: boolean; share_side: boolean; share_end: boolean; share_end_title: string; share_quote: boolean
  points_title: string; faq_title: string; opinion?: string; sources_title?: string; faq_shared: boolean
  author_box: boolean; author_name: string; author_text: string; author_image: string; author_link: string
  tags: boolean; around: boolean; related: number; box: 'none' | 'donate' | 'newsletter'; box_title: string; box_text: string
}
export type Heading = { id: string; text: string; deep: boolean }
export type Question = { question: string; answer: string }

/** Gives every heading an address of its own and lists them for the table of contents. */
export function withToc(html: string | null | undefined, deep: boolean) {
  const list: Heading[] = [], used = new Set(['main', 'questions', 'article-text'])
  const out = (html ?? '').replace(/<h([23])([^>]*)>([\s\S]*?)<\/h\1>/gi, (all, level: string, attrs: string, inner: string) => {
    const text = stripHtml(inner)
    if (!text) return all
    const base = text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'part'
    let id = base
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`
    used.add(id)
    if (level === '2' || deep) list.push({ id, text, deep: level === '3' })
    return `<h${level}${attrs.replace(/\sid=("[^"]*"|'[^']*')/i, '')} id="${id}">${inner}</h${level}>`
  })
  return { html: out, list }
}
export const keyPoints = (text?: string | null) => (text ?? '').split('\n').map((l) => l.replace(/^[\s•*–-]+/, '').trim()).filter(Boolean)
export const questionsOf = (own: unknown, shared: Question[] = []): Question[] => [...(Array.isArray(own) ? own as Question[] : []), ...shared].filter((q) => q?.question?.trim() && q.answer?.trim())
export const sourcesOf = (list: unknown): Source[] => (Array.isArray(list) ? list as Source[] : []).filter((s) => s?.title?.trim() || s?.url?.trim())
export const wordCount = (html?: string | null) => stripHtml(html).split(' ').filter(Boolean).length
