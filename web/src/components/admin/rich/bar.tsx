'use client'
import { useState, type ReactNode } from 'react'
import { useEditorState, type Editor } from '@tiptap/react'
import { moveTableColumn, moveTableRow, selectedRect } from '@tiptap/pm/tables'
import { ALargeSmall, AlignCenter, AlignJustify, AlignLeft, AlignRight, Baseline, Bold, ChevronDown, Code, CodeXml, Columns2, Ellipsis, Eraser, Highlighter, Image as Picture, Italic, Link2, List, ListChecks, ListOrdered, ListCollapse, Maximize2, MessageSquareText, Minimize2, Minus, MousePointerClick, Music, Omega, PaintBucket, Plus, Quote, Redo2, Search, Strikethrough, Subscript, Superscript, Table2, Trash2, Underline, Undo2, Unlink, Video, type LucideIcon } from 'lucide-react'
import { embedUrl } from '@/lib/media'
import { TEXT_FONTS, TEXT_SIZES } from '@/lib/rich'
import { ownFontKey } from '@/lib/theme'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger, Popover, PopoverContent, PopoverTrigger, Tip } from '@/components/ui/overlay'
import { useSite } from '../canvas'
import { BOXES, LOOKS, PLACES, SPLITS } from './nodes'

const PARTS: Record<string, string> = { table: 'Table', figure: 'Picture', video: 'Video', columns: 'Columns', box: 'Box', buttonLink: 'Button', more: 'Opens on click' }
export const BOX_NAMES: Record<(typeof BOXES)[number], string> = { info: 'Note (blue)', tip: 'Good to know (green)', warn: 'Take care (orange)', plain: 'Plain frame', dark: 'Dark, stands out' }
export const SPLIT_NAMES: Record<(typeof SPLITS)[number], string> = { '2': 'Two, same width', '3': 'Three, same width', '1-2': 'Narrow and wide', '2-1': 'Wide and narrow' }
const LOOK_NAMES: Record<(typeof LOOKS)[number], string> = { lines: 'Lines between the rows', grid: 'Lines around every cell', stripes: 'Every second row tinted', plain: 'No lines' }
const STYLES = { p: 'Text', lead: 'Large opening text', small: 'Small text', h2: 'Heading', h3: 'Small heading', h4: 'Smallest heading', quote: 'Quotation', code: 'Plain block' }
const SIGNS = '। ॥ ॐ ऽ ₹ “ ” ‘ ’ — – … • ★ ✓ → ← ↑ ↓ © ® ™ ° × ÷ ± ½ ¼ ¾ ² ³ § ¶ † « » ☎ ✉ ♥ ♦ ☀ ✦'.split(' ')

const tool = 'grid size-8 shrink-0 cursor-pointer place-items-center rounded-md outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-35 aria-pressed:bg-[#dbe7fb] aria-pressed:text-[#123a7a] data-[state=open]:bg-accent'
const word = 'inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2 text-[13px] whitespace-nowrap outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-35 aria-pressed:bg-[#dbe7fb] aria-pressed:text-[#123a7a] data-[state=open]:bg-accent [&>svg]:size-4 [&>svg]:text-muted-foreground'
/** The mouse must not take the cursor out of the text. */
const hold = { type: 'button' as const, onMouseDown: (e: { preventDefault: () => void }) => e.preventDefault() }
const Tool = ({ icon: I, label, on, onClick, disabled }: { icon: LucideIcon; label: string; on?: boolean; onClick: () => void; disabled?: boolean }) => <Tip label={label}><button {...hold} aria-label={label} aria-pressed={on} disabled={disabled} onClick={onClick} className={tool}><I className="size-4" /></button></Tip>
/** When a small window closes, the cursor is back in the text, unless the writer has clicked somewhere else. */
export const backTo = (editor: Editor) => { setTimeout(() => { if (!editor.isDestroyed && (!document.activeElement || document.activeElement === document.body)) editor.view.focus() }, 60) }
const home = (editor: Editor) => (e: Event) => { e.preventDefault(); backTo(editor) }
const Gap = () => <span className="mx-1 h-5 w-px shrink-0 bg-border" aria-hidden />
/** A list that opens below a button. When it closes, the cursor is back in the text. */
function Pick({ label, title, children, editor, wide, className }: { label: ReactNode; title: string; children: ReactNode; editor: Editor; wide?: string; className?: string }) {
  return <Menu modal={false}><MenuTrigger asChild><button {...hold} title={title} aria-label={title} className={cn(word, className)}>{label}<ChevronDown className="ml-auto !size-3.5" aria-hidden /></button></MenuTrigger><MenuContent align="start" className={cn('max-h-[min(24rem,var(--radix-dropdown-menu-content-available-height))] overflow-y-auto', wide)} onCloseAutoFocus={(e) => { e.preventDefault(); editor.view.focus() }}>{children}</MenuContent></Menu>
}
const Group = ({ children }: { children: ReactNode }) => <p className="px-2.5 pt-2 pb-1 text-[12px] font-semibold text-muted-foreground">{children}</p>

