'use client'
import { Suspense, lazy, useId, useLayoutEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { countryOf, detect, group, international, national, phoneProblem, plain, readPhone, sample, writePhone, type Country } from '@/lib/countries'
import { cn } from '@/lib/utils'

const loadList = () => import('./phone-list')
const List = lazy(loadList)

/** Our own pictures: Windows shows letters instead of flag emoji. */
export const Flag = ({ iso, className, eager }: { iso: string; className?: string; eager?: boolean }) => <img src={`/flags/${iso.toLowerCase()}.svg`} alt="" width={24} height={16} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} className={cn('h-4 w-6 shrink-0 rounded-[2px] object-cover shadow-[0_0_0_1px_#0002]', className)} />

const SKIN = {
  site: { box: 'field flex !p-0', button: 'gap-2 pr-2.5 pl-3.5', input: 'px-3 py-[.6rem]', wrong: 'mt-1 text-[.9em] text-[#b42318] [[data-tone=dark]_&]:text-[#ffb4a6]' },
  admin: { box: 'flex h-9 w-full min-w-0 rounded-[9px] border border-input bg-card text-[14.5px] transition-colors focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/40 has-[[aria-invalid=true]]:border-destructive has-[:disabled]:opacity-55', button: 'gap-1.5 pr-2 pl-3', input: 'px-3', wrong: 'mt-1 text-[13px] text-destructive' },
}
export type PhoneProps = {
  id?: string; name?: string; value?: string | null; defaultValue?: string; onChange?: (v: string) => void; skin?: keyof typeof SKIN
  disabled?: boolean; readOnly?: boolean; placeholder?: string; className?: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string; 'aria-label'?: string
}
type Typed = { iso: string; digits: string; raw?: string }
const outOf = (t: Typed) => t.raw ?? writePhone(countryOf(t.iso), t.digits)

/**
 * A phone number with its country. The value is always one string such as +919000000000; an empty field gives ''.
 * In a plain form give it a `name`, with React state give it `value` and `onChange`.
 */
export function PhoneInput({ id, name, value, defaultValue, onChange, skin = 'site', disabled, readOnly, placeholder, className, 'aria-invalid': invalid, 'aria-describedby': describedBy, 'aria-label': label }: PhoneProps) {
  const own = useId(), k = SKIN[skin], given = value ?? ''
  const [t, setT] = useState<Typed>(() => readPhone(value ?? defaultValue)), [last, setLast] = useState(given)
  const [open, setOpen] = useState(false), [left, setLeft] = useState(true)
  const box = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null), input = useRef<HTMLInputElement>(null), caret = useRef<number | null>(null)
  // A value set from outside, such as a loaded record. What was typed here comes back unchanged and is left alone.
  if (value !== undefined && given !== last) { setLast(given); if (given !== outOf(t)) setT(readPhone(given)) }
  const c = countryOf(t.iso), off = disabled || readOnly
  const problem = left && !t.raw ? phoneProblem(c, t.digits) : left && t.raw ? 'Choose the country, then enter the number.' : ''

  // The groups move while typing: put the cursor back behind the same digit.
  useLayoutEffect(() => {
    const el = input.current; let n = caret.current ?? -1, i = 0
    caret.current = null
    if (!el || n < 0 || document.activeElement !== el) return
    for (; n > 0 && i < el.value.length; i++) if (/\d/.test(el.value[i])) n--
    el.setSelectionRange(i, i)
  }, [t])
  const put = (next: Typed) => { setT(next); onChange?.(outOf(next)) }
  const type = (text: string, at: number | null) => {
    setLeft(false)
    const s = plain(text), full = international(s, c)
    if (full) { caret.current = full.digits.length; return put(full) }
    if (/^\(?(\+|00)/.test(s)) return put({ ...t, raw: s })
    const digits = s.replace(/\D/g, '').slice(0, 15)
    caret.current = plain(text.slice(0, at ?? text.length)).replace(/\D/g, '').length
    put({ iso: detect(c.dial, national(c, digits), c).iso, digits })
  }
  // While a mouse button is down the message waits: it would push the pressed "Send" button away and the click would be lost.
  const leave = () => { if (document.querySelector(':active')) addEventListener('pointerup', () => setTimeout(() => setLeft(true), 60), { once: true }); else setLeft(true); if (!t.raw) { const digits = national(c, t.digits); if (digits !== t.digits) setT({ ...t, digits }) } }
  const pick = (next: Country) => { setOpen(false); put({ iso: next.iso, digits: national(next, t.digits) }); requestAnimationFrame(() => input.current?.focus()) }
  const wrong = problem && !invalid ? `${own}w` : undefined

  return (
    <>
      <div ref={box} className={cn(k.box, className)}>
        <button ref={button} type="button" disabled={off} aria-haspopup="dialog" aria-expanded={open} aria-label={`Country: ${c.name}, +${c.dial}`} title={c.name} onPointerEnter={loadList} onFocus={loadList} onClick={() => setOpen(!open)} className={cn('flex shrink-0 cursor-pointer items-center self-stretch rounded-l-[inherit] border-r border-line disabled:cursor-default', skin === 'admin' && 'border-input outline-none focus-visible:bg-accent', k.button)}>
          <Flag key={c.iso} iso={c.iso} eager /><span className="tabular-nums">+{c.dial}</span><ChevronDown className={cn('size-3.5 opacity-60 transition-transform', open && 'rotate-180')} aria-hidden />
        </button>
        <input ref={input} id={id} type="tel" inputMode="tel" autoComplete="tel" value={t.raw ?? group(c, t.digits)} placeholder={placeholder ?? sample(c)} disabled={disabled} readOnly={readOnly} aria-label={label} aria-invalid={invalid || !!problem || undefined} aria-describedby={[describedBy, wrong].filter(Boolean).join(' ') || undefined} onChange={(e) => type(e.target.value, e.target.selectionStart)} onBlur={leave} className={cn('w-0 min-w-0 flex-1 rounded-r-[inherit] bg-transparent tabular-nums !outline-none placeholder:text-soft/60', skin === 'admin' && 'placeholder:text-muted-foreground/60', k.input)} />
      </div>
      {name && <input type="hidden" name={name} value={outOf(t)} />}
      {wrong && <p id={wrong} role="status" className={k.wrong}>{problem}</p>}
      {open && <Suspense fallback={null}><List skin={skin} anchor={box} button={button} current={c.iso} onPick={pick} onClose={(back) => { setOpen(false); if (back) button.current?.focus() }} /></Suspense>}
    </>
  )
}
