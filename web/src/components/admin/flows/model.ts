import { BellRing, CircleStop, Clock, HandHeart, IndianRupee, Mail, MessageSquareText, PackageCheck, ShoppingCart, Split, Truck, UserPlus, Zap, type LucideIcon } from 'lucide-react'
import type { Hue } from '@/components/ui/display'

export type Kind = 'wait' | 'email' | 'if' | 'note' | 'stop'
export type Unit = 'minutes' | 'hours' | 'days'
export type Step = { id: string; type: Kind; amount?: number; unit?: Unit; at?: string; template?: string; subject?: string; ask?: string; value?: number; text?: string; yes?: Step[]; no?: Step[] }
export type Draft = { name: string; trigger_key: string; options: { form?: string }; steps: Step[] }
export type Flow = Draft & { id: number; status: 'active' | 'paused'; updated_at: string }
export type Start = { label: string; about: string }
export type Mailing = { key: string; name: string; subject: string; category: string }
export type Run = { id: number; email: string; name: string | null; subject_key: string; step_id: string; next_at: string | null; status: 'waiting' | 'done' | 'stopped'; note: string | null; sent: number; created_at: string; updated_at: string }
export type FlowFull = Flow & { connected: boolean; triggers: Record<string, Start>; questions: Record<string, { label: string; about: string[] }>; forms: { slug: string; name: string }[]; emails: Mailing[]; at: Record<string, number>; runs: Run[] }
export type FlowList = { connected: boolean; cron: string | null; triggers: Record<string, Start>; ready: { key: string; name: string; text: string; trigger: string; steps: Step[] }[]; items: (Flow & { waiting: number; total: number; sent: number })[] }
/** What the words of a step are looked up in. */
export type Words = { questions?: FlowFull['questions']; emails?: Mailing[] }

export const KINDS: Record<Kind, { label: string; text: string; icon: LucideIcon; hue: Hue }> = {
  email: { label: 'Send an email', text: 'One of your email templates', icon: Mail, hue: 'orange' },
  wait: { label: 'Wait', text: 'Minutes, hours or days', icon: Clock, hue: 'blue' },
  if: { label: 'Ask a question', text: 'Go on differently for yes and no', icon: Split, hue: 'violet' },
  note: { label: 'Tell the team', text: 'A short email to you, not to the reader', icon: BellRing, hue: 'green' },
  stop: { label: 'End here', text: 'Nothing more is sent', icon: CircleStop, hue: 'pink' },
}
const STARTS: Record<string, LucideIcon> = { subscriber: UserPlus, order_placed: ShoppingCart, order_paid: IndianRupee, order_shipped: Truck, order_finished: PackageCheck, donation_received: HandHeart, form_sent: MessageSquareText }
export const startIcon = (key: string) => STARTS[key] ?? Zap

// ---- Changing the steps ----