const COLOURS = ['#00204C', '#14233B', '#56637A', '#9AA5B5', '#FE8007', '#A14D00', '#D9A441', '#B42318', '#C2185B', '#6B3FA0', '#1F5FBF', '#0D7C86', '#1E7B45', '#5B6B1F', '#7A4B2A', '#FFFFFF']
const TINTS = ['#FFF3B0', '#FFE0C2', '#FFD5D2', '#FBD9EA', '#E6DCF7', '#DBE7FB', '#D3F0F2', '#D8F0DF', '#ECEFD2', '#F0E4D8', '#FEF7E8', '#E9EDF3', '#C6CFDC', '#00204C', '#FE8007', '#FFFFFF']
const hex = (c?: string | null) => { const m = c?.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/); return m ? `#${m.slice(1, 4).map((n) => Number(n).toString(16).padStart(2, '0')).join('')}`.toUpperCase() : c?.toUpperCase() ?? '' }
/** `still`: the browser's colour window is open. The cursor must stay there, or the window would close at once. */
export function Colour({ editor, icon: I, label, value, list, none, onPick, text }: { editor: Editor; icon: LucideIcon; label: string; value?: string | null; list: string[]; none: string; onPick: (c: string | null, still?: boolean) => void; text?: string }) {
  const [open, setOpen] = useState(false), now = hex(value)
  return <Popover open={open} onOpenChange={setOpen}><Tip label={label}><PopoverTrigger asChild><button {...hold} aria-label={label} className={text ? word : tool}><span className="grid justify-items-center"><I className="size-4" /><span className="mt-px h-[3px] w-4 rounded-full border border-black/10" style={{ background: now || 'transparent' }} /></span>{text}</button></PopoverTrigger></Tip>
    <PopoverContent className="w-60" align="start" onCloseAutoFocus={home(editor)}>
      <p className="mb-2 text-[13px] font-medium">{label}</p>
      <div className="grid grid-cols-8 gap-1.5">{list.map((c) => <button key={c} {...hold} aria-label={c} aria-pressed={now === c} title={c} onClick={() => { onPick(c); setOpen(false) }} className="size-6 cursor-pointer rounded-md border border-black/15 outline-none hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring aria-pressed:ring-2 aria-pressed:ring-ring aria-pressed:ring-offset-1" style={{ background: c }} />)}</div>
      <div className="mt-3 flex items-center justify-between gap-2"><label className="flex cursor-pointer items-center gap-2 text-[13px]"><input type="color" value={/^#[0-9A-F]{6}$/.test(now) ? now : '#00204C'} onChange={(e) => onPick(e.target.value, true)} className="size-7 cursor-pointer rounded border bg-transparent p-0.5" />Other colour</label><Button size="sm" variant="ghost" onClick={() => { onPick(null); setOpen(false) }}>{none}</Button></div>
    </PopoverContent></Popover>
}
/** An address in a small window: for links, films and buttons. */
function Address({ value, blank, onSave, onDrop, hint, check, done = 'Set' }: { value: string; blank?: boolean; onSave: (url: string, blank: boolean) => void; onDrop?: () => void; hint: string; check?: (v: string) => string; done?: string }) {
  const [v, setV] = useState(value), [tab, setTab] = useState(!!blank), [bad, setBad] = useState('')
  const save = () => { const t = v.trim(); if (!t) return onDrop?.(); const url = /^(https?:|mailto:|tel:|upi:\/\/|\/|#|\{[a-z_]+\})/i.test(t) ? t : /^[^\s@]+@[^\s@]+\.\w+$/.test(t) ? `mailto:${t}` : /^\+?[\d\s-]{8,}$/.test(t) ? `tel:${t.replace(/[\s-]/g, '')}` : `https://${t}`, wrong = check?.(url); if (wrong) setBad(wrong); else onSave(url, tab) }
  return <div className="space-y-2.5"><Input autoFocus value={v} aria-label="Address" aria-invalid={!!bad || undefined} placeholder={hint} onChange={(e) => { setV(e.target.value); setBad('') }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); save() } }} />{bad && <p role="alert" className="text-[13px] text-destructive">{bad}</p>}
    {blank !== undefined && <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={tab} onChange={(e) => setTab(e.target.checked)} className="size-4 accent-[#00204C]" />Open in a new tab</label>}
    <div className="flex gap-2"><Button size="sm" onClick={save} disabled={!v.trim()}>{done}</Button>{onDrop && value && <Button size="sm" variant="ghost" onClick={onDrop}><Unlink />Remove</Button>}</div></div>
}
export const film = (url: string) => embedUrl(url) ? '' : 'Only YouTube, Vimeo and Spotify addresses can be shown here. Other films: upload them to the library.'

