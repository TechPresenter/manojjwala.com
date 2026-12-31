import { Extension, mergeAttributes, Node, type Editor, type JSONContent, type NodeViewRenderer } from '@tiptap/core'
import type { Node as PMNode } from '@tiptap/pm/model'
import { NodeSelection, Plugin, PluginKey, TextSelection, type Transaction } from '@tiptap/pm/state'
import { ReplaceAroundStep } from '@tiptap/pm/transform'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import StarterKit from '@tiptap/starter-kit'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import { Table, TableCell, TableHeader, TableRow, TableView } from '@tiptap/extension-table'
import Subscript from '@tiptap/extension-subscript'
import Superscript from '@tiptap/extension-superscript'
import TextAlign from '@tiptap/extension-text-align'
import { BackgroundColor, Color, TextStyle } from '@tiptap/extension-text-style'
import { CharacterCount, Placeholder, Selection } from '@tiptap/extensions'
import { imageSize, sized, youtubeId } from '@/lib/media'

/* Everything here is saved as plain HTML with classes that start with "rt-". Html.php on the server lets exactly these through, and globals.css draws them, here and on the website. */

const pick = (el: HTMLElement, list: readonly string[], none: string, before = 'rt-') => list.find((x) => el.classList.contains(before + x)) ?? none
export const PLACES = ['left', 'center', 'right'] as const, BOXES = ['info', 'tip', 'warn', 'plain', 'dark'] as const, SPLITS = ['2', '3', '1-2', '2-1'] as const, LOOKS = ['lines', 'grid', 'stripes', 'plain'] as const
const wide = (el: HTMLElement) => { const n = parseFloat(el.style.width); return el.style.width.endsWith('%') && n >= 15 && n < 100 ? Math.round(n) : 100 }

declare module '@tiptap/core' {
  interface Commands<ReturnType> { rich: { /** Out of a caption or a button to the next line, so that something new does not take its place. */ leave: () => ReturnType; putParts: (parts: JSONContent[], at?: number) => ReturnType; putTable: (rows: number, cols: number) => ReturnType; putLine: () => ReturnType; setKind: (name: 'paragraph' | 'heading' | 'codeBlock', attrs?: Record<string, unknown>) => ReturnType; putFigure: (f: { src: string; alt?: string }) => ReturnType; putVideo: (src: string) => ReturnType; putBox: (kind: string) => ReturnType; putColumns: (split: string) => ReturnType; splitColumns: (split: string) => ReturnType; putButton: () => ReturnType; putMore: () => ReturnType; setLook: (look: string | null) => ReturnType; setGap: (gap: string | null) => ReturnType; setWord: (a: { font?: string | null; size?: number | null }) => ReturnType; takeApart: (name: string) => ReturnType; dropPart: (name: string) => ReturnType } }
}

/**
 * How a picture or film looks while editing: the same as on the website, with a handle at the side to pull it wider or
 * narrower. A click picks it, so that the tools above show what can be done with it.
 */
