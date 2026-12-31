'use client'
import { useState, type ReactNode } from 'react'
import { AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowUp, Copy, MousePointerClick, Trash2, TriangleAlert, X } from 'lucide-react'
import { toast } from 'sonner'
import type { FieldDef } from '@/lib/admin'
import { cn, dateEn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Empty } from '@/components/ui/display'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Field, Row } from '../fields'
import { Choose, Fold, Label, Range } from '../kit'
import { ImageField } from '../media'
import { defOf, faint, FIRST, isHex, LOOKS, type Look, type Mail, type MailBlock } from './blocks'

export type Draft = { name: string; enabled: boolean; subject: string; preheader: string; blocks: MailBlock[]; design: Look; shared: Look }
const Reset = ({ what, onClick }: { what: string; onClick: () => void }) => <button type="button" onClick={onClick} aria-label={`Reset ${what}`} title="Reset" className="grid size-5 cursor-pointer place-items-center rounded text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"><X className="size-3.5" /></button>

/** Mail programs know no theme colours, so these are plain values. Empty means: the colour written behind it. */
function Ink({ label, value, base, onChange, disabled, onReset }: { label: string; value: unknown; base?: unknown; onChange: (v: string | undefined) => void; disabled?: boolean; onReset?: () => void }) {
  const [typed, setTyped] = useState<string | null>(null), own = isHex(value), shown = own ? value : isHex(base) ? base : ''
  return <div><Label extra={onReset && !disabled ? <Reset what={label} onClick={onReset} /> : undefined}>{label}</Label><div className="flex items-center gap-2"><input type="color" aria-label={`${label}: pick a colour`} disabled={disabled} value={(shown || '#ffffff').toLowerCase()} onChange={(e) => onChange(e.target.value.toUpperCase())} className={cn('h-8 w-10 shrink-0 cursor-pointer rounded-md border border-input bg-card p-0.5', !shown && 'opacity-40')} /><Input aria-label={label} disabled={disabled} value={typed ?? (own ? value : '')} placeholder={shown || 'As the text'} maxLength={7} spellCheck={false} onBlur={() => setTyped(null)} onChange={(e) => { const v = e.target.value.trim(); setTyped(v); if (v === '') onChange(undefined); else if (isHex(v)) onChange(v.toUpperCase()) }} className="h-8 min-w-0 px-2 font-mono text-[13px]" /></div></div>
}
const Faint = ({ children }: { children: ReactNode }) => <p className="flex items-start gap-2 rounded-md bg-[#fff6e6] px-3 py-2 text-[13px] text-[#6b3f00]"><TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />{children}</p>

/** Puts a {placeholder} where the cursor is. The buttons never take the cursor away from the text. */
export function Vars({ vars, disabled }: { vars: Record<string, string>; disabled?: boolean }) {
  if (!Object.keys(vars).length || disabled) return null
  const put = (k: string) => {
    const el = document.activeElement as HTMLElement | null
    if (!el?.closest('[data-mail-fields]') || !el.matches('input:not([type=color],[type=range],[type=number],[type=checkbox]),textarea,[contenteditable=true]')) { toast.info('Click into a text first', { description: 'The detail is put where the cursor is.' }); return }
    document.execCommand('insertText', false, `{${k}}`)
  }
  return <div className="rounded-lg bg-muted p-3"><p className="mb-2 text-[13px] text-muted-foreground">Insert a detail where the cursor is. Every reader sees their own.</p><div className="flex flex-wrap gap-1.5">{Object.entries(vars).map(([k, v]) => <button key={k} type="button" title={`For example: ${v}`} onMouseDown={(e) => e.preventDefault()} onClick={() => put(k)} className="cursor-pointer rounded-md border bg-card px-2 py-1 font-mono text-[12.5px] outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">{`{${k}}`}</button>)}</div></div>
}