/** A place between two steps: in the main line (of = null) or in one branch of a question. */
export type Spot = { of: string | null; side: 'yes' | 'no' | ''; at: number }
export const spotKey = (s: Spot) => `${s.of ?? 'main'}:${s.side}:${s.at}`
const fresh = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (n) => n.toString(16).padStart(2, '0')).join('')
export const blank = (type: Kind): Step => ({ id: fresh(), type, ...({ wait: { amount: 1, unit: 'days', at: '' }, email: { template: '', subject: '' }, if: { ask: '', value: 0, yes: [], no: [] }, note: { text: '' }, stop: {} } as Record<Kind, Partial<Step>>)[type] })
export const copyOf = (s: Step): Step => ({ ...s, id: fresh(), ...(s.type === 'if' ? { yes: (s.yes ?? []).map(copyOf), no: (s.no ?? []).map(copyOf) } : {}) })
export const flat = (steps: Step[]): Step[] => steps.flatMap((s) => s.type === 'if' ? [s, ...flat(s.yes ?? []), ...flat(s.no ?? [])] : [s])
export const find = (steps: Step[], id: string) => flat(steps).find((s) => s.id === id)
const each = (steps: Step[], f: (s: Step) => Step | null): Step[] => steps.flatMap((s) => { const n = f(s); return !n ? [] : n !== s ? [n] : [s.type === 'if' ? { ...s, yes: each(s.yes ?? [], f), no: each(s.no ?? [], f) } : s] })
export const change = (steps: Step[], id: string, part: Partial<Step>) => each(steps, (s) => s.id === id ? { ...s, ...part } : s)
export const drop = (steps: Step[], id: string) => each(steps, (s) => s.id === id ? null : s)
const lane = (steps: Step[], of: string | null, side: Spot['side']) => of === null ? steps : find(steps, of)?.[side || 'yes'] ?? []
export function insert(steps: Step[], spot: Spot, step: Step): Step[] {
  const list = [...lane(steps, spot.of, spot.side)]; list.splice(spot.at, 0, step)
  return spot.of === null ? list : change(steps, spot.of, { [spot.side]: list })
}
export function spotOf(steps: Step[], id: string, of: string | null = null, side: Spot['side'] = ''): Spot | null {
  for (const [at, s] of steps.entries()) {
    if (s.id === id) return { of, side, at }
    if (s.type === 'if') { const x = spotOf(s.yes ?? [], id, s.id, 'yes') ?? spotOf(s.no ?? [], id, s.id, 'no'); if (x) return x }
  }
  return null
}
export function move(steps: Step[], id: string, to: Spot): Step[] {
  const s = find(steps, id), from = spotOf(steps, id)
  if (!s || !from || !fits(steps, s, to)) return steps
  const same = from.of === to.of && from.side === to.side
  if (same && (to.at === from.at || to.at === from.at + 1)) return steps
  return insert(drop(steps, id), same && to.at > from.at ? { ...to, at: to.at - 1 } : to, s)
}
/** One place up or down; at the edge of a branch the step comes out of it. */
export function nudge(steps: Step[], id: string, by: -1 | 1): Step[] {
  const from = spotOf(steps, id); if (!from) return steps
  const count = lane(steps, from.of, from.side).length, at = from.at + by
  if (at >= 0 && at < count) return move(steps, id, { ...from, at: by > 0 ? at + 1 : at })
  const out = from.of !== null ? spotOf(steps, from.of) : null
  return out ? move(steps, id, { ...out, at: by > 0 ? out.at + 1 : out.at }) : steps
}
const depthOf = (steps: Step[], of: string | null): number => of === null ? 0 : 1 + depthOf(steps, spotOf(steps, of)?.of ?? null)
const height = (s: Step): number => s.type === 'if' ? 1 + Math.max(0, ...(s.yes ?? []).map(height), ...(s.no ?? []).map(height)) : 0
/** Questions can sit inside each other four deep, a line holds forty steps, and nothing goes into itself. */
export const fits = (steps: Step[], s: Step, to: Spot) => !flat([s]).some((x) => x.id === to.of) && depthOf(steps, to.of) + height(s) <= 4 && lane(steps, to.of, to.side).length < 40

// ---- Words ----