/** Rows and columns are chosen by moving over the squares, as in a word processor. */
function TableSize({ onPick }: { onPick: (rows: number, cols: number) => void }) {
  const [at, setAt] = useState<[number, number]>([3, 3])
  return <div><p className="mb-2 text-[13px] font-medium" aria-live="polite">{at[0]} rows × {at[1]} columns</p>
    <div className="grid w-fit grid-cols-8 gap-1" role="grid" aria-label="Size of the table">{Array.from({ length: 64 }, (_, i) => { const r = Math.floor(i / 8) + 1, c = i % 8 + 1; return <button key={i} type="button" tabIndex={r === at[0] && c === at[1] ? 0 : -1} aria-label={`${r} rows, ${c} columns`} ref={(el) => { if (el && r === at[0] && c === at[1] && el.parentElement?.contains(document.activeElement)) el.focus() }} onPointerEnter={() => setAt([r, c])} onClick={() => onPick(r, c)}
      onKeyDown={(e) => { const d = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[e.key]; if (d) { e.preventDefault(); setAt([Math.min(8, Math.max(1, at[0] + d[0])), Math.min(8, Math.max(1, at[1] + d[1]))]) } }} className={cn('size-6 cursor-pointer rounded-[4px] border outline-none focus-visible:ring-2 focus-visible:ring-ring', r <= at[0] && c <= at[1] ? 'border-[#1F5FBF] bg-[#dbe7fb]' : 'border-input bg-card')} /> })}</div></div>
}

export type Ask = 'picture' | 'swap' | 'film' | 'sound' | null
export type BarProps = { editor: Editor; compact?: boolean; full: boolean; onFull: () => void; onFind: () => void; onCode: () => void; link: boolean; setLink: (on: boolean) => void }