export type Moves = { up?: () => void; down?: () => void; copy: () => void; remove: () => void }
export function BlockPanel({ block, onChange, moves, mail, look, disabled }: { block?: MailBlock; onChange: (k: string, v: unknown) => void; moves: Moves; mail: Mail; look: Look; disabled?: boolean }) {
  if (!block) return <Empty icon={<MousePointerClick />} title="Choose a part" text="Click a part of the email, or add one from the list." />
  const d = defOf(block), I = d.icon, vars = Object.keys(mail.vars)
  const field = ([k, f]: [string, FieldDef & { range?: [number, number, number, string?]; ink?: true }]) => f.range ? <Range key={k} label={f.label} value={block[k] as number} min={f.range[0]} max={f.range[1]} auto={f.range[2]} unit={f.range[3]} disabled={disabled} onChange={(v) => onChange(k, v)} />
    : f.ink ? <Ink key={k} label={f.label} value={block[k]} base={block.type === 'heading' ? look.heading : block.type === 'text' ? look.text : '#DFE4EA'} disabled={disabled} onChange={(v) => onChange(k, v)} onReset={block[k] ? () => onChange(k, undefined) : undefined} />
      : <Field key={k} def={f} value={block[k] ?? (f.type === 'select' ? Object.keys(f.options ?? {})[0] : undefined)} disabled={disabled} compact onChange={(v) => onChange(k, v)} />
  return <div data-mail-fields>
    <div className="flex items-center gap-2.5 border-b px-4 py-3"><span className="grid size-8 shrink-0 place-items-center rounded bg-[#e8eef8] text-[#00204C]"><I className="size-4" aria-hidden /></span><h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{d.label}</h2>{!disabled && <div className="flex">{([[ArrowUp, 'Move up', moves.up], [ArrowDown, 'Move down', moves.down], [Copy, 'Duplicate', moves.copy], [Trash2, 'Remove', moves.remove]] as const).map(([J, l, f]) => <Button key={l} size="icon-sm" variant="ghost" aria-label={l} title={l} disabled={!f} onClick={f}><J /></Button>)}</div>}</div>
    <div className="grid gap-4 p-4">
      {Object.entries(d.fields).map(field)}
      {d.data && <p className="rounded-lg bg-muted p-3 text-[13px] text-muted-foreground">{mail.data.includes(d.data) ? 'This part is filled by the website when the email goes out. The preview shows an example.' : 'This part is filled when the email belongs to an order or a message, for example in an email flow about orders. Otherwise it stays out.'}</p>}
      {block.type === 'social' && <p className="rounded-lg bg-muted p-3 text-[13px] text-muted-foreground">Change the addresses under Settings, Social links.</p>}
      {d.align && <Choose label="Position" value={String(block.align ?? 'left')} disabled={disabled} onChange={(v) => onChange('align', v ?? block.align)} options={{ left: <><AlignLeft aria-hidden /><span className="sr-only">Left</span></>, center: <><AlignCenter aria-hidden /><span className="sr-only">Centre</span></>, right: <><AlignRight aria-hidden /><span className="sr-only">Right</span></> }} />}
      {Object.values(d.fields).some((f) => ['text', 'textarea', 'richtext'].includes(f.type)) && <Vars vars={mail.vars} disabled={disabled} />}
    </div>
    <div className="border-t">
      <Fold title="Space and background" changed={block.gap !== undefined || !!block.back || !!block.full} onReset={disabled ? undefined : () => { onChange('gap', undefined); onChange('back', undefined); onChange('full', undefined) }}>
        <Range label="Space below" value={block.gap as number} min={0} max={80} auto={22} unit="px" disabled={disabled} onChange={(v) => onChange('gap', v)} />
        <Ink label="Background of this row" value={block.back} disabled={disabled} base={look.card} onChange={(v) => onChange('back', v)} onReset={block.back ? () => onChange('back', undefined) : undefined} />
        {block.type === 'image' && !block.back && <Field def={{ type: 'bool', label: 'Up to the edges of the email' }} value={block.full} disabled={disabled} onChange={(v) => onChange('full', v || undefined)} />}
      </Fold>
      {vars.length > 0 && <Fold title="When to show it" changed={!!block.show_if} onReset={disabled ? undefined : () => onChange('show_if', undefined)}><Row label="Show this part">{(id) => <NativeSelect id={id} disabled={disabled} value={String(block.show_if ?? '')} onChange={(e) => onChange('show_if', e.target.value || undefined)}><option value="">Always</option>{vars.map((v) => <option key={v} value={v}>{`Only when {${v}} is known`}</option>)}</NativeSelect>}</Row></Fold>}
    </div>
  </div>
}

