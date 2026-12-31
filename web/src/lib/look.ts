import type { Fx } from './fx'
import type { BlockStyle } from './types'

/**
 * Everything the designer can change about one section, and how it becomes CSS.
 * The same functions run on the website (server) and in the builder (browser), so both always look alike.
 */
export type Device = 'd' | 't' | 'm'
export type Room = { pt?: number; pb?: number; pl?: number; pr?: number; mt?: number; mb?: number; min?: number; width?: number; text?: number; head?: number; align?: string; cols?: number; gap?: number }
export type Layer = { kind?: string; color?: string; from?: string; via?: string; to?: string; angle?: number; shape?: string; image?: string; pos?: string; fit?: string; fixed?: boolean; video?: string; pattern?: string; ink?: string; size?: number; strength?: number; veil?: string; dark?: number; blur?: number; tone?: string }
export type Edge = { shape?: string; height?: number; color?: string; flip?: boolean }
export type Box = { inset?: number; radius?: number; shadow?: string; line?: number; line_color?: string; line_style?: string; sides?: string }
export type Type = { color?: string; weight?: number; space?: number; height?: number; font?: string; caps?: boolean; shadow?: boolean }
export type Parts = { color?: string; ink?: string; radius?: number; size?: number; line?: number; line_color?: string; shadow?: string; pad?: number; filter?: string; ratio?: string }
export type Move = { enter?: string; what?: string; time?: number; delay?: number; gap?: number; ease?: string; far?: number; again?: boolean; scroll?: string; force?: number; hover?: string; loop?: string; text?: string }
export type Look = { dev?: Partial<Record<Device, Room>>; off?: Device[]; middle?: boolean; back?: Layer; top?: Edge; bottom?: Edge; box?: Box; head?: Type; text?: Type; soft?: string; accent?: string; btn?: Parts; pic?: Parts; item?: Parts; move?: Move; from?: string; until?: string; css?: string }

