'use client'
import { Component, createContext, useContext, type ReactNode } from 'react'
import useSWR from 'swr'
import { useEditor, useNode, type UserComponent } from '@craftjs/core'
import { ArrowDown, ArrowUp, Copy, GripVertical, LayoutTemplate, Trash2, type LucideIcon } from 'lucide-react'
import type { Block, BlockStyle, Props } from '@/lib/types'
import { publicGet } from '@/lib/client'
import { cn } from '@/lib/utils'
import { loadBlock, loadBlocks, type Get } from '@/components/blocks/data'
import { BLOCKS } from '@/components/blocks/registry'
import { BlockTree, CELL, nest, VIEWS, type Env } from '@/components/blocks/views'
import { BlockShell } from '@/components/site/shell'
import { cssId } from '@/lib/look'
import { useApi } from '@/lib/admin'
import { useScale } from '../canvas'
import { useTree } from './tree'

export const CanvasEnv = createContext<Env | null>(null)
const get: Get = <T,>(path: string) => publicGet<T>(path).catch(() => null)
const LIVE = ['collection', 'books', 'gallery', 'timeline', 'testimonials', 'faq', 'siteMap', 'contact', 'form', 'donate'], QUERY = ['resource', 'limit', 'category', 'featured', 'sort', 'album', 'book_id', 'topic', 'form_slug', 'show_filters', 'show_search', 'paginate']

class Guard extends Component<{ children: ReactNode; label: string; reset: string }, { failed: string | null }> {
  state = { failed: null as string | null }
  static getDerivedStateFromProps(p: { reset: string }, s: { failed: string | null }) { return s.failed && s.failed !== 'new' && s.failed !== p.reset ? { failed: null } : s.failed === 'new' ? { failed: p.reset } : null }
  static getDerivedStateFromError() { return { failed: 'new' } }
  render() { return this.state.failed ? <p className="p-10 text-center">“{this.props.label}” cannot be shown with these settings. Check its fields on the right.</p> : this.props.children }
}

/** Blocks of a library section, as they will stand on the page. */
function SharedBlocks({ id, env }: { id: number; env: Env }) {
  const { data: page, error } = useApi<{ blocks: Block[]; draft_blocks: Block[] | null }>(`/admin/pages/${id}`), blocks = page?.blocks ?? []
  const { data } = useSWR(page ? `shared:${id}:${JSON.stringify(blocks)}` : null, () => loadBlocks(blocks, get, {}), { revalidateOnFocus: false })
  if (error) return <p className="bg-paper p-10 text-center text-soft">This section is no longer in the library. Choose another one.</p>
  if (!data) return <div className="grid min-h-40 place-items-center bg-paper text-soft">Section from the library</div>
  return blocks.length ? <BlockTree blocks={blocks} data={data} env={env} /> : <p className="bg-paper p-10 text-center text-soft">This section is empty.</p>
}
const InCell = createContext(false)

export const BlockNode: UserComponent<{ block: string; p: Props; s: BlockStyle; children?: ReactNode }> = ({ block, p, s, children }) => {
  const { id, connectors: { connect, drag }, selected, hovered, dragged } = useNode((n) => ({ selected: n.events.selected, hovered: n.events.hovered, dragged: n.events.dragged }))
  const env = useContext(CanvasEnv)!, style = useContext(InCell) ? nest(s) : s, scale = useScale(), def = BLOCKS[block], View = VIEWS[block]
  const key = LIVE.includes(block) ? `block:${block}:${JSON.stringify(QUERY.map((k) => p[k] ?? null))}` : null
  const { data } = useSWR(key, () => loadBlock(block, p, get), { keepPreviousData: true, revalidateOnFocus: false })
  const body = <Guard label={def.label} reset={JSON.stringify(p)}>{key && data === undefined ? <div className="grid min-h-60 place-items-center bg-paper text-soft">{def.label}</div> : <BlockShell id={id} style={style} editing><View block={{ id: cssId(id), type: block, props: p, style }} props={p} data={data ?? null} env={env}>{block === 'shared' && p.section_id ? <SharedBlocks id={p.section_id} env={env} /> : children}</View></BlockShell>}</Guard>
  return (
    <div ref={(el) => { if (el) connect(drag(el)) }} data-block={block} className={cn('group/node relative cursor-grab', dragged && 'opacity-40', s.hide && 'after:absolute after:inset-0 after:bg-white/45')}>
      {def.children ? body : <div inert>{body}</div>}
      <span aria-hidden className={cn('pointer-events-none absolute inset-0 z-20', selected ? 'shadow-[inset_0_0_0_3px_#FE8007]' : hovered && 'shadow-[inset_0_0_0_2px_#6f97d8]')} />
      {(selected || hovered) && <div className="absolute top-0 left-0 z-30 [font-family:Mukta,sans-serif]" style={{ zoom: 1 / scale }}><Toolbar id={id} label={def.label} active={selected} /></div>}
    </div>
  )
}
function Toolbar({ id, label, active }: { id: string; label: string; active: boolean }) {
  const t = useTree()
  const b = (I: LucideIcon, name: string, run: () => void) => <button type="button" aria-label={name} title={name} onClick={(e) => { e.stopPropagation(); run() }} className="grid size-7 cursor-pointer place-items-center hover:bg-black/15"><I className="size-4" /></button>
  return <div className={cn('flex h-7 items-center text-[13px] leading-none font-semibold', active ? 'bg-[#FE8007] text-[#001433]' : 'bg-[#6f97d8] text-white')}><span className="flex items-center gap-1 pr-2.5 pl-1.5 whitespace-nowrap"><GripVertical className="size-4" />{label}</span>{active && <>{b(ArrowUp, 'Move up', () => t.step(id, -1))}{b(ArrowDown, 'Move down', () => t.step(id, 1))}{b(Copy, 'Duplicate', () => t.copy(id))}{b(Trash2, 'Delete', () => t.remove(id))}</>}</div>
}
BlockNode.craft = { displayName: 'Block', rules: { canDrag: () => true } }

/** One column inside a "Columns" block. */
export const Cell: UserComponent<{ children?: ReactNode }> = ({ children }) => {
  const { id, connectors: { connect } } = useNode()
  const { count } = useEditor((s) => ({ count: s.nodes[id]?.data.nodes.length ?? 0 }))
  return <div ref={(el) => { if (el) connect(el) }} className={cn(CELL, !count && 'min-h-32 !place-items-center rounded-site border-2 border-dashed border-line p-4 text-center text-soft')}><InCell.Provider value>{count ? children : 'Drop a block here'}</InCell.Provider></div>
}
Cell.craft = { displayName: 'Column', rules: { canDrag: () => false, canMoveIn: (nodes) => nodes.every((n) => !['columns', 'shared'].includes(n.data.props.block)) } }

export const Root: UserComponent<{ children?: ReactNode }> = ({ children }) => {
  const { connectors: { connect } } = useNode()
  const { count } = useEditor((s) => ({ count: s.nodes.ROOT?.data.nodes.length ?? 0 }))
  return <div ref={(el) => { if (el) connect(el) }} className="min-h-[70vh] bg-paper pb-24">{count ? children : <div className="grid min-h-[70vh] place-content-center justify-items-center gap-3 text-soft"><LayoutTemplate className="size-10" /><p>This page is empty. Drag a block here, or click one on the left.</p></div>}</div>
}
Root.craft = { displayName: 'Page', rules: { canDrag: () => false } }
