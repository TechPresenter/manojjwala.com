'use client'
import type { ReactElement } from 'react'
import type { SerializedNodes } from '@craftjs/core'
import { Element } from '@craftjs/core'
import type { Block, BlockStyle, Props } from '@/lib/types'
import { BLOCKS, COLUMN_COUNT } from '@/components/blocks/registry'
import { BlockNode, Cell } from './nodes'

export type NodeProps = { block: string; p: Props; s: BlockStyle }
const base = { displayName: 'Block', custom: {}, hidden: false, linkedNodes: {} }

/** The site stores a plain list of blocks. Craft.js wants a flat map of nodes. These two functions go back and forth. */
export function toNodes(blocks: Block[]): string {
  const map: Record<string, unknown> = {}, taken = new Set(['ROOT'])
  const free = (id?: string) => { let v = id && !taken.has(id) ? id : ''; while (!v || taken.has(v)) v = Math.random().toString(36).slice(2, 12); taken.add(v); return v }
  const add = (b: Block, parent: string): string | null => {
    const def = BLOCKS[b.type]
    if (!def) return null
    const id = free(b.id), nodes: string[] = []
    if (def.children) {
      const cells = Array.from({ length: Math.max(COLUMN_COUNT(b.props?.layout), b.children?.length ?? 0) }, (_, i) => b.children?.[i] ?? { id: '', type: 'column', props: {} })
      for (const c of cells) { const cid = free(c.id); nodes.push(cid); map[cid] = { ...base, type: { resolvedName: 'Cell' }, isCanvas: true, props: {}, parent: id, nodes: (c.children ?? []).map((x) => add(x, cid)).filter(Boolean) } }
    }
    map[id] = { ...base, type: { resolvedName: 'BlockNode' }, isCanvas: false, props: { block: b.type, p: { ...def.defaults, ...(b.props ?? {}) }, s: b.style ?? {} }, parent, nodes }
    return id
  }
  const nodes = blocks.map((b) => add(b, 'ROOT')).filter(Boolean)
  map.ROOT = { ...base, displayName: 'Page', type: { resolvedName: 'Root' }, isCanvas: true, props: {}, parent: null, nodes }
  return JSON.stringify(map)
}
export function toBlock(map: SerializedNodes, id: string): Block {
  const n = map[id], { block, p, s } = n.props as NodeProps
  const style = Object.fromEntries(Object.entries(s ?? {}).filter(([, v]) => v !== '' && v !== null && v !== undefined))
  const def = BLOCKS[block]
  return { id, type: block, props: p, ...(Object.keys(style).length ? { style } : {}), ...(def?.children ? { children: n.nodes.map((c) => ({ id: c, type: 'column', props: {}, children: map[c].nodes.map((x) => toBlock(map, x)) })) } : {}) }
}
export const toBlocks = (map: SerializedNodes): Block[] => map.ROOT ? map.ROOT.nodes.map((id) => toBlock(map, id)) : []

/** A React element Craft.js can turn into nodes: used for new blocks and copies. */
export function toElement(b: Pick<Block, 'type' | 'props' | 'style' | 'children'>, key?: string): ReactElement {
  const def = BLOCKS[b.type]
  const cells = def?.children ? Array.from({ length: Math.max(COLUMN_COUNT(b.props?.layout), b.children?.length ?? 0) }, (_, i) => b.children?.[i]) : null
  return <Element key={key} is={BlockNode} block={b.type} p={structuredClone(b.props)} s={{ ...(b.style ?? {}) }}>{cells?.map((c, i) => <Element key={i} is={Cell} canvas>{c?.children?.map((x, j) => toElement(x, String(j)))}</Element>)}</Element>
}
export const freshBlock = (type: string) => toElement({ type, props: BLOCKS[type].defaults, style: BLOCKS[type].style })
