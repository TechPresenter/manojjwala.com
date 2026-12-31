'use client'
import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, Copy, CopyPlus, ExternalLink, LoaderCircle, Maximize2, PencilLine, Trash2, TriangleAlert, X } from 'lucide-react'
import { toast } from 'sonner'
import { fail, post } from '@/lib/admin'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { SOFT } from '@/components/ui/display'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Dialog, DialogContent } from '@/components/ui/overlay'
import { Row } from '../fields'
import { Choose, Label } from '../kit'
import { MailLook, SIZE, Sizes, type Size } from './look'
import { clock, find, KINDS, span, words, type Mailing, type Step, type Unit } from './model'
import { Dot, people, StartMark, useBoard } from './steps'

type Set = (part: Partial<Step>, key?: string) => void
const chip = (on: boolean) => cn('cursor-pointer rounded-full border px-2.5 py-1 text-[13px] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-default disabled:opacity-55', on ? 'border-transparent bg-(image:--on) text-white' : 'bg-card hover:bg-accent')
const Hint = ({ children }: { children: ReactNode }) => <p className="rounded-[9px] bg-accent px-3 py-2 text-[13px] leading-relaxed text-muted-foreground">{children}</p>

const QUICK: [number, Unit][] = [[45, 'minutes'], [3, 'hours'], [1, 'days'], [3, 'days'], [7, 'days'], [30, 'days']]
function Wait({ s, set, off }: { s: Step; set: Set; off: boolean }) {
  const [n, setN] = useState(String(s.amount ?? 1)), good = Math.max(1, Math.min(365, Math.round(Number(n)) || 1)), shown = good === s.amount ? n : String(s.amount ?? 1)
  return <>
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Usual waits">{QUICK.map(([a, u]) => <button key={a + u} type="button" disabled={off} aria-pressed={s.amount === a && s.unit === u} onClick={() => { setN(String(a)); set({ amount: a, unit: u }) }} className={chip(s.amount === a && s.unit === u)}>{span(a, u)}</button>)}</div>
    <div className="grid grid-cols-[6rem_1fr] items-end gap-3"><Row label="How long">{(id) => <Input id={id} type="number" inputMode="numeric" min={1} max={365} disabled={off} value={shown} onChange={(e) => { setN(e.target.value); set({ amount: Math.max(1, Math.min(365, Math.round(Number(e.target.value)) || 1)) }, 'amount') }} onBlur={() => setN(String(s.amount ?? 1))} />}</Row><Choose value={s.unit} disabled={off} options={{ minutes: 'Minutes', hours: 'Hours', days: 'Days' }} onChange={(v) => { if (v) set({ unit: v as Unit }) }} /></div>
    {s.unit === 'days' && <Row label="Go on at" help="Leave it empty to go on at the same time of day." extra={s.at && !off ? <button type="button" onClick={() => set({ at: '' })} className="cursor-pointer text-[13px] text-primary underline-offset-4 hover:underline">Any time</button> : undefined}>{(id) => <Input id={id} type="time" disabled={off} value={s.at ?? ''} onChange={(e) => set({ at: e.target.value }, 'at')} className="w-36" />}</Row>}
    <Hint>{s.unit === 'days' ? `Goes on ${span(s.amount ?? 1)} later${s.at ? ` at ${clock(s.at)}, India time` : ', at the same time of day'}.` : `Goes on ${span(s.amount ?? 1, s.unit)} later.`} The server checks regularly who has waited long enough.</Hint>
  </>
}