export function Bar({ editor, compact, full, onFull, onFind, onCode, link, setLink }: BarProps) {
  const [all, setAll] = useState(!compact), site = useSite(), own = site?.theme.custom_fonts ?? []
  const s = useEditorState({ editor, selector: ({ editor: e }) => {
    const on = (n: string, a?: Record<string, unknown>) => e.isActive(n, a), para = e.getAttributes('paragraph'), text = e.getAttributes('textStyle')
    return { b: on('bold'), i: on('italic'), u: on('underline'), s: on('strike'), sub: on('subscript'), sup: on('superscript'), ul: on('bulletList'), ol: on('orderedList'), tasks: on('taskList'), a: on('link'), code: on('code'),
      style: on('heading', { level: 2 }) ? 'h2' : on('heading', { level: 3 }) ? 'h3' : on('heading', { level: 4 }) ? 'h4' : on('codeBlock') ? 'code' : on('blockquote') ? 'quote' : para.look ?? 'p', gap: para.gap ?? '',
      align: ['center', 'right', 'justify'].find((x) => e.isActive({ textAlign: x })) ?? 'left', font: text.font ?? '', size: text.size ?? 0, color: text.color ?? '', back: text.backgroundColor ?? '', undo: e.can().undo(), redo: e.can().redo() }
  } })
  const go = () => editor.chain().focus()
  const style = (k: string) => {
    const plain = () => { let c = go(); if (s.style === 'quote') c = c.unsetBlockquote(); return c.setKind('paragraph').setLook(null) }
    if (k === 'p') plain().run(); else if (k === 'lead' || k === 'small') plain().setLook(k).run(); else if (k === 'quote') { if (s.style !== 'quote') plain().setBlockquote().run() } else if (k === 'code') { if (s.style !== 'code') plain().setKind('codeBlock').run() } else plain().setKind('heading', { level: Number(k[1]) }).run()
  }
  const size = (step: number) => { const at = s.size || 16, next = step > 0 ? TEXT_SIZES.find((x) => x > at) : [...TEXT_SIZES].reverse().find((x) => x < at); if (next) go().setWord({ size: next === 16 ? null : next }).run() }
  const fontName = s.font === 'heading' ? 'Heading font' : s.font ? TEXT_FONTS[s.font]?.name ?? own.find((f) => ownFontKey(f.name) === s.font)?.name ?? s.font : 'Text font'
  const font = (key: string | null, name: string) => <MenuItem key={key ?? '-'} aria-checked={(key ?? '') === s.font} className={cn('justify-between gap-6', (key ?? '') === s.font && 'bg-accent')} onSelect={() => go().setWord({ font: key }).run()}><span className={cn('text-[15px]', key && `rt-f-${key}`)}>{name}</span><span className={cn('text-[15px] text-muted-foreground', key ? `rt-f-${key}` : '')} lang="hi">हिन्दी</span></MenuItem>
  return (
    <div role="toolbar" aria-label="Tools for the text" className="flex flex-wrap items-center gap-0.5 p-1">
      <Pick editor={editor} title="Kind of text" className="w-34 border" label={<span className="truncate">{STYLES[s.style as keyof typeof STYLES]}</span>}>{Object.entries(STYLES).map(([k, l]) => <MenuItem key={k} onSelect={() => style(k)} className={cn(k === s.style && 'bg-accent', k === 'h2' && 'text-[19px] font-semibold', k === 'h3' && 'text-[17px] font-semibold', k === 'h4' && 'text-[15px] font-semibold', k === 'lead' && 'text-[17px]', k === 'small' && 'text-[12.5px]', k === 'quote' && 'border-l-[3px] border-ring', k === 'code' && 'font-mono')}>{l}</MenuItem>)}</Pick>
      {all && <><Pick editor={editor} title="Font" wide="w-72" className="w-36 border" label={<span className="truncate">{fontName}</span>}>{font(null, 'Text font of the website')}{font('heading', 'Heading font of the website')}{own.length > 0 && <Group>Your own fonts</Group>}{own.map((f) => font(ownFontKey(f.name), f.name))}{[...new Set(Object.values(TEXT_FONTS).map((f) => f.group))].map((g) => <div key={g}><Group>{g}</Group>{Object.entries(TEXT_FONTS).filter(([, f]) => f.group === g).map(([k, f]) => font(k, f.name))}</div>)}</Pick>
        <span className="flex shrink-0 items-center rounded-md border"><Tip label="Smaller letters"><button {...hold} aria-label="Smaller letters" className={cn(tool, 'h-[30px] w-6')} onClick={() => size(-1)}><Minus className="size-3.5" /></button></Tip>
          <Menu modal={false}><MenuTrigger asChild><button {...hold} aria-label="Size of the letters" title="Size of the letters" className="h-[30px] w-8 cursor-pointer text-[13px] tabular-nums outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">{s.size || 16}</button></MenuTrigger><MenuContent align="center" className="max-h-80 min-w-24 overflow-y-auto" onCloseAutoFocus={(e) => { e.preventDefault(); editor.view.focus() }}>{TEXT_SIZES.map((n) => <MenuItem key={n} className={cn('justify-between', n === (s.size || 16) && 'bg-accent')} onSelect={() => go().setWord({ size: n === 16 ? null : n }).run()}>{n}{n === 16 && <span className="text-xs text-muted-foreground">usual</span>}</MenuItem>)}</MenuContent></Menu>
          <Tip label="Larger letters"><button {...hold} aria-label="Larger letters" className={cn(tool, 'h-[30px] w-6')} onClick={() => size(1)}><Plus className="size-3.5" /></button></Tip></span></>}
      <Tool icon={Bold} label="Bold (Ctrl+B)" on={s.b} onClick={() => go().toggleBold().run()} /><Tool icon={Italic} label="Italic (Ctrl+I)" on={s.i} onClick={() => go().toggleItalic().run()} /><Tool icon={Underline} label="Underline (Ctrl+U)" on={s.u} onClick={() => go().toggleUnderline().run()} />{all && <Tool icon={Strikethrough} label="Strike out" on={s.s} onClick={() => go().toggleStrike().run()} />}
      <Colour editor={editor} icon={Baseline} label="Colour of the letters" value={s.color} list={COLOURS} none="Usual colour" onPick={(c, still) => { const on = still ? editor.chain() : go(); (c ? on.setColor(c) : on.unsetColor()).run() }} />
      {all && <Colour editor={editor} icon={Highlighter} label="Colour behind the letters" value={s.back} list={TINTS} none="No colour" onPick={(c, still) => { const on = still ? editor.chain() : go(); (c ? on.setBackgroundColor(c) : on.unsetBackgroundColor()).run() }} />}
      <Popover open={link} onOpenChange={setLink}><Tip label="Link (Ctrl+K)"><PopoverTrigger asChild><button {...hold} aria-label="Link" aria-pressed={s.a} className={tool}><Link2 className="size-4" /></button></PopoverTrigger></Tip><PopoverContent align="start" onCloseAutoFocus={home(editor)}>{link && <Address value={editor.getAttributes('link').href ?? ''} blank={editor.getAttributes('link').target === '_blank'} hint="https://…, /books, email or phone" onDrop={() => { go().extendMarkRange('link').unsetLink().run(); setLink(false) }}
        onSave={(href, blank) => { const a = { href, target: blank ? '_blank' : null }; if (editor.state.selection.empty && !s.a) go().insertContent({ type: 'text', text: href.replace(/^(mailto|tel):/, ''), marks: [{ type: 'link', attrs: a }] }).run(); else go().extendMarkRange('link').setLink(a).run(); setLink(false) }} />}</PopoverContent></Popover>
      <Gap />
      {all ? ([['left', AlignLeft, 'To the left'], ['center', AlignCenter, 'In the middle'], ['right', AlignRight, 'To the right'], ['justify', AlignJustify, 'Even on both sides']] as const).map(([k, I, l]) => <Tool key={k} icon={I} label={l} on={s.align === k} onClick={() => (k === 'left' ? go().unsetTextAlign() : go().setTextAlign(k)).run()} />) : null}
      <Tool icon={List} label="Bullet list" on={s.ul} onClick={() => go().toggleBulletList().run()} /><Tool icon={ListOrdered} label="Numbered list" on={s.ol} onClick={() => go().toggleOrderedList().run()} />
      {all && <><Tool icon={ListChecks} label="List to tick off" on={s.tasks} onClick={() => go().toggleTaskList().run()} />
        <Pick editor={editor} title="More for the letters and lines" label={<ALargeSmall />}>
          {([['Raised letters, as in 2²', Superscript, s.sup, () => go().toggleSuperscript().run()], ['Lowered letters, as in H₂O', Subscript, s.sub, () => go().toggleSubscript().run()], ['Typewriter letters', Code, s.code, () => go().toggleCode().run()]] as const).map(([l, I, on, f]) => <MenuItem key={l} className={cn(on && 'bg-accent')} onSelect={f}><I />{l}</MenuItem>)}
          <MenuSeparator /><Group>Space between the lines</Group>{([['close', 'Close together'], ['', 'As usual'], ['open', 'Far apart']] as const).map(([k, l]) => <MenuItem key={k} className={cn(s.gap === k && 'bg-accent')} onSelect={() => go().setGap(k || null).run()}>{l}</MenuItem>)}
        </Pick>
        <Tool icon={Eraser} label="Take off all looks" onClick={() => go().unsetAllMarks().setLook(null).setGap(null).unsetTextAlign().run()} /></>}
      {compact && <Tool icon={Ellipsis} label={all ? 'Fewer tools' : 'More tools'} on={all} onClick={() => setAll(!all)} />}
      <span className="flex-1" />
      <Tool icon={Undo2} label="Undo (Ctrl+Z)" disabled={!s.undo} onClick={() => go().undo().run()} /><Tool icon={Redo2} label="Redo (Ctrl+Y)" disabled={!s.redo} onClick={() => go().redo().run()} />
      {all && <><Tool icon={Search} label="Find and replace (Ctrl+F)" onClick={onFind} /><Tool icon={CodeXml} label="HTML of the text" onClick={onCode} /></>}
      <Tool icon={full ? Minimize2 : Maximize2} label={full ? 'Back to the form (Esc)' : 'Whole screen'} onClick={onFull} />
    </div>
  )
}

