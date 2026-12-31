'use client'
import { useEffect, useState } from 'react'
import useSWR from 'swr'
import { post } from '@/lib/admin'
import { cn } from '@/lib/utils'
import { Monitor, Smartphone } from 'lucide-react'
import { Skeleton } from '@/components/ui/display'
import { MailFrame } from '../emails/frame'
import { Choose } from '../kit'

/** A value that follows while somebody types, but only once they pause. */
export function useLater<T>(value: T, ms = 450) { const [v, setV] = useState(value); useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t) }, [value, ms]); return v }
export type Size = 'wide' | 'phone'
export const SIZE: Record<Size, number> = { wide: 640, phone: 375 }
export const Sizes = ({ value, onChange }: { value: Size; onChange: (v: Size) => void }) => <div role="group" aria-label="Size of the preview" className="w-24"><Choose value={value} onChange={(v) => { if (v) onChange(v as Size) }} options={{ wide: <Monitor aria-label="Computer" />, phone: <Smartphone aria-label="Phone" /> }} /></div>
type Look = { subject: string; html: string }
/** One email as it arrives, filled with example data. */
export function MailLook({ template, subject = '', width, className }: { template: string; subject?: string; width?: number; className?: string }) {
  const own = useLater(subject.trim()), { data, error } = useSWR<Look>(template ? ['flow-look', template, own] : null, () => post<Look>('/admin/emails/look', { key: template, ...(own ? { subject: own } : {}) }), { revalidateOnFocus: false, keepPreviousData: true })
  if (error) return <p className="rounded-[11px] border px-4 py-6 text-center text-sm text-muted-foreground">The preview could not be made. {(error as Error).message}</p>
  if (!data) return <Skeleton className="h-72" />
  return <div className="overflow-hidden rounded-[11px] border"><p className="border-b bg-card px-4 py-2.5 text-sm"><span className="text-muted-foreground">Subject: </span><strong className="font-semibold">{data.subject}</strong></p><MailFrame html={data.html} width={width} className={cn('max-h-[26rem]', className)} /></div>
}