function Email({ s, set, off, onOwn }: { s: Step; set: Set; off: boolean; onOwn: () => Promise<unknown> }) {
  const b = useBoard(), [big, setBig] = useState(false), [size, setSize] = useState<Size>('wide'), [busy, setBusy] = useState(false), issue = b.issues[s.id]
  const groups = [...new Set(b.full.emails.map((x) => x.category))].map((g): [string, Mailing[]] => [g, b.full.emails.filter((x) => x.category === g)]), e = b.full.emails.find((x) => x.key === s.template)
  const own = async () => {
    if (!e) return
    setBusy(true)
    try { const made = await post<{ key: string }>('/admin/emails', { name: `${e.name} (${b.flow.name})`.slice(0, 160), copy_of: e.key }); await onOwn(); set({ template: made.key }); toast.success('Your own copy is ready.', { description: 'Changes to it stay in this flow.', action: { label: 'Open it', onClick: () => window.open(`/admin/emails/${made.key}`, '_blank') } }) } catch (x) { fail(x) } finally { setBusy(false) }
  }
  return <>
    <Row label="Email" error={issue?.stop ? issue.text : undefined}>{(id) => <NativeSelect id={id} disabled={off} aria-invalid={issue?.stop || undefined} value={s.template && e ? s.template : ''} onChange={(x) => set({ template: x.target.value })}><option value="">Choose an email…</option>{groups.map(([g, list]) => <optgroup key={g} label={g}>{list.map((x) => <option key={x.key} value={x.key}>{x.name}</option>)}</optgroup>)}</NativeSelect>}</Row>
    {e ? <>
      <Row label="Subject in this flow" help="Leave it empty to use the subject of the email. {name} becomes the name of the reader.">{(id) => <Input id={id} maxLength={200} disabled={off} value={s.subject ?? ''} placeholder={e.subject} onChange={(x) => set({ subject: x.target.value }, 'subject')} />}</Row>
      <div><Label extra={<button type="button" onClick={() => setBig(true)} className="inline-flex cursor-pointer items-center gap-1 rounded text-[13px] font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"><Maximize2 className="size-3.5" />Show it large</button>}>What arrives</Label><MailLook template={e.key} subject={s.subject} /></div>
      <div className="flex flex-wrap gap-2"><Button asChild size="sm" variant="outline"><Link href={`/admin/emails/${e.key}`} target="_blank"><PencilLine />Change this email<ExternalLink className="size-3.5 text-muted-foreground" /></Link></Button>{!off && !e.key.startsWith('own-') && <Button size="sm" variant="ghost" disabled={busy} onClick={own} title="Makes a copy, so your changes do not touch the original">{busy ? <LoaderCircle className="animate-spin" /> : <CopyPlus />}Use an own copy</Button>}</div>
      <Dialog open={big} onOpenChange={setBig}><DialogContent title={e.name} description="Filled with example data" className="h-[92dvh] max-w-3xl"><div className="mb-3"><Sizes value={size} onChange={setSize} /></div><MailLook template={e.key} subject={s.subject} width={SIZE[size]} className="max-h-none" /></DialogContent></Dialog>
    </> : <Hint>The list holds every email you made or changed under <Link href="/admin/emails" target="_blank" className="font-medium text-primary underline underline-offset-4">Email templates</Link>.</Hint>}
  </>
}

function Ask({ s, set, off }: { s: Step; set: Set; off: boolean }) {
  const { full, flow, issues } = useBoard(), about = full.triggers[flow.trigger_key]?.about ?? '', all = Object.entries(full.questions)
  return <>
    <fieldset disabled={off} className="min-w-0"><legend className="mb-1.5 text-sm font-medium">The question</legend><div className="grid gap-1">{all.map(([k, q]) => { const can = q.about.includes(about), on = s.ask === k; return <label key={k} className={cn('flex items-center gap-2.5 rounded-[9px] border px-3 py-2 text-sm has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50', on ? 'border-[#FE8007] bg-(--soft)' : 'bg-card', can ? 'cursor-pointer hover:bg-accent' : 'opacity-55')}><input type="radio" name={`ask-${s.id}`} disabled={!can} checked={on} onChange={() => set({ ask: k })} className="accent-[#FE8007]" /><span className="min-w-0 flex-1">{q.label.replace(' ₹…', ' a certain amount')}{!can && <span className="block text-[12.5px] text-muted-foreground">Only when an order starts the flow</span>}</span></label> })}</div></fieldset>
    {s.ask === 'total' && <Row label="At least, in rupees" error={issues[s.id]?.stop ? issues[s.id].text : undefined}>{(id) => <Input id={id} type="number" inputMode="numeric" min={1} disabled={off} value={s.value || ''} onChange={(e) => set({ value: Math.max(0, Math.round(Number(e.target.value)) || 0) }, 'value')} className="w-40" />}</Row>}
    <Hint>The question is asked at the moment somebody gets here. After both ways, everybody goes on with the step below, unless a way ends.</Hint>
  </>
}
function Note({ s, set, off }: { s: Step; set: Set; off: boolean }) {
  const { issues, flow } = useBoard(), text = s.text ?? '', say = (t: string) => t.replaceAll('{name}', 'Asha Verma').replaceAll('{email}', 'asha@example.com')
  return <>
    <Row label="Text" error={issues[s.id]?.stop ? issues[s.id].text : undefined} help={`${text.length} of 500 letters`}>{(id) => <Textarea id={id} rows={4} maxLength={500} disabled={off} value={text} onChange={(e) => set({ text: e.target.value }, 'text')} placeholder="{name} has not paid yet. Call?" />}</Row>
    {!off && <div className="-mt-2 flex flex-wrap gap-1.5">{[['{name}', 'Name of the person'], ['{email}', 'Email of the person']].map(([v, l]) => <button key={v} type="button" onClick={() => set({ text: `${text}${text && !/\s$/.test(text) ? ' ' : ''}${v}` })} className={chip(false)}>{l}</button>)}</div>}
    <div><Label>What you get</Label><div className="rounded-[11px] border bg-card p-4 text-sm"><p className="font-semibold">{flow.name}</p><p className="mt-1.5 break-words whitespace-pre-wrap">{say(text) || <span className="text-muted-foreground">Your text appears here.</span>}</p><dl className="mt-3 grid grid-cols-[4rem_1fr] gap-y-1 border-t pt-3 text-[13px]"><dt className="text-muted-foreground">Name</dt><dd>Asha Verma</dd><dt className="text-muted-foreground">Email</dt><dd>asha@example.com</dd></dl></div></div>
    <Hint>Goes to the addresses under <Link href="/admin/settings/alerts" target="_blank" className="font-medium text-primary underline underline-offset-4">Email alerts</Link>. The reader never sees it.</Hint>
  </>
}

