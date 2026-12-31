'use client'
import { useEffect, useId, useRef, useState } from 'react'
import { BadgeCheck, CircleCheck, Send, Star } from 'lucide-react'
import type { Reviews as Data } from '@/lib/types'
import { publicPost, useTicket } from '@/lib/client'
import { cn, dateEn } from '@/lib/utils'
import { Notice, Submit, Trap, Turnstile, useSend } from './forms'

const Stars = ({ n, className = 'size-5' }: { n: number; className?: string }) => <span role="img" aria-label={`${n} out of 5 stars`} className="inline-flex gap-0.5">{[1, 2, 3, 4, 5].map((i) => <Star key={i} className={cn(className, i <= Math.round(n) ? 'fill-flame text-flame' : 'text-line')} aria-hidden />)}</span>
const WORDS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'], MAX = 3000

/** One line with five stars. The rest of the form opens only once a star is chosen. */
function Write({ slug, siteKey, first }: { slug: string; siteKey?: string | null; first: boolean }) {
  const [rating, setRating] = useState(0), [over, setOver] = useState(0), [text, setText] = useState(''), [token, setToken] = useState(''), [tries, setTries] = useState(0), send = useSend(), ticket = useTicket(), id = useId(), area = useRef<HTMLTextAreaElement>(null)
  const shown = over || rating, open = rating > 0, bad = (k: string) => send.fields[k] ? { 'aria-invalid': true as const, 'aria-describedby': `${id}${k}e` } : {}, why = (k: string) => send.fields[k] && <p id={`${id}${k}e`} className="mt-1 text-[.85em] text-[#b42318]">{send.fields[k]}</p>
  // A press on a star leads on to the text; with the arrow keys, people stay among the stars.
  const pick = (n: number, pressed: boolean) => { setRating(n); if (pressed && matchMedia('(pointer: fine)').matches) setTimeout(() => area.current?.focus({ preventScroll: true }), 260) }
  const thanks = useRef<HTMLDivElement>(null), done = !!send.done
  // The card is much lower than the form was, so it could end up above the screen.
  useEffect(() => { if (done && thanks.current && thanks.current.getBoundingClientRect().top < 120) thanks.current.scrollIntoView({ block: 'center' }) }, [done])
  if (done) return <div ref={thanks} role="status" className="review-card flex items-center gap-4"><span className="badge-in grid size-11 shrink-0 place-items-center rounded-full bg-flame/15 text-flame"><CircleCheck className="size-6" aria-hidden /></span><p><strong className="block text-strong">Thank you for your {rating} {rating === 1 ? 'star' : 'stars'}</strong><span className="text-[.94em] text-soft">Your review will appear once it has been read.</span></p></div>
  return (
    <form noValidate className="review-card relative" onSubmit={(e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.currentTarget)); void send.run(async () => (await publicPost<{ message: string }>(`/public/books/${encodeURIComponent(slug)}/reviews`, { ...v, rating, ticket: await ticket(), turnstile: token })).message).then((ok) => { if (!ok) { setToken(''); setTries((n) => n + 1) } }) }}>
      <fieldset className="flex items-center justify-between gap-x-4">
        <legend className="sr-only">Your rating</legend>
        <div className="min-w-0"><h3 className="text-[1.08em] leading-snug font-semibold text-strong">{open ? 'Your review' : first ? 'Be the first to review it' : 'Write a review'}</h3><p className="text-[.88em] text-soft" aria-live="polite">{shown ? WORDS[shown] : 'Have you read it? Tap a star.'}</p></div>
        <div className="-mr-1 flex shrink-0" onPointerLeave={() => setOver(0)}>{[1, 2, 3, 4, 5].map((n) => <label key={n} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOver(n) }} onClick={(e) => { if (e.detail) pick(n, true) }} className="cursor-pointer rounded-full p-1 has-focus-visible:outline-3 has-focus-visible:outline-flame"><input type="radio" name="stars" className="sr-only" checked={rating === n} onChange={() => pick(n, false)} /><Star key={rating === n ? 'on' : 'off'} strokeWidth={1.7} className={cn('size-7 transition-colors', n <= shown ? 'fill-flame text-flame' : 'text-soft', rating === n && 'badge-in')} aria-hidden /><span className="sr-only">{n} {n === 1 ? 'star' : 'stars'}</span></label>)}</div>
      </fieldset>
      {send.fields.rating && <p className="mt-1 text-[.85em] text-[#b42318]">{send.fields.rating}</p>}
      <div className="unfold" data-open={open || undefined} inert={!open}><div><div className="grid gap-3 pt-4">
        <div><label htmlFor={`${id}t`} className="sr-only">Review</label><textarea ref={area} id={`${id}t`} name="body" rows={3} maxLength={MAX} required value={text} onChange={(e) => setText(e.target.value)} placeholder="What did you like, and who should read it?" className="field review-text" {...bad('body')} />{why('body')}{text.length > MAX - 300 && <p className="mt-1 text-right text-[.82em] text-soft tabular-nums">{MAX - text.length} left</p>}</div>
        <div className="grid gap-3 @sm:grid-cols-2">
          <div><label htmlFor={`${id}n`} className="sr-only">Your name</label><input id={`${id}n`} name="name" required autoComplete="name" placeholder="Your name" className="field" {...bad('name')} />{why('name')}</div>
          <div><label htmlFor={`${id}m`} className="sr-only">Email, not shown on the website</label><input id={`${id}m`} type="email" name="email" required autoComplete="email" placeholder="Email" className="field" {...bad('email')} />{why('email')}</div>
        </div>
        <Trap />{open && <Turnstile key={tries} siteKey={siteKey} onToken={setToken} />}<Notice error={send.error} />
        <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-[.84em] text-soft">Your email is not shown.</p><Submit busy={send.busy} className="btn-sm">{!send.busy && <Send className="size-[1em]" aria-hidden />}Send review</Submit></div>
      </div></div></div>
    </form>
  )
}
/** Reviews of one book, and the form for writing one. */
export function Reviews({ slug, data, siteKey }: { slug: string; data: Data; siteKey?: string | null }) {
  if (!data.count) return <div className="@container"><Write slug={slug} siteKey={siteKey} first /></div>
  return (
    <div className="grid items-start gap-x-14 gap-y-10 @3xl:grid-cols-[minmax(0,21rem)_1fr]">
      <div className="@container grid gap-6 @3xl:sticky @3xl:top-28">
        <div className="flex items-center gap-6"><div className="text-center"><strong className="block font-heading text-[2.9em] leading-none font-semibold text-strong">{data.average}</strong><Stars n={data.average ?? 0} className="mt-2 size-4" /><p className="mt-0.5 text-[.88em] text-soft">{data.count} {data.count === 1 ? 'review' : 'reviews'}</p></div>
          {data.spread && <dl className="grid flex-1 gap-1.5 text-[.86em]">{[5, 4, 3, 2, 1].map((n) => { const k = data.spread![n] ?? 0; return <div key={n} className="flex items-center gap-2"><dt className="flex w-6 items-center gap-0.5 text-soft tabular-nums">{n}<Star className="size-3 fill-current" aria-hidden /><span className="sr-only">stars</span></dt><dd className="flex flex-1 items-center gap-2"><span aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-flame" style={{ width: `${(k / data.count) * 100}%` }} /></span><span className="w-5 text-right text-soft tabular-nums">{k}</span></dd></div> })}</dl>}
        </div>
        <Write slug={slug} siteKey={siteKey} first={false} />
      </div>
      <ul className="divide-y divide-line border-y border-line">{data.items.map((r) => <li key={r.id} className="py-5"><p className="flex flex-wrap items-center gap-x-3 gap-y-1"><span aria-hidden className="grid size-9 place-items-center rounded-full bg-cream font-semibold text-strong">{[...r.name.trim()][0]?.toUpperCase()}</span><strong className="text-strong">{r.name}</strong><Stars n={r.rating} className="size-4" />{r.verified && <span className="t-small inline-flex items-center gap-1 text-[#17683a]"><BadgeCheck className="size-4" aria-hidden />Bought here</span>}<span className="t-small text-soft">{dateEn(r.created_at)}</span></p><p className="mt-2.5 max-w-[65ch] whitespace-pre-line">{r.body}</p>{r.reply && <div className="mt-4 border-l-[3px] border-flame pl-4"><p className="t-small font-semibold text-strong">Reply</p><p className="whitespace-pre-line">{r.reply}</p></div>}</li>)}</ul>
    </div>
  )
}