const mediaView = (draw: (node: PMNode) => HTMLElement): NodeViewRenderer => ({ node, editor, getPos }) => {
  let now = node
  const dom = document.createElement('figure'), stage = document.createElement('div'), contentDOM = document.createElement('figcaption'), grip = document.createElement('span')
  stage.className = 'rt-stage'; stage.contentEditable = 'false'; grip.className = 'rt-grip'; grip.title = 'Pull to change the width'
  const paint = () => {
    for (const c of [...dom.classList]) if (c.startsWith('rt-')) dom.classList.remove(c)
    dom.classList.add(...String(dress(now).class).split(' ')); dom.style.width = now.attrs.size < 100 ? `${now.attrs.size}%` : ''
  }
  const fill = () => stage.replaceChildren(draw(now), ...(editor.isEditable ? [grip] : []))
  const save = (size: number) => { const at = getPos(); if (at !== undefined) editor.view.dispatch(editor.state.tr.setNodeMarkup(at, undefined, { ...now.attrs, size })) }
  grip.addEventListener('pointerdown', (e) => {
    if (e.button) return
    e.preventDefault(); e.stopPropagation(); grip.setPointerCapture(e.pointerId)
    const box = dom.getBoundingClientRect(), all = dom.parentElement!.getBoundingClientRect().width || 1, both = (now.attrs.place ?? 'center') === 'center' ? 2 : 1, back = now.attrs.place === 'right' ? -1 : 1
    let size = now.attrs.size as number
    const move = (m: PointerEvent) => { const raw = Math.min(100, Math.max(15, (box.width + (m.clientX - e.clientX) * both * back) / all * 100)); size = [25, 33, 50, 67, 75, 100].find((x) => Math.abs(x - raw) < 1.6) ?? Math.round(raw); dom.style.width = `${size}%`; grip.dataset.size = `${size}%` }
    const end = () => { grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', end); grip.removeEventListener('pointercancel', end); delete grip.dataset.size; if (size !== now.attrs.size) save(size) }
    grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end)
  })
  stage.addEventListener('click', (e) => { e.preventDefault(); const at = getPos(); if (at !== undefined && editor.isEditable) { editor.commands.setNodeSelection(at); editor.view.focus() } })
  paint(); fill(); dom.append(stage, contentDOM)
  return {
    dom, contentDOM,
    update: (next) => { if (next.type !== now.type) return false; const same = next.attrs.src === now.attrs.src && next.attrs.alt === now.attrs.alt; now = next; paint(); if (!same) fill(); return true },
    selectNode: () => dom.classList.add('is-picked'), deselectNode: () => dom.classList.remove('is-picked'),
    stopEvent: (e) => grip.contains(e.target as globalThis.Node), ignoreMutation: (m) => m.type !== 'selection' && !contentDOM.contains(m.target),
  }
}
const isSound = (src: string) => /\.(mp3|m4a|ogg|wav)$/i.test(src)
const dress = (node: PMNode) => { const { size, place = 'center', src } = node.attrs, video = node.type.name === 'video'; return { class: `${video ? 'rt-video' : 'rt-figure'} rt-${place}${video && isSound(src) ? ' rt-sound' : ''}`, ...(size < 100 ? { style: `width:${size}%` } : {}) } }
const make = (tag: string, set: Record<string, string>) => { const el = document.createElement(tag); for (const [k, v] of Object.entries(set)) el.setAttribute(k, v); return el }
const caption = (el: HTMLElement | globalThis.Node) => (el as HTMLElement).querySelector<HTMLElement>('figcaption') ?? document.createElement('span')

/** A picture with its width, place and caption. Older texts have a bare <img>; it becomes a figure when the text is edited. */
const Figure = Node.create({
  name: 'figure', group: 'block', content: 'inline*', draggable: true, isolating: true,
  addAttributes: () => Object.fromEntries(Object.entries({ src: '', alt: '', size: 100, place: 'center', href: null }).map(([k, v]) => [k, { default: v, rendered: false }])),
  parseHTML() {
    const read = (el: HTMLElement, img: HTMLImageElement | null) => { const src = img?.getAttribute('src'); return !!src && { src, alt: img?.getAttribute('alt') ?? '', size: wide(el), place: pick(el, PLACES, 'center'), href: img?.closest('a')?.getAttribute('href') ?? null } }
    return [
      { tag: 'figure', priority: 60, getAttrs: (el) => !el.querySelector('table,video,audio') && !el.dataset.video && read(el, el.querySelector('img')), contentElement: caption },
      { tag: 'img[src]', getAttrs: (el) => read(el, el as HTMLImageElement) },
    ]
  },
  renderHTML({ node }) {
    const { src, alt, href } = node.attrs, img = ['img', { src, alt, loading: 'lazy', ...(imageSize(src) ?? {}) }] as const
    return ['figure', dress(node), href ? ['a', { href }, img] : img, ['figcaption', 0]]
  },
  addNodeView: () => mediaView((n) => make('img', { src: sized(n.attrs.src, 1200), alt: n.attrs.alt || '', draggable: 'false' })),
})