/** The second line: what can be put in, or the tools for the part in which the cursor stands. */
export function Second({ editor, onAsk }: { editor: Editor; onAsk: (what: Ask) => void }) {
  const s = useEditorState({ editor, selector: ({ editor: e }) => {
    const { selection: sel } = e.state, path: string[] = []
    for (let d = 1; d <= sel.$from.depth; d++) { const n = sel.$from.node(d).type.name; if (PARTS[n]) path.push(n) }
    const picked = 'node' in sel ? (sel.node as { type: { name: string } }).type.name : ''; if (PARTS[picked]) path.push(picked)
    return { path: path.join(' '), merge: e.can().mergeCells(), split: e.can().splitCell() }
  } })
  const path = s.path ? s.path.split(' ') : [], [chosen, setChosen] = useState<{ path: string; tab: string } | null>(null), tab = chosen?.path === s.path ? chosen.tab : path.at(-1) ?? ''
  return <div className="flex min-h-10 flex-wrap items-center gap-0.5 border-t p-1">
    {path.length > 0 && <><div className="flex shrink-0 rounded-md bg-muted p-0.5" role="group" aria-label="Tools for">{['', ...path].map((k, i) => <button key={i} {...hold} aria-pressed={tab === k} onClick={() => setChosen({ path: s.path, tab: k })} className="h-7 cursor-pointer rounded-[5px] px-2 text-[13px] whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-card aria-pressed:font-semibold aria-pressed:shadow-sm">{k ? PARTS[k] : 'Insert'}</button>)}</div><Gap /></>}
    {!tab ? <Insert editor={editor} onAsk={onAsk} /> : tab === 'table' ? <TableTools editor={editor} merge={s.merge} split={s.split} /> : tab === 'figure' || tab === 'video' ? <MediaTools editor={editor} name={tab} onAsk={onAsk} /> : <FrameTools editor={editor} name={tab} />}
  </div>
}
/** In a narrow form only the signs are left; the names stay as hints. */
const Name = ({ children }: { children: string }) => <span className="@max-[42rem]/rich:sr-only">{children}</span>
function Insert({ editor, onAsk }: { editor: Editor; onAsk: (what: Ask) => void }) {
  const go = () => editor.chain().focus(), [table, setTable] = useState(false), [url, setUrl] = useState(false), [signs, setSigns] = useState(false), inTable = editor.isActive('table')
  return <>
    <Popover open={table} onOpenChange={setTable}><PopoverTrigger asChild><button {...hold} title="Table" disabled={inTable} className={word}><Table2 /><Name>Table</Name></button></PopoverTrigger><PopoverContent align="start" className="w-fit" onCloseAutoFocus={home(editor)}><TableSize onPick={(rows, cols) => { setTable(false); go().putTable(rows, cols).run() }} /></PopoverContent></Popover>
    <button {...hold} title="Picture" className={word} onClick={() => onAsk('picture')}><Picture /><Name>Picture</Name></button>
    <Popover open={url} onOpenChange={setUrl}><PopoverTrigger asChild><button {...hold} title="Video" className={word}><Video /><Name>Video</Name></button></PopoverTrigger><PopoverContent align="start" className="w-80" onCloseAutoFocus={home(editor)}><Address value="" hint="YouTube, Vimeo or Spotify address" check={film} done="Put in" onSave={(v) => { setUrl(false); go().putVideo(v).run() }} /><p className="mt-3 border-t pt-3"><Button size="sm" variant="outline" onClick={() => { setUrl(false); onAsk('film') }}>Own video from the library</Button></p></PopoverContent></Popover>
    <button {...hold} title="Sound" className={word} onClick={() => onAsk('sound')}><Music /><Name>Sound</Name></button>
    <Pick editor={editor} title="Columns" label={<><Columns2 /><Name>Columns</Name></>}>{SPLITS.map((k) => <MenuItem key={k} onSelect={() => go().putColumns(k).run()}><SplitSign split={k} />{SPLIT_NAMES[k]}</MenuItem>)}</Pick>
    <Pick editor={editor} title="Box" label={<><MessageSquareText /><Name>Box</Name></>}>{BOXES.map((k) => <MenuItem key={k} onSelect={() => go().putBox(k).run()}><span className={`rt-box rt-box-${k} !m-0 !size-5 !rounded !p-0`} />{BOX_NAMES[k]}</MenuItem>)}</Pick>
    <button {...hold} title="Button" className={word} onClick={() => go().putButton().run()}><MousePointerClick /><Name>Button</Name></button>
    <button {...hold} title="A part that opens on click" className={word} onClick={() => go().putMore().run()}><ListCollapse /><Name>Opens on click</Name></button>
    <button {...hold} title="Line" className={word} onClick={() => go().putLine().run()}><Minus /><Name>Line</Name></button>
    <button {...hold} title="Quotation" className={word} onClick={() => go().toggleBlockquote().run()}><Quote /><Name>Quotation</Name></button>
    <Popover open={signs} onOpenChange={setSigns}><PopoverTrigger asChild><button {...hold} title="Signs" className={word}><Omega /><Name>Signs</Name></button></PopoverTrigger><PopoverContent align="end" className="w-76" onCloseAutoFocus={home(editor)}><div className="grid grid-cols-8 gap-1">{SIGNS.map((c) => <button key={c} {...hold} className="grid h-8 cursor-pointer place-items-center rounded-md border text-[17px] outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring" onClick={() => go().insertContent(c).run()}>{c}</button>)}</div></PopoverContent></Popover>
  </>
}
export const SplitSign = ({ split }: { split: string }) => <span className="flex h-4 w-6 shrink-0 gap-0.5" aria-hidden>{({ '2': [1, 1], '3': [1, 1, 1], '1-2': [1, 2], '2-1': [2, 1] }[split] ?? []).map((n, i) => <span key={i} className="rounded-[2px] bg-[#8fa3bf]" style={{ flex: n }} />)}</span>

