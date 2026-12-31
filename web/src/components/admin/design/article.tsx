'use client'
import { useState } from 'react'
import useSWR from 'swr'
import { Check } from 'lucide-react'
import type { Item, Paged, Site } from '@/lib/types'
import { questionsOf, type ArticleDesign, type Question } from '@/lib/article'
import { useApi } from '@/lib/admin'
import { publicGet } from '@/lib/client'
import { cn } from '@/lib/utils'
import { BrandIcon } from '@/components/icon'
import { ArticleView } from '@/components/site/article-view'
import { SiteHeader, type Features } from '@/components/site/header'
import { SHARE } from '@/components/site/share'
import { Skeleton } from '@/components/ui/display'
import { NativeSelect } from '@/components/ui/input'
import { Field } from '../fields'
import { Choose, Fold, Range } from '../kit'
import { Split, useDesk } from './kit'

type Shown = { item: Item; questions?: Question[]; prev?: { slug: string; title: string } | null; next?: { slug: string; title: string } | null }
const P = '<p>यह नमूना पाठ है, लेखक का लेख नहीं। यह केवल इसलिए है कि पंक्तियों की लंबाई, अक्षरों का आकार और बीच की दूरी यहाँ देखी जा सके। वेबसाइट पर इसकी जगह आपका लेख आएगा।</p>'
/** Shows every part of the page at once, which a short article cannot. */
const SAMPLE = (cover: string | null): Shown => ({
  item: { id: 0, slug: 'sample', title: 'नमूना लेख: पृष्ठ की बनावट देखने के लिए', updated_at: '2026-01-12 00:00:00', published_at: '2026-01-10 00:00:00', author: 'मनोज ज्वाला', authored_by: 'self', cover, content: `${P}${P}<h2>पहला शीर्षक</h2>${P}<h3>छोटा शीर्षक</h3>${P}<ul><li>सूची का पहला बिंदु</li><li>सूची का दूसरा बिंदु</li></ul><h2>दूसरा शीर्षक</h2>${P}<blockquote><p>यह उद्धरण का नमूना है।</p></blockquote>${P}<h2>तीसरा शीर्षक</h2>${P}${P}`, points: 'नमूने की पहली मुख्य बात\nनमूने की दूसरी मुख्य बात', faqs: [{ question: 'नमूने का पहला सवाल?', answer: 'यहाँ उसका जवाब आएगा।' }, { question: 'नमूने का दूसरा सवाल?', answer: 'यहाँ उसका जवाब आएगा।' }], tags: ['नमूना', 'बनावट'] },
  prev: { slug: 'sample', title: 'इससे पहले का लेख' }, next: { slug: 'sample', title: 'इसके बाद का लेख' },
})
const LOOKS: { key: ArticleDesign['layout']; name: string; text: string; with: Partial<ArticleDesign> }[] = [
  { key: 'classic', name: 'Classic', text: 'Contents beside the text', with: { toc: 'side', share_side: true, share_top: false, width: 72, drop: false } },
  { key: 'centered', name: 'Quiet', text: 'One calm column', with: { toc: 'top', share_side: false, share_top: true, width: 68, drop: true } },
  { key: 'cover', name: 'Magazine', text: 'Title on the picture', with: { toc: 'side', share_side: true, share_top: false, width: 70, drop: true } },
  { key: 'split', name: 'Side by side', text: 'Title next to the picture', with: { toc: 'side', share_side: true, share_top: false, width: 72, drop: false } },
]
const Look = ({ kind }: { kind: ArticleDesign['layout'] }) => {
  const line = (x: number, y: number, w: number, o = 0.22) => <rect key={`${x}.${y}`} x={x} y={y} width={w} height="3" rx="1.5" fill="currentColor" opacity={o} />, text = (x: number, y: number, w: number) => [0, 6, 12, 18].map((d, i) => line(x, y + d, i === 3 ? w * 0.6 : w))
  return <svg viewBox="0 0 120 74" className="block w-full" aria-hidden><rect width="120" height="74" rx="4" fill="#fff" />
    {kind === 'classic' && <>{line(8, 8, 52, 0.85)}{line(8, 14, 36, 0.85)}<rect x="8" y="23" width="66" height="19" rx="2" fill="#0B4A6F" opacity=".3" />{text(8, 48, 66)}{[24, 31, 38].map((y) => line(84, y, 26, 0.4))}<rect x="80" y="23" width="1.6" height="21" fill="#FE8007" /></>}
    {kind === 'centered' && <>{line(32, 8, 56, 0.85)}{line(42, 14, 36, 0.85)}<rect x="24" y="23" width="72" height="19" rx="2" fill="#0B4A6F" opacity=".3" />{text(24, 48, 72)}</>}
    {kind === 'cover' && <><path d="M0 4a4 4 0 0 1 4-4h112a4 4 0 0 1 4 4v32H0Z" fill="#0B3049" />{[[8, 15, 56], [8, 22, 38]].map(([x, y, w]) => <rect key={y} x={x} y={y} width={w} height="3.6" rx="1.8" fill="#fff" />)}{text(8, 45, 66)}{[45, 52].map((y) => line(84, y, 26, 0.4))}<rect x="80" y="44" width="1.6" height="13" fill="#FE8007" /></>}
    {kind === 'split' && <><path d="M0 4a4 4 0 0 1 4-4h112a4 4 0 0 1 4 4v34H0Z" fill="#E9F0F4" />{line(8, 13, 44, 0.85)}{line(8, 19, 34, 0.85)}<rect x="66" y="7" width="46" height="24" rx="2" fill="#0B4A6F" opacity=".45" />{text(8, 46, 66)}{[46, 53].map((y) => line(84, y, 26, 0.4))}</>}
  </svg>
}