/** A film: YouTube and Vimeo by address, own films and sound from the library. The website loads the player only after a click. */
const Video = Node.create({
  name: 'video', group: 'block', content: 'inline*', draggable: true, isolating: true,
  addAttributes: () => Object.fromEntries(Object.entries({ src: '', size: 100, place: 'center' }).map(([k, v]) => [k, { default: v, rendered: false }])),
  parseHTML: () => [{ tag: 'figure[data-video]', priority: 70, getAttrs: (el) => !!el.dataset.video && { src: el.dataset.video, size: wide(el), place: pick(el, PLACES, 'center') }, contentElement: caption }],
  renderHTML({ node }) {
    const { src } = node.attrs, id = youtubeId(src), own = src.startsWith('/media/')
    return ['figure', { ...dress(node), 'data-video': src }, own ? [isSound(src) ? 'audio' : 'video', { src, controls: 'controls', preload: 'metadata' }] : ['a', { href: src, class: 'rt-play' }, ...(id ? [['img', { src: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, alt: 'वीडियो चलाएँ', loading: 'lazy' }] as const] : ['Video'])], ['figcaption', 0]]
  },
  addNodeView: () => mediaView((n) => {
    const src: string = n.attrs.src, id = youtubeId(src)
    if (src.startsWith('/media/')) return make(isSound(src) ? 'audio' : 'video', { src, controls: 'controls', preload: 'metadata' })
    const box = make('span', { class: 'rt-play' }); if (id) box.append(make('img', { src: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, alt: '', draggable: 'false' })); else box.append(src.replace(/^https?:\/\/(www\.)?/, '')); return box
  }),
})

const Box = Node.create({
  name: 'box', group: 'block', content: 'block+', defining: true,
  addAttributes: () => ({ kind: { default: 'info' } }),
  parseHTML: () => [{ tag: 'div.rt-box', getAttrs: (el) => ({ kind: pick(el, BOXES, 'info', 'rt-box-') }) }],
  renderHTML: ({ node }) => ['div', { class: `rt-box rt-box-${node.attrs.kind}` }, 0],
})

const Column = Node.create({ name: 'column', content: 'block+', isolating: true, parseHTML: () => [{ tag: 'div.rt-col' }], renderHTML: () => ['div', { class: 'rt-col' }, 0] })
const Columns = Node.create({
  name: 'columns', group: 'block', content: 'column{2,3}', isolating: true, defining: true,
  addAttributes: () => ({ split: { default: '2' } }),
  parseHTML: () => [{ tag: 'div.rt-cols', getAttrs: (el) => ({ split: pick(el, SPLITS, '2', 'rt-cols-') }) }],
  renderHTML: ({ node }) => ['div', { class: `rt-cols rt-cols-${node.attrs.split}` }, 0],
})

const ButtonLink = Node.create({
  name: 'buttonLink', group: 'block', content: 'text*', marks: '', draggable: true, isolating: true,
  addAttributes: () => ({ href: { default: '' }, look: { default: 'solid' }, place: { default: 'left' } }),
  parseHTML: () => [{ tag: 'div.rt-row', priority: 60, getAttrs: (el) => { const a = el.querySelector('a'); return !!a && { href: a.getAttribute('href') ?? '', look: a.classList.contains('rt-btn-line') ? 'line' : 'solid', place: pick(el, PLACES, 'left') } }, contentElement: 'a' }],
  renderHTML: ({ node }) => ['div', { class: `rt-row rt-${node.attrs.place}` }, ['a', { class: `rt-btn rt-btn-${node.attrs.look}`, href: node.attrs.href || '#' }, 0]],
})