function TableTools({ editor, merge, split }: { editor: Editor; merge: boolean; split: boolean }) {
  const go = () => editor.chain().focus(), a = editor.getAttributes('table'), cell = editor.isActive('tableHeader') ? editor.getAttributes('tableHeader') : editor.getAttributes('tableCell')
  const place = () => { try { return selectedRect(editor.state) } catch { return null } }
  const shift = (row: boolean, by: number) => { const r = place(); if (!r) return; const from = row ? r.top : r.left, to = from + by; if (to < 0 || to >= (row ? r.map.height : r.map.width)) return; (row ? moveTableRow : moveTableColumn)({ from, to })(editor.state, editor.view.dispatch); editor.view.focus() }
  return <>
    <Pick editor={editor} title="Row" label="Row"><MenuItem onSelect={() => go().addRowBefore().run()}>Add a row above</MenuItem><MenuItem onSelect={() => go().addRowAfter().run()}>Add a row below</MenuItem><MenuItem onSelect={() => shift(true, -1)}>Move the row up</MenuItem><MenuItem onSelect={() => shift(true, 1)}>Move the row down</MenuItem><MenuSeparator /><MenuItem destructive onSelect={() => go().deleteRow().run()}>Delete the row</MenuItem></Pick>
    <Pick editor={editor} title="Column" label="Column"><MenuItem onSelect={() => go().addColumnBefore().run()}>Add a column on the left</MenuItem><MenuItem onSelect={() => go().addColumnAfter().run()}>Add a column on the right</MenuItem><MenuItem onSelect={() => shift(false, -1)}>Move the column left</MenuItem><MenuItem onSelect={() => shift(false, 1)}>Move the column right</MenuItem><MenuSeparator /><MenuItem destructive onSelect={() => go().deleteColumn().run()}>Delete the column</MenuItem></Pick>
    <Pick editor={editor} title="Heading cells" label="Headings"><MenuItem onSelect={() => go().toggleHeaderRow().run()}>First row on or off</MenuItem><MenuItem onSelect={() => go().toggleHeaderColumn().run()}>First column on or off</MenuItem><MenuItem onSelect={() => go().toggleHeaderCell().run()}>Only this cell</MenuItem></Pick>
    <button {...hold} className={word} disabled={!merge} title="First pull the mouse over the cells" onClick={() => go().mergeCells().run()}>Join cells</button>
    <button {...hold} className={word} disabled={!split} onClick={() => go().splitCell().run()}>Split cell</button>
    <Colour editor={editor} icon={PaintBucket} label="Colour of the cells" text="Cells" value={cell.background} list={TINTS} none="No colour" onPick={(c, still) => (still ? editor.chain() : go()).setCellAttribute('background', c).run()} />
    <Pick editor={editor} title="Look of the table" label="Look">{LOOKS.map((k) => <MenuItem key={k} className={cn(a.look === k && 'bg-accent')} onSelect={() => go().updateAttributes('table', { look: k }).run()}>{LOOK_NAMES[k]}</MenuItem>)}</Pick>
    <Gap /><button {...hold} className={cn(word, 'text-destructive [&>svg]:text-destructive')} onClick={() => go().deleteTable().run()}><Trash2 />Delete table</button>
  </>
}
function MediaTools({ editor, name, onAsk }: { editor: Editor; name: 'figure' | 'video'; onAsk: (w: Ask) => void }) {
  const go = () => editor.chain().focus(), a = editor.getAttributes(name), [alt, setAlt] = useState<string | null>(null), [href, setHref] = useState(false), set = (v: Record<string, unknown>) => go().updateAttributes(name, v).run()
  return <>
    {([['left', AlignLeft, 'On the left, text beside it'], ['center', AlignCenter, 'In the middle'], ['right', AlignRight, 'On the right, text beside it']] as const).map(([k, I, l]) => <Tool key={k} icon={I} label={l} on={a.place === k} onClick={() => set({ place: k as (typeof PLACES)[number], ...(k !== 'center' && a.size > 67 ? { size: 50 } : {}) })} />)}
    <Pick editor={editor} title="Width" label={`${a.size ?? 100}%`}>{[25, 33, 50, 67, 75, 100].map((n) => <MenuItem key={n} className={cn(a.size === n && 'bg-accent')} onSelect={() => set({ size: n })}>{n}%{n === 100 && ' (whole width)'}</MenuItem>)}</Pick>
    {name === 'figure' && <><Gap />
      <Popover open={alt !== null} onOpenChange={(o) => setAlt(o ? a.alt ?? '' : null)}><PopoverTrigger asChild><button {...hold} className={cn(word, !a.alt && 'text-[#8a4b00]')}>{a.alt ? 'Description' : 'Add a description'}</button></PopoverTrigger><PopoverContent align="start" className="w-80" onCloseAutoFocus={home(editor)}><label className="text-[13px] font-medium">What the picture shows<Input autoFocus lang="hi" className="mt-1.5" value={alt ?? ''} maxLength={250} onChange={(e) => setAlt(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); set({ alt }); setAlt(null) } }} /></label><p className="mt-1.5 text-[12.5px] text-muted-foreground">For Google, and for people who listen to the page.</p><Button size="sm" className="mt-2.5" onClick={() => { set({ alt }); setAlt(null) }}>Set</Button></PopoverContent></Popover>
      <Popover open={href} onOpenChange={setHref}><PopoverTrigger asChild><button {...hold} aria-pressed={!!a.href} className={word}><Link2 />Link</button></PopoverTrigger><PopoverContent align="start" onCloseAutoFocus={home(editor)}><Address value={a.href ?? ''} hint="Where a click on the picture leads" onSave={(v) => { set({ href: v }); setHref(false) }} onDrop={() => { set({ href: null }); setHref(false) }} /></PopoverContent></Popover>
      <button {...hold} className={word} onClick={() => onAsk('swap')}><Picture />Other picture</button></>}
    <Gap /><button {...hold} className={cn(word, 'text-destructive [&>svg]:text-destructive')} onClick={() => go().dropPart(name).run()}><Trash2 />Delete</button>
  </>
}
function FrameTools({ editor, name }: { editor: Editor; name: string }) {
  const go = () => editor.chain().focus(), a = editor.getAttributes(name), [url, setUrl] = useState(false)
  return <>
    {name === 'box' && <Pick editor={editor} title="Kind of box" label={BOX_NAMES[a.kind as keyof typeof BOX_NAMES] ?? 'Box'}>{BOXES.map((k) => <MenuItem key={k} className={cn(a.kind === k && 'bg-accent')} onSelect={() => go().updateAttributes('box', { kind: k }).run()}><span className={`rt-box rt-box-${k} !m-0 !size-5 !rounded !p-0`} />{BOX_NAMES[k]}</MenuItem>)}</Pick>}
    {name === 'columns' && <Pick editor={editor} title="Widths of the columns" label={SPLIT_NAMES[a.split as keyof typeof SPLIT_NAMES] ?? 'Columns'}>{SPLITS.map((k) => <MenuItem key={k} className={cn(a.split === k && 'bg-accent')} onSelect={() => go().splitColumns(k).run()}><SplitSign split={k} />{SPLIT_NAMES[k]}</MenuItem>)}</Pick>}
    {name === 'buttonLink' && <><Popover open={url} onOpenChange={setUrl}><PopoverTrigger asChild><button {...hold} className={cn(word, !a.href && 'text-[#8a4b00]')}><Link2 />{a.href ? <span className="max-w-52 truncate">{a.href}</span> : 'Say where it leads'}</button></PopoverTrigger><PopoverContent align="start" onCloseAutoFocus={home(editor)}><Address value={a.href ?? ''} hint="https://…, /books, email or phone" onSave={(v) => { go().updateAttributes(name, { href: v }).run(); setUrl(false) }} /></PopoverContent></Popover>
      <Pick editor={editor} title="Look of the button" label={a.look === 'line' ? 'Only a frame' : 'Filled'}><MenuItem onSelect={() => go().updateAttributes(name, { look: 'solid' }).run()}>Filled</MenuItem><MenuItem onSelect={() => go().updateAttributes(name, { look: 'line' }).run()}>Only a frame</MenuItem></Pick>
      {([['left', AlignLeft, 'On the left'], ['center', AlignCenter, 'In the middle'], ['right', AlignRight, 'On the right']] as const).map(([k, I, l]) => <Tool key={k} icon={I} label={l} on={a.place === k} onClick={() => go().updateAttributes(name, { place: k }).run()} />)}</>}
    {name !== 'buttonLink' && <><Gap /><button {...hold} className={word} title="The frame goes, the text stays" onClick={() => go().takeApart(name).run()}>Keep only the text</button></>}
    <Gap /><button {...hold} className={cn(word, 'text-destructive [&>svg]:text-destructive')} onClick={() => go().dropPart(name).run()}><Trash2 />Delete</button>
  </>
}