export function ArticleEditor({ site, features }: { site: Site; features: Features }) {
  const g = useDesk<ArticleDesign>('article_page'), d = g.value, [slug, setSlug] = useState(''), list = useApi<Paged<Item>>('/public/content/articles?per_page=30').data?.items ?? []
  const photo = useApi<Paged<Item>>('/public/content/photos?per_page=1').data?.items?.[0]?.image ?? null
  const { data } = useSWR(slug ? `design-article:${slug}` : null, () => publicGet<Shown>(`/public/content/articles/${encodeURIComponent(slug)}`), { revalidateOnFocus: false, keepPreviousData: true }), shown = slug ? data : SAMPLE(photo)
  if (!d) return <Skeleton className="h-96" />
  const sw = (k: keyof ArticleDesign, label: string, help?: string) => <Field key={k} def={{ type: 'bool', label, help }} value={d[k]} onChange={(v) => g.set(k, !!v)} />, words = (k: keyof ArticleDesign, label: string, area?: boolean) => <Field key={k} def={{ type: area ? 'textarea' : 'text', label, rows: 3 }} value={d[k]} onChange={(v) => g.set(k, v)} />
  return <Split flush desk={g.desk} theme={site.theme} pick={<NativeSelect aria-label="Article in the preview" value={slug} onChange={(e) => setSlug(e.target.value)} className="w-56"><option value="">Sample text</option>{list.map((a) => <option key={a.id} value={a.slug}>{a.title}</option>)}</NativeSelect>} form={<>
    <Fold title="Layout" open><div role="group" aria-label="Layout" className="grid grid-cols-2 gap-2.5">{LOOKS.map((l) => <button key={l.key} type="button" aria-pressed={d.layout === l.key} onClick={() => g.write({ ...d, ...l.with, layout: l.key }, 'layout')} className={cn('cursor-pointer rounded-lg border-2 bg-[#eef2f6] p-1.5 text-left text-[#12324a] outline-none focus-visible:ring-2 focus-visible:ring-ring', d.layout === l.key ? 'border-[#FE8007]' : 'border-transparent hover:border-[#c8d2dd]')}><Look kind={l.key} /><span className="mt-1.5 block px-1 text-[13px] font-semibold">{l.name}</span><span className="block px-1 pb-0.5 text-[12px] text-muted-foreground">{l.text}</span></button>)}</div>
      {['classic', 'centered'].includes(d.layout) && <Choose label="Picture" value={d.cover} options={{ original: 'As it is', photo: '3 : 2', wide: 'Wide', none: 'Hidden' }} onChange={(v) => g.set('cover', v ?? 'original')} />}
      <Range label="Longest line" min={50} max={100} unit="ch" value={d.width} onChange={(v) => g.set('width', v ?? 72)} />{sw('progress', 'Reading progress at the top of the window')}</Fold>
    <Fold title="Text" open><Range label="Letter size" min={90} max={150} step={2} unit="%" value={d.size} onChange={(v) => g.set('size', v ?? 112)} /><Range label="Space between lines" min={140} max={240} step={5} unit="%" value={d.line} onChange={(v) => g.set('line', v ?? 190)} /><Choose label="Edges" value={d.align} options={{ left: 'Left', justify: 'Both sides' }} onChange={(v) => g.set('align', v ?? 'left')} />{sw('drop', 'Large first letter')}</Fold>
    <Fold title="Table of contents" open><Choose label="Place" value={d.toc} options={{ side: 'Beside the text', top: 'Above the text', none: 'None' }} onChange={(v) => g.set('toc', v ?? 'side')} />{d.toc !== 'none' && <>{words('toc_title', 'Heading')}<Range label="Appears from this many headings" min={1} max={10} value={d.toc_min} onChange={(v) => g.set('toc_min', v ?? 2)} />{sw('toc_deep', 'Smaller headings too')}{sw('toc_numbers', 'Numbers')}<p className="text-[13px] text-muted-foreground">It is made from the headings in the article: “Heading” and “Small heading” in the editor.</p></>}</Fold>
    <Fold title="Reading tools" open>{sw('tool_listen', 'Listen to the article', 'Uses the Hindi voice of the reader’s phone or computer. The paragraph being read is marked.')}{sw('tool_size', 'Smaller and larger text')}{sw('tool_tone', 'White, yellow or dark page')}{sw('tool_print', 'Print or save as PDF')}</Fold>
    <Fold title="Sharing" open><div role="group" aria-label="Ways to share"><p className="mb-1.5 text-sm font-medium">Ways to share</p><div className="flex flex-wrap gap-1.5">{Object.entries(SHARE).map(([k, name]) => { const on = d.share_on.includes(k); return <button key={k} type="button" aria-pressed={on} onClick={() => g.set('share_on', on ? d.share_on.filter((x) => x !== k) : Object.keys(SHARE).filter((x) => x === k || d.share_on.includes(x)))} className={cn('inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring', on ? 'border-[#FE8007] bg-[#fff4e8] font-medium' : 'text-muted-foreground hover:bg-accent')}>{on ? <Check className="size-3.5" aria-hidden /> : <BrandIcon name={k} className="size-3.5" />}{name}</button> })}</div></div>
      <Choose label="Look" value={d.share_look} options={{ round: 'Round', square: 'Square', names: 'With names' }} onChange={(v) => g.set('share_look', v ?? 'round')} />{sw('share_side', 'Along the left side', 'On phones they stand above the text instead.')}{sw('share_top', 'Above the text')}{sw('share_end', 'At the end')}{d.share_end && words('share_end_title', 'Words at the end')}{sw('share_quote', 'Share a marked passage', 'Buttons appear when a reader selects some words.')}</Fold>
    <Fold title="Under the title">{sw('crumbs', 'Path: Home › Articles')}{sw('category', 'Category')}{sw('author', 'Author')}{sw('date', 'Date')}{sw('updated', 'Date of the last change')}{sw('minutes', 'Reading time')}{sw('words', 'Number of words')}</Fold>
    <Fold title="Key points and questions"><p className="text-[13px] text-muted-foreground">Write them in each article, under “Key points” and “Questions and answers”. Empty ones do not appear.</p>{words('points_title', 'Heading of the key points')}{words('faq_title', 'Heading of the questions')}{sw('faq_shared', 'Add the common questions about articles', 'The ones with the topic “Articles” under Content, FAQs, below every article.')}</Fold>
    <Fold title="Author">{sw('author_box', 'Show the author under the article', 'Only under articles written by Manoj Jwala.')}{d.author_box && <><Field def={{ type: 'image', label: 'Picture' }} value={d.author_image} onChange={(v) => g.set('author_image', v || '')} />{words('author_name', 'Name')}{words('author_text', 'About the author', true)}<Field def={{ type: 'url', label: 'Link' }} value={d.author_link} onChange={(v) => g.set('author_link', v || '')} /></>}</Fold>
    <Fold title="End of the page">{sw('tags', 'Tags')}{sw('around', 'Links to the article before and after')}<Range label="More articles" max={9} step={3} value={d.related} onChange={(v) => g.set('related', v ?? 3)} /><Choose label="Box" value={d.box} options={{ none: 'None', donate: 'Donate', newsletter: 'Newsletter' }} onChange={(v) => g.set('box', v ?? 'none')} />{d.box !== 'none' && <>{words('box_title', 'Heading')}{words('box_text', 'Text', true)}</>}</Fold>
  </>} preview={<div inert className="min-h-[40rem]"><SiteHeader preview site={site} menu={site.menus.main ?? []} features={features} />{shown ? <ArticleView still resource="articles" item={shown.item} site={site} design={d} url="https://example.com/articles/sample" questions={questionsOf(shown.item.faqs, shown.questions)} prev={shown.prev} next={shown.next} /> : <Skeleton className="h-96" />}</div>} />
}
