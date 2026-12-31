import { FONTS, fontFaces, fontStack } from './theme'

/** Typefaces that are on nearly every device. Hindi letters fall back to the website's own files. */
const SYSTEM: Record<string, [name: string, stack: string]> = {
  georgia: ['Georgia', "Georgia,'Noto Serif Devanagari','Nirmala UI',serif"], times: ['Times New Roman', "'Times New Roman',Times,'Noto Serif Devanagari','Nirmala UI',serif"],
  arial: ['Arial', "Arial,Helvetica,'Noto Sans Devanagari','Nirmala UI',sans-serif"], verdana: ['Verdana', "Verdana,Geneva,'Noto Sans Devanagari','Nirmala UI',sans-serif"], courier: ['Courier New', "'Courier New',Courier,'Nirmala UI',monospace"],
}
/** Fonts a writer can give to single words. The text keeps only the key, as the class "rt-f-…"; own fonts of the theme are "rt-f-x-…". */
export const TEXT_FONTS: Record<string, { name: string; group: string }> = {
  ...Object.fromEntries(Object.entries(FONTS).map(([k, f]) => [k, { name: f.name, group: 'Hindi and English' }])),
  ...Object.fromEntries(Object.entries(SYSTEM).map(([k, [name]]) => [k, { name, group: 'On every device' }])),
}
export const fontRule = (key: string) => FONTS[key] ? `${fontFaces(key)}.rt-f-${key}{font-family:${fontStack(key, { custom_fonts: [] })}}` : SYSTEM[key] ? `.rt-f-${key}{font-family:${SYSTEM[key][1]}}` : ''
/** The fonts a text really uses, so that a page loads no others. */
export const usedFonts = (html: string) => [...new Set(Array.from(html.matchAll(/\brt-f-([a-z0-9-]+)/g), (m) => m[1]))].filter((k) => TEXT_FONTS[k])

/** Sizes for single words. 16 is the ordinary size of the text, whatever a reader has chosen for it. */
export const TEXT_SIZES = [12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 42, 48, 60]
const words = (html = '') => html.replace(/<[^>]*>/g, '').replace(/"/g, '&quot;').trim()
/** Wide tables get a frame that scrolls, so they never push a phone's page aside. The picture of a film gets a name that can be read aloud. */
export const readyHtml = (html: string) => (html.includes('<table') ? html.replace(/<table\b/gi, '<div class="rt-scroll"><table').replace(/<\/table>/gi, '</table></div>') : html)
  .replace(/<a ([^>]*class="rt-play"[^>]*)>([\s\S]*?<\/a>)(<figcaption>([\s\S]*?)<\/figcaption>)?/g, (_, a, inner, cap = '', text) => `<a ${a} aria-label="वीडियो चलाएँ${words(text) && `: ${words(text)}`}">${inner}${cap}`)