export function MessagePanel({ draft, set, mail, errors, disabled }: { draft: Draft; set: (k: keyof Draft, v: unknown) => void; mail: Mail; errors: Record<string, string>; disabled?: boolean }) {
  const n = [...draft.subject].length
  return <div data-mail-fields className="grid gap-5 p-4">
    {mail.own && <Row label="Name" help="Only you see it.">{(id) => <Input id={id} value={draft.name} disabled={disabled} maxLength={160} onChange={(e) => set('name', e.target.value)} />}</Row>}
    <Row label="Subject" error={errors.subject} help={n > 60 ? 'Phones cut off long subjects. Put the important words first.' : undefined} extra={<span className={cn('text-xs', n > 60 ? 'text-[#9a5b00]' : 'text-muted-foreground')}>{n} characters</span>}>{(id) => <Input id={id} value={draft.subject} disabled={disabled} maxLength={255} aria-invalid={errors.subject ? true : undefined} onChange={(e) => set('subject', e.target.value)} />}</Row>
    <Row label="Preview line" help="Shown after the subject in the inbox. It is not visible in the email itself.">{(id) => <Textarea id={id} rows={2} value={draft.preheader} disabled={disabled} maxLength={255} onChange={(e) => set('preheader', e.target.value.replace(/\n/g, ' '))} />}</Row>
    <Vars vars={mail.vars} disabled={disabled} />
    {mail.can_turn_off && <Field def={{ type: 'bool', label: 'Send this email', help: mail.own ? 'Own emails go out through email flows.' : 'When off, nobody receives it.' }} value={draft.enabled} disabled={disabled} onChange={(v) => set('enabled', v)} />}
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-t pt-4 text-[13px] [&_dt]:text-muted-foreground"><dt>Goes to</dt><dd>{mail.campaign ? 'Everyone subscribed' : mail.to === 'staff' ? mail.category === 'Accounts' ? 'The person who signs in' : 'You and your team' : 'Customers and readers'}</dd>{mail.updated_at && <><dt>Last saved</dt><dd>{dateEn(mail.updated_at, true)}</dd></>}</dl>
  </div>
}

