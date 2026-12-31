import 'server-only'
import path from 'node:path'
import PDFDocument from 'pdfkit'

export type Receipt = {
  sample?: boolean; title: string; number: string; date: string; amount: string; words: string; name: string; rows: [string, string][]; text: string; extra: string; foot: string
  sign: string; sign_name: string; from: string; address: string; contact: string[]; logo: string; site: string; colors: Record<'navy' | 'navy_deep' | 'flame' | 'gold' | 'cream' | 'ink' | 'muted', string>
}
type Look = { size: number; bold?: boolean; color?: string; width?: number; align?: 'left' | 'right'; lead?: number; most?: number }
type Piece = { text: string; hindi: boolean; width: number }

const FONTS = path.join(process.cwd(), 'public/fonts/pdf')
// The Hindi file also has the rupee sign.
const HINDI = /[\u0900-\u097F\u20B9\u200C\u200D]+|[^\u0900-\u097F\u20B9\u200C\u200D]+/g
const isHindi = (s: string) => /[\u0900-\u097F\u20B9]/.test(s)

/** One A4 page. Hindi and English may stand in the same line. */
export function receiptPdf(r: Receipt): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', margin: 0, font: path.join(FONTS, 'latin-400.ttf'), lang: 'en-IN', displayTitle: true, info: { Title: `${r.title} ${r.number}`, Author: r.from, Subject: r.title, Creator: r.site } })
  for (const script of ['latin', 'devanagari']) for (const weight of [400, 700]) doc.registerFont(`${script}-${weight}`, path.join(FONTS, `${script}-${weight}.ttf`))
  const done = new Promise<Buffer>((ok, no) => { const parts: Buffer[] = []; doc.on('data', (b: Buffer) => parts.push(b)); doc.on('end', () => ok(Buffer.concat(parts))); doc.on('error', no) })
  const c = r.colors, L = 48, R = 547, W = R - L

  // Letters the two fonts do not have: an accent is dropped, a picture sign left out. A name in another script would print as nothing.
  const has = (() => { const of = (n: string) => { doc.font(n); return (doc as unknown as { _font: { font: { hasGlyphForCodePoint: (c: number) => boolean } } })._font.font }, latin = of('latin-400'), hindi = of('devanagari-400'); return (ch: string) => (isHindi(ch) ? hindi : latin).hasGlyphForCodePoint(ch.codePointAt(0)!) })()
  const plain = (text: string) => [...text.normalize('NFC')].map((ch) => /\s|[\u200C\u200D]/.test(ch) || has(ch) ? ch : [...ch.normalize('NFKD')].filter((x) => !/\p{M}/u.test(x) && has(x)).join('')).join('')
  const letters = (text: string) => (text.match(/\p{L}/gu) ?? []).length, mail = r.rows.find(([k]) => k === 'Email')?.[1] ?? r.number
  const whom = (name: string) => { const out = plain(name).replace(/\s+/g, ' ').trim(); if (out && letters(out) >= letters(name.normalize('NFC'))) return out; console.warn(`Receipt ${r.number}: the name has letters without a font, so the email address stands in its place.`); return mail }
  r = { ...r, name: whom(r.name), rows: r.rows.map(([k, v]) => [k, k === 'Received from' ? whom(v) : plain(v)]), text: plain(r.text), extra: plain(r.extra), foot: plain(r.foot), sign_name: plain(r.sign_name), from: plain(r.from), address: plain(r.address), title: plain(r.title) }

  const pen = (hindi: boolean, o: Look) => doc.font(`${hindi ? 'devanagari' : 'latin'}-${o.bold ? 700 : 400}`).fontSize(o.size)
  const pieces = (word: string, o: Look): Piece[] => (word.match(HINDI) ?? []).map((text) => { const hindi = isHindi(text); pen(hindi, o); return { text, hindi, width: doc.widthOfString(text) } })
  const lines = (text: string, o: Look) => {
    pen(false, o); const space = doc.widthOfString(' '), out: { words: Piece[][]; width: number }[] = []
    for (const line of text.split('\n')) {
      let now = { words: [] as Piece[][], width: 0 }
      for (const word of line.trim().split(/\s+/).filter(Boolean)) {
        const p = pieces(word, o), w = p.reduce((n, x) => n + x.width, 0)
        // A word longer than the line (an email address, say) is cut where the line ends.
        if (o.width && w > o.width && word.length > 8) { if (now.words.length) out.push(now); now = { words: [], width: 0 }; let part = ''; for (const ch of word) { const wide = pieces(part + ch, o).reduce((n, x) => n + x.width, 0); if (wide > o.width) { const q = pieces(part, o); out.push({ words: [q], width: q.reduce((n, x) => n + x.width, 0) }); part = ch } else part += ch } const q = pieces(part, o); now = { words: [q], width: q.reduce((n, x) => n + x.width, 0) }; continue }
        if (o.width && now.words.length && now.width + space + w > o.width) { out.push(now); now = { words: [], width: 0 } }
        now.width += (now.words.length ? space : 0) + w; now.words.push(p)
      }
      if (now.words.length) out.push(now)
    }
    return { out: o.most ? out.slice(0, o.most) : out, space }
  }
  /** Writes text from its top edge and gives the y below it. */
  const put = (text: string, x: number, y: number, o: Look) => {
    const { out, space } = lines(text, o), step = o.size * (o.lead ?? 1.5)
    doc.fillColor(o.color ?? c.ink)
    out.forEach((l, i) => { let at = o.align === 'right' ? x - l.width : x; const base = y + i * step + o.size * 1.05; for (const word of l.words) { for (const p of word) { pen(p.hindi, o).text(p.text, at, base, { lineBreak: false, baseline: 'alphabetic' }); at += p.width } at += space } })
    return y + out.length * step
  }
  const wide = (text: string, o: Look) => Math.max(0, ...lines(text, o).out.map((l) => l.width))

  // Head: whose receipt, and which one
  doc.rect(0, 0, 595.28, 7).fill(c.navy).rect(0, 7, 595.28, 2.5).fill(c.flame)
  let left = 38
  if (r.logo) { doc.image(Buffer.from(r.logo, 'base64'), L, left, { fit: [150, 78] }); left += 88 } else left = put(r.site, L, left + 6, { size: 21, bold: true, color: c.navy }) + 6
  left = put(r.from, L, left, { size: 10.5, bold: true, color: c.navy, width: 250 })
  left = put(r.address, L, left, { size: 9.2, color: c.muted, width: 250 })
  if (r.extra) left = put(r.extra, L, left, { size: 9.2, color: c.muted, width: 250 })
  let right = put(r.title, R, 40, { size: 20, bold: true, color: c.navy, width: 270, align: 'right', lead: 1.3 }) + 7
  for (const [k, v] of [['Number', r.number], ['Date', r.date]]) { const w = wide(v, { size: 10.5, bold: true }); put(v, R, right, { size: 10.5, bold: true, align: 'right' }); right = put(k, R - w - 9, right, { size: 10.5, color: c.muted, align: 'right', lead: 1.7 }) }

  // The amount
  let y = Math.max(left, right) + 24
  const big: Look = { size: 32, bold: true, color: '#FFFFFF' }, room = W - wide(r.amount, big) - 78, who: Look = r.name.length > 36 ? { size: 13, bold: true, color: '#FFFFFF', width: room, lead: 1.4, most: 5 } : { size: 17, bold: true, color: '#FFFFFF', width: room, lead: 1.35 }
  const tall = Math.max(118, 62 + lines(r.name, who).out.length * who.size * who.lead! + lines(r.words, { size: 10, width: room }).out.length * 15)
  doc.save().roundedRect(L, y, W, tall, 11).clip()
  doc.rect(L, y, W, tall).fill(doc.linearGradient(L, y, R, y + tall).stop(0, c.navy_deep).stop(1, c.navy))
  for (let i = 0; i < 8; i++) doc.moveTo(L + 150, y + tall + 24 - i * 7).bezierCurveTo(L + 290, y + 8 - i * 9, L + 370, y + tall + 30 - i * 5, R + 20, y + 12 + i * 8).lineWidth(0.7).strokeColor(c.gold).strokeOpacity(0.34 - i * 0.03).stroke()
  doc.rect(L, y, 5, tall).fill(c.flame).restore()
  let inside = put('Received with thanks from', L + 28, y + 24, { size: 9.8, color: c.gold }) + 1
  inside = put(r.name, L + 28, inside, who) + 4
  put(r.words, L + 28, inside, { size: 10, color: '#FFFFFF', width: room })
  put('Amount', R - 26, y + 24, { size: 9.8, color: c.gold, align: 'right' }); put(r.amount, R - 26, y + 40, { ...big, align: 'right' })
  y += tall + 26

  // What is known about it
  for (const [k, v] of r.rows) { put(k, L, y, { size: 10.5, color: c.muted }); y = Math.max(y + 16, put(v, L + 170, y, { size: 10.5, bold: true, width: W - 170 })) + 7; doc.moveTo(L, y).lineTo(R, y).lineWidth(0.6).strokeOpacity(1).strokeColor('#DCE4E9').stroke(); y += 8 }
  y += 14
  // Foot; what stands above it has to fit
  const small: Look = { size: 8.6, color: c.muted, width: W, lead: 1.5 }, foot = 800 - lines(r.foot, small).out.length * 13, signed = !!(r.sign || r.sign_name), top = y
  if (r.text) { const look: Look = { size: 12, color: c.navy, width: signed ? 318 : W, lead: 1.6 }; while (look.size > 8.5 && lines(r.text, look).out.length * look.size * 1.6 > foot - 16 - top) look.size -= 0.5; put(r.text, L, top, look) }
  if (signed) {
    let s = Math.min(top + 6, foot - 100)
    if (r.sign) { doc.image(Buffer.from(r.sign, 'base64'), R - 150, s, { fit: [150, 54], align: 'right' }); s += 58 } else s += 40
    doc.moveTo(R - 160, s).lineTo(R, s).lineWidth(0.8).strokeColor(c.navy).stroke()
    put(r.sign_name || r.from, R, s + 5, { size: 10, bold: true, width: 160, align: 'right' })
  }

  doc.moveTo(L, foot - 10).lineTo(R, foot - 10).lineWidth(1.2).strokeColor(c.flame).stroke()
  put(r.contact.join('  |  '), L, put(r.foot, L, foot, small) + 1, { size: 9, bold: true, color: c.navy, width: W })
  if (r.sample) doc.save().rotate(-32, { origin: [297, 520] }).fillOpacity(0.09).font('latin-700').fontSize(120).fillColor(c.navy).text('SAMPLE', 52, 450, { lineBreak: false }).restore()
  doc.end()
  return done
}