const ONCE: Record<string, string> = { subscriber: 'Everybody goes through once after joining. Whoever leaves the newsletter gets nothing more.', order: 'Every order goes through once. A cancelled or refunded order ends the flow for its buyer.', donation: 'Every donation goes through once.', form: 'Every message goes through once. Spam never starts a flow.' }
function Start({ off, onChange }: { off: boolean; onChange: (part: { trigger_key?: string; options?: { form?: string } }) => void }) {
  const { flow, full } = useBoard()
  return <>
    <fieldset disabled={off} className="min-w-0"><legend className="mb-1.5 text-sm font-medium">What starts it</legend><div className="grid gap-1">{Object.entries(full.triggers).map(([k, t]) => <label key={k} className={cn('flex cursor-pointer items-center gap-3 rounded-[9px] border px-3 py-2 text-sm hover:bg-accent has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50', flow.trigger_key === k ? 'border-[#FE8007] bg-(--soft)' : 'bg-card')}><input type="radio" name="trigger" className="sr-only" checked={flow.trigger_key === k} onChange={() => onChange({ trigger_key: k })} /><StartMark name={k} className={cn('size-[18px] shrink-0', flow.trigger_key === k ? 'text-(--soft-ink)' : 'text-muted-foreground')} />{t.label}</label>)}</div></fieldset>
    {flow.trigger_key === 'form_sent' && <Row label="Which form">{(id) => <NativeSelect id={id} disabled={off} value={flow.options.form ?? ''} onChange={(e) => onChange({ options: { form: e.target.value } })}><option value="">Any form</option>{full.forms.map((x) => <option key={x.slug} value={x.slug}>{x.name}</option>)}</NativeSelect>}</Row>}
    <Hint>{ONCE[full.triggers[flow.trigger_key]?.about]} Only what happens while the flow is running counts, nothing from before.</Hint>
  </>
}

/** The side of the editor: everything about the step that is chosen. */
export function Inspector({ onStep, onStart, onOwn, onClose }: { onStep: (id: string, part: Partial<Step>, key?: string) => void; onStart: (part: { trigger_key?: string; options?: { form?: string } }) => void; onOwn: () => Promise<unknown>; onClose?: () => void }) {
  const b = useBoard(), s = find(b.flow.steps, b.sel), off = !b.edit, issue = s && b.issues[s.id], set: Set = (part, key) => { if (s) onStep(s.id, part, key) }, n = s ? b.full.at[s.id] ?? 0 : 0
  return <div data-panel>
    <div className="flex items-center gap-3 border-b px-4 py-3">{s ? <Dot icon={KINDS[s.type].icon} hue={KINDS[s.type].hue} /> : <span className={cn('grid size-9 shrink-0 place-items-center rounded-[10px]', SOFT.navy)}><StartMark name={b.flow.trigger_key} className="size-[18px]" /></span>}<div className="min-w-0 flex-1"><h2 className="truncate text-[15px] font-semibold">{s ? KINDS[s.type].label : 'Start of the flow'}</h2><p className="truncate text-[13px] text-muted-foreground">{s ? s.type === 'stop' ? 'The last step of this way' : words(s, b.full).title === KINDS[s.type].label ? KINDS[s.type].text : words(s, b.full).title : 'Who goes through it'}</p></div>
      {onClose && <Button size="icon-sm" variant="ghost" aria-label="Close" onClick={onClose}><X /></Button>}</div>
    <div className="grid gap-4 p-4">
      {n > 0 && <p className="rounded-[9px] bg-[#dbe7fb] px-3 py-2 text-[13px] text-[#123a7a]">{people(n)} {n === 1 ? 'is' : 'are'} waiting for this step.</p>}
      {issue && !issue.stop && <p className="flex gap-2 rounded-[9px] bg-[#fff6e6] px-3 py-2 text-[13px] text-[#6b3f00]"><TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />{issue.text}</p>}
      {!s ? <Start off={off} onChange={onStart} /> : s.type === 'wait' ? <Wait key={s.id} s={s} set={set} off={off} /> : s.type === 'email' ? <Email key={s.id} s={s} set={set} off={off} onOwn={onOwn} /> : s.type === 'if' ? <Ask s={s} set={set} off={off} /> : s.type === 'note' ? <Note s={s} set={set} off={off} /> : <Hint>Whoever gets here is finished: nothing below this step happens for them.</Hint>}
    </div>
    {s && b.edit && <div className="flex flex-wrap items-center gap-1 border-t px-3 py-2"><Button size="icon-sm" variant="ghost" aria-label="Move this step up" title="Move up" onClick={() => b.shift(s.id, -1)}><ArrowUp /></Button><Button size="icon-sm" variant="ghost" aria-label="Move this step down" title="Move down" onClick={() => b.shift(s.id, 1)}><ArrowDown /></Button><Button size="sm" variant="ghost" onClick={() => b.copy(s.id)}><Copy />Duplicate</Button><span className="flex-1" /><Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => b.remove(s.id)}><Trash2 />Delete</Button></div>}
  </div>
}