export const clock = (at: string) => { const [h, m] = at.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}` }
export const span = (n: number, unit: Unit = 'days') => `${n} ${n === 1 ? unit.slice(0, -1) : unit}`
const rupees = (n: number) => `₹${new Intl.NumberFormat('en-IN').format(n)}`
export const question = (s: Step, w: Words) => { const l = s.ask ? w.questions?.[s.ask]?.label : ''; return !l ? 'A question' : s.ask === 'total' ? `The order is at least ${rupees(s.value ?? 0)}` : l }
export function words(s: Step, w: Words): { title: string; text: string } {
  if (s.type === 'wait') return { title: `Wait ${span(s.amount ?? 1, s.unit)}`, text: s.unit === 'days' && s.at ? `Goes on at ${clock(s.at)}` : 'Then goes on' }
  if (s.type === 'email') { const e = w.emails?.find((x) => x.key === s.template); return { title: e?.name ?? 'Send an email', text: s.subject || e?.subject || (w.emails ? 'No email chosen yet' : '') } }
  if (s.type === 'if') return { title: s.ask ? `${question(s, w)}?` : 'Ask a question', text: s.ask ? 'Yes and no go different ways' : 'No question chosen yet' }
  if (s.type === 'note') return { title: 'Tell the team', text: s.text || 'Nothing written yet' }
  return { title: 'End here', text: 'Nothing more is sent' }
}

/** Emails the website already sends by itself at that moment. */
const TWICE: Record<string, string> = { order_placed: 'order_placed', order_paid: 'order_paid', order_shipped: 'order_shipped', order_finished: 'order_delivered', donation_received: 'donation_receipt', form_sent: 'form_reply' }
export type Issue = { text: string; stop: boolean }
/** What is missing (stop) and what looks odd, by step. */
export function check(flow: Draft, full: FlowFull, on: Record<string, boolean>): Record<string, Issue> {
  const out: Record<string, Issue> = {}, about = full.triggers[flow.trigger_key]?.about ?? '', say = (id: string, text: string, stop = false) => { if (!out[id] || (stop && !out[id].stop)) out[id] = { text, stop } }
  const line = (steps: Step[], main: boolean) => steps.forEach((s, i) => {
    if (i > 0 && steps[i - 1].type === 'stop') say(s.id, 'Never reached, because the step above ends the flow.')
    if (s.type === 'wait' && main && i === steps.length - 1) say(s.id, 'Nothing comes after this wait.')
    if (s.type === 'note' && !s.text?.trim()) say(s.id, 'Write what the team should read.', true)
    if (s.type === 'email') {
      const e = full.emails.find((x) => x.key === s.template)
      if (!s.template) say(s.id, 'Choose an email.', true)
      else if (!e) say(s.id, 'This email no longer exists. Choose another one.', true)
      else if (e.category === 'Bookshop' && about !== 'order' && !e.key.startsWith('own-')) say(s.id, 'This email speaks about an order, but no order starts this flow.')
      else if (e.category === 'Donations' && about !== 'donation' && !e.key.startsWith('own-')) say(s.id, 'This email speaks about a donation, but no donation starts this flow.')
      else if (TWICE[flow.trigger_key] === s.template && on[s.template]) say(s.id, 'The website already sends this email by itself, so people would get it twice.')
    }
    if (s.type === 'if') {
      const q = s.ask ? full.questions[s.ask] : undefined
      if (!q) say(s.id, 'Choose a question.', true)
      else if (!q.about.includes(about)) say(s.id, 'This question does not fit the start of the flow. Choose another one.', true)
      else if (s.ask === 'total' && !s.value) say(s.id, 'Enter an amount.', true)
      else if (!s.yes?.length && !s.no?.length) say(s.id, 'Nothing happens for yes or for no yet.')
      line(s.yes ?? [], false); line(s.no ?? [], false)
    }
  })
  line(flow.steps, true)
  return out
}

// ---- Walking through ----

export type Beat = { step: Step; when: string }
/** The way one person takes, with the moment of each step. Questions count as "no" until answered. */
export function walk(steps: Step[], answers: Record<string, boolean>): Beat[] {
  const out: Beat[] = []; let min = 0, day = 0, hour: number | null = null
  const when = () => {
    if (hour !== null) return `${span(day)} later, ${clock(`${Math.floor(hour / 60)}:${hour % 60}`)}`
    if (!min) return 'At once'
    const d = Math.floor(min / 1440), h = Math.floor(min % 1440 / 60), m = min % 60
    return `After ${[d && span(d), h && span(h, 'hours'), m && span(m, 'minutes')].filter(Boolean).join(' ')}`
  }
  const go = (list: Step[]): boolean => {
    for (const s of list) {
      out.push({ step: s, when: when() })
      if (s.type === 'stop') return true
      if (s.type === 'wait') {
        const n = s.amount ?? 1
        if (s.unit === 'days' && s.at) { const [h, m] = s.at.split(':').map(Number); day = (hour === null ? Math.floor(min / 1440) : day) + n; hour = h * 60 + m }
        else { const add = n * (s.unit === 'minutes' ? 1 : s.unit === 'hours' ? 60 : 1440); if (hour === null) min += add; else { const t: number = hour + add; day += Math.floor(t / 1440); hour = t % 1440 } }
      }
      if (s.type === 'if' && go((answers[s.id] ? s.yes : s.no) ?? [])) return true
    }
    return false
  }
  go(steps)
  return out
}
