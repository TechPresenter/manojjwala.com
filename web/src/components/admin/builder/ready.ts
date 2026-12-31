import type { Block, BlockStyle, Props } from '@/lib/types'
import { BLOCKS } from '@/components/blocks/registry'

export type Draft = Pick<Block, 'type' | 'props' | 'style' | 'children'>
export type Ready = { key: string; name: string; text: string; group: 'Openings' | 'Your content' | 'Text' | 'Invitations' | 'Small pieces'; blocks: Draft[] }
/** One block with its standard settings, changed where needed. */
export const make = (type: string, props: Props = {}, style: BlockStyle = {}, children?: Block[]): Draft => ({ type, props: { ...structuredClone(BLOCKS[type].defaults), ...props }, style: { ...BLOCKS[type].style, ...style }, ...(children ? { children } : {}) })
let n = 0
const cell = (...blocks: Draft[]): Block => ({ id: `r${++n}`, type: 'column', props: {}, children: blocks.map((b) => ({ id: `r${++n}`, ...b })) })
const H = 'यहाँ शीर्षक लिखें', T = 'यहाँ एक-दो वाक्य में बात लिखें।', P = '<p>यहाँ अपना लेख लिखें। चित्र, सूची और लिंक भी जोड़े जा सकते हैं।</p>'
const more = { label: 'और पढ़ें', url: '/about', style: 'flame' as const }, second = { label: 'संपर्क', url: '/contact', style: 'outline' as const }