/** A part that opens on a click. While editing it always stands open, so that both texts can be written. */
const plainView = (cls: string) => () => { const dom = document.createElement('div'); dom.className = cls; return { dom, contentDOM: dom } }
const More = Node.create({ name: 'more', group: 'block', content: 'moreTitle moreBody', isolating: true, defining: true, parseHTML: () => [{ tag: 'details' }], renderHTML: () => ['details', { class: 'rt-more' }, 0], addNodeView: () => plainView('rt-more') })
const MoreTitle = Node.create({ name: 'moreTitle', content: 'inline*', defining: true, parseHTML: () => [{ tag: 'summary' }], renderHTML: () => ['summary', {}, 0], addNodeView: () => plainView('rt-more-title') })
const MoreBody = Node.create({ name: 'moreBody', content: 'block+', defining: true, parseHTML: () => [{ tag: 'div.rt-more-body' }], renderHTML: () => ['div', { class: 'rt-more-body' }, 0] })

/** The part of this kind around the cursor, or the picked one itself. */
export function around(sel: { $from: import('@tiptap/pm/model').ResolvedPos; from: number }, name: string): { node: PMNode; at: number } | null {
  if (sel instanceof NodeSelection && sel.node.type.name === name) return { node: sel.node, at: sel.from }
  for (let d = sel.$from.depth; d > 0; d--) if (sel.$from.node(d).type.name === name) return { node: sel.$from.node(d), at: sel.$from.before(d) }
  return null
}
/** After something was put in, the cursor stands at the first place to write in it, not behind it. */
const into = (name: string) => ({ tr }: { tr: import('@tiptap/pm/state').Transaction }) => {
  let at = -1; tr.doc.nodesBetween(0, Math.min(tr.selection.to, tr.doc.content.size), (n, pos) => { if (n.type.name === name) at = pos; return true })
  if (at >= 0) { const inner = TextSelection.near(tr.doc.resolve(at + 1)); tr.setSelection(name === 'buttonLink' ? TextSelection.create(tr.doc, at + 1, at + 1 + tr.doc.nodeAt(at)!.content.size) : inner) }
  return true
}
export const isBlank = (n: PMNode) => n.childCount === 1 && n.firstChild!.type.name === 'paragraph' && n.firstChild!.content.size === 0
const p = (text = '') => ({ type: 'paragraph', ...(text ? { content: [{ type: 'text', text }] } : {}) })
/** These hold words, but they are no lines of the text: a heading made of them would lose the picture, the film or the address. */
const HOLDERS = ['figure', 'video', 'buttonLink']
const spoils = (tr: Transaction) => tr.steps.some((s, i) => { if (!(s instanceof ReplaceAroundStep) || s.gapFrom !== s.from + 1) return false; const n = tr.docs[i].nodeAt(s.from), to = s.slice.content.firstChild; return !!n && !!to && HOLDERS.includes(n.type.name) && to.type !== n.type })
const Rich = Extension.create({
  name: 'rich', priority: 1000,
  addProseMirrorPlugins: () => [new Plugin({ filterTransaction: (tr) => !spoils(tr) })],
  addKeyboardShortcuts: () => ({
    // Enter leads out of a caption or a button to the next line, and from the title of a part that opens into its text.
    Enter: ({ editor }) => {
      const { selection: s } = editor.state
      if (s instanceof NodeSelection ? s.node.isBlock : HOLDERS.includes(s.$from.parent.type.name)) return editor.chain().leave().scrollIntoView().run()
      if (s.$from.parent.type.name !== 'moreTitle') return false
      return editor.commands.command(({ tr }) => { tr.setSelection(TextSelection.near(tr.doc.resolve(tr.selection.$from.after() + 1))); return true })
    },
    'Mod-Alt-0': ({ editor }) => editor.commands.setKind('paragraph'), 'Mod-Alt-c': ({ editor }) => editor.commands.setKind('codeBlock'),
    'Mod-Alt-2': ({ editor }) => editor.commands.setKind('heading', { level: 2 }), 'Mod-Alt-3': ({ editor }) => editor.commands.setKind('heading', { level: 3 }), 'Mod-Alt-4': ({ editor }) => editor.commands.setKind('heading', { level: 4 }),
  }),
  addGlobalAttributes: () => [{ types: ['paragraph'], attributes: { look: { default: null, parseHTML: (el) => ['lead', 'small'].find((x) => el.classList.contains(`rt-${x}`)) ?? null, renderHTML: (a) => a.look ? { class: `rt-${a.look}` } : {} }, gap: { default: null, parseHTML: (el) => ['close', 'open'].find((x) => el.classList.contains(`rt-l-${x}`)) ?? null, renderHTML: (a) => a.gap ? { class: `rt-l-${a.gap}` } : {} } } }],
  addCommands: () => ({
    leave: () => ({ state, tr, dispatch }) => {
      const sel = tr.selection, $f = sel.$from; let after = -1
      if (sel instanceof NodeSelection) { if (sel.node.isBlock) after = sel.to }
      else for (let d = $f.depth; d > 0 && after < 0; d--) { const n = $f.node(d).type.name; if (HOLDERS.includes(n)) after = $f.after(d); else if (n === 'moreTitle') after = $f.after(d) + 1 }
      if (after < 0) return true
      let $at = tr.doc.resolve(after); const line = state.schema.nodes.paragraph
      while ($at.depth && !$at.parent.canReplaceWith($at.index(), $at.index(), line)) $at = tr.doc.resolve($at.after())
      if (dispatch) { if ($at.nodeAfter?.type !== line || $at.nodeAfter.content.size) tr.insert($at.pos, line.create()); tr.setSelection(TextSelection.create(tr.doc, $at.pos + 1)) }
      return true
    },
    // Only real lines change. Pictures, films and buttons between them stay what they are.
    setKind: (name, attrs = {}) => ({ state, tr, dispatch }) => {
      const at: number[] = [], start = tr.steps.length; for (const r of tr.selection.ranges) tr.doc.nodesBetween(r.$from.pos, r.$to.pos, (n, pos) => { if (['paragraph', 'heading', 'codeBlock'].includes(n.type.name)) at.push(pos) })
      if (dispatch) for (const x of at) { const pos = tr.mapping.slice(start).map(x); tr.setBlockType(pos + 1, pos + 1, state.schema.nodes[name], (old) => ({ textAlign: old.attrs.textAlign, ...attrs })) }
      return at.length > 0
    },
    putParts: (parts, at) => ({ chain }) => { const c = chain(); return (at === undefined ? c : c.command(({ tr }) => { tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(at, tr.doc.content.size)))); return true })).leave().insertContent([...parts, p()]).run() },
    putTable: (rows, cols) => ({ chain }) => chain().leave().insertTable({ rows, cols, withHeaderRow: true }).run(), putLine: () => ({ chain }) => chain().leave().setHorizontalRule().run(),
    putFigure: ({ src, alt = '' }) => ({ commands }) => commands.putParts([{ type: 'figure', attrs: { src, alt } }]),
    putVideo: (src) => ({ commands }) => commands.putParts([{ type: 'video', attrs: { src } }]),
    putBox: (kind) => ({ commands, editor }) => editor.isActive('box') ? commands.updateAttributes('box', { kind }) : commands.wrapIn('box', { kind }),
    putColumns: (split) => ({ chain }) => chain().leave().insertContent([{ type: 'columns', attrs: { split }, content: Array.from({ length: split === '3' ? 3 : 2 }, () => ({ type: 'column', content: [p()] })) }, p()]).command(into('columns')).run(),
    // From three columns to two, the text of the third goes to the end of the second. Nothing is lost.
    splitColumns: (split) => ({ state, tr, dispatch }) => {
      const spot = around(state.selection, 'columns')
      if (!spot) return false
      const want = split === '3' ? 3 : 2, cols: PMNode[] = []; spot.node.forEach((c) => cols.push(c))
      if (cols.length > want) { const last = cols.pop()!, two = cols.pop()!; cols.push(isBlank(last) ? two : two.copy(isBlank(two) ? last.content : two.content.append(last.content))) }
      else if (cols.length < want) cols.push(state.schema.nodes.column.create(null, state.schema.nodes.paragraph.create()))
      if (dispatch) { tr.replaceWith(spot.at, spot.at + spot.node.nodeSize, spot.node.type.create({ split }, cols)); tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(state.selection.from, tr.doc.content.size)))) }
      return true
    },
    // The frame goes, everything that was written in it stays.
    takeApart: (name) => ({ state, tr, dispatch }) => {
      const spot = around(state.selection, name)
      if (!spot) return false
      const parts: PMNode[] = [], add = (n: PMNode) => n.forEach((c) => { if (c.type.name === 'moreTitle') parts.push(state.schema.nodes.paragraph.create(null, c.content)); else if (c.type.name === 'column' || c.type.name === 'moreBody') add(c); else parts.push(c) })
      add(spot.node)
      if (dispatch) { tr.replaceWith(spot.at, spot.at + spot.node.nodeSize, parts); tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(spot.at + 1, tr.doc.content.size)))) }
      return true
    },
    dropPart: (name) => ({ state, tr, dispatch }) => {
      const spot = around(state.selection, name)
      if (spot && dispatch) { tr.delete(spot.at, spot.at + spot.node.nodeSize); tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(spot.at, tr.doc.content.size)))) }
      return !!spot
    },
    putButton: () => ({ chain }) => chain().leave().insertContent([{ type: 'buttonLink', attrs: { href: '' }, content: [{ type: 'text', text: 'और पढ़ें' }] }, p()]).command(into('buttonLink')).run(),
    putMore: () => ({ chain }) => chain().leave().insertContent([{ type: 'more', content: [{ type: 'moreTitle' }, { type: 'moreBody', content: [p()] }] }, p()]).command(into('more')).run(),
    setLook: (look) => ({ commands }) => commands.updateAttributes('paragraph', { look }), setGap: (gap) => ({ commands }) => commands.updateAttributes('paragraph', { gap }),
    setWord: (a) => ({ chain }) => chain().setMark('textStyle', a).removeEmptyTextStyle().run(),
  }),
})

