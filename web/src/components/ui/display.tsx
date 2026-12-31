import * as React from 'react'
import Link from 'next/link'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { GlideMarker } from '@/components/fx/glide'
import { Roll } from '@/components/fx/roll'

export const Card = ({ className, ...props }: React.ComponentProps<'section'>) => <section data-slot="card" className={cn('min-w-0 rounded-[14px] border bg-card shadow-[0_1px_2px_rgb(20_35_59/.04),0_14px_30px_-26px_rgb(20_35_59/.5)]', className)} {...props} />
export const CardHead = ({ title, text, action, icon: I, tone = 'blue' }: { title: string; text?: string; action?: React.ReactNode; icon?: LucideIcon; tone?: Hue }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5"><div className="flex min-w-0 items-center gap-2.5">{I && <I className={cn('size-[18px] shrink-0', SOFT[tone].split(' ')[1])} aria-hidden />}<div className="min-w-0"><h2 className="text-[15px] font-semibold">{title}</h2>{text && <p className="text-[13px] text-muted-foreground">{text}</p>}</div></div>{action}</div>
)
export type Hue = 'navy' | 'orange' | 'green' | 'blue' | 'pink' | 'violet'
/** Pale square behind an icon, and its ink. */
export const SOFT: Record<Hue, string> = { navy: 'bg-[#e3eaf6] text-[#123f80]', orange: 'bg-[#fdebd6] text-[#a64c00]', green: 'bg-[#ddf5e9] text-[#0c6e46]', blue: 'bg-[#e0f0fe] text-[#0d61ad]', pink: 'bg-[#fce1ef] text-[#b01a66]', violet: 'bg-[#ede4fc] text-[#6525d9]' }
const FILL: Record<Hue, string> = { navy: '#1b4c98,#0d3270 48%,#00204c', orange: '#bf5b08,#a64c04 48%,#863c02', green: '#0f8455,#0c6e46 48%,#085335', blue: '#1a76c9,#0f5fa8 48%,#0a4a86', pink: '#cf2a7f,#b01566 48%,#8d0f51', violet: '#7f3cec,#6525d9 48%,#5119b8' }
/** Coloured figure card; white text on it stays readable. */
export function Stat({ hue, icon: I, label, value, note, href }: { hue: Hue; icon: LucideIcon; label: string; value: React.ReactNode; note?: React.ReactNode; href?: string }) {
  const inner = <><span className="pointer-events-none absolute -top-7 -right-6 size-24 rounded-full bg-white/10" aria-hidden /><span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-white/18 max-sm:size-8"><I className="size-5" aria-hidden /></span><span className="relative max-w-full min-w-0"><span className="block text-[13.5px] font-medium">{label}</span><span className="block truncate text-[23px] leading-tight font-bold tabular-nums max-sm:text-[20px]">{typeof value === 'string' || typeof value === 'number' ? <Roll value={value} /> : value}</span>{note && <span className="block text-[13px] text-white/90">{note}</span>}</span></>
  const look = { className: 'relative flex min-h-[92px] items-center gap-3 overflow-hidden rounded-[14px] p-3.5 max-sm:flex-col max-sm:items-start max-sm:gap-2 text-white shadow-[0_12px_22px_-16px_rgb(20_35_59/.8)] outline-none focus-visible:ring-[3px] focus-visible:ring-ring', style: { backgroundImage: `linear-gradient(115deg,${FILL[hue]})` } }
  return href ? <Link href={href} {...look} className={look.className + ' transition-transform hover:-translate-y-0.5'}>{inner}</Link> : <div {...look}>{inner}</div>
}
/** Rounded buttons for choosing one of a few things, with counts. */
export const Pills = ({ label, value, onChange, items }: { label: string; value: string; onChange: (v: string) => void; items: { key: string; label: string; count?: number; dot?: string }[] }) => (
  <div role="group" aria-label={label} className="relative isolate flex flex-wrap gap-2"><GlideMarker className="rounded-full bg-(image:--on)" />{items.map((i) => <button key={i.key} type="button" aria-pressed={value === i.key} onClick={() => onChange(i.key)} className={cn('glide-tab inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-[13.5px] font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50', value === i.key ? 'border-transparent! bg-(image:--on) font-semibold text-white shadow-[0_8px_16px_-10px_rgb(0_32_76/.7)]' : 'bg-card hover:bg-accent')}>{i.dot && <span className="size-2 rounded-full" style={{ background: value === i.key ? '#fff' : i.dot }} />}{i.label}{i.count !== undefined && <span className={value === i.key ? 'text-white/85' : 'text-muted-foreground'}>{i.count}</span>}</button>)}</div>
)
const tones = { neutral: 'bg-[#e6ebf2] text-[#33415a]', good: 'bg-[#d9f0e1] text-[#14532d]', warn: 'bg-[#fdebc8] text-[#6b3f00]', bad: 'bg-[#fbdcd7] text-[#8a1c10]', info: 'bg-[#dbe7fb] text-[#123a7a]' }
export type Tone = keyof typeof tones
export const Badge = ({ tone = 'neutral', className, ...props }: React.ComponentProps<'span'> & { tone?: Tone }) => <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap', tones[tone], className)} {...props} />
export const Skeleton = ({ className }: { className?: string }) => <div className={cn('bone rounded-md', className)} />
export const Table = ({ className, ...props }: React.ComponentProps<'table'>) => <div className="relative w-full overflow-x-auto"><table className={cn('w-full text-left text-sm [&_td_img]:max-w-none [&_td_img]:shrink-0 [&_td]:px-4 [&_td]:py-2.5 [&_th]:px-4 [&_th]:py-2.5 [&_th]:text-[13px] [&_th]:font-medium [&_th]:whitespace-nowrap [&_th]:text-muted-foreground [&_thead]:border-b [&_thead]:bg-muted [&_tbody_tr]:transition-colors [&_tbody_tr:hover]:bg-[#fafbfe] [&_tbody_tr]:border-b [&_tbody_tr:last-child]:border-0', className)} {...props} /></div>
export const Empty = ({ icon, title, text, children }: { icon?: React.ReactNode; title: string; text?: string; children?: React.ReactNode }) => (
  <div className="flex flex-col items-center px-6 py-14 text-center">{icon && <div className="mb-3 text-muted-foreground grid size-16 place-items-center rounded-2xl bg-(--soft) text-(--soft-ink) [&_svg]:size-8">{icon}</div>}<p className="font-medium">{title}</p>{text && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{text}</p>}{children && <div className="mt-4">{children}</div>}</div>
)
