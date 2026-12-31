import fonts from './fonts.json'
import { lookCss } from './look'
import type { Theme } from './types'

type Font = { name: string; pkg: string; weights: number[]; use: string; fallback: string }
export const FONTS = fonts as Record<string, Font>
const RANGES: Record<string, string> = {
  devanagari: 'U+0900-0977,U+0979-097F,U+1CD0-1CF4,U+200C-200D,U+20A8,U+20B9,U+25CC,U+A8E0-A8FF',
  latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2000-200B,U+2010-2027,U+2030-203A,U+2044,U+20AC,U+2122,U+2212,U+2215',
  'latin-ext': 'U+0100-0130,U+0132-0151,U+0154-024F,U+1E00-1EFF',
}
/** Four of the fonts sit too high in their line. These numbers put them in the middle, so words on buttons do too. */
const HEIGHT: Record<string, [number, number]> = { 'noto-serif': [109, 46], 'noto-sans': [95, 35], martel: [117, 51], hind: [110, 50] }
const file = (f: Font, subset: string, weight: number) => `/fonts/${f.pkg}-${subset}-${weight}-normal.woff2`

export function fontFaces(key: string): string {
  const f = FONTS[key]
  if (!f) return ''
  const h = HEIGHT[key], fit = h ? `ascent-override:${h[0]}%;descent-override:${h[1]}%;line-gap-override:0%;` : ''
  return f.weights.flatMap((w) => Object.entries(RANGES).map(([s, r]) => `@font-face{font-family:'${f.name}';font-style:normal;font-weight:${w};font-display:swap;${fit}src:url(${file(f, s, w)}) format('woff2');unicode-range:${r}}`)).join('')
}
/** The admin: Inter for Latin letters, Mukta for Devanagari. */
export const adminFonts = () => fontFaces('mukta') + [400, 500, 600, 700].flatMap((w) => (['latin', 'latin-ext'] as const).map((s) => `@font-face{font-family:'Inter';font-style:normal;font-weight:${w};font-display:swap;src:url(/fonts/inter-${s}-${w}-normal.woff2) format('woff2');unicode-range:${RANGES[s]}}`)).join('')
export function fontStack(key: string, theme: Pick<Theme, 'custom_fonts'>): string {
  const f = FONTS[key]
  if (f) return `'${f.name}',${f.fallback === 'serif' ? "'Noto Serif Devanagari','Nirmala UI',Georgia,serif" : "'Noto Sans Devanagari','Nirmala UI',system-ui,sans-serif"}`
  const custom = theme.custom_fonts?.find((c) => `custom:${c.name}` === key)
  return custom ? `'${custom.name}','Nirmala UI',sans-serif` : "'Nirmala UI',system-ui,sans-serif"
}
/** Own fonts of the theme can also be given to single words in a text (see lib/rich.ts). */
export const ownFontKey = (name: string) => `x-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || [...name].map((c) => c.codePointAt(0)!.toString(36)).join('')}`
export const ownFontCss = (theme: Pick<Theme, 'custom_fonts'>) => (theme.custom_fonts ?? []).map((f) => { const name = f.name.replace(/['\\]/g, ''); return `@font-face{font-family:'${name}';font-display:swap;src:url('${f.url.replace(/['\\)]/g, '')}') format('woff2')}.rt-f-${ownFontKey(f.name)}{font-family:'${name}','Nirmala UI',sans-serif}` }).join('')
/** The few files needed for the first paint. */
export function fontPreloads(theme: Theme): string[] {
  const h = FONTS[theme.font_heading], b = FONTS[theme.font_body]
  return [...new Set([h && file(h, 'devanagari', h.weights[0]), b && file(b, 'devanagari', b.weights[0]), b && file(b, 'latin', b.weights[0])].filter(Boolean) as string[])]
}
/** Turns the saved theme into CSS variables. Used by the website and by the live preview in the admin. */
export function themeVars(theme: Theme): Record<string, string> {
  const c = theme.colors
  return {
    '--c-navy': c.navy, '--c-deep': c.navy_deep, '--c-flame': c.flame, '--c-gold': c.gold, '--c-cream': c.cream, '--c-paper': c.paper, '--c-ink': c.ink, '--c-soft': c.muted,
    '--f-heading': fontStack(theme.font_heading, theme), '--f-body': fontStack(theme.font_body, theme),
    '--base': `${theme.base_size}px`, '--h-scale': String(theme.heading_scale), '--r': `${theme.radius}px`, '--container': `${theme.container}px`,
  }
}
export function themeCss(theme: Theme, selector = ':root'): string {
  // `<\/` reads the same in CSS, and nothing in here can close the style element any more.
  const safe = (s: string) => s.replace(/<\//g, '<\\/')
  const custom = ownFontCss(theme)
  const vars = Object.entries(themeVars(theme)).map(([k, v]) => `${k}:${v}`).join(';')
  return safe(`${fontFaces(theme.font_heading)}${theme.font_body === theme.font_heading ? '' : fontFaces(theme.font_body)}${custom}${selector}{${vars}}${lookCss(theme.look)}${theme.custom_css || ''}`)
}