const cell = { background: { default: null, parseHTML: (el: HTMLElement) => el.style.backgroundColor || null, renderHTML: (a: Record<string, unknown>) => a.background ? { style: `background-color:${a.background}` } : {} } }
class LookView extends TableView { constructor(...a: ConstructorParameters<typeof TableView>) { super(...a); this.dress(a[0]) } update(node: PMNode) { const ok = super.update(node); if (ok) this.dress(node); return ok } dress(node: PMNode) { this.table.className = `rt-t rt-t-${node.attrs.look}` } }
/** Font and size of single words, kept as classes. Without this rule a span that has only classes would be lost. */
const Word = TextStyle.extend({
  parseHTML() { return [...(this.parent?.() ?? []), { tag: 'span[class*="rt-"]:not([style])', consuming: false }] },
  addAttributes: () => ({
    font: { default: null, parseHTML: (el) => el.className.match(/(?:^|\s)rt-f-([a-z0-9-]+)/)?.[1] ?? null, renderHTML: (a) => a.font ? { class: `rt-f-${a.font}` } : {} },
    size: { default: null, parseHTML: (el) => Number(el.className.match(/(?:^|\s)rt-s-(\d+)/)?.[1]) || null, renderHTML: (a) => a.size ? { class: `rt-s-${a.size}` } : {} },
  }),
})
type Finds = { list: { from: number; to: number }[]; now: number }
const FOUND = new PluginKey<Finds>('found')
/** Paints the words that "Find" has found. */
const Found = Extension.create({
  name: 'found',
  addProseMirrorPlugins: () => [new Plugin({ key: FOUND, state: { init: (): Finds => ({ list: [], now: 0 }), apply: (tr, old: Finds): Finds => tr.getMeta(FOUND) ?? (tr.docChanged ? { ...old, list: old.list.map((x) => ({ from: tr.mapping.map(x.from), to: tr.mapping.map(x.to) })) } : old) }, props: { decorations: (state) => { const f = FOUND.getState(state); return f?.list.length ? DecorationSet.create(state.doc, f.list.map((x, i) => Decoration.inline(x.from, x.to, { class: i === f.now ? 'rt-found rt-found-now' : 'rt-found' }))) : null } } })],
})
export const showFound = (editor: Editor, list: { from: number; to: number }[], now = 0) => editor.view.dispatch(editor.state.tr.setMeta(FOUND, { list, now }).setMeta('addToHistory', false))

