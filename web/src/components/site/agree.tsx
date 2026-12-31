import { Fragment } from 'react'
import type { Policy } from '@/lib/types'

/** "By placing the order you accept …", with a link to each page that is on the website. They open beside the form, so nothing typed is lost. */
export function Agree({ policies = [], when, only }: { policies?: Policy[]; when: string; only?: string[] }) {
  const list = policies.filter((p) => !only || only.includes(p.slug))
  if (!list.length) return null
  return <p className="t-small text-soft">{when} you accept: {list.map((p, i) => <Fragment key={p.slug}>{i > 0 && (i === list.length - 1 ? ' and ' : ', ')}<a href={`/${p.slug}`} target="_blank" rel="noopener" className="underline underline-offset-4 hover:text-strong">{p.title}</a></Fragment>)}.</p>
}