export const TOKENS: Record<string, string> = { navy: '--c-navy', deep: '--c-deep', flame: '--c-flame', gold: '--c-gold', cream: '--c-cream', paper: '--c-paper', ink: '--c-ink', muted: '--c-soft', white: '#fff' }
/** A colour is the name of a theme colour, or a hex value. Anything else is ignored. */
export const paint = (v?: string) => !v ? '' : TOKENS[v] ? (TOKENS[v][0] === '-' ? `var(${TOKENS[v]})` : TOKENS[v]) : /^#[0-9a-f]{3,8}$/i.test(v) ? v : ''
const light = (hex: string) => { const h = hex.length < 6 ? hex.replace(/[^#]/g, (c) => c + c) : hex, n = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); return 0.299 * n[0] + 0.587 * n[1] + 0.114 * n[2] }
const isDark = (v?: string): boolean | null => !v ? null : ['navy', 'deep', 'ink', 'muted'].includes(v) ? true : TOKENS[v] ? false : paint(v) ? light(v) < 0.5 : null
/** Is the text on this section light or dark? null means: as the chosen band says. */
export function toneOf(s: BlockStyle): boolean | null {
  const b = s.x?.back
  if (!b?.kind) return null
  if (b.tone) return b.tone === 'dark'
  if (b.kind === 'color' || b.kind === 'pattern') return isDark(b.color)
  if (b.kind === 'gradient') return [b.from, b.via, b.to].map(isDark).filter((x) => x === true).length * 2 >= [b.from, b.via, b.to].filter(Boolean).length
  return (b.dark ?? 45) >= 30 ? isDark(b.veil || 'deep') !== false : null
}

export const SHADOWS: Record<string, string> = { sm: '0 2px 8px -2px rgb(0 20 51/.18)', md: '0 14px 34px -18px rgb(0 20 51/.45)', lg: '0 34px 70px -34px rgb(0 20 51/.6)', glow: '0 0 0 1px color-mix(in oklab,var(--c-flame) 35%,transparent),0 14px 44px -12px color-mix(in oklab,var(--c-flame) 55%,transparent)', in: 'inset 0 2px 14px rgb(0 20 51/.14)' }
export const PATTERNS: Record<string, { label: string; css: (ink: string, n: number) => string }> = {
  dots: { label: 'Dots', css: (c, n) => `radial-gradient(${c} ${Math.max(1, n / 14)}px,transparent ${Math.max(1.6, n / 14 + 0.6)}px) 0 0/${n}px ${n}px` },
  grid: { label: 'Grid', css: (c, n) => `linear-gradient(${c} 1px,transparent 1px) 0 0/${n}px ${n}px,linear-gradient(90deg,${c} 1px,transparent 1px) 0 0/${n}px ${n}px` },
  ruled: { label: 'Ruled paper', css: (c, n) => `linear-gradient(${c} 1px,transparent 1px) 0 0/100% ${n}px` },
  lines: { label: 'Slanted lines', css: (c, n) => `repeating-linear-gradient(135deg,${c} 0 1px,transparent 1px ${Math.max(4, n / 2)}px)` },
  cross: { label: 'Crosses', css: (c, n) => `repeating-linear-gradient(45deg,${c} 0 1px,transparent 1px ${n / 2}px),repeating-linear-gradient(-45deg,${c} 0 1px,transparent 1px ${n / 2}px)` },
  rings: { label: 'Rings', css: (c, n) => `repeating-radial-gradient(circle at 50% 120%,${c} 0 1px,transparent 1px ${n}px)` },
  rays: { label: 'Rays', css: (c, n) => `repeating-conic-gradient(from 0deg at 50% 100%,${c} 0deg ${Math.min(9, n / 6)}deg,transparent ${Math.min(9, n / 6)}deg ${Math.min(18, n / 3)}deg)` },
  checks: { label: 'Checks', css: (c, n) => `repeating-conic-gradient(${c} 0 25%,transparent 0 50%) 0 0/${n}px ${n}px` },
}
/** Shapes between two sections, drawn in a 1200 × 100 box whose lower side is filled. */
export const EDGES: Record<string, { label: string; d: string; more?: string }> = {
  wave: { label: 'Wave', d: 'M0 62C200 118 380 6 620 44s400 62 580 4v52H0Z' },
  waves: { label: 'Two waves', d: 'M0 70c180 40 330-42 560-14s420 40 640-14v58H0Z', more: 'M0 44c210 56 390-44 640-10s380 34 560-14v80H0Z' },
  curve: { label: 'Arc', d: 'M0 100C300 0 900 0 1200 100Z' },
  bowl: { label: 'Hollow arc', d: 'M0 0C300 100 900 100 1200 0V100H0Z' },
  tilt: { label: 'Slant', d: 'M0 100 1200 0V100Z' },
  peak: { label: 'Peak', d: 'M0 100 600 0 1200 100Z' },
  ogee: { label: 'Pointed arch', d: 'M0 100C260 100 420 78 500 44 548 24 580 14 600 0c20 14 52 24 100 44 80 34 240 56 500 56Z' },
  zigzag: { label: 'Zigzag', d: `M0 100${Array.from({ length: 24 }, (_, i) => `L${i * 50 + 25} 0L${(i + 1) * 50} 100`).join('')}Z` },
  scallop: { label: 'Scallops', d: `M0 100${Array.from({ length: 16 }, () => 'a37.5 90 0 0 1 75 0').join('')}Z` },
  torn: { label: 'Torn paper', d: 'M0 40 34 58 70 36l42 26 39-18 52 24 38-30 46 22 57-14 40 26 61-34 44 20 52-10 37 24 66-32 48 28 43-20 59 14 45-28 38 26 62-18 41 24 55-30 47 22 36-12 48 18V100H0Z' },
  steps: { label: 'Steps', d: 'M0 100V75H200V55H400V35H600V15H800V35H1000V55H1200V100Z' },
}
export const ENTER: Record<string, string> = { fade: 'Fade in', up: 'Rise', down: 'Drop', left: 'From the left', right: 'From the right', zoom: 'Grow', shrink: 'Shrink', pop: 'Pop', blur: 'Out of a blur', flip: 'Unfold', turn: 'Turn in', wipe: 'Wipe', curtain: 'Curtain', lines: 'From a line' }
export const EASE: Record<string, [string, string]> = { soft: ['Soft', 'cubic-bezier(.22,.8,.3,1)'], even: ['Even', 'linear'], both: ['Smooth', 'cubic-bezier(.65,0,.35,1)'], swift: ['Swift', 'cubic-bezier(.16,1,.3,1)'], back: ['Overshoot', 'cubic-bezier(.34,1.56,.64,1)'] }
export const SCROLL: Record<string, string> = { drift: 'Background moves slower', rise: 'Content moves faster', grow: 'Grows while it comes in', fade: 'Fades while it leaves', across: 'Heading glides sideways', turn: 'Pictures turn a little', pin: 'Stays while the next one slides over' }
export const HOVER: Record<string, string> = { lift: 'Lift', grow: 'Grow', glow: 'Glow', sink: 'Press', zoom: 'Picture zooms', color: 'Picture gets its colour' }
export const LOOP: Record<string, string> = { float: 'Pictures float', sway: 'Pictures sway', pulse: 'Buttons pulse', shine: 'Light runs over buttons', kenburns: 'Background zooms slowly' }
export const TEXTFX: Record<string, string> = { words: 'Word by word', blur: 'Words out of a blur', fall: 'Words fall into place', type: 'Typed', mark: 'Marker behind the heading', shimmer: 'Shimmering colours' }
export const FILTERS: Record<string, [string, string]> = { gray: ['Black and white', 'grayscale(1)'], sepia: ['Old photograph', 'sepia(.55) saturate(.85)'], soft: ['Faded', 'saturate(.65) contrast(.94) brightness(1.05)'], strong: ['Strong', 'saturate(1.25) contrast(1.08)'], dim: ['Dim', 'brightness(.75)'] }
export const BELOW: Record<'t' | 'm', string> = { t: '@container page (max-width:1023px)', m: '@container page (max-width:767px)' }
const ONLY: Record<Device, string> = { m: '@container page (max-width:767px)', t: '@container page (min-width:768px) and (max-width:1023px)', d: '@container page (min-width:1024px)' }

const px = (n?: number) => n === undefined || n === null || Number.isNaN(+n) ? '' : `${+n}px`
/** Joins the declarations that have a value. */
const decl = (o: Record<string, string | number | undefined | false | null>) => Object.entries(o).filter(([, v]) => v !== '' && v !== undefined && v !== false && v !== null).map(([k, v]) => `${k}:${v}`).join(';')
const rule = (sel: string, o: Record<string, string | number | undefined | false | null>) => { const d = decl(o); return d ? `${sel}{${d}}` : '' }
const file = (u?: string) => (u ?? '').replace(/["'\\()\s<>]/g, '')
export const cssId = (id: string) => id.replace(/[^\w-]/g, '')
const parts = (p: Parts = {}) => ({ background: paint(p.color), color: paint(p.ink), 'border-radius': px(p.radius), border: p.line ? `${p.line}px solid ${paint(p.line_color) || 'var(--line)'}` : '', 'box-shadow': SHADOWS[p.shadow ?? ''] })
export const gradient = (b: Layer) => `${b.shape === 'radial' ? 'radial-gradient(circle at 50% 30%' : `linear-gradient(${b.angle ?? 135}deg`},${[b.from || 'navy', b.via, b.to || 'deep'].map(paint).filter(Boolean).join(',')})`

/** Turns the look of one section into CSS that touches only this section. */
export function blockCss(rawId: string, x: Look | undefined, editing = false): string {
  if (!x) return ''
  const id = cssId(rawId), R = `[data-b="${id}"]`, F = `${R}>.fr`, own = (c: string) => `${R} ${c}:not(${R} .cell ${c})`, out: string[] = []
  const room = (r: Room = {}) => [
    rule(R, { 'margin-top': px(r.mt), 'margin-bottom': px(r.mb), 'font-size': r.text ? `calc(var(--base)*${r.text / 100})` : '', '--hx': r.head ? r.head / 100 : '' }),
    rule(own('.fr-in'), { 'padding-top': px(r.pt), 'padding-bottom': px(r.pb), 'padding-left': px(r.pl), 'padding-right': px(r.pr), 'text-align': r.align }),
    r.align ? rule(`${own('.fr-in')} :is(.row,.each)`, { 'justify-content': { left: 'flex-start', center: 'center', right: 'flex-end' }[r.align] }) + rule(`${own('.fr-in')} :is(.prose-site,p,h1,h2)`, r.align === 'center' ? { 'margin-inline': 'auto' } : {}) : '',
    rule(F, { 'min-height': r.min ? `${r.min}svh` : '', '--container': px(r.width) }),
    rule(own('.each'), { 'grid-template-columns': r.cols ? `repeat(${r.cols},minmax(0,1fr))` : '', gap: px(r.gap) }),
  ].join('')
  if (x.dev?.d) out.push(room(x.dev.d))
  for (const k of ['t', 'm'] as const) { const css = room(x.dev?.[k]); if (css) out.push(`${BELOW[k]}{${css}}`) }
  if (x.middle) out.push(rule(F, { display: 'grid', 'align-items': 'center' }))
  for (const k of x.off ?? []) out.push(`${ONLY[k]}{${rule(R, editing ? { opacity: '.35' } : { display: 'none' })}}`)
  const b = x.back
  if (b?.kind) {
    out.push(rule(F, { background: 'transparent!important' }))
    out.push(rule(`${R}>.b-back`, { background: b.kind === 'gradient' ? gradient(b) : paint(b.color) || (b.kind === 'pattern' ? 'var(--c-paper)' : b.kind === 'color' ? '' : 'var(--c-deep)') }))
    if (b.kind === 'image' && b.image) out.push(rule(`${R}>.b-back>.b-pic`, { background: `url("${file(b.image)}") ${/^[\w% ]+$/.test(b.pos ?? '') ? b.pos : '50% 50%'}${b.fit === 'tile' ? ` / ${b.size ?? 240}px repeat` : ` / ${b.fit === 'contain' ? 'contain' : 'cover'} no-repeat`}`, 'background-attachment': b.fixed ? 'fixed' : '', filter: b.blur ? `blur(${b.blur}px)` : '' }))
    if (b.kind === 'pattern') out.push(rule(`${R}>.b-back>.b-pic`, { background: (PATTERNS[b.pattern ?? 'dots'] ?? PATTERNS.dots).css(paint(b.ink) || 'var(--c-gold)', b.size ?? 28), opacity: (b.strength ?? 35) / 100 }))
    if (['image', 'video'].includes(b.kind)) out.push(rule(`${R}>.b-back>.b-veil`, { background: paint(b.veil) || 'var(--c-deep)', opacity: (b.dark ?? 45) / 100 }))
  }
  for (const k of ['top', 'bottom'] as const) { const e = x[k]; if (e?.shape && EDGES[e.shape]) out.push(rule(`${R}>.b-${k}`, { color: paint(e.color) || 'var(--c-paper)', height: `clamp(${Math.round((e.height ?? 70) * 0.45)}px,${((e.height ?? 70) / 12.4).toFixed(2)}cqw,${e.height ?? 70}px)` })) }
  const o = x.box
  if (o) {
    const line = o.line ? `${o.line}px ${o.line_style || 'solid'} ${paint(o.line_color) || 'var(--c-gold)'}` : ''
    out.push(rule(R, { 'margin-inline': o.inset ? `max(${o.inset}px,calc((100% - var(--container))/2))` : '', 'border-radius': px(o.radius), overflow: o.radius ? 'clip' : '', 'box-shadow': SHADOWS[o.shadow ?? ''], ...(o.sides === 'y' ? { 'border-block': line } : o.sides === 'top' ? { 'border-top': line } : o.sides === 'bottom' ? { 'border-bottom': line } : o.sides === 'left' ? { 'border-left': line } : { border: line }) }))
  }
  out.push(rule(`${R} [data-tone]`, { '--fg-strong': paint(x.head?.color), '--fg': paint(x.text?.color), '--fg-soft': paint(x.soft), '--mark': paint(x.accent) }))
  const face = (f?: string) => f === 'heading' ? 'var(--f-heading)' : f === 'body' ? 'var(--f-body)' : ''
  if (x.head) out.push(rule(`${R} :is(h1,h2,h3)`, { 'font-weight': x.head.weight, 'letter-spacing': x.head.space ? `${x.head.space / 100}em` : '', 'line-height': x.head.height, 'font-family': face(x.head.font), 'text-transform': x.head.caps ? 'uppercase' : '', 'text-shadow': x.head.shadow ? '0 2px 18px rgb(0 0 0/.35)' : '' }))
  if (x.text) out.push(rule(own('.fr-in'), { 'font-weight': x.text.weight, 'line-height': x.text.height, 'font-family': face(x.text.font) }), rule(`${R} .prose-site p`, { 'line-height': x.text.height }))
  if (x.btn) out.push(rule(`${R} .btn:not(.btn-link)`, { ...parts(x.btn), 'font-size': x.btn.size ? `${x.btn.size / 100}em` : '' }), x.btn.color ? rule(`${R} .btn:not(.btn-link):hover:not(:disabled)`, { background: `color-mix(in oklab,${paint(x.btn.color)} 86%,white)`, color: paint(x.btn.ink) }) : '')
  if (x.pic) out.push(rule(`${R} .fr img`, { ...parts({ ...x.pic, color: '', ink: '' }), filter: FILTERS[x.pic.filter ?? '']?.[1], ...(x.pic.ratio ? { 'aspect-ratio': x.pic.ratio.replace(/[^\d/.]/g, ''), 'object-fit': 'cover', width: '100%' } : {}) }))
  if (x.item) out.push(rule(`${R} .each>*`, { ...parts(x.item), padding: px(x.item.pad) }))
  const v = x.move
  if (v) out.push(rule(R, { '--in': v.enter && ENTER[v.enter] ? `b-${v.enter}` : '', '--t': v.time ? `${v.time}s` : '', '--d': v.delay ? `${v.delay}s` : '', '--g': v.gap !== undefined ? `${v.gap}s` : '', '--e': EASE[v.ease ?? '']?.[1], '--far': px(v.far) }))
  // Your own CSS: "&" stands for this section.
  if (x.css) { const own = x.css.replace(/<\/?style|@import/gi, ''); out.push(own.includes('&') ? own.replace(/&/g, R) : `${R}{${own}}`) }
  return out.join('').replace(/<\//g, '<\\/')
}

/* ---------- The look of the whole website ---------- */
export type ThemeLook = {
  btn?: { shape?: string; fill?: string; size?: string; hover?: string; caps?: boolean; weight?: number }
  head?: { rule?: string; weight?: number; space?: number; caps?: boolean; line?: number }
  card?: { style?: string; hover?: string }
  pic?: { radius?: number; tone?: string; hover?: string }
  link?: string; space?: number; paper?: string
  motion?: { enter?: string; time?: number }
  fx?: Fx
}
export function lookCss(l: ThemeLook | undefined, S = '.site'): string {
  if (!l || Array.isArray(l)) return ''
  const out: string[] = [], b = l.btn ?? {}, h = l.head ?? {}, c = l.card ?? {}, p = l.pic ?? {}, B = `${S} .btn:not(.btn-link)`
  out.push(rule(S, { '--sp': l.space && l.space !== 1 ? l.space : '', '--rt': l.motion?.time ? `${l.motion.time}s` : '' }))
  out.push(rule(B, { 'border-radius': { pill: '99px', square: '0', leaf: 'calc(var(--r) + 14px) 0', round: '12px' }[b.shape ?? ''], 'text-transform': b.caps ? 'uppercase' : '', 'letter-spacing': b.caps ? '.06em' : '', 'font-weight': b.weight, ...(b.size === 'lg' ? { 'min-height': '3.35rem', 'padding-inline': '1.8rem' } : b.size === 'sm' ? { 'min-height': '2.5rem', 'padding-inline': '1.1rem' } : {}) }))
  if (b.fill === 'gradient') out.push(`${S} .btn-flame,${S} .btn-flame:hover:not(:disabled){background:linear-gradient(120deg,var(--c-flame),color-mix(in oklab,var(--c-flame) 55%,var(--c-gold)))}`, `${S} .btn-navy{background:linear-gradient(120deg,color-mix(in oklab,var(--c-navy) 82%,white),var(--c-navy))}`)
  if (b.fill === 'raised') out.push(`${B}{box-shadow:0 4px 0 color-mix(in oklab,currentColor 55%,transparent)}${B}:hover{transform:translateY(2px);box-shadow:0 2px 0 color-mix(in oklab,currentColor 55%,transparent)}`)
  if (b.fill === 'soft') out.push(`${S} .btn-flame{background:color-mix(in oklab,var(--c-flame) 20%,var(--c-paper));color:var(--c-flame-ink)}${S} .btn-navy{background:color-mix(in oklab,var(--c-navy) 13%,var(--c-paper));color:var(--c-navy)}`)
  if (b.fill === 'frame') out.push(`${S} .btn-flame,${S} .btn-navy{box-shadow:0 0 0 3px var(--c-paper),0 0 0 4.5px currentColor}`)
  out.push({ lift: `${B}:hover{transform:translateY(-3px);box-shadow:0 14px 24px -14px rgb(0 20 51/.7)}`, grow: `${B}:hover{transform:scale(1.05)}`, shine: `${B}{position:relative;overflow:hidden}${B}::after{content:'';position:absolute;inset:0;background:linear-gradient(105deg,transparent 35%,rgb(255 255 255/.5) 50%,transparent 65%);transform:translateX(-110%)}${B}:hover::after{transform:translateX(110%);transition:transform .7s}`, wide: `${B}:hover{letter-spacing:.04em}` }[b.hover ?? ''] ?? '')
  out.push(rule(`${S} :is(h1,h2,h3,h4)`, { 'font-weight': h.weight, 'letter-spacing': h.space ? `${h.space / 100}em` : '', 'text-transform': h.caps ? 'uppercase' : '', 'line-height': h.line }))
  const H = `${S} .sec-head`
  out.push({ line: `${H}{border-top-width:1px}${H}::before{display:none}`, short: `${H}{border-top:0;padding-top:1.1rem}${H}::before{border:0;height:4px;width:4.5rem;right:auto;inset-block-start:0;background:var(--c-flame)}`, none: `${H}{border-top:0;padding-top:0}${H}::before{display:none}`, under: `${H}{border-top:0;padding-top:0;padding-bottom:1.1rem;border-bottom:1px solid var(--line)}${H}::before{display:none}` }[h.rule ?? ''] ?? '')
  const T = `${S} .tile`
  out.push({ line: `${T}{border:1px solid var(--line);border-radius:var(--r);padding:1.3rem}`, card: `${T}{background:var(--surface);border-radius:var(--r);padding:1.3rem;box-shadow:0 1px 0 var(--line),0 18px 36px -28px rgb(0 20 51/.6)}`, tint: `${T}{background:color-mix(in oklab,var(--c-gold) 13%,transparent);border-radius:var(--r);padding:1.3rem;border:0}`, edge: `${T}{border:0;border-left:4px solid var(--c-flame);padding:.4rem 0 .4rem 1.2rem}` }[c.style ?? ''] ?? '')
  if (c.hover) out.push(`${T}{transition:transform .3s,box-shadow .3s,border-color .3s}`, { lift: `${T}:hover{transform:translateY(-6px);box-shadow:0 26px 40px -28px rgb(0 20 51/.8)}`, grow: `${T}:hover{transform:scale(1.025)}`, glow: `${T}:hover{box-shadow:${SHADOWS.glow}}` }[c.hover] ?? '')
  out.push(rule(`${S} main img,${S} .fr img`, { filter: FILTERS[p.tone ?? '']?.[1], 'border-radius': p.radius ? `${p.radius}px` : '' }))
  if (p.hover === 'zoom') out.push(`${S} .tile :is(a,figure,div):has(>img){overflow:hidden}${S} .tile img{transition:transform .6s}${S} .tile:hover img{transform:scale(1.06)}`)
  if (p.hover === 'color') out.push(`${S} .fr img{filter:grayscale(1);transition:filter .5s}${S} :is(.tile,figure,a):hover img{filter:none}`)
  if (l.link === 'mark') out.push(`${S} .prose-site a{text-decoration:none;color:var(--fg-strong);background:linear-gradient(color-mix(in oklab,var(--c-flame) 38%,transparent),color-mix(in oklab,var(--c-flame) 38%,transparent)) 0 92%/100% .5em no-repeat}`)
  if (l.link === 'plain') out.push(`${S} .prose-site a{text-decoration:none;font-weight:600}${S} .prose-site a:hover{text-decoration:underline}`)
  if (l.paper && PATTERNS[l.paper]) out.push(`${S} .bg-paper{background-image:none;background:${PATTERNS[l.paper].css('color-mix(in oklab,var(--c-navy) 7%,transparent)', 30)},var(--c-paper)}`)
  return out.join('')
}