const RichTable = Table.extend({ addAttributes() { return { ...this.parent?.(), look: { default: 'lines', parseHTML: (el) => pick(el, LOOKS, 'lines', 'rt-t-'), renderHTML: (a) => ({ class: `rt-t rt-t-${a.look}` }) } } } })
const Tasks = TaskList.extend({ renderHTML: ({ HTMLAttributes }) => ['ul', mergeAttributes(HTMLAttributes, { 'data-type': 'taskList', class: 'rt-tasks' }), 0] })
const Task = TaskItem.extend({ renderHTML: ({ node, HTMLAttributes }) => ['li', mergeAttributes(HTMLAttributes, { 'data-type': 'taskItem', 'data-checked': String(node.attrs.checked) }), ['div', 0]] }).configure({ nested: true })

export const extensions = (hint: string) => [
  StarterKit.configure({ heading: { levels: [2, 3, 4] }, link: { openOnClick: false, protocols: ['mailto', 'tel', 'upi'], HTMLAttributes: { target: null, rel: null } }, dropcursor: { color: '#FE8007', width: 3 } }),
  Subscript, Superscript, Word, Color, BackgroundColor, Found, Selection.configure({ className: 'rt-chosen' }), TextAlign.configure({ types: ['heading', 'paragraph'] }),
  RichTable.configure({ View: LookView, resizable: true, cellMinWidth: 60, handleWidth: 6 }), TableRow, TableHeader.extend({ addAttributes() { return { ...this.parent?.(), ...cell } } }), TableCell.extend({ addAttributes() { return { ...this.parent?.(), ...cell } } }),
  Tasks, Task, Figure, Video, Box, Columns, Column, ButtonLink, More, MoreTitle, MoreBody, Rich, CharacterCount,
  Placeholder.configure({ includeChildren: true, showOnlyCurrent: false, placeholder: ({ node, editor }) => node.type.name === 'moreTitle' ? 'Title that is always seen' : node.type.name === 'figure' || node.type.name === 'video' ? 'Caption' : node.type.name === 'buttonLink' ? 'Words on the button' : node.type.name === 'paragraph' && isBlank(editor.state.doc) ? hint : '' }),
]

