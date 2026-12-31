'use client'
import { useEffect, useState } from 'react'
import { Flag, Pause, Play } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardHead, Empty } from '@/components/ui/display'
import { useWide } from '../preview'
import { Choose } from '../kit'
import { MailLook, SIZE, Sizes, type Size } from './look'
import { KINDS, walk, words, type Draft, type FlowFull } from './model'
import { Dot, StartMark } from './steps'
import { Panes } from '../panes'

/** What one person gets, and when: answer the questions and look at every email in turn. */
export function Walk({ flow, full }: { flow: Draft; full: FlowFull }) {
  const [answers, setAnswers] = useState<Record<string, boolean>>({}), [picked, setPicked] = useState<string | null>(null), [size, setSize] = useState<Size>('wide'), [playing, setPlaying] = useState(false), side = useWide(1100)
  const beats = walk(flow.steps, answers), found = beats.findIndex((b) => b.step.id === picked), at = found >= 0 ? found : Math.max(0, beats.findIndex((b) => b.step.type === 'email')), now = beats[at], count = beats.length, mails = beats.filter((b) => b.step.type === 'email').length, next = beats[at + 1]?.step.id
  useEffect(() => { if (!playing) return; const t = setTimeout(() => { if (next) setPicked(next); else setPlaying(false) }, 1800); return () => clearTimeout(t) }, [playing, next])
  if (!count) return <Card><Empty icon={<Flag />} title="This flow has no steps yet" text="Add the first one under Steps." /></Card>
  const w = now && words(now.step, full)
  const stage = now && w && <Card className="min-w-0 @min-[44rem]/panes:sticky @min-[44rem]/panes:top-40"><CardHead title={now.step.type === 'email' ? w.title : KINDS[now.step.type].label} text={now.when} action={now.step.type === 'email' && side ? <Sizes value={size} onChange={setSize} /> : undefined} />
    <div key={now.step.id} className="animate-in p-4 fade-in motion-reduce:animate-none">{now.step.type === 'email' ? now.step.template ? <MailLook template={now.step.template} subject={now.step.subject} width={side ? SIZE[size] : undefined} className="max-h-[calc(100vh-22rem)] min-h-72" /> : <Empty icon={<KINDS.email.icon />} title="No email chosen yet" /> : <Empty icon={<ShowKind type={now.step.type} />} title={w.title} text={now.step.type === 'if' ? 'Choose yes or no in the list to see both ways.' : now.step.type === 'note' ? `The team reads: ${w.text}` : w.text} />}</div></Card>
  return <Panes name="flow-walk" label="Width of the steps and the email" cols={['25rem', 1]} at={44} off={!side}>
    <Card><CardHead title="What one person gets" text={`${mails} ${mails === 1 ? 'email' : 'emails'} on this way`} action={<Button size="sm" variant="outline" onClick={() => { if (!playing) setPicked(at === count - 1 || !picked ? beats[0].step.id : picked); setPlaying(!playing) }}>{playing ? <Pause /> : <Play />}{playing ? 'Pause' : 'Play'}</Button>} />
      <ol className="relative p-4"><span aria-hidden className="absolute top-8 bottom-8 left-[2.4rem] w-0.5 bg-[#d5dce6]" />
        <li className="relative flex items-center gap-3 px-1.5 pb-3"><span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-(image:--on) text-white"><StartMark name={flow.trigger_key} className="size-[18px]" /></span><span className="text-sm font-semibold">{full.triggers[flow.trigger_key]?.label}</span></li>
        {beats.map((b, i) => { const x = words(b.step, full), on = i === at; return <li key={b.step.id} className="relative pb-1.5"><div className={cn('flex items-center gap-2 rounded-[11px] border p-1.5 transition-colors', on ? 'border-[#FE8007] bg-(--soft)' : 'border-transparent hover:bg-accent')}><button type="button" aria-pressed={on} onClick={() => { setPlaying(false); setPicked(b.step.id) }} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-[8px] text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"><Dot icon={KINDS[b.step.type].icon} hue={KINDS[b.step.type].hue} /><span className="min-w-0"><span className="block text-[12.5px] text-muted-foreground">{b.when}</span><span className={cn('block text-sm font-medium', b.step.type === 'if' ? 'leading-snug' : 'truncate')}>{x.title}</span></span></button>
          {b.step.type === 'if' && <div role="group" aria-label={x.title} className="w-26 shrink-0"><Choose value={answers[b.step.id] ? 'yes' : 'no'} onChange={(v) => { if (v) { setPicked(b.step.id); setAnswers({ ...answers, [b.step.id]: v === 'yes' }) } }} options={{ yes: 'Yes', no: 'No' }} /></div>}</div>{!side && on && <div className="mt-2 mb-3">{stage}</div>}</li> })}
        <li className="relative flex items-center gap-3 px-1.5 pt-1.5 text-sm text-muted-foreground"><span className="grid size-9 shrink-0 place-items-center rounded-[10px] border bg-card"><Flag className="size-4" aria-hidden /></span>Finished</li>
      </ol></Card>
    {side && stage}
  </Panes>
}
const ShowKind = ({ type }: { type: keyof typeof KINDS }) => { const I = KINDS[type].icon; return <I aria-hidden /> }