/** Ready-made sections. Their words only show where text goes; books, articles and events come from the library. */
export const READY: Ready[] = [
  { key: 'open-globe', group: 'Openings', name: 'Night blue with arch', text: 'Large headline, word by word', blocks: [make('hero', { layout: 'center', kicker: 'छोटा शीर्षक', title: H, text: T, buttons: [more, second] }, { x: { back: { kind: 'gradient', from: 'navy', to: 'deep', shape: 'radial' }, bottom: { shape: 'ogee', height: 90, color: 'paper' }, move: { text: 'words', scroll: 'drift' } } })] },
  { key: 'open-side', group: 'Openings', name: 'Portrait beside text', text: 'With the pointed arch', blocks: [make('hero', { kicker: 'छोटा शीर्षक', title: H, text: T, buttons: [more] }, { x: { move: { text: 'blur' } } })] },
  { key: 'open-light', group: 'Openings', name: 'Light opening', text: 'Paper, dots and a marked word', blocks: [make('heading', { kicker: 'छोटा शीर्षक', title: H, text: T, size: 'display', tag: 'h1' }, { align: 'center', x: { back: { kind: 'pattern', pattern: 'dots', color: 'cream', ink: 'gold', size: 30, strength: 45 }, dev: { d: { pt: 130, pb: 130 }, m: { pt: 72, pb: 72 } }, bottom: { shape: 'curve', height: 60, color: 'paper' }, move: { enter: 'up', text: 'mark' } } })] },
  { key: 'open-slides', group: 'Openings', name: 'Banner slider', text: 'Uses the banners you publish', blocks: [make('slider', { source: 'banners', height: 'large' })] },

  { key: 'art-lead', group: 'Your content', name: 'Lead story and list', text: 'Newest articles, one large', blocks: [make('collection', { kicker: 'लेख', title: 'ताज़ा लेख', resource: 'articles', layout: 'editorial', limit: 5, link_label: 'सभी लेख', link_url: '/articles' }, { x: { move: { enter: 'up', what: 'content' } } })] },
  { key: 'art-cards', group: 'Your content', name: 'Articles as cards', text: 'Three cards that rise in turn', blocks: [make('collection', { kicker: 'लेख', title: 'ताज़ा लेख', resource: 'articles', layout: 'grid', columns: 3, limit: 3, link_label: 'सभी लेख', link_url: '/articles' }, { bg: 'cream', x: { item: { color: 'white', pad: 20, radius: 10, shadow: 'md' }, move: { enter: 'up', what: 'each', gap: 0.14, hover: 'lift' } } })] },
  { key: 'books-dark', group: 'Your content', name: 'Books on navy', text: 'Covers that turn in', blocks: [make('books', { layout: 'grid', limit: 4, title: 'पुस्तकें', kicker: 'पढ़िए', link_label: 'सभी पुस्तकें' }, { bg: 'navy', x: { back: { kind: 'pattern', pattern: 'rings', color: 'navy', ink: 'gold', size: 46, strength: 14 }, move: { enter: 'turn', what: 'each' } } })] },
  { key: 'photos', group: 'Your content', name: 'Photo wall', text: 'Pictures get colour under the mouse', blocks: [make('gallery', { kicker: 'चित्र', title: 'चित्र-दीर्घा', limit: 8, link_label: 'सभी चित्र', link_url: '/gallery' }, { x: { move: { enter: 'zoom', what: 'each', gap: 0.07, hover: 'color' } } })] },
  { key: 'voices', group: 'Your content', name: 'What readers say', text: 'On cream, with scallops', blocks: [make('testimonials', { kicker: 'पाठक', title: 'पाठकों की राय', limit: 3 }, { x: { top: { shape: 'scallop', height: 26, color: 'paper' }, bottom: { shape: 'scallop', height: 26, color: 'paper' }, move: { enter: 'fade' } } })] },
  { key: 'happenings', group: 'Your content', name: 'Events', text: 'With large dates', blocks: [make('collection', { kicker: 'कार्यक्रम', title: 'व्याख्यान और आयोजन', resource: 'events', layout: 'feature', limit: 3, link_label: 'सभी कार्यक्रम', link_url: '/events' }, { x: { move: { enter: 'left', what: 'each' } } })] },

  { key: 'story', group: 'Text', name: 'Picture and story', text: 'Framed picture that turns a little', blocks: [make('imageText', { kicker: 'छोटा शीर्षक', title: H, html: P, shape: 'frame', buttons: [more] }, { x: { move: { enter: 'up', scroll: 'turn', force: 35 } } })] },
  { key: 'two-texts', group: 'Text', name: 'Two columns', text: 'Heading left, text right', blocks: [make('columns', { layout: '1-2', gap: 'lg' }, {}, [cell(make('heading', { kicker: 'छोटा शीर्षक', title: H }, { pad: 'none' })), cell(make('richText', { html: P + P }, { pad: 'none' }))])] },
  { key: 'pillars', group: 'Text', name: 'Three thoughts', text: 'Cards with an orange edge', blocks: [make('cards', { kicker: 'छोटा शीर्षक', title: H, items: [{ icon: 'Feather', title: 'पहली बात', text: T, url: '' }, { icon: 'BookOpen', title: 'दूसरी बात', text: T, url: '' }, { icon: 'Mic', title: 'तीसरी बात', text: T, url: '' }] }, { x: { item: { color: 'cream', pad: 26, radius: 12 }, move: { enter: 'up', what: 'each', hover: 'lift' } } })] },
  { key: 'path', group: 'Text', name: 'Steps in a row', text: 'Numbered stages', blocks: [make('steps', { kicker: 'छोटा शीर्षक', title: H, items: ['पहला चरण', 'दूसरा चरण', 'तीसरा चरण'].map((title) => ({ icon: '', title, text: T })) }, { x: { move: { enter: 'right', what: 'each', gap: 0.2 } } })] },
  { key: 'big-quote', group: 'Text', name: 'Large quotation', text: 'Words fall into place', blocks: [make('quote', { quote: 'यहाँ उद्धरण लिखें।', name: 'नाम', role: 'स्रोत' }, { x: { back: { kind: 'gradient', from: 'deep', via: 'navy', to: 'deep', angle: 120 }, dev: { d: { pt: 130, pb: 130 } }, move: { enter: 'blur' } } })] },
  { key: 'fold', group: 'Text', name: 'Questions to open', text: 'Your published questions', blocks: [make('faq', { kicker: 'प्रश्न', title: 'सामान्य प्रश्न', topic: '' }, { width: 'narrow', x: { move: { enter: 'up' } } })] },

  { key: 'donate', group: 'Invitations', name: 'Ask for support', text: 'Glowing band with a pulse', blocks: [make('cta', { kicker: 'सहयोग', title: H, text: T }, { align: 'center', x: { back: { kind: 'gradient', from: 'flame', to: 'gold', angle: 120 }, btn: { color: 'deep', ink: 'cream' }, accent: 'deep', box: { inset: 24, radius: 22, shadow: 'lg' }, dev: { d: { mt: 60, mb: 60 } }, move: { enter: 'pop', what: 'all', loop: 'pulse' } } })] },
  { key: 'letter', group: 'Invitations', name: 'Newsletter card', text: 'A box of its own, ruled like paper', blocks: [make('newsletter', { title: 'नए लेख ईमेल से पाएँ', text: T }, { x: { back: { kind: 'pattern', pattern: 'ruled', color: 'cream', ink: 'navy', size: 34, strength: 12 }, box: { inset: 24, radius: 18, line: 2, line_color: 'gold' }, dev: { d: { mt: 48, mb: 48 } }, move: { enter: 'zoom', what: 'all' } } })] },
  { key: 'until', group: 'Invitations', name: 'Countdown', text: 'To an event or a new book', blocks: [make('countdown', { title: H, text: T, buttons: [more] }, { x: { top: { shape: 'peak', height: 60, color: 'paper' }, bottom: { shape: 'peak', height: 60, color: 'paper' }, move: { enter: 'fade', text: 'words' } } })] },
  { key: 'write', group: 'Invitations', name: 'Write to us', text: 'Address and form', blocks: [make('contact', { title: 'संपर्क करें' }, { bg: 'cream' })] },

  { key: 'numbers', group: 'Small pieces', name: 'Figures that count up', text: 'Enter your own figures', blocks: [make('stats', { count: true, items: ['पहला तथ्य', 'दूसरा तथ्य', 'तीसरा तथ्य', 'चौथा तथ्य'].map((label) => ({ value: '0', label })) }, { bg: 'navy' })] },
  { key: 'press', group: 'Small pieces', name: 'Logos in a row', text: 'Newspapers or publishers', blocks: [make('logos', { moving: true })] },
  { key: 'follow', group: 'Small pieces', name: 'Social links', text: 'With names', blocks: [make('social', { title: 'जुड़िए', labels: true }, { align: 'center' })] },
  { key: 'line', group: 'Small pieces', name: 'Line with the nib', text: 'Between two sections', blocks: [make('divider')] },
]
const pick = (...keys: string[]) => keys.flatMap((k) => READY.find((r) => r.key === k)!.blocks)
/** Whole pages to start from. */
export const READY_PAGES: { key: string; name: string; text: string; blocks: Draft[] }[] = [
  { key: 'landing', name: 'Landing page', text: 'For one book, one appeal or one campaign', blocks: pick('open-globe', 'pillars', 'story', 'voices', 'donate') },
  { key: 'book', name: 'Book launch', text: 'Countdown, story, reviews and other books', blocks: pick('until', 'story', 'big-quote', 'voices', 'books-dark') },
  { key: 'topic', name: 'Topic page', text: 'Everything about one theme', blocks: pick('open-light', 'art-lead', 'two-texts', 'photos', 'letter') },
  { key: 'event', name: 'Event page', text: 'Programme, place and contact', blocks: [make('pageHeader', { kicker: 'कार्यक्रम', title: H, text: T }), ...pick('until', 'path', 'photos'), make('map', { kicker: 'स्थान', title: 'कैसे पहुँचें' }), ...pick('write')] },
  { key: 'plain', name: 'Text page', text: 'Heading, text and questions', blocks: [make('pageHeader', { title: H, text: T }), make('richText', { html: P + P }, { width: 'narrow' }), ...pick('fold')] },
]
/** The same blocks with ids, as they are stored. */
export const withIds = (list: Draft[], mark = 'x'): Block[] => list.map((b, i) => ({ ...b, id: `${mark}${i}`, ...(b.children ? { children: b.children.map((c, j) => ({ ...c, id: `${mark}${i}c${j}`, children: withIds(c.children ?? [], `${mark}${i}c${j}b`) })) } : {}) }))