/** Text from Word, Google Docs or other websites comes with fonts and colours of its own. The structure stays, the looks go. */
export function tidyPaste(html: string, onLost: (n: number) => void = () => {}) {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  // Word names pictures by a place on the writer's own disk, other websites by an address that this website does not open. Only own pictures and those that carry their file along can stay.
  const lost = [...doc.querySelectorAll('img')].filter((x) => { const src = (x.getAttribute('src') ?? '').replace(`${location.origin}/media/`, '/media/'); if (src.startsWith('/media/')) x.setAttribute('src', src); return !/^(data:image\/|\/media\/)/i.test(src) && !x.closest('.rt-play') })
  lost.forEach((x) => x.remove()); if (lost.length) onLost(lost.length)
  if (html.includes('data-pm-slice')) return lost.length ? doc.body.innerHTML : html
  doc.querySelectorAll('meta,style,script,title,link,o\\:p').forEach((e) => e.remove())
  doc.querySelectorAll<HTMLElement>('[style],[class],[bgcolor],[width]').forEach((e) => {
    const { fontWeight: w, fontStyle: i, textDecoration: u, textAlign: a } = e.style, whole = /^(P|H[1-6]|DIV|TD|TH|LI|TABLE|TR|TBODY)$/.test(e.tagName)
    // Google Docs writes bold as a style, and wraps everything in <b style="font-weight:normal">.
    if (e.tagName === 'B' && w === 'normal') { e.replaceWith(...e.childNodes); return }
    e.removeAttribute('style'); e.removeAttribute('bgcolor'); e.removeAttribute('width'); if (![...e.classList].some((c) => c.startsWith('rt-'))) e.removeAttribute('class')
    if (a && a !== 'start' && a !== 'left' && /^(P|H[1-6])$/.test(e.tagName)) e.style.textAlign = a
    if (!whole) for (const [on, tag] of [[w === 'bold' || Number(w) >= 600, 'strong'], [i === 'italic', 'em'], [/underline/.test(u) && e.tagName !== 'A', 'u']] as const) if (on) { const x = doc.createElement(tag); x.append(...e.childNodes); e.append(x) }
  })
  doc.querySelectorAll('h1').forEach((h) => { const x = doc.createElement('h2'); x.append(...h.childNodes); h.replaceWith(x) })
  return doc.body.innerHTML
}