const FONTS = { sans: 'Arial', serif: 'Georgia', tahoma: 'Tahoma', mukta: 'Mukta' }
/** The frame around the blocks: for this email alone, or for every email of the website. */
export function LookPanel({ draft, write, scope, setScope, disabled }: { draft: Draft; write: (next: (o: Draft) => Draft, key: string) => void; scope: 'one' | 'all'; setScope: (s: 'one' | 'all') => void; disabled?: boolean }) {
  const all = scope === 'all', { design, shared } = draft, now: Look = all ? shared : { ...shared, ...design }, own = Object.keys(design).length
  const set = (change: Look, key: string) => write((o) => {
    if (all) return { ...o, shared: { ...o.shared, ...Object.fromEntries(Object.entries(change).map(([k, v]) => [k, v === undefined ? FIRST[k] : v])) } }
    const next = { ...o.design, ...change }; for (const k in next) if (next[k] === undefined || next[k] === '') delete next[k]
    return { ...o, design: next }
  }, `look-${scope}-${key}`)
  const has = (k: string) => all ? shared[k] !== FIRST[k] : k in design, part = (...keys: string[]) => ({ changed: keys.some(has), onReset: disabled ? undefined : () => set(Object.fromEntries(keys.map((k) => [k, undefined])), keys[0]) })
  const ink = (k: string, label: string) => <Ink label={label} value={all ? shared[k] : design[k]} base={shared[k]} disabled={disabled} onChange={(v) => set({ [k]: v }, k)} onReset={has(k) ? () => set({ [k]: undefined }, k) : undefined} />
  const range = (k: string, label: string, min: number, max: number, step = 1) => <Range label={label} value={(all ? shared[k] : design[k]) as number} auto={Number(shared[k])} min={min} max={max} step={step} unit="px" disabled={disabled} onChange={(v) => set({ [k]: v }, k)} />
  const pick = (k: string, label: string, options: Record<string, ReactNode>, wrap?: boolean) => <Choose label={label} value={String((all ? shared[k] : design[k]) ?? '') || undefined} none={all ? undefined : 'As all'} wrap={wrap} options={options} disabled={disabled} onChange={(v) => { if (v !== undefined || !all) set({ [k]: v }, k) }} />
  const yes = (k: string, label: string) => all ? <Field def={{ type: 'bool', label }} value={shared[k]} disabled={disabled} onChange={(v) => set({ [k]: v }, k)} /> : <Choose label={label} none="As all" value={k in design ? design[k] ? 'yes' : 'no' : undefined} options={{ yes: 'Yes', no: 'No' }} disabled={disabled} onChange={(v) => set({ [k]: v === undefined ? undefined : v === 'yes' }, k)} />
  return <div>
    <div className="grid gap-2.5 border-b p-4"><Choose label="Change the look of" value={scope} options={{ one: 'This email', all: 'All emails' }} onChange={(v) => { if (v) setScope(v as 'one' | 'all') }} />
      <p className="text-[13px] text-muted-foreground">{all ? own ? 'Applies to every email. What is set for this email alone stays as it is.' : 'Applies to every email the website sends.' : own ? 'This email has a look of its own in some places.' : 'This email looks like all the others. Change something here to make it different.'}</p>
      {!all && own > 0 && !disabled && <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => write((o) => ({ ...o, design: {} }), 'look-clear')}>Same as all emails</Button><Button size="sm" variant="outline" onClick={() => { write((o) => ({ ...o, shared: { ...o.shared, ...o.design }, design: {} }), 'look-share'); setScope('all') }}>Use for all emails</Button></div>}</div>
    <Fold title="Ready looks" open><div className="grid grid-cols-3 gap-2">{LOOKS.map((l) => { const on = Object.entries(l.look).every(([k, v]) => now[k] === v), c = l.look as Record<string, string>; return <button key={l.key} type="button" disabled={disabled} aria-pressed={on} onClick={() => set(l.look, `ready-${l.key}`)} className={cn('cursor-pointer overflow-hidden rounded-md border text-[12.5px] outline-none focus-visible:ring-2 focus-visible:ring-ring', on ? 'border-[#FE8007] ring-1 ring-[#FE8007]' : 'hover:bg-accent')}><span className="block h-16 px-3 pt-2.5" style={{ background: c.back }} aria-hidden><span className="block h-full overflow-hidden" style={{ background: c.card, borderTop: Number(c.line) ? `3px solid ${c.accent}` : undefined }}><span className="block h-2.5" style={{ background: c.header_back }} /><span className="mx-1.5 mt-1.5 block h-1 w-8" style={{ background: c.heading }} /><span className="mx-1.5 mt-1 block h-0.5 opacity-60" style={{ background: c.text }} /><span className="mx-1.5 mt-1.5 block h-2 w-5" style={{ background: c.accent }} /></span></span><span className="block py-1">{l.label}</span></button> })}</div></Fold>
    <Fold title="Colours" {...part('back', 'card', 'text', 'heading', 'link')}><div className="grid grid-cols-2 gap-x-3 gap-y-4">{ink('back', 'Around the email')}{ink('card', 'Behind the text')}{ink('text', 'Text')}{ink('heading', 'Headings')}{ink('link', 'Links')}</div>{(faint(now.text, now.card) || faint(now.heading, now.card) || faint(now.link, now.card)) && <Faint>Text, headings or links are hard to read on this background.</Faint>}</Fold>
    <Fold title="Buttons" {...part('accent', 'accent_text', 'button_radius')}><div className="grid grid-cols-2 gap-3">{ink('accent', 'Accent and buttons')}{ink('accent_text', 'Text on them')}</div>{faint(now.accent, now.accent_text) && <Faint>The text on the buttons is hard to read.</Faint>}{range('button_radius', 'Rounded buttons', 0, 40)}</Fold>
    <Fold title="Letters" {...part('font', 'size')}>{pick('font', 'Typeface', FONTS, true)}<p className="-mt-2 text-[13px] text-muted-foreground">Emails use typefaces that are already on the reader’s device. Hindi appears in the device’s own typeface.</p>{range('size', 'Text size', 12, 20)}</Fold>
    <Fold title="Top" {...part('header', 'logo', 'logo_width', 'header_align', 'header_back', 'header_text', 'line')}>{pick('header', 'Show', { name: 'Name', logo: 'Logo', none: 'Nothing' })}
      {now.header === 'logo' && <><Row label="Logo" help="Empty: the light logo of the website.">{() => <ImageField label="logo" compact value={(all ? shared.logo : design.logo) as string} disabled={disabled} onChange={(v) => set({ logo: v ?? (all ? '' : undefined) }, 'logo')} />}</Row>{range('logo_width', 'Width of the logo', 60, 400)}</>}
      {now.header !== 'none' && <>{pick('header_align', 'Position', { left: 'Left', center: 'Centre' })}<div className="grid grid-cols-2 gap-3">{ink('header_back', 'Background')}{ink('header_text', 'Letters')}</div>{now.header !== 'logo' && faint(now.header_back, now.header_text) && <Faint>The name at the top is hard to read.</Faint>}</>}
      {range('line', 'Coloured line above', 0, 12)}</Fold>
    <Fold title="Size and corners" {...part('width', 'padding', 'radius', 'shadow')}>{range('width', 'Width', 480, 760, 10)}{range('padding', 'Space at the sides', 12, 56)}{range('radius', 'Rounded corners', 0, 30)}{yes('shadow', 'Shadow')}</Fold>
    <Fold title="Bottom" {...part('footer', 'footer_site', 'footer_address', 'footer_social')}><Row label="Text at the bottom">{(id) => <Textarea id={id} rows={3} disabled={disabled} value={String((all ? shared.footer : design.footer) ?? '')} placeholder={all ? undefined : String(shared.footer || '')} onChange={(e) => set({ footer: e.target.value || (all ? '' : undefined) }, 'footer')} />}</Row>{yes('footer_site', 'Address of the website')}{yes('footer_address', 'Postal address')}{yes('footer_social', 'Social links')}<p className="text-[13px] text-muted-foreground">Newsletters and flows always carry a link to unsubscribe.</p></Fold>
  </div>
}
