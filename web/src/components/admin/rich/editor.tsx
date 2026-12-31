'use client'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react'
import { AlertTriangle, ChevronDown, ChevronUp, Columns2, Columns3, Heading2, Heading3, Image as Picture, Info, Lightbulb, List, ListChecks, ListCollapse, ListOrdered, Minus, MousePointerClick, Music, Quote, Table2, Video, X, type LucideIcon } from 'lucide-react'
import { fail, useCan } from '@/lib/admin'
import { embedUrl } from '@/lib/media'
import { fontRule, TEXT_FONTS } from '@/lib/rich'
import { ownFontCss } from '@/lib/theme'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/input'
import { Dialog, DialogContent } from '@/components/ui/overlay'
import { useSite } from '../canvas'
import { toast } from 'sonner'
import { MediaDialog, upload } from '../media'
import { backTo, Bar, Second, type Ask } from './bar'
import { extensions, findAll, isBlank, showFound, storePasted, tidyPaste } from './nodes'

const HINT = 'Write here. A “/” at the start of a line opens tables, pictures, videos and more.'
/** The empty line that always stands at the end while editing is not part of the text. */
const out = (e: Editor) => isBlank(e.state.doc) ? '' : wideGaps(e.getHTML().replace(/(<p><\/p>)+$/, ''))
/** A browser shows several spaces as one. Those typed on purpose, as in a poem, are written so that they stay. */
function wideGaps(html: string) {
  if (!/ {2}|(?:<br>|<(?:p|h[2-4]|summary|figcaption)\b[^>]*>) /.test(html)) return html
  let first = true
  return html.replace(/<pre\b[\s\S]*?<\/pre>|(<[^>]*>)|([^<]+)/g, (all, tag?: string, text?: string) => {
    if (tag) { if (/^<\/?(p|h[2-4]|br|li|div|td|th|summary|figcaption|blockquote)\b/.test(tag)) first = true; return tag }
    if (!text) return all
    const t = text.replace(/ {2,}|^ /g, (run, at: number) => at === 0 && first ? '&nbsp;'.repeat(run.length) : ` ${'&nbsp;'.repeat(run.length - 1)}`); first = false; return t
  })
}
const leftOut = (n: number) => { toast.warning(n === 1 ? 'One picture could not be pasted along. Please add it with “Picture”.' : `${n} pictures could not be pasted along. Please add them with “Picture”.`) }
/** All fonts are described once per page; the browser fetches a file only when letters in it are on the screen. */
function FontRules() {
  const theme = useSite()?.theme, css = useMemo(() => Object.keys(TEXT_FONTS).map(fontRule).join('') + (theme ? ownFontCss(theme) : ''), [theme])
  return <style dangerouslySetInnerHTML={{ __html: css.replace(/<\//g, '<\\/') }} />
}

export function RichText({ value, onChange, disabled, label, compact }: { value?: string | null; onChange: (html: string) => void; disabled?: boolean; label: string; compact?: boolean }) {
  const [full, setFull] = useState(false), [ask, setAsk] = useState<Ask>(null), [find, setFind] = useState(false), [code, setCode] = useState(false), [link, setLink] = useState(false), can = useCan(), mayUpload = can('media.edit')
  const keysRef = useRef<((e: KeyboardEvent) => boolean) | null>(null), seen = useRef<string | null>(null), given = useRef(value ?? ''), box = useRef<HTMLDivElement>(null)
  const send = useCallback(async (editor: Editor, files: File[], at?: number) => {
    try { const list = (await upload(files)).filter((f) => f.kind === 'image'); if (list.length && !editor.isDestroyed) { const parts = list.map((f) => ({ type: 'figure', attrs: { src: f.url, alt: f.alt ?? '' } })); editor.chain().focus().putParts(parts, at).run() } } catch (e) { fail(e) }
  }, [])
  const live = useRef<Editor | null>(null)
  const editor = useEditor({
    immediatelyRender: false, editable: !disabled, extensions: useMemo(() => extensions(compact ? 'Write here …' : HINT), [compact]), content: value ?? '',
    editorProps: {
      attributes: { class: cn('prose-admin px-4 py-3', compact && '!min-h-28 !text-[15px]'), 'aria-label': label, role: 'textbox', 'aria-multiline': 'true', lang: 'hi' },
      transformPastedHTML: (html) => tidyPaste(html, leftOut),
      handleKeyDown: (_, e) => {
        if (keysRef.current?.(e)) return true
        const mod = e.ctrlKey || e.metaKey
        if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); e.stopPropagation(); setLink(true); return true }
        if (mod && e.key.toLowerCase() === 'f') { e.preventDefault(); setFind(true); return true }
        return false
      },
      // Pictures from the clipboard or the desktop go to the media library first.
      handlePaste: (_, e) => {
        const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith('image/')), plain = e.clipboardData?.getData('text/plain').trim() ?? ''
        if (files.length && mayUpload && !e.clipboardData?.getData('text/html').includes('<table') && live.current) { e.preventDefault(); void send(live.current, files); return true }
        // Pictures inside a copied text: after the text is in, they are uploaded one by one.
        if (/<img[^>]+src=["']?data:/i.test(e.clipboardData?.getData('text/html') ?? '')) setTimeout(() => { if (live.current) void storePasted(live.current, async (f) => { if (!mayUpload) return null; const [x] = await upload([f]).catch((err) => { fail(err); return [] }); return x?.url ?? null }).then((n) => { if (n) leftOut(n) }) })
        // The address of a film alone in an empty line becomes the film.
        const sel = live.current?.state.selection
        if (live.current && sel?.empty && !sel.$from.parent.content.size && sel.$from.parent.type.name === 'paragraph' && /^https?:\/\/\S+$/.test(plain) && embedUrl(plain)) { e.preventDefault(); live.current.chain().focus().putVideo(plain).run(); return true }
        return false
      },
      handleDrop: (view, e, _slice, moved) => {
        const files = moved ? [] : [...(e.dataTransfer?.files ?? [])].filter((f) => f.type.startsWith('image/'))
        if (!files.length || !mayUpload || !live.current) return false
        e.preventDefault(); e.stopPropagation(); void send(live.current, files, view.posAtCoords({ left: e.clientX, top: e.clientY })?.pos); return true
      },
    },
    onCreate: ({ editor: e }) => { live.current = e; seen.current = out(e) },
    // Only a real change counts: an old text is not "unsaved" because somebody clicked into it.
    onUpdate: ({ editor: e }) => { const html = out(e); if (html === seen.current) return; seen.current = html; given.current = html; onChange(html) },
  })
  useEffect(() => { editor?.setEditable(!disabled, false) }, [editor, disabled])
  useEffect(() => {
    // Something else than the writer changed the text: an earlier version, or the form put back.
    if (!editor || editor.isDestroyed || (value ?? '') === given.current || (editor.isFocused && value)) return
    given.current = value ?? ''; editor.commands.setContent(value ?? '', { emitUpdate: false }); seen.current = out(editor)
  }, [editor, value])
  useEffect(() => {
    if (!full) return
    // Before the text sees the key: there, Esc would pick the part around the cursor. Open lists and "Find" close first.
    const key = (e: KeyboardEvent) => { if (e.key !== 'Escape' || document.querySelector('[data-radix-popper-content-wrapper],[role=dialog],[data-slash]') || (e.target as Element).closest?.('[role=search]')) return; e.preventDefault(); e.stopPropagation(); setFull(false); setTimeout(() => editor?.view.focus(), 60) }
    window.addEventListener('keydown', key, true); document.documentElement.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', key, true); document.documentElement.style.overflow = '' }
  }, [full, editor])
  if (!editor) return <div className={cn('rounded-md border border-input bg-card', compact ? 'h-44' : 'h-80')} aria-busy />
  const body = (
    <div data-rich className={cn('@container/rich flex min-w-0 flex-col bg-card', full ? 'h-full' : 'rounded-md border border-input focus-within:ring-[3px] focus-within:ring-ring/40')}>
      {!disabled && <div className={cn('z-10 border-b bg-card', !full && 'rounded-t-md')}>
        <Bar editor={editor} compact={compact} full={full} onFull={() => { setFull(!full); setTimeout(() => editor.view.focus(), 60) }} onFind={() => setFind(!find)} onCode={() => setCode(true)} link={link} setLink={setLink} />
        <Second editor={editor} onAsk={setAsk} />
        {find && <Find editor={editor} onClose={() => { setFind(false); editor.view.focus() }} />}
      </div>}
      {/* The corner at the lower right makes the field taller. The first pull lifts the usual limit. */}
      <div ref={box} onPointerDown={(e) => { const el = e.currentTarget, r = el.getBoundingClientRect(); if (e.target === el && r.right - e.clientX < 20 && r.bottom - e.clientY < 20) { el.style.height = `${el.offsetHeight}px`; el.style.maxHeight = 'none' } }} className={cn('min-h-0 overflow-y-auto', full ? 'flex-1' : cn('min-h-28 resize-y', compact ? 'max-h-80' : 'max-h-[34rem]'))}>
        <div className={cn(full && 'mx-auto max-w-[54rem] py-6')}><EditorContent editor={editor} /></div>
      </div>
      {!disabled && <Foot editor={editor} full={full} compact={compact} />}
      {!disabled && <Slash editor={editor} keysRef={keysRef} onAsk={setAsk} />}
    </div>
  )
  return <><FontRules />
    {full ? <><div className="grid h-40 place-items-center rounded-md border border-dashed text-sm text-muted-foreground">Open on the whole screen</div>{createPortal(<div className="admin fixed inset-0 z-[60]" role="group" aria-label={`${label}, whole screen`}>{body}</div>, document.body)}</> : body}
    {ask && <MediaDialog kind={ask === 'film' ? 'video' : ask === 'sound' ? 'audio' : 'image'} multiple={ask === 'picture'} onClose={() => { setAsk(null); backTo(editor) }} onChoose={(list) => {
      const go = editor.chain().focus()
      if (ask === 'swap') { if (list[0]) go.updateAttributes('figure', { src: list[0].url, alt: list[0].alt ?? '' }).run() }
      else if (ask === 'picture') go.putParts(list.map((f) => ({ type: 'figure', attrs: { src: f.url, alt: f.alt ?? '' }, ...(f.caption ? { content: [{ type: 'text', text: f.caption }] } : {}) }))).run()
      else if (list[0]) go.putVideo(list[0].url).run()
    }} />}
    {code && <Source html={out(editor)} onClose={() => { setCode(false); backTo(editor) }} onSave={(html) => { editor.commands.setContent(html, { emitUpdate: true }); setCode(false) }} />}
  </>
}

function Foot({ editor, full, compact }: { editor: Editor; full: boolean; compact?: boolean }) {
  const n = useEditorState({ editor, selector: ({ editor: e }) => ({ words: e.storage.characterCount.words() as number, chosen: e.state.selection.empty ? 0 : e.state.doc.textBetween(e.state.selection.from, e.state.selection.to, ' ').split(/\s+/).filter(Boolean).length }) }), nf = new Intl.NumberFormat('en-IN')
  return <p className="flex shrink-0 flex-wrap gap-x-4 border-t px-3 py-1.5 text-[12.5px] text-muted-foreground"><span>{n.chosen ? `${nf.format(n.chosen)} of ${nf.format(n.words)} words chosen` : `${nf.format(n.words)} ${n.words === 1 ? 'word' : 'words'}`}</span>{!compact && n.words > 0 && <span>{Math.max(1, Math.round(n.words / 180))} min to read</span>}{full && <span className="ml-auto">Esc closes the whole screen. Ctrl+S saves.</span>}</p>
}

function Find({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const [q, setQ] = useState(() => { const { from, to } = editor.state.selection, t = editor.state.doc.textBetween(from, to, ' '); return t.length < 60 ? t : '' }), [by, setBy] = useState(''), [at, setAt] = useState(0), [n, setN] = useState(0)
  const show = useCallback((words: string, want: number, move = true) => {
    const list = findAll(editor, words), now = list.length ? (want + list.length) % list.length : 0
    showFound(editor, list, now); setN(list.length); setAt(now)
    if (list.length && move) requestAnimationFrame(() => editor.view.dom.querySelector('.rt-found-now')?.scrollIntoView({ block: 'center' }))
    return list
  }, [editor])
  useEffect(() => { const t = setTimeout(() => show(q, 0), 60); return () => clearTimeout(t) }, [q, show])
  useEffect(() => () => { if (!editor.isDestroyed) showFound(editor, []) }, [editor])
  const swap = (all: boolean) => {
    const list = findAll(editor, q), some = all ? list : list.slice(at, at + 1)
    if (!some.length) return
    // From the end to the start, so the earlier places stay where they are. The letters keep their looks.
    editor.chain().command(({ tr }) => { for (const x of [...some].reverse()) if (by) tr.insertText(by, x.from, x.to); else tr.delete(x.from, x.to); return true }).run()
    // One by one: on to the next place behind the new words, even if they contain the old ones.
    const end = some[0].from + by.length; show(q, all ? 0 : Math.max(0, findAll(editor, q).findIndex((x) => x.from >= end)))
  }
  const enter = (e: React.KeyboardEvent, f: () => void) => { if (e.key === 'Enter') { e.preventDefault(); f() } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose() } }
  return <div role="search" className="flex flex-wrap items-center gap-2 border-t p-2">
    <Input autoFocus lang="hi" className="h-8 w-44 flex-1" value={q} placeholder="Find" aria-label="Find in the text" onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => enter(e, () => show(q, at + (e.shiftKey ? -1 : 1)))} />
    <span className="min-w-14 text-center text-[13px] text-muted-foreground tabular-nums" aria-live="polite">{q ? n ? `${at + 1} of ${n}` : 'none' : ''}</span>
    <Button size="icon" variant="ghost" className="size-8" aria-label="Previous" disabled={!n} onClick={() => show(q, at - 1)}><ChevronUp /></Button><Button size="icon" variant="ghost" className="size-8" aria-label="Next" disabled={!n} onClick={() => show(q, at + 1)}><ChevronDown /></Button>
    <Input lang="hi" className="h-8 w-44 flex-1" value={by} placeholder="Replace with" aria-label="Replace with" onChange={(e) => setBy(e.target.value)} onKeyDown={(e) => enter(e, () => swap(false))} />
    <Button size="sm" variant="outline" disabled={!n} onClick={() => swap(false)}>Replace</Button><Button size="sm" variant="outline" disabled={!n} onClick={() => swap(true)}>All</Button>
    <Button size="icon" variant="ghost" className="size-8" aria-label="Close" onClick={onClose}><X /></Button>
  </div>
}

function Source({ html, onSave, onClose }: { html: string; onSave: (html: string) => void; onClose: () => void }) {
  const [v, setV] = useState(() => html.replace(/(<\/(?:p|h[2-6]|ul|ol|li|div|figure|table|tbody|tr|blockquote|details|pre)>|<(?:ul|ol|table|tbody|tr|blockquote|details)\b[^>]*>|<hr>)(?!\n|$)/g, '$1\n'))
  return <Dialog open onOpenChange={(o) => { if (!o) onClose() }}><DialogContent title="HTML of the text" description="For people who know HTML. Scripts and foreign looks are taken out when it is saved." className="max-w-4xl"><Textarea value={v} rows={20} spellCheck={false} aria-label="HTML" className="font-mono !text-[13px]" onChange={(e) => setV(e.target.value)} /><div className="mt-4 flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={() => onSave(v.replace(/>\n</g, '><'))}>Put into the text</Button></div></DialogContent></Dialog>
}

type Choice = { key: string; label: string; words: string; icon: LucideIcon; run: (e: Editor) => void }
/** "/" at the start of a line: a list of everything that can be put in, narrowed down by typing on. */
function Slash({ editor, keysRef, onAsk }: { editor: Editor; keysRef: React.RefObject<((e: KeyboardEvent) => boolean) | null>; onAsk: (w: Ask) => void }) {
  const list = useMemo<Choice[]>(() => {
    const c = (key: string, label: string, words: string, icon: LucideIcon, run: (e: Editor) => void): Choice => ({ key, label, words: `${label} ${words}`.toLowerCase(), icon, run }), g = (e: Editor) => e.chain().focus()
    return [
      c('h2', 'Heading', 'h2 title शीर्षक', Heading2, (e) => g(e).setKind('heading', { level: 2 }).run()), c('h3', 'Small heading', 'h3 शीर्षक', Heading3, (e) => g(e).setKind('heading', { level: 3 }).run()),
      c('table', 'Table', 'grid तालिका सारणी', Table2, (e) => g(e).putTable(3, 3).run()), c('image', 'Picture', 'image photo चित्र फोटो', Picture, () => onAsk('picture')),
      c('video', 'Video from the library', 'film youtube वीडियो', Video, () => onAsk('film')), c('sound', 'Sound', 'audio mp3 ऑडियो', Music, () => onAsk('sound')),
      c('ul', 'Bullet list', 'सूची', List, (e) => g(e).toggleBulletList().run()), c('ol', 'Numbered list', '1 सूची', ListOrdered, (e) => g(e).toggleOrderedList().run()), c('tasks', 'List to tick off', 'todo check', ListChecks, (e) => g(e).toggleTaskList().run()),
      c('quote', 'Quotation', 'उद्धरण', Quote, (e) => g(e).setBlockquote().run()), c('info', 'Box: note', 'info नोट', Info, (e) => g(e).putBox('info').run()), c('tip', 'Box: good to know', 'tip green', Lightbulb, (e) => g(e).putBox('tip').run()), c('warn', 'Box: take care', 'warning alert', AlertTriangle, (e) => g(e).putBox('warn').run()),
      c('cols2', 'Two columns', 'layout', Columns2, (e) => g(e).putColumns('2').run()), c('cols3', 'Three columns', 'layout', Columns3, (e) => g(e).putColumns('3').run()), c('button', 'Button', 'link बटन', MousePointerClick, (e) => g(e).putButton().run()), c('more', 'Opens on click', 'details accordion fold', ListCollapse, (e) => g(e).putMore().run()), c('hr', 'Line', 'divider', Minus, (e) => g(e).putLine().run()),
    ]
  }, [onAsk])
  const typed = useEditorState({ editor, selector: ({ editor: e }) => { const { $from, empty } = e.state.selection; if (!empty || $from.parent.type.name !== 'paragraph' || !e.isFocused) return null; const t = $from.parent.textBetween(0, $from.parentOffset, undefined, '￼'); return /^\/[\p{L}\p{M}\d ]{0,20}$/u.test(t) && $from.parentOffset === $from.parent.content.size ? `${$from.start()}:${t.slice(1).toLowerCase()}` : null } })
  const [off, setOff] = useState(''), [at, setAt] = useState({ typed: '', n: 0 }), start = typed?.split(':')[0] ?? '', q = typed?.slice(start.length + 1).trim() ?? ''
  const shown = typed !== null && off !== start ? list.filter((x) => !q || x.words.includes(q)) : [], now = at.typed === typed ? Math.min(at.n, shown.length - 1) : 0
  const take = (x: Choice) => { const { $from } = editor.state.selection; editor.chain().focus().deleteRange({ from: $from.start(), to: $from.end() }).run(); x.run(editor) }
  useEffect(() => {
    keysRef.current = !shown.length ? null : (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setAt({ typed: typed!, n: (now + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length }); return true }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); take(shown[now]); return true }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOff(start); return true }
      return false
    }
    return () => { keysRef.current = null }
  })
  useEffect(() => { document.getElementById('slash-now')?.scrollIntoView({ block: 'nearest' }) }, [now])
  if (!shown.length) return null
  const c = editor.view.coordsAtPos(editor.state.selection.from), up = c.bottom + 320 > window.innerHeight && c.top > 320
  return createPortal(<div role="listbox" data-slash aria-label="Put in" className="admin fixed z-[86] max-h-76 w-64 overflow-y-auto rounded-[11px] border bg-popover p-1.5 shadow-lg" style={{ left: Math.min(c.left, window.innerWidth - 268), ...(up ? { bottom: window.innerHeight - c.top + 6 } : { top: c.bottom + 6 }) }}>
    {shown.map((x, i): ReactNode => <button key={x.key} id={i === now ? 'slash-now' : undefined} type="button" role="option" aria-selected={i === now} onMouseDown={(e) => { e.preventDefault(); take(x) }} onMouseMove={() => { if (i !== now) setAt({ typed: typed!, n: i }) }} className="flex w-full cursor-pointer items-center gap-2.5 rounded-[7px] px-2.5 py-1.5 text-left text-sm aria-selected:bg-accent"><x.icon className="size-4 text-muted-foreground" />{x.label}</button>)}
  </div>, document.body)
}