/** Pasted pictures often carry their whole file in the address. They go to the media library; the text keeps the address there. */
export async function storePasted(editor: Editor, save: (file: File) => Promise<string | null>): Promise<number> {
  let gone = 0
  const each = (f: (node: PMNode, at: number) => void) => editor.state.doc.descendants((n, at) => { if (n.type.name === 'figure' && String(n.attrs.src).startsWith('data:')) f(n, at) })
  const all = new Set<string>(); each((n) => { all.add(n.attrs.src) })
  for (const src of all) {
    const m = src.match(/^data:(image\/(png|jpe?g|webp|gif|avif));base64,(.+)$/is)
    let url: string | null = null
    try { if (m) url = await save(new File([Uint8Array.from(atob(m[3].replace(/\s/g, '')), (c) => c.charCodeAt(0))], `picture.${m[2].replace('jpeg', 'jpg')}`, { type: m[1] })) } catch { url = null }
    if (editor.isDestroyed) return gone
    const tr = editor.state.tr, at: number[] = []; each((n, p) => { if (n.attrs.src === src) at.push(p) })
    for (const p of at.reverse()) { const n = tr.doc.nodeAt(p); if (!n) continue; if (url) tr.setNodeMarkup(p, undefined, { ...n.attrs, src: url }); else { gone++; tr.delete(p, p + n.nodeSize) } }
    if (tr.docChanged) editor.view.dispatch(tr)
  }
  return gone
}

/** Places in the text where the words stand. A word may run over bold and plain parts. */
export function findAll(editor: Editor, words: string): { from: number; to: number }[] {
  const out: { from: number; to: number }[] = [], want = words.toLocaleLowerCase()
  if (!want) return out
  editor.state.doc.descendants((node, pos) => {
    if (!node.isTextblock) return true
    // Things that are no text count as one sign, so the places stay right.
    const text = node.textBetween(0, node.content.size, undefined, '￼').toLocaleLowerCase()
    if (text.length === node.content.size) for (let i = text.indexOf(want); i >= 0; i = text.indexOf(want, i + want.length)) out.push({ from: pos + 1 + i, to: pos + 1 + i + want.length })
    return false
  })
  return out
}
