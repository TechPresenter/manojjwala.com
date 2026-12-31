'use client'
import { useMemo } from 'react'
import { useEditor } from '@craftjs/core'
import { COLUMN_COUNT } from '@/components/blocks/registry'
import { toBlock, toElement } from './convert'
import { Cell } from './nodes'
import { make, type Draft } from './ready'

/** Everything the toolbar, the outline and the block list do to the page. */
export function useTree() {
  const { actions, query } = useEditor()
  return useMemo(() => {
    const parent = (id: string) => query.node(id).get().data.parent!
    const place = (id: string) => { const p = parent(id), list = query.node(p).get().data.nodes; return { p, list, at: list.indexOf(id) } }
    const insert = (el: React.ReactElement, p: string, at: number) => { const tree = query.parseReactElement(el).toNodeTree(); actions.addNodeTree(tree, p, at); actions.selectNode(tree.rootNodeId); setTimeout(() => query.node(tree.rootNodeId).get()?.dom?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 60) }
    return {
      select: (id: string) => { actions.selectNode(id); query.node(id).get().dom?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) },
      step: (id: string, d: 1 | -1) => { const { p, list, at } = place(id), to = at + d; if (to >= 0 && to < list.length) actions.move(id, p, d === 1 ? to + 1 : to) },
      moveTo: (id: string, to: number) => { const { p, at } = place(id); if (to !== at) actions.move(id, p, to > at ? to + 1 : to) },
      copy: (id: string) => { const { p, at } = place(id); insert(toElement(toBlock(query.getSerializedNodes(), id)), p, at + 1) },
      remove: (id: string) => { actions.selectNode(); actions.delete(id) },
      /** Adds blocks after the chosen one, or at the end. */
      append: (what: string | Draft[]) => {
        const list = typeof what === 'string' ? [make(what)] : what, wide = list.some((b) => b.type === 'columns' || b.type === 'shared')
        let p = 'ROOT', at = query.node('ROOT').get().data.nodes.length
        const [sel] = query.getEvent('selected').all()
        if (sel && sel !== 'ROOT' && query.node(sel).get()) {
          if (query.node(sel).isCanvas() && !wide) { p = sel; at = query.node(sel).get().data.nodes.length }
          else { let up = sel; while (query.node(up).isCanvas() || (wide && parent(up) !== 'ROOT')) up = parent(up); const w = place(up); p = w.p; at = w.at + 1 }
        }
        list.forEach((b, i) => insert(toElement(b), p, at + i))
      },
      /** Puts a section from the library in the place of a block. */
      swap: (id: string, section: number) => { const { p, at } = place(id); actions.selectNode(); actions.delete(id); insert(toElement(make('shared', { section_id: section })), p, at) },
      block: (id: string) => toBlock(query.getSerializedNodes(), id),
      /** Keeps the number of cells equal to the chosen column widths. Blocks in a removed cell move to the last one. */
      columns: (id: string, layout: string) => {
        const want = COLUMN_COUNT(layout), cells = query.node(id).get().data.nodes
        actions.setProp(id, (x) => { x.p.layout = layout })
        for (let i = cells.length; i < want; i++) actions.history.merge().add(query.parseFreshNode({ data: { type: Cell, isCanvas: true, props: {}, nodes: [], linkedNodes: {} } }).toNode(), id, i)
        for (const extra of cells.slice(want)) { const last = cells[want - 1]; for (const n of [...query.node(extra).get().data.nodes]) actions.history.merge().move(n, last, query.node(last).get().data.nodes.length); actions.history.merge().delete(extra) }
      },
    }
  }, [actions, query])
}
